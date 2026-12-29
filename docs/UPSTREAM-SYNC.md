# Sincronização com o upstream

O FineCode é um repositório derivado de `earendil-works/pi`, criado a partir de uma cópia do código. Não é um fork do GitHub: o histórico começa no commit `cecf7b7234` e não tem ancestral comum com o upstream (`git merge-base` vazio). Por isso a sincronização é por seleção, sem merge. Cada correção é portada como commit próprio, com `git cherry-pick -x` ou port manual, e a mensagem mantém a referência ao hash upstream.

Este documento registra o que foi portado e o que foi deliberadamente deixado de fora. Ele é o rastro de decisão; o `upstream-import-manifest.json` é gerado pelo workflow de import e não deve ser editado à mão.

## Procedimento

1. `git fetch upstream` e listar os commits novos desde o último ponto registrado abaixo.
2. Classificar cada commit: correção aplicável, feature de outra trilha de produto, ou teste/infra dependente de outra trilha.
3. Portar as correções uma a uma com `git cherry-pick -x <hash>`. Em conflito, resolver mantendo o comportamento do FineCode e registrar a diferença na mensagem do commit.
4. Registrar aqui o intervalo sincronizado e os itens não portados com o motivo.
5. Rodar `npm test` (ou os pacotes tocados) e `python scripts/harness.py` antes de publicar.

## Último ponto sincronizado

Intervalo: `2d39829e4..602763087` (`upstream/main`, até `602763087`).

### Portados

