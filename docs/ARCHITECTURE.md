# Arquitetura

**STATUS: PROVISIONAL**

Este arquivo começa intencionalmente pequeno. Ele deve descrever a arquitetura observada, não a arquitetura prevista.

## Finalidade

TBD.

## Limite do sistema

TBD.

## Componentes

Nenhum estabelecido ainda.

## Interfaces externas

Nenhuma estabelecida ainda.

## Fluxo de dados

Ainda não estabelecido.

## Limites de confiança relevantes para a segurança

Ainda não estabelecidos.

## Invariantes

- A documentação não deve afirmar a existência de componentes ou controles que não existem.
- Alterações de arquitetura que modifiquem interfaces, limites de confiança, comportamento de build/release ou topologia de dependências devem atualizar este documento.

## Registro de decisões

Registre decisões materiais de arquitetura no controle de versão, aqui ou em arquivos ADR dedicados quando o número/a complexidade das decisões justificar isso.

## Integração experimental FineCode + Nomos

Na branch de desenvolvimento, a integração opt-in em [integrations/nomos](../integrations/nomos/README.md) conecta os eventos de ferramentas do FineCode a um processo Nomos externo via JSON/stdin. O núcleo do Pi não é modificado. O executável é configurado por caminho absoluto; permissões do sistema operacional, integridade do binário, concorrência e configuração da plataforma permanecem limites de confiança distintos. A integração não constitui sandbox ou alegação de maturidade. A execução e verificação dos controles dependem das evidências de CI descritas no documento de integração.

A sessão experimental Nomos encaminha orientação ao prompt do modelo e feedback pós-ferramenta ao resultado da ferramenta. São informações consultivas, não autorização ou isolamento. A [investigação Arena](../integrations/nomos/arena-evidence.md) distingue paridade local e reprodução externa.
