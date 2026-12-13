# Router versus fixed harness — decision checkpoint

Owner direction 2026-12-11: fixed harness/model is an eligible final outcome, not merely a comparator. No change to weights or quality margin. Fixed policy must be evaluated with applicable criteria, routing-only checks reported as not applicable without silently renormalizing or inventing total scores.

ACRouter: original API counterexample reproduced, job 150000291924, run 48790017249, head 1660ebc35c7e1f8950ca6bfb271e4a65cab6bd04. chosen_model a, response_model c. Suspend evaluated integration path, reopen after fix and verifier fidelity. Four active routers remain.

Switchyard pinned docs/benchmarks.md DeepSWE open-model three runs each: Flash 228/339 approx $11/run, Composite 252/339 approx $75/run, Kimi 259/339 approx $110/run. CPA approx $0.145, $0.893, $1.274 respectively. Composite/Flash CPA ratio 6.17; +7.08 pp quality. Composite/Kimi CPA reduction 29.92%; -2.06 pp quality. Costs estimated, selector Luna Decisions used, paired outcomes and coverage missing. No quality PASS. GPT6 Luna 212/339 vs Astra 245/339, Plan/Execute 235/339; cost savings 96.4% and 82.1% respectively. Derived CPA relative to Astra 0.0416 and 0.1866; routed vs Luna approx 4.49x CPA, +6.78 pp. These are point estimates not comparable cross-study rankings.

Decision: no verified router or fixed winner. Fixed economic model is a credible provisional baseline, not a qualified recommendation of a particular harness/model pair. Do not force a purchase or deployment. Next discriminator: matched published task-level outcomes comparing fixed inexpensive and routed policies with strong reference; exact harness/model/config identity, all-in cost. No new paid inference or training. Reopen alternatives when evidence arrives.
