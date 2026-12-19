-- Requer a tabela ai_usage da migração 003. As rotas antigas continuam
-- disponíveis durante a troca das funções. Os totais existentes são mantidos.
BEGIN;
CREATE SCHEMA IF NOT EXISTS nq_ai;
REVOKE ALL ON SCHEMA nq_ai FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA nq_ai TO service_role;

-- Só as reservas ainda contabilizadas precisam de comprovante. Não guardar
-- pergunta, resposta, e-mail ou chave do provedor.
CREATE TABLE nq_ai.reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  feature text NOT NULL,
  day date NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (user_id, feature, day) REFERENCES public.ai_usage(user_id, feature, date) ON DELETE CASCADE
);
CREATE INDEX reservations_daily_idx ON nq_ai.reservations(user_id, feature, day);
CREATE INDEX reservations_expiry_idx ON nq_ai.reservations(day, id);
ALTER TABLE nq_ai.reservations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE nq_ai.reservations FROM PUBLIC, anon, authenticated;
GRANT INSERT, SELECT, DELETE ON TABLE nq_ai.reservations TO service_role;
GRANT INSERT, SELECT, UPDATE ON TABLE public.ai_usage TO service_role;

CREATE FUNCTION public.reserve_ai_usage(p_user_id uuid, p_feature text, p_date date, p_limit integer)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  receipt uuid;
BEGIN
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'invalid AI limit';
  END IF;

  -- O conflito bloqueia a linha até a decisão. Uma recusa não altera o total.
  INSERT INTO public.ai_usage AS usage (user_id, feature, date, count)
    VALUES (p_user_id, p_feature, p_date, 1)
    ON CONFLICT (user_id, feature, date) DO UPDATE SET count = usage.count + 1
      WHERE usage.count < p_limit;
  IF NOT FOUND THEN
    -- Durante 25 s de consulta + 3 s de devolução + 2 s de margem, o cliente
    -- ainda pode recuperar a vaga. Nem 'pending' nem 'limit' dão uma vaga extra.
    IF EXISTS (
      SELECT 1 FROM nq_ai.reservations
      WHERE user_id = p_user_id AND feature = p_feature AND day = p_date
        AND issued_at > clock_timestamp() - interval '30 seconds'
    ) THEN RETURN 'pending'; END IF;
    RETURN 'limit';
  END IF;

  -- Um único lote global por vez. Se outra reserva já limpa, seguir sem
  -- esperar. Preservar ontem para devoluções na virada do dia UTC.
  IF pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtextextended('nefroquest:ai:purge', 0)) THEN
    WITH expired AS MATERIALIZED (
      SELECT id FROM nq_ai.reservations
      WHERE day < p_date - 1 ORDER BY day, id LIMIT 32
    )
    DELETE FROM nq_ai.reservations r USING expired WHERE r.id = expired.id;
  END IF;
  INSERT INTO nq_ai.reservations (user_id, feature, day)
    VALUES (p_user_id, p_feature, p_date) RETURNING id INTO receipt;
  RETURN receipt::text;
END;
$$;

CREATE FUNCTION public.release_ai_usage(p_user_id uuid, p_feature text, p_date date, p_receipt uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  -- Mesma ordem de travas da reserva. Uma segunda devolução é inócua.
  PERFORM 1 FROM public.ai_usage
    WHERE user_id = p_user_id AND feature = p_feature AND date = p_date FOR UPDATE;
  DELETE FROM nq_ai.reservations
    WHERE id = p_receipt AND user_id = p_user_id AND feature = p_feature AND day = p_date;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.ai_usage SET count = count - 1
    WHERE user_id = p_user_id AND feature = p_feature AND date = p_date AND count > 0;
  IF NOT FOUND THEN RAISE EXCEPTION 'inconsistent AI counter'; END IF;
  RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.reserve_ai_usage(uuid, text, date, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.release_ai_usage(uuid, text, date, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_ai_usage(uuid, text, date, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_ai_usage(uuid, text, date, uuid) TO service_role;
COMMIT;
