# Pagamentos: testes sem produção

```powershell
Set-Location tests/payments
npm ci --ignore-scripts
npm test
```

Sem configuração, os testes executam as migrations listadas em `database.cjs`
no PGlite, um PostgreSQL descartável em memória. O teste integrado de cada
plano usa o código de criação de preferência, webhook e consulta de situação
com uma sessão fictícia e respostas locais do provedor. A assinatura de teste
passa pela verificação do webhook e a gravação usa a função SQL do projeto.

A CI usa PostgreSQL 17 em um serviço descartável e executa também os
cenários de concorrência com conexões independentes. Para reproduzir esse modo,
defina `NQ_PAYMENTS_DATABASE_URL` apontando exclusivamente para um PostgreSQL
local com banco chamado `nq_payments_test` e usuário com permissão para criar
roles. O runner recusa outros hosts e nomes de banco. **As tabelas de teste são
esvaziadas entre cenários.**

O esquema de teste contém somente as colunas necessárias às validações.
O PGlite usa uma conexão e pula os cenários de concorrência. Os testes
locais deixam em aberto o checkout externo e a entrega de notificações reais.

## Ativação em produção

O merge do site não executa migrations. Aplique as versões pendentes em ordem.
Veja o [roteiro de validação, ativação e reversão dos estornos](../../docs/design/NQ_PAGAMENTOS_1788.md).
