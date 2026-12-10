# Revisão de pull requests do Pi upstream

Ferramenta local e somente leitura para revisar o repositório upstream do Pi, `earendil-works/pi`. Ela nunca grava no GitHub: as requisições usam a API REST com o método `GET` explícito.

1. **Sincronização.** Mantém uma cópia local das issues e dos pull requests upstream em `data/corpus.json`. A sincronização inicial cobre os últimos 120 dias; depois, ocorre a cada 20 minutos e usa o cursor `since` salvo. Cada sincronização também atualiza todos os PRs abertos, para que PRs de longa duração continuem visíveis. PRs encontrados pelos dois endpoints (issues e pull requests) são deduplicados pelo número. PRs fechados ou mesclados são buscados quando atualizados dentro da janela de sincronização. Eventos paginados da timeline são lidos para PRs novos ou atualizados, e a lista paginada de commits é atualizada quando um PR é visto pela primeira vez ou seu head muda.
2. **Revisão.** A interface lista os PRs upstream. Cada cartão mostra estado, branches, commits e alterações observadas. Você pode registrar uma decisão local (`Não revisado`, `Portar como está`, `Adaptar antes de portar` ou `Não portar`) e uma nota privada. São apenas marcadores de revisão: nenhum código é portado, mesclado ou integrado automaticamente.

O histórico de PRs deduplica eventos paginados da timeline do GitHub e detalhes de commits, inclusive mudanças de ciclo de vida ocorridas entre sincronizações. Só são importados eventos posteriores ao cursor compartilhado (120 dias na primeira execução); o histórico já armazenado não é apagado. Para notificações no GitHub, use as configurações de Watch de `earendil-works/pi`.

Todo o estado fica em `data/` (ignorado pelo Git):

- `corpus.json`: cópias locais de issues e PRs, atividade e commits observados, e decisões e histórico de revisão dos PRs
- `token`: o token de acesso da interface

Um arquivo `triage.sqlite` deixado pelo antigo agente de triagem de issues não é mais lido e pode ser apagado.

Reiniciar o servidor preserva decisões locais e cursores de sincronização.

## Arquivos

- `main.ts`: laço de sincronização e servidor HTTP.
- `github.ts`: cópia local, acesso somente leitura à API do GitHub e atividade de PRs.
- `ui.html`: interface local de revisão.
- `source-hooks.mjs`, `register.mjs`: executam pacotes do workspace a partir do código-fonte, sem build.

## Execução

```bash
./scripts/issues/run.sh   # http://127.0.0.1:7788
```

Abra uma vez `http://127.0.0.1:7788/?t=<token>`, usando o token de `scripts/issues/data/token`. O servidor define um cookie e as visitas seguintes não precisam do token na URL.

| Variável | Padrão | Descrição |
|---|---|---|
| `TRIAGE_CORPUS_DAYS` | `120` | Histórico inicial de issues; PRs abertos são listados independentemente da idade |
| `TRIAGE_SYNC_MINUTES` | `20` | Intervalo de sincronização |
| `TRIAGE_PORT` | `7788` | Porta local |
| `TRIAGE_SOCKET` | — | Usa este socket Unix em vez da porta, por exemplo, com um proxy reverso |
| `TRIAGE_DATA` | `scripts/issues/data` | Diretório de estado |

As variáveis mantêm o prefixo `TRIAGE_` para que configurações existentes continuem funcionando.
