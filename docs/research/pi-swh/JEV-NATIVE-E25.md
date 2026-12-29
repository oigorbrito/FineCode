# Jev native extension E25: direct evidence and equal-spend control

Source: JevAgentHarness/JevAgentHarness at f2932199e1ef1d9f089b51d39430c87be0f560b5, research/results/explore/e25_harnesses/per_task.csv blob dff7f1ef482bcb9049337f4a0f9e17a11ab360c3 and summary.md. Exploratory Terminal-Bench 2.0, Pi 0.99.2, Gemini 3.5 Flash / Flash-Lite, remote Jev classifier tau .5, 89 matched tasks per arm; full set, failures retained.

| Arm | Resolved | Recorded USD | CPA USD |
|---|---:|---:|---:|
| baseline |38|45.412517|1.195066|
| jev_router |45|41.040188|0.912004|
| always_cheap |32|13.207863|0.412746|

Quality delta vs baseline +7.865 pp; source paired bootstrap [-1.1,16.9] pp. Individual quality PASS at -3 pp, not universal. CPA saving 23.6859%; paired bootstrap 95% [-1.5796,42.8743]%, inconclusive. Against cheap: quality +14.607 pp CI [3.3708,25.8427], saving CI [-217.5655,-49.3389]%. Joint Bonferroni quality vs strong [-2.2472,17.9775] pp, CPA saving [-6.0358,45.4062]%. Reported source mean router cost .4611/task differs slightly from CSV .4611257; use CSV. Source spend ledger eval/jev_router 40.8156 plus separate classifier accounting: do not infer full billing completeness. Original failed run 74 trials, 51 signature errors, 18.9% solved; corrected campaign separate; no pooling. Source decision overhead .00252 USD/task, 3272 routing decisions. Time comparisons confounded by host load. No paid reruns.

## Equal expected spend task-level mixture (analytic control, not executed)

Weight strong w=(C_route-C_cheap)/(C_strong-C_cheap)=.8642330080615063. Expected solves w*38+(1-w)*32=37.185398; expected spend 41.040188. Quality delta +8.7804516 pp. Paired bootstrap of 89 matched tasks jointly in all arms, sorted task IDs; 100000 replications, LCG seed 20261213, multiplier 1664525, increment 1013904223, modulus 2^32; reset seed for each comparison. Fixed sample-derived weight: quality CI [.4018763,17.4641213] pp, spend saving CI [-24.4914,19.4439]%, CPA saving CI [-8.7948,37.4257]%. Percentile indices 2500,97500 zero based. This conditional-on-weight exploratory interval does not account for fitting the weight on the same sample. Refit weight per replicate: 19123/100000 infeasible (weight outside [0,1]); conditional feasible-only interval [.47787,17.53996] pp is selection-conditioned, not a valid unconditional claim. No superiority gate from this comparison. No same-budget per-step random control or increased-effort control. No claim that task-level mixture isolates classifier causality.

## Distinct architectures

E25 native extension research/adapters/pi/jev-router.ts not the later bench/PROTOCOL.md proxy (Pi 1.2.0, 74 held-out tasks, different model pools). Pi official example packages/coding-agent/examples/extensions/jev-router.ts at earendil-works/pi 90c03134a165b76223ac17848734022777f2aea9 plans with Sol/Terra then Luna after first successful edit; two original test cases in packages/coding-agent/test/jev-router-example.test.ts, inspected not executed. No direct economic benchmark identified for official example or Pi + Switchyard. E29 and E29b proxy policies have original NO-GO; E29 Pi calibration routes no cheap steps, E29b 28 pairs 15 vs 13 solves, cost/task saving 15.5%, quality -7.1 pp. Do not conflate with E25.

No scoring changes, no architecture winner, no extrapolation to current Pi version. Prioritize original extension compatibility and direct comparisons.
