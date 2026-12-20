# Acesso ao Oráculo e ao diagnóstico

As duas funções consultam o usuário autenticado e o perfil atual no servidor. Uma assinatura vencida ou estornada não continua válida por causa de um dado antigo na sessão. A lista de acesso exige e-mail confirmado. O cliente não define o plano.

## Limites por usuário e por dia UTC

| Recurso | Gratuito | Chave opcional do servidor | Faixa Premium |
| --- | ---: | --- | ---: |
| Oráculo | 5 | AI_MENTOR_PREMIUM_DAILY_LIMIT | 5 a 100 |
| Diagnóstico | 3 | AI_DIAGNOSIS_PREMIUM_DAILY_LIMIT | 3 a 100 |

O dia vira à meia-noite UTC. Ausência ou valor inválido mantém o limite básico, inclusive para administradores. A faixa é uma proteção operacional proposta. **Defina o benefício anunciado e o orçamento antes de ativar.** Ao atingir o teto de segurança, a resposta Premium traz `ai_safety_limit` e `Retry-After`. A oferta de assinatura só se aplica à recusa definitiva `quota_exceeded` de uma conta gratuita. Falha técnica de acesso gera 503.

## Reserva por consulta

O servidor escolhe a conta, o recurso, o dia UTC e o teto. O banco confere o limite e registra a reserva na mesma transação. Um pedido recusado deixa o total intacto. O recibo é interno e identifica apenas uma consulta. A tabela privada não guarda conteúdo, e-mail ou chave.

Sucessos e recusas de cota trazem `quota_day` no JSON. É o mesmo dia UTC enviado ao banco (`YYYY-MM-DD`). Uma resposta da véspera que chega após a meia-noite não deve alterar o saldo do dia seguinte.

A consulta tem 25 segundos, incluindo autenticação, reserva e resposta do provedor. Se o cliente sair antes do envio, o provedor falhar, a resposta vier vazia ou o prazo expirar, a função tenta devolver a consulta em até três segundos. A devolução consome o recibo na mesma transação que ajusta o contador. Duas tentativas sobre o mesmo recibo devolvem no máximo uma consulta, mesmo com outras respostas em andamento.

Se o teto já foi atingido e há um recibo recente da mesma conta, recurso e dia, o banco responde `pending`. Por 30 segundos a partir da reserva (25 de consulta, 3 de devolução e 2 de margem), a função responde HTTP 429 com `ai_quota_pending` e `Retry-After: 30`. O cliente deve permitir nova tentativa sem marcar o dia como esgotado nem oferecer assinatura. A recusa não renova o prazo nem aciona a IA. Uma devolução bem-sucedida libera a vaga imediatamente. Uma resposta bem-sucedida também conserva o recibo, então a recusa pode ser provisória mesmo depois da resposta. Se o teto continuar cheio após a janela, vale a recusa definitiva do plano, HTTP 429 com `quota_exceeded` ou HTTP 503 com `ai_safety_limit`.

Uma desconexão depois do envio não prova falha do provedor. Se a comunicação com o banco falhar depois de uma gravação, o resultado pode ser incerto. Não repetir automaticamente a reserva nem apagar contadores. As falhas de devolução geram o registro `AI quota refund failed` sem dados pessoais.

A cada reserva aceita, o banco tenta limpar um lote global de até 32 recibos anteriores a ontem, dos mais antigos aos mais recentes. Isso alcança contas inativas e preserva os totais históricos e os recibos de hoje e ontem. Se outra reserva já estiver limpando, a nova segue sem aguardar o lote. Sem novas reservas, a limpeza fica para o próximo uso. A exclusão da conta remove seus recibos junto com o consumo.

## Ensaio e ativação

1. Executar `deno test --cached-only --allow-env --allow-read --deny-net supabase/functions/_testes/` com dependências em cache. As chamadas à IA e à API de dados são simuladas.
2. Com as dependências de `tests/payments` instaladas, rodar `node --test --test-concurrency=1 tests/payments/*.test.cjs`. O teste com conexões independentes usa somente a instância local descartável do CI. Em homologação conferir as permissões de serviço, os contadores preexistentes de duas contas e a exclusão de uma conta fictícia.
3. Conferir a tabela da migração 003, a chave composta e a função antiga da 014. Confirmar que `nq_ai` está livre e fora dos esquemas expostos. Aplicar isoladamente a migração `20261219024807_reserve_ai_use_once.sql` primeiro no ambiente de teste. Aguardar as duas RPCs aparecerem na API. Com uma conta de teste, validar reserva e devolução sem acionar o provedor. Verificar que `anon` e `authenticated` não executam as RPCs.
4. Antes de implantar as duas funções, publicar o cliente que diferencia os dois tipos de 429 e confere o dia da reserva. Versões antigas tratam qualquer 429 como limite definitivo. Após aprovar o ensaio, implantar as duas funções com o módulo compartilhado. Evitar tráfego durante a troca e aguardar as chamadas antigas terminarem. Verificar a recusa ao atingir o teto, a ausência de oferta para Premium e a contagem após erro simulado. Não é necessário mudar limites ou planos.
5. Para reverter, restaurar ambas as funções anteriores. A função antiga de incremento continua disponível. Preservar o histórico e os recibos, sem remover tabelas com chamadas em curso.
