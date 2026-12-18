# Pagamentos em ambiente descartável

Na raiz do repositório, use o Node 22.22.3 da CI e execute em PowerShell

```powershell
Set-Location tests/payments
$env:NQ_PAYMENTS_DATABASE_URL = $null
npm ci --ignore-scripts
npm test
```

O PGlite executa o SQL em memória. O teste chama o código de `mp-webhook` com
Deno simulado e respostas locais do Mercado Pago. O teste dispensa credenciais,
compras e estornos reais. O esquema reduzido cobre a transação de acesso Premium.

A CI usa PostgreSQL 17 com conexões independentes. Ela também executa seis
testes que o PGlite ignora, cinco de pagamento e um de sincronização. Para
reproduzir essa execução, defina `NQ_PAYMENTS_DATABASE_URL` em uma instância
descartável em `localhost` ou `127.0.0.1`, banco `nq_payments_test`, com permissão
para criar papéis e bancos temporários. **A suíte esvazia tabelas entre cenários.**

## Estorno e acesso

- A passagem do mensal para o vitalício conserva o vencimento mensal exato.
  O relógio continua correndo. O estorno do último vitalício só restaura o
  saldo ainda válido e desconta as mensalidades já estornadas.
- Cada mensal que amplia o prazo acrescenta 32 dias. Uma compra mensal feita
  sob acesso vitalício não cria um prazo futuro.
- O estorno refaz a sequência de concessões do período vigente. Se o cliente
  renovou 20 dias após a primeira compra, a devolução da primeira mantém os
  32 dias da renovação contados da data em que ela ocorreu.
- O prazo acima do total dos comprovantes é tratado como extensão manual do
  recibo ativo ao detectar o acréscimo. A extensão não reinicia no estorno.
  Uma alteração retroativa que não esteja no histórico exige conferência.
- O teste integrado percorre criação da preferência, notificação assinada,
  consulta do recibo e devolução com as três funções e serviços simulados.
- Após o vencimento começa outro período. Um estorno antigo não o encurta.
  Aprovações e estornos repetidos não somam nem subtraem dias novamente.
- Um perfil sem recibo pode ter uma referência numérica antiga ou um benefício
  administrativo. A primeira compra que substitui o acesso guarda a referência
  anterior sem criar um recibo fictício. Uma referência inativa não concede acesso.

## Implantação

O merge não aplica alterações no banco. Confira a sequência de migrações em
`supabase/migrations`, mantendo os pré-requisitos do projeto

1. `020_atomic_mp_payment.sql`
2. `20261110220241_reconcile_mp_refund_without_profile.sql`
3. `20261217192610_preserve_monthly_after_lifetime_refund.sql`

Se as duas primeiras já estão aplicadas, execute somente a terceira. Ela mantém
a assinatura de `process_mp_payment` e o acesso exclusivo de `service_role`
entre os papéis da aplicação. O webhook que já usa a função continua compatível.

A migração associa recibos antigos ao perfil que indica o mesmo pagamento,
titular e plano. Ela também verifica se o prazo mensal pode conter saldo de
outra origem. Um recibo sem estorno e sem vínculo seguro interrompe
a transação com `Reconcile ungrouped Mercado Pago receipts before migrating`.
Nesse caso, reconcilie o histórico antes de tentar novamente. A implantação
não recalcula prazos antigos, não altera perfis nem solicita estornos.
