# Conciliação de recibos do Mercado Pago

O script `scripts/reconcile-mp-payments.mjs` compara os pagamentos alterados no período com os registros de `processed_payments`. Só envia requisições GET. Ele não altera perfis, não executa a RPC e não solicita estornos. A execução é manual, sem agendamento ou envio de alertas a terceiros.

## Como testar sem acesso externo

Com Node 22.22.3, execute na raiz do repositório. Os testes simulam os dois serviços em memória e dispensam credenciais.

```powershell
node --test tests/payments/reconcile.test.cjs
```

## Como consultar um ambiente autorizado

1. Confira se a conta do Mercado Pago e o projeto Supabase correspondem ao mesmo ambiente. A rotina considera a conta de recebimento dedicada ao NefroQuest. Outras vendas podem aparecer como referências inválidas.
2. Use um ambiente restrito com `MP_ACCESS_TOKEN`, `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` fornecidos pelo gerenciador de segredos. A chave de serviço tem privilégios de escrita, embora esta rotina só faça leituras. Mantenha as chaves fora do navegador, do repositório, das linhas de comando e dos registros de execução.
3. Escolha os limites UTC no formato ISO de milissegundos. Este exemplo cobre 24 horas e deixa dez minutos para as notificações recentes chegarem.

```powershell
$fim = [DateTime]::UtcNow.AddMinutes(-10)
$inicio = $fim.AddDays(-1)
$formato = "yyyy-MM-ddTHH:mm:ss.fffZ"
node scripts/reconcile-mp-payments.mjs $inicio.ToString($formato) $fim.ToString($formato)
```

A busca considera a última atualização, inclusive de compras anteriores ao intervalo. Consulte janelas com alguma sobreposição para cobrir atrasos e mudanças durante a paginação. O script limita a consulta aos últimos 365 dias e a 10 mil resultados. Veja a [busca de pagamentos](https://www.mercadopago.com.br/developers/pt/reference/online-payments/checkout-pro-preferences/search-payments/get) e os [filtros e a paginação do Mercado Pago](https://www.mercadopago.com.br/developers/pt/docs/subscriptions/additional-content/payment-management).

## Interpretação

| Código de saída | Resultado | Ação |
|---|---|---|
| 0 | Busca concluída sem divergências | Confira se o período e o total de vendas correspondem ao esperado. |
| 1 | Consulta incompleta | Verifique o ambiente e a disponibilidade. Repita em intervalos menores se houver duplicatas, mudança no total ou paginação incompleta. |
| 2 | Há divergências | Verifique os casos no painel e no histórico antes de qualquer providência manual. |

A saída contém o período, o total da busca, a quantidade comparada e os alertas. `paymentRef` contém os 16 primeiros dígitos hexadecimais do SHA-256 do número do pagamento em texto. É a mesma referência do alerta `mp_webhook_profile_missing`. Trate-a como informação restrita. O script não grava arquivos e não imprime números de pagamento, contas, e-mails, nomes, valores ou respostas dos provedores.

Para comparar com um pagamento localizado no painel, gere a mesma referência em PowerShell 7.2 ou superior. Cole apenas os dígitos do pagamento quando solicitado.

```powershell
$numero = Read-Host 'Número do pagamento' -MaskInput
$sha = [System.Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($numero.Trim()))
[Convert]::ToHexString($sha).Substring(0,16).ToLowerInvariant()
Remove-Variable numero, sha
```

- `approval_missing` indica uma aprovação sem recibo. Confira também se houve exclusão da conta ou falha de consulta no webhook (`mp_webhook_lookup_failed`). Um histórico anterior à tabela pode exigir análise manual.
- `reversal_missing` indica um estorno ou uma contestação sem o marcador `:estorno`. O marcador pode existir antes do recibo original.
- `approval_after_reversal` indica que o provedor mostra uma aprovação e o banco já tem o marcador de estorno. Não reative o acesso automaticamente.
- `owner_mismatch`, `plan_mismatch` e `invalid_reference` exigem conferir a associação ao titular e ao plano no ambiente autorizado.

A comparação parte das aprovações, estornos e contestações retornados pelo provedor. Ela não enumera recibos fora da busca, nem verifica se o acesso atual está ativo. A ausência de um recibo não comprova, por si só, que o usuário precisa de uma concessão.
