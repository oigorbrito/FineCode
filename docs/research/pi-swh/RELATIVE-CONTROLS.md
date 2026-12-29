# Relative benchmark controls — 2026-12-12

Owner approved complementary baseline-normalized multi-benchmark analysis. This is a screening convention, not a replacement for canonical absolute quality anchors or a causal cross-study comparison. For each within-study contrast E=1-CPA_route/CPA_strong; Q=min(1,p_route/p_strong); subtotal=35*clamp(E,0,1)+25*Q. Keep raw gains and absolute quality; no pooling incompatible populations, no renormalization missing engineering weight. For conservative sensitivity use lower paired bounds where available, otherwise report unidentified, not zero. No winner from missing evidence. Study-level selection and multiplicity sensitivity must be disclosed.

Switchyard source: https://github.com/NVIDIA-NeMo/Switchyard/blob/f4ecad910e0a6889870ae638f1f7964566729d65/docs/benchmarks.md
Analytic task-level independent mixture: alpha=(c_route-c_low)/(c_high-c_low), expected quality=p_low+alpha*(p_high-p_low). Costs are per-task or equivalent common-size run units. Only interpolate inside cost range. This is expected performance of randomized fixed policies, not an actual run or per-step random routing. No confidence intervals from aggregate means. Missing cost and differing provider prices affect comparisons.

| Campaign | Policy | Excess resolution pp over mixture |
|---|---|---:|
| DeepSWE Astra/Luna | Plan/Execute | 5.3406 |
| same | Composite | 2.8981 |
| same | Stage | 2.8721 |
| DeepSWE open | Composite | 1.1680 |
| same | Stage | -1.8027 |
| SWE-Atlas | Plan/Execute | 6.1828 |
| same | Composite replay | 1.2523 |
| same | Stage | 0.9682 |
| TB2.1 | classifier | 3.7847 |
| same | Stage | 3.3850 |
| same | Escalation | 3.6606 |
| same | Jev replay | 7.0573 |

Open model Stage one run vs three-run fixed means. SWE-Atlas composite replay excludes selector costs; TB Jev replay not live. Plan/Execute costs missing one usage record, point estimates only. Plan/Execute positive mixture benefit in two workloads; neither establishes paired noninferiority. On DeepSWE Astra/Luna the normalized subtotal is 52.448; Jev Argon/Flash mini 32.972; UR trained 43.809; distinct baselines, not official ranking.

Jev pinned f2932199e1ef1d9f089b51d39430c87be0f560b5, test_argon_flash_per_task.csv blob 70f2a72f0007d2a4e708aa3d7eb2c0aa4bd9d4d1. Mini 55/74 vs49/74, $58.32024806 vs67.2838689. Paired 100000 bootstrap resamples, LCG seed20261212 multiplier1664525 increment1013904223 modulo2^32, reset per arm, row order as CSV, sorted index floor(N*q). CPA saving interval [7.4199,35.7830]%; two-criterion Bonferroni [4.9780,37.4843]%; seven configurations [0.9455,40.2277]%; 14 endpoints family [-1.2984,41.4432]%. Exact empirical quality intervals respectively [0,17.5676],[-1.3514,18.9189],[-4.0541,20.2703],[-5.4054,21.6216] pp. Individual PASS, family inconclusive; no change to official margin. No fast-only arm in published test campaign. Source decision.py retries without accumulating failed response usage; server.py appends successful call info only, budget rejects opening steps only. Static accounting gap, not proof of real charges. Break-even additional routed cost $17.20246 assuming fixed baseline cost and outcomes; 2743 steps, $0.0062714/step; bootstrap lower .025 $0.0017159/step, .0125 $0.00111365/step. Full billing reconciliation absent.

Decision: no verified winner. Prioritize Jev conditional reference and Switchyard Plan/Execute; UR trained requires exact policy identity and paired overlap. Do not convert lack of evidence to inferiority. No new paid inference.
