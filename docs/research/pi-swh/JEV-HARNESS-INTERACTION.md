# Jev harness by routing interaction

Pinned JevAgentHarness/JevAgentHarness f2932199e1ef1d9f089b51d39430c87be0f560b5, bench/results/test_argon_flash_per_task.csv blob 70f2a72f0007d2a4e708aa3d7eb2c0aa4bd9d4d1. 74 matched task IDs, unique rows in four arms per contrast. Compare jah-auto vs jah-strong within each harness, then difference of these effects against mswe. Exclude degraded t2. No new inference; recorded costs only.

| Harness | Fixed successes / spend USD | Auto successes / spend USD |
|---|---|---|
| mswe |49 / 67.2838689|55 / 58.32024806|
| pi |39 / 45.556953|44 / 40.96736879|
| dsh |49 / 69.8913235|52 / 65.25686927|

For each task d=(auto_h-fixed_h)-(auto_mswe-fixed_mswe). Exact empirical paired percentile bootstrap by convolving distribution on -2,-1,0,1,2 n=74 times. Cost interaction R=(CPA_auto_h/CPA_fixed_h)/(CPA_auto_mswe/CPA_fixed_mswe). Paired bootstrap 50000 replicates, task IDs sorted lexically, LCG multiplier 1664525 increment 1013904223 modulo 2^32, seed 20261213 reset per contrast; four arms jointly resampled. Order statistics zero-based 1249,48749 for nominal 95%; 624,49374 for nominal 97.5%. 

| Harness vs mswe | d counts (-2,-1,0,1,2) | Quality interaction pp | 95% CI pp | 97.5% CI pp | R | 95% CI R | 97.5% CI R |
|---|---|---:|---|---|---:|---|---|
| pi |2,6,57,9,0|-1.3514|[-14.8649,10.8108]|[-16.2162,12.1622]|1.03218|[.80573,1.32708]|[.77668,1.37642]|
| dsh |0,11,55,8,0|-4.0541|[-16.2162,6.7568]|[-17.5676,9.4595]|1.13934|[.87071,1.49375]|[.83917,1.55175]|

No demonstrated differential routing effect in either endpoint. 97.5% intervals address two harness contrasts per endpoint, not all four endpoints jointly. No equivalence claim. Distinguish interaction from within-harness noninferiority or economic benefit and absolute routed quality. Pi auto is cheaper per recorded solve than mswe auto but solves fewer; prior quality GAP against mswe auto remains specific to this campaign. Missing all-in accounting, fast-only fixed control, single task campaign, and no Freehand arm. Do not extrapolate to other pools. No architecture winner; no rubric changes.

Pi native contract follow-up: SWH PR30 head cda321a6c74a85aa898d9461805e47b100ec7ee5 run 49066249302 job 150929140382, 7 files 29 tests passed in 1.96s after original catalog hydration. Built image sha256:6d8079ae79c27a090750dc5cda27db1ca7d2ca3f7b190442e8a595143867b07a. Repository harness run 49066249295 success. Merge 721197c6fc0ef71038b66faf0b28b835b2a1a1dd. Pi coding-agent manifest has 23 direct dependencies including six own modules, not 20. Different test suites cannot rank harness performance. Oh My Pi excluded by owner.
