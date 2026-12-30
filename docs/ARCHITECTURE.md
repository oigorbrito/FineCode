# Arquitetura

**STATUS: PARCIAL — descreve o que foi observado no repositório; itens não confirmados estão marcados como pendentes.**

## Finalidade

Monorepo do FineCode, um agente de codificação em linha de comando. Ele é um repositório derivado do upstream `earendil-works/pi`, sincronizado seletivamente (não é um fork do GitHub): as correções são portadas commit a commit, não por merge (o histórico não tem ancestral comum com o upstream).

## Limite do sistema

Observado: o repositório contém os pacotes em `packages/` e aplicativos privados em `apps/` (por exemplo `apps/p2`, que não é publicado). Este documento descreve apenas `packages/`.

## Componentes

Ordem de build, conforme o script `build` do `package.json` da raiz:

| Pacote | Papel observado |
| --- | --- |
| `telemetry` | Contratos de telemetria e utilitários de esquema tipados |
| `schema` | Validação JSON Schema sem `eval` (rascunhos 2020-12 e 7) |
| `chord` | Runtime de objetos para apps entre processos (contratos, armazenamento, plugins, HTTP, workers) |
| `tui` | Biblioteca de interface de terminal com renderização diferencial (editor, input, markdown, autocomplete, `fd`) |
| `codemode` | Execução de JavaScript em sandbox, cuja única capacidade é chamar ferramentas injetadas |
| `mcp` | Cliente do Model Context Protocol (transporte stdio, OAuth) |
| `ai` | API unificada de LLMs com descoberta de modelos, retries e OAuth de callback |
| `durable` | Runtime de conversas, tarefas e documentos duráveis; hooks consultam o agente resolvido na fase via `HookApi.agent` |
| `agent` | Agente de uso geral com abstração de transporte e gerenciamento de estado |
| `coding-agent` | CLI de agente de codificação (`finecode`), ferramentas de leitura, edição e shell, exportação HTML |

## Interfaces externas

- Provedores de LLM (via `ai`): chamadas HTTP/SDK; autenticação por chave de API, variável de ambiente, `models.json` ou OAuth.
- Servidores MCP (via `mcp`): processos stdio ou HTTP.
- Servidor de callback OAuth local (via `ai` e `mcp`): HTTP em `127.0.0.1`, porta fixa ou aleatória.
- Processos externos: `fd` (busca de arquivos), shell (`bash`, Git Bash no Windows).

## Fluxo de dados

Pendente de confirmação: o fluxo completo de uma requisição do usuário até o provedor não foi mapeado neste documento.

## Limites de confiança relevantes para a segurança

Observado:
- Argumentos passados a `fd` e a processos no Windows: separados por `--` ou por variável de ambiente (sem concatenação em linha de comando).
- Processos `cmd.exe` (`.cmd` no Windows): tratados por `cross-spawn` 7.1.2 (GHSA-ghv9-86vm-4v8m).
- Chaves de API e tokens: não impressos por padrão; `auth print-*` as imprime sob comando explícito.
- Exportação HTML: o template usa `innerHTML` com conteúdo gerado por `escapeHtml`. A cobertura completa do escape não foi auditada; o pi-lens reporta o padrão como bloqueio (ver Registro de decisões).

Pendente: modelo de ameaça completo.

## Invariantes

- A documentação não deve afirmar a existência de componentes ou controles que não existem.
- Alterações que modifiquem interfaces, limites de confiança, comportamento de build/release ou topologia de dependências devem atualizar este documento.
- Dependências de segurança são fixadas em versões exatas nos `package.json` dos pacotes que as usam (`cross-spawn`, `minimatch`).

## Registro de decisões

- **Sincronização com o upstream por seleção:** correções são portadas por commit, com referência ao hash upstream na mensagem. Merge do histórico completo foi descartado (sem ancestral comum). Registro dos portes e das decisões em `docs/UPSTREAM-SYNC.md`.
- **`innerHTML` no exportador HTML:** mantido por enquanto. O bloqueio do pi-lens (`no-inner-html-js`) foi aceito como risco conhecido até que se decida migrar o exportador para construção de DOM. Essa decisão é reversível e deve ser revista antes de qualquer exportação de sessões não confiáveis.
- **Correções do Windows:** `format-resume-command` e dois testes de timeout do bash falham só no Windows (caminhos e comportamento do shell); passam no Linux.
- **Shebang do Bun (`152dcc78f`):** não portado; depende da decisão de manter o fluxo de `update` do FineCode.

## Integração experimental FineCode + Nomos

A integração experimental e opt-in em [integrations/nomos](../integrations/nomos/README.md) conecta eventos de ferramentas do FineCode a um processo Nomos externo via JSON/stdin. O núcleo do Pi não é modificado. O executável é configurado por caminho absoluto; permissões do sistema operacional, integridade do binário, concorrência e configuração da plataforma permanecem limites de confiança distintos. A integração não constitui sandbox ou alegação de maturidade. A execução e verificação dos controles dependem das evidências de CI descritas no documento de integração.

A sessão experimental Nomos encaminha orientação ao prompt do modelo e feedback pós-ferramenta ao resultado da ferramenta. São informações consultivas, não autorização ou isolamento. A [investigação Arena](../integrations/nomos/arena-evidence.md) distingue paridade local e reprodução externa.
