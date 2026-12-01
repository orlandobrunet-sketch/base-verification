# Meus Troféus e Membros Honorários

## Vitrine

Em Conquistas → Meus Troféus, o jogador escolhe quais selos e conquistas já obtidos quer exibir. A seleção fica neste aparelho, separada por conta, visita anônima e piloto. Ganhar um novo troféu o coloca na vitrine por padrão. Escolher ou ocultar um troféu não altera aquisição, progresso, vitória ou pontuação.

## Reconhecimento público

Classificação no Átrio e Ranking no Painel consultam a mesma lista de até 50 conclusões verificadas, começando pelas mais recentes. A lista começa vazia. A migration `20261201123000_hardcore_honor_roll.sql` cria o registro com uma linha por conta e uma referência de evidência única.

O registro é feito por um operador autorizado após verificar a identidade da conta e a jornada Hardcore inteira, incluindo a vitória final. Um fluxo compatível com o jogo atual é a verificação acompanhada do início ao encerramento, com referência interna ao registro da sessão. A conquista, o recorde local e o progresso sincronizado pelo navegador não constituem essa verificação. Use apenas o nome de exibição que a pessoa autorizou divulgar. Preencha `publish_consent_at` só após o consentimento. A remoção do consentimento esconde a ficha. Excluir a conta elimina a ficha.

Só o papel de serviço pode administrar o registro pela API. O ranking recebe nome de exibição e data da conclusão. Identificador de conta, evidência e consentimento ficam privados. Aplique a migration antes de apresentar a lista em produção. No ambiente de teste, valide a leitura com o papel anônimo, a ausência de acesso aos campos privados e a recusa de mutações com papel de jogador. [Regras de acesso da Data API do Supabase](https://supabase.com/docs/guides/api/securing-your-api)

## Benefício vitalício

O reconhecimento no Ranking é independente do Premium. O navegador atual decide o sorteio, o resultado das respostas e o desfecho da batalha. Para uma concessão automática futura, o servidor precisa iniciar a tentativa autenticada, validar a sequência e o desfecho durante o jogo e emitir uma concessão única atrelada àquela conta. Uma política de concessão por verificação acompanhada é outra possibilidade. Ambas exigem decisão sobre ativação e termos, inclusive quem pode participar. Hoje, o limite gratuito para conta autenticada pode impedir chegar à vitória.
