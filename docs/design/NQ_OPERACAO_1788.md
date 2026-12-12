# Operação da 17.88

## Cadastro e recuperação

A sessão retornada pelo Supabase determina a próxima tela. Com sessão, a pessoa entra no Átrio. Se a resposta tiver usuário e nenhuma sessão, o Portal orienta a confirmar o e-mail. Um erro de confirmação pendente no login também permite reenvio. Link vencido leva de volta ao formulário e mantém o destino da navegação.

Em 12/12/2026, a configuração pública indicava ativação automática. A consulta agregada às últimas 24 horas dos registros de autenticação não demonstrou entrega. O painel de SMTP exigia login. O PR mantém a configuração existente. Os testes 229 e 234 não enviam e-mails. A suíte 234 usa o SDK distribuído com o jogo e simula as respostas HTTP.

### Validação antes de exigir confirmação

1. Conferir o [serviço de envio do projeto](https://supabase.com/dashboard/project/wviutasgroltjuyxpevc/auth/smtp), o remetente, o domínio e as URLs de retorno. Usar as orientações de [SMTP do Supabase](https://supabase.com/docs/guides/auth/auth-smtp).
2. Em homologação equivalente, criar uma conta descartável com caixa externa à equipe. Medir chegada e verificar o destino do link. Conferir rejeição do login sem confirmação, reenvio e abertura do link mais recente. Testar também senha esquecida, link usado ou vencido e conta já existente.
3. Em produção, só exigir confirmação depois de demonstrar a entrega e definir quem acompanha as falhas. Conferir uma conta externa controlada, em janela privada, sem copiar tokens para registros ou relatórios.
4. Se houver falha de entrega, restaurar a configuração anterior e atender separadamente as contas pendentes. Evitar cadastros duplicados. A troca de configuração, sozinha, não demonstra que as contas anteriores conseguem entrar.

## Monitoramento e política de scripts

O teste 332 força uma política de conteúdo na resposta HTTP de duas páginas servidas em origem isolada. Ele carrega o código local e simula os serviços de terceiros. Confere início da Jornada, resposta a uma questão técnica, configuração do GA4, versão do Sentry, remoção do IP no evento de jogo e captura de erro local. A suíte 227 verifica quando a conversão pode entrar na fila do GA4. A recepção em painéis externos continua em aberto.

1. Após preparar a versão, gerar as duas políticas candidatas com `node tests/helpers/entry-policy.cjs`. Comparar os scripts com o diff aprovado. Os hashes dependem do HTML final de cada rota. Nunca reutilizá-los depois de mudar uma versão ou um trecho embutido.
2. Na prévia com controle dos cabeçalhos HTTP, testar primeiro em [modo de observação](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Security-Policy-Report-Only). Usar o console do navegador. Para centralizar relatórios, configurar antes um destino de coleta aprovado que descarte parâmetros pessoais das URLs. Os testes automatizados já usam a política em modo obrigatório, somente no navegador isolado.
3. Validar navegação direta, retorno de OAuth, desafios reais do Turnstile, recuperação, sessão como visitante, Jornada, biblioteca, retorno do pagamento de teste e atualização do aplicativo instalado. Verificar carregamento do Sentry e eventos do GA4 no ambiente apropriado, inclusive uma única conversão para o retorno repetido. Não enviar eventos sintéticos a produção.
4. Resolver cada bloqueio legítimo e repetir com a política obrigatória em homologação. Validar também WebKit e Chromium, com e sem cache. Só então aplicar por rota no servidor efetivo e conferir a resposta pública. O teste cobre scripts, atributos de evento, base, objetos, formulários, quadros e workers. Outros recursos e demais rotas precisam de inventário próprio. As regras da Vercel são independentes da entrega via Pages.

## Retorno a uma versão estável

Se um erro impedir login, retomada ou leitura offline, suspender a expansão. Registrar versão, navegador e reprodução com dados de teste. Preparar a reversão em uma branch a partir da versão vigente. Restaurar os arquivos afetados com um número de cache **novo**, atualizar os identificadores pelo gerador de release e rodar as verificações de cache. Revisar e publicar pelo fluxo da aplicação. Confirmar um perfil atualizado e um perfil novo, incluindo abertura sem rede. Não limpar o armazenamento ou substituir o progresso como parte da recuperação.

Esta reversão trata do aplicativo. Qualquer mudança de serviço de e-mail ou de banco tem plano e autorização próprios. A versão 17.88 do aplicativo funciona com a função atual de pagamentos.
