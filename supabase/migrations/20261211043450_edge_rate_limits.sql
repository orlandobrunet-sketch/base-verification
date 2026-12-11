-- Limite de envios das Edge Functions públicas (send-flag, send-contact).
--
-- Sem login nem captcha, um script podia disparar e-mails sem limite pelo
-- Web3Forms. O contador fica no banco porque cada instância da função tem
-- memória própria. A chave é um hash (função + IP); o IP não é gravado.
-- Só o service role usa a tabela: RLS ligada e nenhuma política.

CREATE TABLE IF NOT EXISTS public.edge_rate_limits (
  bucket        text        NOT NULL,
  window_start  timestamptz NOT NULL,
  hits          integer     NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, window_start)
);

ALTER TABLE public.edge_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.edge_rate_limits FROM anon, authenticated;

-- Conta um acesso na janela atual e diz se ainda cabe no limite.
-- Também apaga janelas com mais de um dia, para a tabela não crescer.
CREATE OR REPLACE FUNCTION public.consume_edge_rate_limit(p_bucket text, p_limit integer, p_window_seconds integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_window timestamptz := to_timestamp(floor(extract(epoch FROM now()) / p_window_seconds) * p_window_seconds);
  v_hits   integer;
BEGIN
  IF p_bucket IS NULL OR length(p_bucket) > 128 OR p_limit < 1 OR p_window_seconds < 1 THEN
    RAISE EXCEPTION 'invalid rate limit arguments';
  END IF;

  DELETE FROM public.edge_rate_limits WHERE window_start < now() - interval '1 day';

  INSERT INTO public.edge_rate_limits AS r (bucket, window_start, hits)
  VALUES (p_bucket, v_window, 1)
  ON CONFLICT (bucket, window_start) DO UPDATE SET hits = r.hits + 1
  RETURNING hits INTO v_hits;

  RETURN v_hits <= p_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_edge_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_edge_rate_limit(text, integer, integer) TO service_role;
