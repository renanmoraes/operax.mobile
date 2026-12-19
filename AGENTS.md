# Agent notes

Seguir `docs/` e brand Operax. Fase 1 = mocks P0–P4.

## Cor na tela: 60-30-10

- Toda tela nova ou refatorada fica perto de 60% base, 30% estrutura e 10% impacto. O impacto vai só na ação que a pessoa deve fazer: uma por tela, nunca de enfeite.
- Paleta geral: impacto `colors.primary`. Telas de fitness do aluno: azul e navy viram estrutura e o impacto é `colors.impactFitness` (ciano) com `colors.impactFitnessText`; ciano só como fundo de botão, nunca como texto ou ícone em fundo claro.
- Papéis em `colorRoles` (`src/design-system/tokens.ts`). Regra completa: `docs/cor-60-30-10.md`. No relatório, diga a paleta e a ação de impacto.

Antes de mudar aba ou item do **Mais**, ler a seção "Caminho exato na wiki" do `CLAUDE.md`: o mapa do app na wiki do Operax muda junto (`npm run wiki:mapa`).
