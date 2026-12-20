-- A função 016 só lê as credenciais da própria sessão. Mantém o corpo,
-- o dono e o acesso explícito para authenticated. Não precisa elevar privilégios.
BEGIN;
SET LOCAL lock_timeout = '2s';

DO $check$
BEGIN
  IF NOT has_schema_privilege('authenticated', 'auth', 'USAGE')
     OR NOT has_function_privilege('authenticated', 'auth.jwt()', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'auth.email()', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.is_admin()', 'EXECUTE')
     OR has_function_privilege('anon', 'public.is_admin()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Revisar permissões da sessão e da função is_admin antes da migração';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.access_whitelist'::regclass)
     OR (SELECT count(*) FROM pg_policy WHERE polrelid = 'public.access_whitelist'::regclass) <> 2 THEN
    RAISE EXCEPTION 'Proteção da lista de acesso diferente da prevista';
  END IF;
END
$check$;

ALTER FUNCTION public.is_admin() SECURITY INVOKER;

-- Falhar e reverter se uma das duas políticas esperadas não existir.
DROP POLICY "Admin manages whitelist" ON public.access_whitelist;
DROP POLICY "Users check own whitelist" ON public.access_whitelist;

CREATE POLICY whitelist_read ON public.access_whitelist
  FOR SELECT TO authenticated
  USING (email = (SELECT auth.email()) OR (SELECT public.is_admin()));

CREATE POLICY whitelist_admin_insert ON public.access_whitelist
  FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_admin()));

CREATE POLICY whitelist_admin_update ON public.access_whitelist
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));

CREATE POLICY whitelist_admin_delete ON public.access_whitelist
  FOR DELETE TO authenticated USING ((SELECT public.is_admin()));

COMMIT;
