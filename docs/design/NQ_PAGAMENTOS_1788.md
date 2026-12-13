# Validação de pagamentos e estornos · 17.88

**Escopo de 12/12/2026.** A correção foi preparada e testada em banco descartável.
Não houve acesso a contas de clientes, cobrança, devolução financeira nem alteração do banco de produção.

## O problema e a regra preservada

Na versão anterior da função SQL, estornar o último vitalício podia retirar também um mensal em vigor.
O estorno de um mensal antigo podia consumir dias de uma compra posterior a um intervalo sem acesso.
Os testes reproduziram os dois problemas e a perda de parte de uma renovação antecipada.

A nova versão de `process_mp_payment` registra a devolução uma vez e recompõe o benefício da mesma pessoa.
Um vitalício válido tem prioridade. Os pagamentos mensais ainda válidos são considerados em ordem de registro.
Cada um concede 32 dias a partir do maior valor entre a sua data de registro e o vencimento acumulado.
Uma devolução não reinicia o prazo. O preço, a assinatura da função, o controle de acesso e a regra de confirmação pelo servidor foram preservados.

Em `processed_payments`, `grant_order` registra a sequência de concessão por conta sob bloqueio do perfil. Um índice único impede repetir uma posição. As linhas antigas mantêm a ordem por data e, em caso de empate, pelo identificador. Para as novas, vale a ordem real de concessão, mesmo que as transações tenham começado na ordem inversa.

- A primeira compra após uma desativação abre um período independente, marcado em `starts_new_period`. Um estorno não volta a conceder os planos desativados.
- `prior_payment_id` guarda a referência anterior, mesmo que o plano vitalício tenha sido desativado ou o plano antigo não esteja identificado. Assim, uma aprovação repetida não reativa o benefício depois de uma nova compra. Apenas `prior_monthly_expires_at` pode carregar o saldo de um mensal ainda vigente sem histórico.
- Se o pagamento consta no histórico, a função calcula o vencimento antes e depois da devolução considerando os intervalos sem acesso. Quando o perfil mensal ativo tem prazo maior que o explicado pelas compras, a diferença positiva fica em `monthly_extension` no registro da mensalidade. Assim o estorno preserva a extensão e não volta a iniciar seu prazo.

A migração não altera os perfis existentes nem recria dados ausentes. A função não consegue distinguir uma extensão manual de um vencimento excessivo registrado por engano. Verificar divergências históricas na homologação.
Se um estorno antigo já foi processado incorretamente, sua repetição continuará sem efeito. A conciliação histórica exige conferir os registros e o extrato do provedor antes de qualquer ajuste individual.

## Evidência local

- Executar [os testes de pagamentos](../../tests/payments/README.md). No banco embarcado passaram 66 testes do diretório, incluindo testes de perfil e sincronização. Cinco testes de conexões independentes ficam para a CI em PostgreSQL 17.
- A bateria reproduz desativação de vitalício seguida de nova compra, saldo mensal herdado, aprovações com horário idêntico e notificação antiga após renovação. Também cobre mensalidades separadas por 116 dias com devoluções nas duas ordens, com e sem extensão manual de 14 dias.
- O teste integrado cria uma preferência, entrega eventos assinados localmente, chama a função SQL e consulta o recibo. Cobre os dois planos, pendência, aprovação repetida, estorno, contestação e aprovação tardia. Também cobre rejeição e cancelamento sem concessão.
- Os 36 cenários do [retorno do pagamento](../../tests/specs/227-payment-return.spec.ts) passaram com respostas simuladas no Chromium para computador e celular. A interface e os serviços foram testados em etapas independentes.

## Validação ainda necessária no ambiente de teste do provedor

1. Usar projeto de homologação, credenciais de teste verificadas, comprador e vendedor de teste distintos. Confirmar o destino de retorno, a URL do webhook e a assinatura da aplicação de teste. Não copiar segredos para o relatório.
2. Com conta sem Premium, abrir o plano mensal. Cancelar e conferir que não houve concessão. Repetir para o vitalício. Verificar também falha e retorno pendente.
3. Aprovar cada plano separadamente. Conferir um registro de compra para a conta correta, o retorno confirmado, o acesso após novo login e uma única conversão. Reenviar o evento de teste. Conferir que a validade e a conversão permaneceram iguais.
4. Estornar integralmente cada pagamento de teste. Conferir o marcador de estorno, o recibo revertido e a retirada somente do acesso devolvido. Repetir o evento. Não simular o estorno alterando o perfil à mão.
5. Aprovar mensal, anotar o vencimento, aprovar vitalício na mesma conta e devolver apenas o vitalício. O mensal deve conservar exatamente o vencimento anotado. Conferir outra conta e o retorno no segundo aparelho.

O teste local não demonstrou entrega externa, processamento de estorno parcial ou atribuição no GA4. Não foi identificada uma configuração explícita de teste do provedor nesta sessão.

## Implantação e reversão

1. Conferir o resultado do trabalho de PostgreSQL da CI e o histórico de migrações do destino. Verificar que a tabela de pagamentos está protegida por RLS e que a função anterior corresponde à [reconciliação de novembro](../../supabase/migrations/20261110220241_reconcile_mp_refund_without_profile.sql). Guardar a definição e as permissões vigentes para eventual reversão.
2. Aplicar a [nova migração](../../supabase/migrations/20261212135633_reconcile_mp_remaining_grants.sql) na homologação antes dos ensaios acima. Verificar que só o papel de serviço pode executar a função entre `anon`, `authenticated` e `service_role`.
3. Para ativar em produção, aplicar a migração separadamente em uma janela de baixo tráfego. A criação do índice e a alteração da tabela podem aguardar ou bloquear gravações. O contrato atual não exige republicar o webhook.
4. Se a migração falhar antes do commit, desfazer a transação. Se houver regressão após o commit, restaurar a função anterior e suas permissões em uma nova migração. Manter colunas, índice e registros. Conferir os eventos do intervalo afetado antes de corrigir perfis. Restaurar o código não desfaz eventos financeiros.

Referências técnicas para revisão do banco — [funções e permissões no Supabase](https://supabase.com/docs/guides/database/functions) e [tempos de transação no PostgreSQL](https://www.postgresql.org/docs/current/functions-datetime.html).
