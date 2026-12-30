# Pesquisa Pi original — transferência SWH → FineCode

Decisão do proprietário de 2026-12-13: FineCode assume a investigação do Pi original, suas configurações, Virtual Models e extensão Jev upstream. SWH mantém a arquitetura Pi + NVIDIA Switchyard Stage Router. Não incorporar Switchyard ao FineCode como parte desta transferência. Sem inferência paga, treinamento ou alteração do upstream.

Origem imutável: https://github.com/oigorbrito/swh/tree/a5cfaf568be99df8e570fc67b16abc40b5f06dd2. Os documentos abaixo são cópias históricas integrais; referências relativas internas podem apontar para arquivos da origem. Comparações com outros harnesses são controles históricos, não candidatos à implementação FineCode. Régua SWH copiada como referência metodológica, não alteração da governança FineCode.

- [PI-NATIVE-ROUTING-GATE](PI-NATIVE-ROUTING-GATE.md) — [origem](https://github.com/oigorbrito/swh/blob/a5cfaf568be99df8e570fc67b16abc40b5f06dd2/docs/PI-NATIVE-ROUTING-GATE.md)
- [JEV-NATIVE-E25](JEV-NATIVE-E25.md) — [origem](https://github.com/oigorbrito/swh/blob/a5cfaf568be99df8e570fc67b16abc40b5f06dd2/docs/JEV-NATIVE-E25.md)
- [NATIVE-HARNESS-CONTRACTS](NATIVE-HARNESS-CONTRACTS.md) — [origem](https://github.com/oigorbrito/swh/blob/a5cfaf568be99df8e570fc67b16abc40b5f06dd2/docs/NATIVE-HARNESS-CONTRACTS.md)
- [JEV-HARNESS-INTERACTION](JEV-HARNESS-INTERACTION.md) — [origem](https://github.com/oigorbrito/swh/blob/a5cfaf568be99df8e570fc67b16abc40b5f06dd2/docs/JEV-HARNESS-INTERACTION.md)
- [FIXED-HARNESS-NINE-ARM](FIXED-HARNESS-NINE-ARM.md) — [origem](https://github.com/oigorbrito/swh/blob/a5cfaf568be99df8e570fc67b16abc40b5f06dd2/docs/FIXED-HARNESS-NINE-ARM.md)
- [FIXED-HARNESS-SENSITIVITY](FIXED-HARNESS-SENSITIVITY.md) — [origem](https://github.com/oigorbrito/swh/blob/a5cfaf568be99df8e570fc67b16abc40b5f06dd2/docs/FIXED-HARNESS-SENSITIVITY.md)
- [HARNESS-PROVIDER-CONTROLS](HARNESS-PROVIDER-CONTROLS.md) — [origem](https://github.com/oigorbrito/swh/blob/a5cfaf568be99df8e570fc67b16abc40b5f06dd2/docs/HARNESS-PROVIDER-CONTROLS.md)
- [RELATIVE-CONTROLS](RELATIVE-CONTROLS.md) — [origem](https://github.com/oigorbrito/swh/blob/a5cfaf568be99df8e570fc67b16abc40b5f06dd2/docs/RELATIVE-CONTROLS.md)
- [ROUTER-VS-FIXED](ROUTER-VS-FIXED.md) — [origem](https://github.com/oigorbrito/swh/blob/a5cfaf568be99df8e570fc67b16abc40b5f06dd2/docs/ROUTER-VS-FIXED.md)
- [ARCHITECTURE-COMPARISON](ARCHITECTURE-COMPARISON.md) — [origem](https://github.com/oigorbrito/swh/blob/a5cfaf568be99df8e570fc67b16abc40b5f06dd2/docs/ARCHITECTURE-COMPARISON.md)
- [SCORING](SCORING.md) — [origem](https://github.com/oigorbrito/swh/blob/a5cfaf568be99df8e570fc67b16abc40b5f06dd2/docs/SCORING.md)
- [CONSOLIDATED-EVIDENCE](CONSOLIDATED-EVIDENCE.md) — [origem](https://github.com/oigorbrito/swh/blob/a5cfaf568be99df8e570fc67b16abc40b5f06dd2/docs/CONSOLIDATED-EVIDENCE.md)

## Evidência atual reconciliada

Pi upstream 1.10.0 pin fa1dfe54714cb1f59a5d53d2fc84cbf3d9735e00. PR SWH #30: 29 testes/7 suítes de provedores simulados, run 49066249302. PR SWH #34: 35 testes/4 suítes, 4.12 s, run 49123438319, job 151109715415, commit ecba021e7994c907825ca3d49dcc7f2adb8e19f7, merge a5cfaf568be99df8e570fc67b16abc40b5f06dd2. Total 64 testes/11 suítes; não representa qualidade de tarefas. A primeira execução #34 falhou antes de executar testes por falta de build; build:offline original corrigiu. Workflows copiados para FineCode executam upstream fixado, não certificam a distribuição FineCode. A versão da distribuição não foi alterada.

Jev oficial: Sol/Terra para planejamento, Luna após primeira edição bem-sucedida; estado persistente e sem reescalonamento automático. Não confundir com E25 ou proxy JevAgentHarness. Nenhum benchmark econômico direto identificado para o exemplo oficial. Prioridade: evidência externa comparável, controles fixos e esforço, custo integral e qualidade pareada. Sem gastos autorizados. Pesquisa independente adicional permanece em https://github.com/oigorbrito/swh/tree/research/parecer-independente-2026-12-12 como referência externa de controles.
