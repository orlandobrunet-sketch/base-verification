# Acesso ao Oráculo e ao diagnóstico

As duas funções consultam o usuário autenticado e o perfil atual no servidor. Uma assinatura vencida ou estornada não continua válida por causa de um dado antigo na sessão. A lista de acesso exige e-mail confirmado. O cliente não define o plano.

## Limites por usuário e por dia UTC

| Recurso | Gratuito | Chave opcional do servidor | Faixa Premium |
| --- | ---: | --- | ---: |
| Oráculo | 5 | AI_MENTOR_PREMIUM_DAILY_LIMIT | 5 a 100 |
| Diagnóstico | 3 | AI_DIAGNOSIS_PREMIUM_DAILY_LIMIT | 3 a 100 |

O dia vira à meia-noite UTC. Ausência ou valor inválido mantém o limite básico, inclusive para administradores. A faixa é uma proteção operacional proposta. **Defina o benefício anunciado e o orçamento antes de ativar.** Ao atingir o teto de segurança, a resposta Premium traz `ai_safety_limit` e `Retry-After`. O cliente atual reserva a oferta de assinatura para o 429 de contas gratuitas. Falha técnica de acesso gera 503.

## Reserva por consulta

O servidor escolhe a conta, o recurso, o dia UTC e o teto. O banco confere o limite e registra a reserva na mesma transação. Um pedido recusado deixa o total intacto. O recibo é interno e identifica apenas uma consulta. A tabela privada não guarda conteúdo, e-mail ou chave.

A consulta tem 25 segundos, incluindo autenticação, reserva e resposta do provedor. Se o cliente sair antes do envio, o provedor falhar, a resposta vier vazia ou o prazo expirar, a função tenta devolver a consulta em até três segundos. A devolução consome o recibo na mesma transação que ajusta o contador. Duas tentativas sobre o mesmo recibo devolvem no máximo uma consulta, mesmo com outras respostas em andamento.

Uma desconexão depois do envio não prova falha do provedor. Se a comunicação com o banco falhar depois de uma gravação, o resultado pode ser incerto. Não repetir automaticamente a reserva nem apagar contadores. As falhas de devolução geram o registro `AI quota refund failed` sem dados pessoais. Na próxima reserva aceita do mesmo usuário e recurso, o banco descarta os recibos anteriores a ontem. A exclusão da conta remove seus recibos junto com o consumo.

## Ensaio e ativação

1. Executar `deno test --allow-env --allow-read --deny-net supabase/functions/_testes/` com dependências em cache. As chamadas à IA e à API de dados são simuladas.
2. Com as dependências de `tests/payments` instaladas, rodar `node --test --test-concurrency=1 tests/payments/*.test.cjs`. O teste com conexões independentes usa somente a instância local descartável do CI. Em homologação conferir as permissões de serviço, os contadores preexistentes de duas contas e a exclusão de uma conta fictícia.
3. Conferir a tabela da migração 003, a chave composta e a função antiga da 014. Confirmar que `nq_ai` está livre e fora dos esquemas expostos. Aplicar isoladamente a migração `20261219024807_reserve_ai_use_once.sql` primeiro no ambiente de teste. Aguardar as duas RPCs aparecerem na API. Com uma conta de teste, validar reserva e devolução sem acionar o provedor. Verificar que `anon` e `authenticated` não executam as RPCs.
4. Implantar as duas funções com o módulo compartilhado após aprovar o ensaio. Evitar tráfego durante a troca e aguardar as chamadas antigas terminarem. Verificar a recusa ao atingir o teto, a ausência de oferta para Premium e a contagem após erro simulado. Não é necessário mudar limites ou planos.
5. Para reverter, restaurar ambas as funções anteriores. A função antiga de incremento continua disponível. Preservar o histórico e os recibos, sem remover tabelas com chamadas em curso.
