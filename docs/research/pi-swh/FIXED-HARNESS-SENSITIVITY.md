# Fixed-harness sensitivity and workload counterexample

2026-12-13 UTC. Complements FIXED-HARNESS-NINE-ARM.md. No new quality runs; no changes to SCORING. The following are point estimates, not complete scores. Baseline Codex in the nine-arm campaign, with rounded recorded total costs. E=35 max(0,1-CPA/CPA_Codex), Q=25 solves/89.

| Harness | E | Q | E+Q | E+Q+40 ceiling |
|---|---:|---:|---:|---:|
| Pi |11.0371|18.5393|29.5764|69.5764|
| Maka |3.0724|19.3820|22.4544|62.4544|
| DSH |3.1617|18.2584|21.4201|61.4201|
| Codex |0|20.5056|20.5056|60.5056|
| ZCode |0|17.6966|17.6966|57.6966|
| Reasonix |0|16.8539|16.8539|56.8539|
| OpenCode |0|16.2921|16.2921|56.2921|
| Kimi Code |0|14.8876|14.8876|54.8876|
| Claude Code |0|13.7640|13.7640|53.7640|

Remaining engineering weight 40 is unscored, not zero; ceiling is algebraic under full applicability, not a measured score. Do not select from these subtotals. Official point-score differences relative to Codex for Pi, Maka, DSH are +9.0708,+1.9488,+0.9145. Across all twelve official one-at-a-time weight variants, minimum point differences are +7.3428,+1.4235,+0.2543. Other four weights perturb both E and Q proportionally; cannot reverse sign. This is a sensitivity of partial point values, not ranking uncertainty. No candidate passes the quality screening versus Codex. Economic CI unavailable. DSH repaired later cohort.

Recomputed exact empirical paired bootstrap from apache/maka pinned CSV blob c9206b87b3e6377027eb17b9d1ce84fa4de103a6 with 89 tasks. Pi vs Maka wins7 losses10 delta -3.3708 pp CI [-12.3596,5.6180]; Pi vs DSH wins10 losses9 delta +1.1236 CI [-8.9888,11.2360]; Maka vs DSH wins11 losses7 delta +4.4944 CI [-4.4944,13.4831]. None establishes directional noninferiority under -3 pp. Point advantage does not close quality gate.

## Workload counterexample: Freehand and Oh My Pi

External community report https://github.com/microsoft/FreeHand/issues/366 opened Dec 8 2026. Freehand 0.1.3, Oh My Pi 19.4.9, Codex 0.173.0, OpenCode2 2.4.5; GPT-6.2 Sol high, common Responses endpoint. 10 focused +10 multifile tasks, one attempt per harness/task, 80/80 accepted. Relative returned usage.cost, 604 priced requests; OMP normalized to 1 within each suite. Focused FH .866, Codex 1.587, OpenCode2 1.228; multifile FH 1.237, Codex 1.533, OpenCode2 1.377. Focused cache shares FH36.8%, OMP75.1%; multifile FH69%, OMP75.6%. Not randomized, no raw paired costs, no economic CI. All-pass small synthetic suite does not establish population quality equivalence. Not independent validation of original Freehand paper.

Under those rounded point ratios only, mixed-workload Freehand/OMP recorded cost ratio = .866(1-s)+1.237s, where s is multifile share of OMP baseline total spend, NOT task count. Equality at s=.134/.371=0.36119. Neither harness dominates the two workload strata on cost. No actual mixture prediction without baseline cost scale and representative workload. Oh My Pi remains active as a distinct configuration; no preference based on branding or feature count.

Freehand paper https://arxiv.org/abs/2612.02442 and pinned README at 67a968330f376e5b3791e2778caf27cd908c5781 report higher frontier-model scores and lower costs; opposite quality ordering for lower-tier models. No transfer of economics across incompatible suites. Harbor adapter blob ca803e52138a77dd94ba1fd9c7daa6a20e55b0cd sets flat default token prices but accepts overrides; missing cost in valid metadata defaults to zero. Source inspection only, not proof that published paper used wrong prices. Require authoritative metering and missing-usage detection. Freehand is alpha with no native sandbox per README; isolate representative host before adoption. No architecture winner.
