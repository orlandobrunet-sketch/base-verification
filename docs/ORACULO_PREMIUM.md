# Acesso ao Oráculo e ao diagnóstico

As duas funções consultam o usuário autenticado e o perfil atual no servidor. Uma assinatura vencida ou estornada não continua válida por causa de um dado antigo na sessão. A lista de acesso exige e-mail confirmado. O cliente não define o plano.

## Limites por usuário e por dia UTC

| Recurso | Gratuito | Chave opcional do servidor | Faixa Premium |
| --- | ---: | --- | ---: |
| Oráculo | 5 | AI_MENTOR_PREMIUM_DAILY_LIMIT | 5 a 100 |
| Diagnóstico | 3 | AI_DIAGNOSIS_PREMIUM_DAILY_LIMIT | 3 a 100 |

O dia vira à meia-noite UTC. Ausência ou valor inválido mantém o limite básico, inclusive para administradores. A faixa é uma proteção operacional proposta. **Defina o benefício anunciado e o orçamento antes de ativar.** Ao atingir o teto de segurança, a resposta Premium traz `ai_safety_limit` e `Retry-After`. O cliente atual reserva a oferta de assinatura para o 429 de contas gratuitas. Falha técnica de acesso gera 503.

A consulta tem 25 segundos, incluindo autenticação, reserva e resposta do provedor. Falha do provedor, resposta vazia ou prazo expirado iniciam uma tentativa de devolver a consulta em até três segundos. Uma desconexão depois do envio não prova falha do provedor. A devolução só altera a contagem se não houver alteração concorrente. Em caso de concorrência ou indisponibilidade do banco, a devolução pode ficar pendente. A solução definitiva para esse caso exige uma reserva individual por consulta.

## Validação e reversão

Execute `deno test --allow-env --allow-read supabase/functions/_testes/` com dependências locais. As chamadas são simuladas. Antes de ativar, conferir o teto escolhido no aplicativo de testes, a resposta sem oferta de compra e os contadores de dois usuários. Publicar as duas funções com o módulo compartilhado. Para reverter, restaurar as duas funções anteriores e retirar apenas os limites opcionais incluídos nesta alteração. Não alterar os contadores históricos.
