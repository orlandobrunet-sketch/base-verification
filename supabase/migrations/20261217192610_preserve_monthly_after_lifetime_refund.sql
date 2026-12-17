-- Saldo mensal durante o vitalício. Cada período contínuo de compras tem
-- um grupo. A primeira compra guarda também um eventual benefício anterior
-- ao histórico, sem fabricar um recibo ou alterar o perfil na implantação.
BEGIN;
SET LOCAL timezone = 'UTC';

ALTER TABLE public.processed_payments
  ADD COLUMN IF NOT EXISTS grant_group text,
  ADD COLUMN IF NOT EXISTS monthly_until timestamptz,
  ADD COLUMN IF NOT EXISTS prior_grant jsonb;

CREATE INDEX IF NOT EXISTS processed_payments_user_group
  ON public.processed_payments (user_id, grant_group, plan);
CREATE INDEX IF NOT EXISTS processed_payments_prior_id
  ON public.processed_payments ((prior_grant->>'id')) WHERE prior_grant IS NOT NULL;

-- O prazo exato não pode ser reconstruído somando dias à data da compra.
-- Só associe um recibo antigo ao perfil que o identifica expressamente.
-- O ALTER mantém o bloqueio até o COMMIT. Um histórico ambíguo interrompe
-- a transação antes de substituir a função. Estornos concluídos não impedem a troca.
UPDATE public.processed_payments paid SET grant_group = paid.payment_id
FROM public.profiles p
WHERE paid.grant_group IS NULL AND paid.plan IN ('monthly', 'lifetime')
  AND p.id = paid.user_id AND p.mp_payment_id = paid.payment_id AND p.premium_plan = paid.plan
  -- Um saldo maior que um mês pode incluir uma concessão anterior sem recibo.
  AND ((paid.plan = 'monthly' AND p.premium_expires_at <= paid.processed_at + interval '32 days')
    OR (paid.plan = 'lifetime' AND p.premium_expires_at IS NULL))
  AND NOT EXISTS (SELECT FROM public.processed_payments r WHERE r.payment_id = paid.payment_id || ':estorno');

DO $guard$
BEGIN
  IF EXISTS (
    SELECT FROM public.processed_payments paid
    WHERE paid.grant_group IS NULL AND paid.plan IN ('monthly', 'lifetime')
      AND NOT EXISTS (SELECT FROM public.processed_payments r WHERE r.payment_id = paid.payment_id || ':estorno')
  ) THEN
    RAISE EXCEPTION 'Reconcile ungrouped Mercado Pago receipts before migrating' USING ERRCODE = '22023';
  END IF;
END;
$guard$;

