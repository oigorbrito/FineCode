# FineCode: pesquisa de roteamento com Pi original

## Escopo

Este é o ponto de referência para a pesquisa do **Pi original**: configuração, seleção de modelo e esforço, mecanismos nativos e exemplos oficiais. A hipótese é que um único harness, sem gateway extra ou fork, possa manter a qualidade com menor custo total e menos manutenção. A integração **Pi → NVIDIA Switchyard Stage → modelo econômico/forte** pertence ao **SWH**; pode servir como referência externa, mas não é uma dependência nem um braço já medido no FineCode.

## O que foi verificado

| Verificação no Pi 1.10.0 | Resultado |
| --- | ---: |
| `test/jev-router-example.test.ts` — política oficial de exemplo | 2/2 |
| `test/virtual-models.test.ts` — registro, despacho e seleção virtual | 17/17 |
| `test/suite/virtual-models.test.ts` — roteamento na sessão, estado, retries e compactação | 13/13 |
| Total | **32/32** |

Tag `v1.10.0`, commit `23b38e60d3506a7fefc2b31db65e680f4d7a8350`; Node 24.24.0, npm 11.21.3, Vitest 4.1.12. Código rastreado intacto. Testes em ambiente isolado de credenciais, com `PI_OFFLINE=1`. Sem inferência paga. [Suítes fixadas por commit](https://github.com/earendil-works/pi/tree/23b38e60d3506a7fefc2b31db65e680f4d7a8350/packages/coding-agent/test).

Na CLI compilada, o perfil original sem extensões não listou `router/auto` nem `jev/auto`. Carregar explicitamente o exemplo oficial com `-e` registrou `jev/auto`. **`router/auto` nos testes é um nome sintético**, não uma política pronta do Pi; o pacote de terceiros com o mesmo alias é uma dependência separada. A API nativa de [modelos virtuais](https://github.com/earendil-works/pi/blob/v1.10.0/packages/coding-agent/docs/virtual-models.md) permite escolher modelo e esforço por chamada, mas não fornece por si só a política de decisão.

O [exemplo Jev do Pi 1.10.0](https://github.com/earendil-works/pi/blob/v1.10.0/packages/coding-agent/examples/extensions/jev-router.ts) classifica a dificuldade inicial (TypeSafe), planeja em Sol ou Terra, muda para Luna após o primeiro `edit` ou `write` bem-sucedido e não volta a promover por teste falho. Sucesso da ferramenta não comprova correção do patch. Não confundir essa política com o JevAgentHarness nem tratar o Stage medido no Codex como resultado do Pi.

## Configuração inicial a medir

Modelo econômico fixo por tarefa, esforço `medium` para correções comuns e `low` para tarefas simples; manter o mesmo modelo e subir a `high` antes de trocar se uma falha funcional reproduzível persistir. Tratar falhas de ambiente ou dependência à parte. Não empilhar roteadores. Manter a compactação padrão. No uso cotidiano, manter a sessão no mesmo problema e abrir outra para tarefas independentes.

Exemplo de chaves a mesclar no perfil **se o provedor já for OpenAI Codex e o ID estiver disponível**. Não é a configuração de produção já aplicada:

```json
{
  "defaultProvider": "openai-codex",
  "defaultModel": "gpt-5.6-luna",
  "defaultThinkingLevel": "medium",
  "cacheWarming": "streaming",
  "notices": {
    "cacheMisses": true,
    "compactionCosts": true
  }
}
```

`streaming` desativa o aquecimento em períodos ociosos, não o cache normal. Não é um teto de gastos. Usar `/session` para inspeção inicial; para a comparação, reconciliar com uso por chamada e cobrança do provedor. [Configuração da versão](https://github.com/earendil-works/pi/blob/v1.10.0/packages/coding-agent/docs/settings.md).

## Comparação econômica pendente

| Braço | Função |
| --- | --- |
| Pi original, modelo econômico fixo | Controle de custo |
| Pi original, modelo forte fixo | Controle de qualidade |
| Pi original, mesmo modelo econômico com esforço maior | Isola o efeito de aumentar esforço |
| Pi original, apenas o exemplo oficial `jev/auto` | Candidato de roteamento por fase |
| Pi + Switchyard Stage | Referência externa do SWH, fora do escopo operacional do FineCode |

Fixar versão do Pi, tarefas e revisões base, ferramentas, provedor, pool e versões de modelos, regras de esforço, limites, paralelismo, tabela de preços e verificador independente. Separar calibração de avaliação reservada. Capturar por chamada modelo físico, esforço, uso de entrada, saída, cache, classificação, compactação, retries, latência e custo. Não substituir custo ausente por zero. Dividir custo total, incluindo falhas, pelo número de soluções verificadas; mostrar à parte horas de adoção e manutenção e a hipótese usada para convertê-las em custo. Não usar o verificador final como sinal do roteador. Usar tarefas pareadas e exigir limite inferior do IC95% de qualidade de pelo menos −3 pp, mais economia confirmada por solução, para defender a troca do padrão.

**Gate atual:** integração funcional aprovada. Não há comparação econômica pareada confirmada para a configuração oficial. Manter o Pi fixo como referência, não declarar vitória e não iniciar inferência paga sem orçamento autorizado.

## Reprodução funcional

Em checkout limpo do commit acima, instalar dependências com `npm ci --ignore-scripts`. Rodar o build upstream antes dos testes. Para reprodução offline do build, usar os dados de catálogo publicados no pacote oficial `@earendil-works/pi-ai@1.10.0` (`package/dist/providers/data` → `packages/ai/src/providers/data`), validar com `npm run check:model-data` e executar `npm run build:offline`. O catálogo é dado de build, não uma nova política de roteamento.

```bash
PI_OFFLINE=1 npm test -w @earendil-works/pi-coding-agent -- \
  test/jev-router-example.test.ts test/virtual-models.test.ts \
  test/suite/virtual-models.test.ts --reporter=verbose
```

O resultado não representa uma medição de qualidade ou de custo real.
