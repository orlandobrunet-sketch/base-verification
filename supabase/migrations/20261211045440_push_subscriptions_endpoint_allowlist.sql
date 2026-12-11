-- O servidor faz POST no endpoint de cada inscrição, e quem grava a inscrição
-- é o próprio aluno. Sem esta regra, um endereço qualquer (host interno, IP de
-- metadados) gravado na tabela faria o send-push chamá-lo. A Edge Function
-- aplica a mesma lista (isAllowedPushEndpoint em send-push/webpush.ts).
ALTER TABLE public.push_subscriptions DROP CONSTRAINT IF EXISTS push_subscriptions_endpoint_push_service;
ALTER TABLE public.push_subscriptions ADD CONSTRAINT push_subscriptions_endpoint_push_service CHECK (
  endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+(\.[a-z0-9-]+)*\.notify\.windows\.com|[a-z0-9-]+(\.[a-z0-9-]+)*\.push\.apple\.com)/'
  AND length(endpoint) <= 2048
);
