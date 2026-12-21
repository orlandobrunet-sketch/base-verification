-- Cada envio novo de visitante tem um UUID próprio, reutilizado nas tentativas
-- seguintes. É um recibo público da partida e não identifica o jogador.
-- O índice completo permite ON CONFLICT (guest_entry_id) DO NOTHING.
-- Os valores nulos continuam distintos para contas e clientes anteriores.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE public.leaderboard
  ADD COLUMN guest_entry_id uuid,
  ADD CONSTRAINT leaderboard_guest_entry_id_key UNIQUE (guest_entry_id),
  ADD CONSTRAINT leaderboard_guest_entry_only CHECK (guest_entry_id IS NULL OR user_id IS NULL);

COMMIT;