CREATE OR REPLACE FUNCTION public.process_mp_payment(
  p_payment_id text,
  p_user_id uuid,
  p_plan text,
  p_status text,
  p_amount numeric,
  p_currency text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET timezone = 'UTC'
AS $function$
DECLARE
  active_grant public.processed_payments%ROWTYPE;
  next_grant public.processed_payments%ROWTYPE;
  group_id text;
  monthly_until_saved timestamptz;
  current_active boolean;
  prior jsonb;
  target_is_prior boolean;
  group_started timestamptz;
  current_profile public.profiles%ROWTYPE;
  granted public.processed_payments%ROWTYPE;
  refund_owner uuid;
  has_profile boolean;
  has_grant boolean;
  marker text;
  expected_amount numeric;
  expires timestamptz;
BEGIN
  IF p_payment_id IS NULL OR p_payment_id !~ '^[0-9]+$' OR p_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid payment identity' USING ERRCODE = '22023';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('approved', 'refunded', 'charged_back') THEN
    RETURN jsonb_build_object('outcome', 'ignored');
  END IF;
  marker := p_payment_id || ':estorno';

  IF p_status = 'approved' THEN
    expected_amount := CASE p_plan WHEN 'monthly' THEN 14.90 WHEN 'lifetime' THEN 199.00 ELSE NULL END;
    IF expected_amount IS NULL OR p_currency IS DISTINCT FROM 'BRL' OR p_amount IS NULL
       OR p_amount::text IN ('NaN', 'Infinity', '-Infinity') OR p_amount < expected_amount THEN
      RETURN jsonb_build_object('outcome', 'invalid_payment');
    END IF;
  END IF;

  -- Serializa eventos do mesmo pagamento mesmo sem uma linha de perfil.
  -- O bloqueio do perfil também serializa pagamentos distintos da mesma conta.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('nefroquest:mp:' || p_payment_id, 0));
  SELECT * INTO current_profile FROM public.profiles WHERE id = p_user_id FOR UPDATE;
  has_profile := FOUND;

  -- O histórico e o acesso continuam na mesma transação.
  SELECT * INTO granted FROM public.processed_payments WHERE payment_id = p_payment_id;
  has_grant := FOUND;
  IF has_grant AND granted.user_id IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'Payment owner mismatch' USING ERRCODE = '22023';
  END IF;
  SELECT user_id INTO refund_owner FROM public.processed_payments WHERE payment_id = marker;
  IF FOUND THEN
    IF refund_owner IS DISTINCT FROM p_user_id THEN
      RAISE EXCEPTION 'Payment owner mismatch' USING ERRCODE = '22023';
    END IF;
    RETURN jsonb_build_object('outcome', 'already_refunded');
  END IF;

  -- Uma referência numérica pode anteceder a tabela de recibos. Uma
  -- reentrega da mesma aprovação não pode criar crédito, nem em outra conta.
  IF NOT has_grant THEN
    IF EXISTS (SELECT FROM public.profiles p WHERE p.mp_payment_id = p_payment_id AND p.id <> p_user_id)
      OR EXISTS (SELECT FROM public.processed_payments m WHERE m.prior_grant IS NOT NULL
        AND m.prior_grant->>'id' = p_payment_id AND m.user_id <> p_user_id) THEN
      RAISE EXCEPTION 'Payment owner mismatch' USING ERRCODE = '22023';
    END IF;
    IF p_status = 'approved' AND (current_profile.mp_payment_id = p_payment_id OR EXISTS (
      SELECT FROM public.processed_payments m WHERE m.prior_grant IS NOT NULL
        AND m.prior_grant->>'id' = p_payment_id AND m.user_id = p_user_id
    )) THEN
      RETURN jsonb_build_object('outcome', 'already_processed');
    END IF;
  END IF;

  current_active := has_profile AND current_profile.is_premium IS TRUE
    AND (current_profile.premium_expires_at IS NULL OR current_profile.premium_expires_at > now());
  IF current_active THEN
    SELECT * INTO active_grant FROM public.processed_payments
    WHERE payment_id = current_profile.mp_payment_id AND user_id = p_user_id
      AND plan = current_profile.premium_plan;
    group_id := active_grant.grant_group;
    monthly_until_saved := coalesce(current_profile.premium_expires_at, active_grant.monthly_until);
    IF group_id IS NOT NULL THEN
      SELECT m.prior_grant, m.processed_at INTO prior, group_started FROM public.processed_payments m
        WHERE m.payment_id = group_id AND m.user_id = p_user_id AND m.grant_group = group_id;
    ELSE
      prior := jsonb_build_object('id', current_profile.mp_payment_id,
        'plan', current_profile.premium_plan, 'until', current_profile.premium_expires_at);
    END IF;
  ELSIF current_profile.mp_payment_id ~ '^[0-9]+$' AND NOT EXISTS (
    SELECT FROM public.processed_payments m WHERE m.payment_id = current_profile.mp_payment_id
  ) THEN
    -- Mantém o vínculo de uma referência já encerrada sem restaurar saldo.
    prior := jsonb_build_object('id', current_profile.mp_payment_id, 'inactive', true);
  END IF;

  IF p_status IN ('refunded', 'charged_back') THEN
    -- Guarda inclusive o estorno que chegou antes da aprovação.
    INSERT INTO public.processed_payments(payment_id, user_id, plan)
      VALUES(marker, p_user_id, 'refund');

    IF NOT has_profile THEN
      RETURN jsonb_build_object('outcome', 'refund_recorded');
    END IF;

    IF prior ? 'inactive' THEN prior := NULL; END IF;
    target_is_prior := NOT has_grant AND prior->>'id' = p_payment_id;
    IF NOT current_active OR (NOT coalesce(target_is_prior, false) AND
      (NOT has_grant OR group_id IS NULL OR granted.grant_group IS DISTINCT FROM group_id)) THEN
      RETURN jsonb_build_object('outcome', 'refund_recorded');
    END IF;

    -- O saldo prévio usa o prazo absoluto anterior, inclusive se for um
    -- benefício administrativo. Só o próprio recibo legado pode retirá-lo.
    IF target_is_prior THEN
      IF prior->>'until' IS NOT NULL AND monthly_until_saved IS NOT NULL THEN
        monthly_until_saved := monthly_until_saved -
          greatest(interval '0', (prior->>'until')::timestamptz - coalesce(group_started, now()));
      END IF;
      prior := NULL;
    ELSIF granted.plan = 'monthly' AND monthly_until_saved IS NOT NULL THEN
      monthly_until_saved := monthly_until_saved - interval '32 days';
    END IF;
    IF monthly_until_saved <= now() THEN monthly_until_saved := NULL; END IF;
    IF prior IS NOT NULL AND EXISTS (
      SELECT FROM public.processed_payments r WHERE r.payment_id = (prior->>'id') || ':estorno'
    ) THEN prior := NULL; END IF;

    SELECT paid.* INTO next_grant
    FROM public.processed_payments paid
    WHERE paid.user_id = p_user_id AND paid.grant_group = group_id
      AND paid.plan IN ('monthly', 'lifetime')
      AND NOT EXISTS (SELECT FROM public.processed_payments r
        WHERE r.payment_id = paid.payment_id || ':estorno')
    ORDER BY (paid.plan = 'lifetime') DESC, paid.processed_at DESC, paid.payment_id DESC LIMIT 1;

    IF next_grant.plan = 'lifetime' THEN
      UPDATE public.processed_payments SET monthly_until = monthly_until_saved
        WHERE payment_id = next_grant.payment_id;
      UPDATE public.profiles SET mp_payment_id = next_grant.payment_id, premium_updated_at = now()
        WHERE id = p_user_id;
      RETURN jsonb_build_object('outcome', 'refund_recorded');
    ELSIF next_grant.plan = 'monthly' AND monthly_until_saved IS NOT NULL THEN
      UPDATE public.profiles SET premium_plan = 'monthly', premium_expires_at = monthly_until_saved,
        mp_payment_id = next_grant.payment_id, premium_updated_at = now() WHERE id = p_user_id;
    ELSIF prior IS NOT NULL AND (prior->>'until' IS NULL OR (prior->>'until')::timestamptz > now()) THEN
      UPDATE public.profiles SET premium_plan = prior->>'plan', mp_payment_id = prior->>'id',
        premium_expires_at = (prior->>'until')::timestamptz, premium_updated_at = now() WHERE id = p_user_id;
    ELSE
      UPDATE public.profiles SET is_premium = false, premium_expires_at = NULL,
        premium_updated_at = now() WHERE id = p_user_id;
    END IF;
    RETURN jsonb_build_object('outcome', 'revoked');
  END IF;

  IF has_grant THEN
    RETURN jsonb_build_object('outcome', 'already_processed');
  END IF;
  IF NOT has_profile THEN
    -- Uma compra inédita precisa de um perfil para conceder acesso.
    RAISE EXCEPTION 'Payment profile not found' USING ERRCODE = 'P0002';
  END IF;

  IF current_active AND current_profile.premium_expires_at IS NULL
     AND (p_plan = 'monthly' OR (group_id IS NULL AND
       coalesce(current_profile.mp_payment_id, '') !~ '^[0-9]+$')) THEN
    -- Um mensal comprado sob vitalício não soma dias. Um vitalício de origem
    -- externa sem comprovante numérico continua sob controle do administrador.
    INSERT INTO public.processed_payments(payment_id, user_id, plan, grant_group)
      VALUES(p_payment_id, p_user_id, p_plan, p_payment_id);
    RETURN jsonb_build_object('outcome', 'activated', 'plan', 'lifetime', 'expires_at', NULL);
  END IF;

  IF p_plan = 'monthly' THEN
    expires := greatest(now(), monthly_until_saved) + interval '32 days';
  END IF;
  INSERT INTO public.processed_payments(payment_id, user_id, plan, grant_group, monthly_until, prior_grant)
    VALUES(p_payment_id, p_user_id, p_plan, coalesce(group_id, p_payment_id),
      CASE WHEN p_plan = 'lifetime' THEN monthly_until_saved END,
      CASE WHEN group_id IS NULL THEN prior END);
  UPDATE public.profiles SET is_premium = true, premium_plan = p_plan,
    premium_expires_at = expires, premium_updated_at = now(),
    mp_payment_id = p_payment_id WHERE id = p_user_id;
  RETURN jsonb_build_object('outcome', 'activated', 'plan', p_plan, 'expires_at', expires);
END;
$function$;

REVOKE ALL ON FUNCTION public.process_mp_payment(text, uuid, text, text, numeric, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_mp_payment(text, uuid, text, text, numeric, text)
  TO service_role;

COMMIT;
