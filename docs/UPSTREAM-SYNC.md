# Sincronização com o upstream

O FineCode é um fork de `earendil-works/pi` sincronizado por seleção. Não há merge: o histórico não tem ancestral comum com o upstream (`git merge-base` vazio). Cada correção é portada como commit próprio, com `git cherry-pick -x` ou port manual, e a mensagem mantém a referência ao hash upstream.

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

### Não portados (pendente de decisão)

17 commits do intervalo ficaram fora. Nenhum deles é correção de `mcp`, `ai` ou `coding-agent` de infraestrutura; são trilhas de produto (Radius, `chord`, `p2`, `p4`, `p4-mac`). Não há decisão registrada de portar ou não:

- `chord`: `602763087`, `2f5ff45cc`, `7aa7326ce`
- `p2`: `2eb1fa8fe`, `faf0a3faf`
- `p4`: `fee8e4750`, `6757e0452`, `fa6c9163b`, `e478dd4e5`, `77104b89a`, `7dff35b92`
- `p4-mac` (release macOS, Sparkle, testes de UI): `6cc29b2a7`, `a32abf343`, `96cbd9215`, `82edea440`
- Radius intro (`coding-agent`): `cc2a1db91`, `574ed1e87`

Se a decisão for portar alguma dessas, atualizar esta tabela.

## Diferenças conhecidas em relação ao upstream

- Os CHANGELOGs de `packages/mcp` e `packages/coding-agent` foram reescritos à mão no `[Unreleased]`, sem o texto original do upstream.
- `packages/coding-agent/schemas/settings.schema.json`: o port `b178f4d37` trouxe a propriedade `radiusIntroShown`, da intro do Radius (`cc2a1db91`, não portada). Ela foi removida com `npm run generate:schemas`, porque o código deste fork não tem essa setting.
- Os `catch {}` vazios do upstream foram substituídos por `catch (error)` com comentário e `void error`, por causa da regra de lint do repositório.
