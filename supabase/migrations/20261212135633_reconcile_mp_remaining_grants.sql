-- Estorne só a compra devolvida. A validade dos outros meses parte da
-- aprovação original, mesmo quando um vitalício ocultou o saldo no perfil.
BEGIN;

-- Linhas antigas permanecem sem número de ordem. O primeiro pagamento após
-- uma desativação inicia um período independente. A RLS da 007 permanece.
ALTER TABLE public.processed_payments
  ADD COLUMN IF NOT EXISTS prior_monthly_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS prior_monthly_payment_id text,
  ADD COLUMN IF NOT EXISTS monthly_extension interval,
  ADD COLUMN IF NOT EXISTS grant_order bigint,
  ADD COLUMN IF NOT EXISTS starts_new_period boolean NOT NULL DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS processed_payments_owner_order_idx
  ON public.processed_payments (user_id, grant_order);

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
  current_profile public.profiles%ROWTYPE;
  granted public.processed_payments%ROWTYPE;
  refund_owner uuid;
  has_profile boolean;
  has_grant boolean;
  marker text;
  expected_amount numeric;
  expires timestamptz;
  final_plan text;
  changed boolean := false;
  remaining record;
  monthly_id text;
  lifetime_id text;
  prior_monthly timestamptz;
  next_order bigint;
  recorded_expiry timestamptz;
  recorded_at timestamptz;
  linked_monthly boolean;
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

  IF p_status = 'approved' THEN
    -- A referência anterior à 007 pode estar no perfil ou preservada em
    -- uma compra posterior, mesmo quando já expirou ou houve um upgrade.
    IF has_grant OR current_profile.mp_payment_id = p_payment_id OR EXISTS (
      SELECT FROM public.processed_payments p WHERE p.user_id = p_user_id
        AND p.prior_monthly_payment_id = p_payment_id
    ) THEN
      RETURN jsonb_build_object('outcome', 'already_processed');
    END IF;
    IF NOT has_profile THEN
      RAISE EXCEPTION 'Payment profile not found' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  IF current_profile.is_premium AND current_profile.premium_plan = 'monthly'
     AND current_profile.premium_expires_at > now() THEN
    SELECT EXISTS (SELECT FROM public.processed_payments p WHERE p.user_id = p_user_id
      AND p.payment_id = current_profile.mp_payment_id AND p.plan = 'monthly') INTO linked_monthly;
    IF NOT linked_monthly THEN
      prior_monthly := current_profile.premium_expires_at;
    END IF;
  END IF;

  IF p_status IN ('refunded', 'charged_back') THEN
    -- Guarda inclusive o estorno que chegou antes da aprovação.
    INSERT INTO public.processed_payments(payment_id, user_id, plan)
      VALUES(marker, p_user_id, 'refund');

    IF NOT has_profile THEN
      RETURN jsonb_build_object('outcome', 'refund_recorded');
    END IF;

    -- Não reative perfis desativados nem sobrescreva concessões manuais.
    -- O estorno de um mensal anterior à 007 também pode chegar quando
    -- outro plano estiver ativo. O marcador invalida aquele saldo.
    IF NOT coalesce(current_profile.is_premium, false)
       OR (current_profile.mp_payment_id IS DISTINCT FROM p_payment_id AND (
         NOT EXISTS (SELECT FROM public.processed_payments p WHERE p.user_id = p_user_id
           AND p.payment_id = current_profile.mp_payment_id AND p.plan = current_profile.premium_plan)
         OR (NOT has_grant AND NOT EXISTS (SELECT FROM public.processed_payments p
           WHERE p.user_id = p_user_id AND p.prior_monthly_payment_id = p_payment_id))
       )) THEN
      RETURN jsonb_build_object('outcome', 'refund_recorded');
    END IF;
  END IF;

  IF p_status <> 'approved' OR linked_monthly THEN
    -- Reconstitua o vencimento antes e depois do evento no mesmo percurso.
    -- A diferença com o perfil preserva extensões não registradas, inclusive
    -- após intervalos sem acesso. Um mês antigo não cria saldo num período novo.
    FOR remaining IN
      SELECT p.payment_id, p.plan, p.processed_at, p.starts_new_period,
        p.prior_monthly_expires_at, p.prior_monthly_payment_id, p.monthly_extension,
        EXISTS (SELECT FROM public.processed_payments r
          WHERE r.payment_id = p.payment_id || ':estorno') AS reversed
      FROM public.processed_payments p
      WHERE p.user_id = p_user_id AND p.plan IN ('monthly', 'lifetime')
      ORDER BY p.grant_order NULLS FIRST, p.processed_at, p.payment_id
    LOOP
      -- A fronteira vale mesmo quando a primeira compra foi devolvida.
      IF remaining.starts_new_period THEN
        expires := NULL;
        recorded_expiry := NULL;
        monthly_id := NULL;
        lifetime_id := NULL;
      END IF;
      IF remaining.prior_monthly_expires_at IS NOT NULL THEN
        expires := NULL;
        recorded_expiry := NULL;
        monthly_id := NULL;
        IF NOT EXISTS (SELECT FROM public.processed_payments r
          WHERE r.payment_id = remaining.prior_monthly_payment_id || ':estorno') THEN
          expires := remaining.prior_monthly_expires_at;
          recorded_expiry := expires;
          monthly_id := remaining.prior_monthly_payment_id;
        ELSIF remaining.prior_monthly_payment_id = p_payment_id THEN
          recorded_expiry := remaining.prior_monthly_expires_at;
        END IF;
      END IF;
      IF remaining.plan = 'lifetime' THEN
        IF NOT remaining.reversed THEN lifetime_id := remaining.payment_id; END IF;
      ELSE
        IF NOT remaining.reversed OR remaining.payment_id = p_payment_id THEN
          recorded_expiry := greatest(recorded_expiry, remaining.processed_at) + interval '32 days';
        END IF;
        IF NOT remaining.reversed THEN
          expires := greatest(expires, remaining.processed_at) + interval '32 days';
          monthly_id := remaining.payment_id;
        END IF;
        IF remaining.monthly_extension IS NOT NULL THEN
          IF expires IS NULL OR expires <= remaining.processed_at THEN monthly_id := NULL; END IF;
          recorded_expiry := greatest(recorded_expiry, remaining.processed_at) + remaining.monthly_extension;
          expires := greatest(expires, remaining.processed_at) + remaining.monthly_extension;
        END IF;
      END IF;
    END LOOP;

    IF linked_monthly AND current_profile.premium_expires_at > recorded_expiry THEN
      -- Não atribua dias manuais ao estorno. O acréscimo sobrevive à
      -- devolução da própria mensalidade, mas não reinicia na data atual.
      UPDATE public.processed_payments
        SET monthly_extension = coalesce(monthly_extension, interval '0')
          + (current_profile.premium_expires_at - recorded_expiry)
        WHERE payment_id = current_profile.mp_payment_id AND user_id = p_user_id
        RETURNING processed_at INTO recorded_at;
      IF expires IS NULL OR expires <= recorded_at THEN monthly_id := NULL; END IF;
      expires := greatest(expires, recorded_at) + (current_profile.premium_expires_at - recorded_expiry);
    END IF;
  END IF;

  IF p_status <> 'approved' THEN
    IF lifetime_id IS NOT NULL THEN
      final_plan := 'lifetime';
      expires := NULL;
    ELSIF expires > now() THEN
      final_plan := 'monthly';
    ELSE
      expires := NULL;
      monthly_id := NULL;
    END IF;

    UPDATE public.profiles
      SET is_premium = final_plan IS NOT NULL, premium_plan = final_plan,
        premium_expires_at = expires, mp_payment_id = coalesce(lifetime_id, monthly_id),
        premium_updated_at = now()
      WHERE id = p_user_id
        AND (is_premium, premium_plan, premium_expires_at, mp_payment_id)
          IS DISTINCT FROM (final_plan IS NOT NULL, final_plan, expires, coalesce(lifetime_id, monthly_id));
    changed := FOUND;
    RETURN jsonb_build_object('outcome', CASE WHEN changed THEN 'revoked' ELSE 'refund_recorded' END);
  END IF;

  expires := NULL;
  final_plan := CASE WHEN current_profile.is_premium AND current_profile.premium_plan = 'lifetime'
    THEN 'lifetime' ELSE p_plan END;
  IF final_plan = 'monthly' THEN
    expires := greatest(now(), CASE WHEN current_profile.is_premium
      THEN current_profile.premium_expires_at ELSE NULL END) + interval '32 days';
  END IF;

  -- A trava do perfil serializa as concessões. now() pode empatar ou até
  -- preceder a compra anterior se a transação começou antes de obter a trava.
  SELECT coalesce(max(p.grant_order), 0) + 1 INTO next_order
    FROM public.processed_payments p WHERE p.user_id = p_user_id;
  INSERT INTO public.processed_payments(payment_id, user_id, plan, grant_order, starts_new_period,
      prior_monthly_expires_at, prior_monthly_payment_id)
    VALUES(p_payment_id, p_user_id, p_plan, next_order,
      NOT coalesce(current_profile.is_premium, false) OR prior_monthly IS NOT NULL,
      prior_monthly, CASE WHEN current_profile.premium_plan = 'monthly' THEN current_profile.mp_payment_id END);
  UPDATE public.profiles SET is_premium = true, premium_plan = final_plan,
    premium_expires_at = expires, premium_updated_at = now(),
    mp_payment_id = CASE WHEN current_profile.is_premium AND current_profile.premium_plan = 'lifetime'
      THEN current_profile.mp_payment_id ELSE p_payment_id END
    WHERE id = p_user_id;
  RETURN jsonb_build_object('outcome', 'activated', 'plan', final_plan, 'expires_at', expires);
END;
$function$;

REVOKE ALL ON FUNCTION public.process_mp_payment(text, uuid, text, text, numeric, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_mp_payment(text, uuid, text, text, numeric, text)
  TO service_role;

COMMIT;
