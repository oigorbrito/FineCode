# Fixed harness comparison: nine-arm Terminal-Bench 2.1

Source: https://github.com/apache/maka/blob/898ac52d9c12da1b58973805d92d01474b780120/docs/eval/terminal-bench-2.1-deepseek-v4-flash-nine-arm.md
CSV adjacent, Git blob c9206b87b3e6377027eb17b9d1ce84fa4de103a6. Verified 89 unique task IDs, nine complete binary pass/fail columns. Same DeepSeek V4 Flash, max effort, benchmark revision d49e28f1e4ddd13d289e85a5f312a66750951932. One selected attempt per cell, recovery admissions, DSH later cohort and repair; no causal claim. Costs are rounded recorded total USD, no task-level costs or billing closure. No paid inference.

Exact empirical paired bootstrap: for each comparator versus Codex, convolve probabilities [losses/89,1-(wins+losses)/89,wins/89] 89 times, inverse CDF at alpha/2 and 1-alpha/2, scale sum by 100/89. Individual alpha=.05; complementary Bonferroni alpha=.05/8. Conditional on task exchangeability; exact empirical distribution, not exact population coverage.

| Harness | Solves | USD | Wins/losses | CPA saving % | Individual quality CI pp | Adjusted CI pp |
|---|---:|---:|---|---:|---|---|
| Codex |73|2.105|0/0|0|reference|reference|
| Maka |69|1.815|5/9|8.78|[-12.36,3.37]|[-15.73,6.74]|
| Pi |66|1.303|3/10|31.53|[-15.73,0]|[-19.10,2.25]|
| DSH |65|1.705|6/14|9.03|[-19.10,1.12]|[-22.47,4.49]|
| ZCode |63|2.287|5/15|-25.89|[-21.35,-2.25]|[-24.72,2.25]|
| Reasonix |60|1.935|7/20|-11.84|[-25.84,-3.37]|[-30.34,1.12]|
| OpenCode |58|1.745|3/18|-4.34|[-26.97,-7.87]|[-30.34,-4.49]|
| Kimi Code |53|2.162|4/24|-41.47|[-33.71,-12.36]|[-37.08,-7.87]|
| Claude Code |49|2.633|5/29|-86.35|[-38.20,-15.73]|[-42.70,-11.24]|

Quality GAP for last three even under adjusted analysis; Reasonix individual GAP only. No comparator PASS against Codex at -3pp. This is a screening contrast applying the existing quality margin to fixed harnesses, not a universal elimination. Point quality/CPA Pareto: Codex, Maka, Pi. DSH later repaired cohort excluded from causal claims. No economic CI without per-task costs. Freehand not measured; no penalty for absent evidence.

Earlier four-arm upstream report same model: Codex70/89, Maka65, Claude57, Reasonix55 (three unscored). Earlier repeat Codex67/89 with 17/89 task flips between identically configured earlier runs, showing substantial run variation. Do not pool potentially overlapping campaigns. FrontierHarness aggregate and Jev host contrasts are separate workloads/configurations.

Decision: narrow fixed economic-model investigation to Codex, Maka, Pi for this cohort. Keep Freehand and other configurations open where independent evidence warrants. No architecture winner, no change to scoring weights.
