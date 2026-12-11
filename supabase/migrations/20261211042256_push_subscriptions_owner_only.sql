-- Inscrições de Web Push: cada linha pertence a um usuário logado.
--
-- A política anterior aceitava `user_id IS NULL` em USING e WITH CHECK. Com
-- isso, qualquer visitante podia ler, alterar ou apagar as inscrições sem dono
-- (endpoint e chaves do aparelho). O app agora só inscreve com conta, e o
-- send-push lê a tabela pelo service role, que ignora RLS.
-- Em 11/12/2026 a tabela estava vazia; nenhuma linha é perdida.

DELETE FROM public.push_subscriptions WHERE user_id IS NULL;

DROP POLICY IF EXISTS "users_own_subscriptions" ON public.push_subscriptions;
CREATE POLICY "users_own_subscriptions"
  ON public.push_subscriptions FOR ALL
  TO authenticated
  USING      ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