| Commit local | Upstream | Descrição |
|---|---|---|
| `37d704c60` | `06034b155` | mcp: matar árvores de servidores stdio no Windows ao sair sem `close` (#12980) |
| `ef62d437b` | `11fa0516c` | mcp: `StdioTransport.close()` encerra no prazo quando pipes continuam abertos (#12979) |
| `e3b314baf` | — | mcp: nomear os erros ignorados no exit hook e nos testes (ajuste local, sem equivalente upstream) |
| `14913fb64` | `4c09e24e7` | coding-agent: aguardar o lock de refresh antes do teste de login cancelado |
| `42fea68f8` | `0483b4a8b` | ai: remover kimi-k3 do Copilot nos testes de catálogo |
| `f9d9661ea` | `b178f4d37` | ai, coding-agent: corrigir CI após mudanças de catálogo e settings |
| `4147ec3b9` | — | docs: entradas de CHANGELOG das correções portadas (redação adaptada) |

### Não portados (decisão: fora do escopo)

17 commits do intervalo não entram no sync. Motivo: o FineCode não inclui os apps nem a intro do Radius que essas mudanças servem.

- `apps/p2`, `apps/p4`, `apps/p4-mac` não existem neste repo. Os commits de app são fora de escopo: `2eb1fa8fe`, `faf0a3faf`, `fee8e4750`, `6757e0452`, `fa6c9163b`, `e478dd4e5`, `77104b89a`, `7dff35b92`, `6cc29b2a7`, `a32abf343`, `96cbd9215`, `82edea440`.
- `packages/chord` é usado pelo `durable`, mas os 3 commits de `chord` ajustam páginas lazy e o build dos apps: `602763087`, `2f5ff45cc`, `7aa7326ce`.
- Intro do Radius (`coding-agent`), contra a identidade FineCode: `cc2a1db91`, `574ed1e87`.

Reverter a decisão só se o FineCode passar a incluir algum desses apps ou se o `durable` precisar de um desses commits de `chord`. Nesse caso, atualizar esta tabela.

## Sincronização: `eff58c21f..d182494cb8` (branch `sync/upstream-on-refactor`)

Triagem dos 1750 commits sem merge desse intervalo. Os commits de `apps/p4`, `apps/p4-mac`, `apps/p2` e dos workflows `pi-roam*` ficam fora, porque os apps não existem aqui. O que sobra foi classificado abaixo.

### Portados

| Commit local | Upstream | Descrição |
|---|---|---|
| `4f4e536d63` | `6744d7d57f` | test(ai): caso BYOK do Cloudflare AI Gateway usa modelo do catálogo, não `claude-sonnet-4-5` |
| `24577fb6ed` | `55477557bc` | ai: remover correções de catálogo para modelos que o upstream não lista mais. Os dados gerados deste fork divergem; ver caveat acima |
| `8c7067dd36` | `ebc716c24d` | coding-agent: teste do auth-storage isolado; truncamento do bash checa linha 4001. O marcador de isolamento é inerte, porque o fork não usa `vitest.isolated` |
| `bde165afbb` | `18a1212c1d` | codemode: saída limpa do Bun nos testes de worker |
| `28519e5225` | `68caa28ecf` | coding-agent: `Ctrl+G` em fullscreen mostra a transcrição completa. Entrada de CHANGELOG em `[Unreleased]`, não na seção 1.10.0 (que o fork não tem) |
| `7f187b229e` | `e8cc12fd14` (parcial) | deps: minimatch 11.0.13, ws 8.23.2, `@cloudflare/vitest-plugin` 1.11.3 e `allowScripts` na raiz. Sem `apps/p2`, `apps/p4` e sem o bump do miniflare (o chord do fork não depende dele). Lock regenerado: remove `wrangler`, como o upstream |
| `087000f0fb` | `4286007799` | ai, coding-agent: testes com `z-ai/glm-4.6v` no lugar de `glm-4.5v`, e retry de porta no teste de MCP OAuth. Só testes |
| `c3875bf7c8` | `c97567e53d` (parcial) | agent, coding-agent: mensagem para tool só de script no codemode (`directCallError`, `missingToolError`). `reachesTools` mantém `getScriptReach` do fork |

### Não portados

- `6def70462c` (`npm run check` cobre p4; TypeScript 7.1.1-rc): fora de escopo.
- `b5e9aa67f9` (modelo Clef 2 no Workers AI): feature de catálogo; conflita em `catalog/define.ts`.
- `9f0e964165` e `c807bc50a0` (isolamento de testes): dependem de `scripts/test-suite.sh` e de `vitest.config.ts` removidos neste fork.
- `868dd4209d` e `1b06f48a58` (Node 26.15.1 e CVE-2026-143945): o CI deste fork é `verify.yml`, sem pin de Node. Os arquivos que esses commits alteram são de `p4`.
- Parte `durable` de `c97567e53d`: **portada parcialmente no candidato da #515.** O pacote `@earendil-works/pi-durable` é público e o browser smoke compila seus fontes. A base atual já contém `ToolTask` e o hook `afterTool`; foi portado o hint para chamadas diretas de ferramentas disponíveis só em scripts, com a API aditiva `HookApi.agent` (o runtime já a implementava). Cinco testes cobrem a chamada elegível e preservam o comportamento de ferramentas desconhecidas, ferramentas não oferecidas junto com codemode, ferramentas instaladas durante a requisição e chamadas aninhadas. `CodemodeDeadlineTask` e seu comportamento de timeout não foram portados: não são necessários para o hint. Testes upstream de namespace pendente continuam fora, pois `registerPendingNamespace` não existe nesta base.
- 11 commits de `d182494cb8..23136d7627`: todos de `apps/p4`, `apps/p4-mac` e workflows `pi-roam*`. Nenhum toca `packages/` ou `scripts/`.

### Pendências abertas

- **Engines do Node (fechada):** `engines.node` passou a `>=22.19.0 <25 || >=26.15.1` em 12 manifests, com o `package-lock.json` e o `install-lock` regenerados. Fontes oficiais, consultadas em 2026-12-20: `nodejs.org/en/blog/vulnerability/december-2026-json-parse-vulnerability` (CVE-2026-143945: Node 26 até 26.15.0 afetado, corrigido em 26.15.1; Node 22 e 24 não afetados) e o calendário `nodejs/Release/schedule.json` (Node 25 fora de suporte desde 2026-06-01). O CVE é verificado pela fonte oficial, mas não testado localmente.
- **Testes E2E de provedores reais** (`stream.test.ts`, `image-tool-result.test.ts`): não foram reexecutados nesta comparação. Dependem de chaves e de rede; sem credenciais, não há evidência local suficiente para PASS.
- **Typecheck atual (base `ebfad882` vs candidato local com port, Node 22.19.0):** o mesmo `tsc --noEmit`, após o build de raiz, dá 100 erros na base e 97 no candidato; nenhum em `packages/durable`. A descrição da PR citava 94, número não reproduzido. Os arquivos alterados passam no Biome direcionado; o Biome global não foi reexecutado nesta comparação. Os números antigos de `coding-agent` (52 falhas e 3335/3332 passes) foram medidos contra `e43fa21c10` e não são uma comparação atual.
- **Testes de `durable`:** o mesmo `vitest --run` sob Node 22.19.0 deu 21 falhas, 2010 passes e 6 skips na base (107 arquivos), e 23 falhas, 2013 passes e 6 skips no candidato (108 arquivos). As duas falhas adicionais do candidato foram `harness-view-run` (“watcher memory”, condição não atingida) e `sqlite-commit` (seed 3, 32,5 s acima do timeout de 30 s). A spec de watcher passou isolada com `--maxWorkers=1` tanto na base quanto no candidato; o seed 3 passou no run serial dirigido do candidato junto da spec de view, e não falhou no run completo da base. Assim, a diferença observada é compatível com pressão/instabilidade do run completo e não foi reproduzida como regressão do port. Vários timeouts também ocorreram em ambas as versões, inclusive `streams a tool-call partial`. O novo `codemode-script-only-hint.test.ts` passa 5/5 isolado; `codemode.test.ts` passa 45/45 isolado. O run completo ainda não é PASS; a primeira etapa de Vitest falhou, portanto a segunda execução com retenção, store e workers não foi alcançada.

## Diferenças conhecidas em relação ao upstream

- Os CHANGELOGs de `packages/mcp` e `packages/coding-agent` foram reescritos à mão no `[Unreleased]`, sem o texto original do upstream.
- `packages/coding-agent/schemas/settings.schema.json`: o port `b178f4d37` trouxe a propriedade `radiusIntroShown`, da intro do Radius (`cc2a1db91`, não portada). Ela foi removida com `npm run generate:schemas`, porque o código deste fork não tem essa setting.
- Os `catch {}` vazios do upstream foram substituídos por `catch (error)` com comentário e `void error`, por causa da regra de lint do repositório.
