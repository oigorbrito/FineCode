# Testes

## Verificação local canônica

```bash
python scripts/harness.py
python -m unittest discover -s tests -v
```

## Escopo atual dos testes

O template testa apenas o próprio harness. Testes específicos do projeto devem ser adicionados à medida que a implementação surgir.

## Gatilho de maturidade

- OSPS Level 2: testes automatizados devem ser executados pelo CI antes que uma alteração seja aceita quando o controle aplicável assim exigir.
- OSPS Level 3: a documentação deve explicar quando/como os testes são executados, e alterações importantes devem adicionar ou atualizar testes de acordo com a política documentada.

O harness não afirma que um repositório está no Level 2/3 apenas porque este arquivo existe.

## FineCode + Nomos (experimental)

O workflow `nomos-integration` separa testes unitários com respostas simuladas, smoke test com o binário Nomos fixado por SHA-256 e teste do AgentSession do FineCode com provedor faux. Não realiza inferência paga. Consulte [comandos e gates](../integrations/nomos/README.md). Testes ignorados, falhas ou ausência de execução não constituem PASS.

`node integrations/nomos/arena-analysis.mjs` recalcula dados públicos versionados de duas coortes Arena sem inferência; não prova causalidade, custo completo ou transferência para FineCode. O workflow também verifica encaminhamento de orientação e feedback do adaptador.
