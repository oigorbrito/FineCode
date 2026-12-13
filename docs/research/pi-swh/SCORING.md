# SWH selection rubric v1.1

Owner-approved weights, 2026-12-10. Candidate count is open. Apply identical criteria across candidates and retain a fixed-model baseline.

| Criterion | Weight | Evidence |
|---|---:|---|
| Economic efficiency | 35 | Cost per correctly solved task, including classifier, retries, cache and all model calls |
| Task quality | 25 | Verified task resolution rate, regressions, uncertainty |
| Adoption simplicity | 15 | Installation, integration effort, required changes, external prerequisites |
| Maintainability | 10 | Dependency closure, complexity, coupling, tests, upstream maintenance |
| Routing capability | 10 | Adaptation, escalation, confidence, flexibility, failure handling |
| Operational performance | 5 | Latency, throughput, memory, routing overhead |

Total: 100. For criterion score s in [0,10] and weight w, contribution is w*s/10. Sum contributions for a score out of 100.

The weights are fixed by the owner; the scoring anchors below are initial project conventions, fixed before ranking and subject to explicit revision. Record source, snapshot, scope, benchmark configuration, uncertainty and evidence type for each score. Never treat missing evidence as zero or as PASS; mark unscored criteria and report covered weight separately. Do not renormalize incomplete scores to 100 or declare a winner from incomplete noncomparable evidence. Real executions, replay, simulation and claims must remain distinct. Compare economics and quality under matched workloads, model pools, pricing, harnesses and verifier protocols; do not reward raw test counts as task quality. No new paid inference or training without authorization.

Feasibility gates and unresolved risks remain separate from the weighted score. No candidate is guaranteed a place or eliminated solely by size, language, or missing research artifacts. Sensitivity analysis may inform confidence but must not silently change owner-approved weights.

## Non-compensatory quality gate

For matched agent-task evaluations, define delta = router verified success rate minus strong fixed-model success rate, in percentage points. Initial tolerance is -3 pp, inspired by Jev's preregistered protocol, not a universal scientific standard. A paired 95% confidence interval entirely above or at -3 pp establishes PASS; an interval entirely below -3 pp establishes GAP; overlap or absent comparable evidence is inconclusive (use UNKNOWN_EXTERNAL when external evidence is missing). Report point estimate separately. Inconclusive candidates remain eligible for investigation but cannot be declared verified winners. A point estimate alone does not establish non-inferiority. Report task counts, matched pairs and resampling method; use paired bootstrap or a justified paired binary-outcome method. Never pool incompatible studies.

## Initial scoring anchors

Economic efficiency: 10 * clamp(1 - CPA_router/CPA_strong, 0, 1), where CPA = all inference cost / verified solved tasks. Zero solved tasks is a failed outcome, not a finite CPA. Report raw savings and cost increases separately. Quality: 10 * verified success rate (fraction), for the same fixed workload; report delta and gate independently. Compare against strong-only, cheap-only, and cost-matched random or other available fixed policies; do not infer superiority without matched evidence. These anchors deliberately use absolute quality and relative cost reduction, not candidate-dependent min-max scaling.

Engineering criteria: five equally weighted checks per criterion, each scored 0 (demonstrably absent/unacceptable), 1 (partial with documented limits), or 2 (demonstrably satisfied). Missing evidence remains unscored, not zero. A criterion is complete only when all its checks are scored. Each check requires an evidence link and explanation.

- Adoption: original install reproducible; supported integration interface; no upstream patch required; working offline smoke with representative host; documented configuration and rollback.
- Maintainability: resolved/pinned runtime dependencies; documented public interface; independent automated regression tests; documented module boundaries and dependency topology; upstream maintenance or demonstrated sustainable ownership.
- Routing: configurable model pool; adaptive selection based on relevant execution context; supported fallback/escalation; explicit decision confidence or deterministic policy; traceable decisions and failure handling.
- Operational performance: measured routing overhead; measured end-to-end latency; measured throughput; measured peak memory; demonstrated stable execution under representative load. Measurement alone is not a pass: define common acceptable thresholds before scoring these checks; until then this criterion remains unscored.

For the engineering checks, establish explicit acceptance conditions per workload before rating, including quantitative thresholds where applicable. No ranking from incomplete criteria. Keep the evidence type and limitations visible. Scores are utility conventions, not scientific measurements of universal superiority.

## Sensitivity analysis

Use the official weight vector [35,25,15,10,10,5] and 12 one-at-a-time variants. Change one weight by +/-5 percentage points; scale every other weight by (100-new_weight)/(100-old_weight). All weights remain nonnegative and sum to 100. Report rank changes, winner frequency and minimum lead over runner-up. This local stress test is not a probability of winning or a full joint uncertainty analysis. Also report score uncertainty and Pareto dominance where comparable. Do not change official weights.

## Sources

- UK Government Analysis Function, MCDA guide: https://analysisfunction.civilservice.gov.uk/policy-store/an-introductory-guide-to-mcda/
- UK Green Book supplementary MCDA guidance: https://www.gov.uk/government/publications/green-book-supplementary-guidance-multi-criteria-decision-analysis/use-of-multi-criteria-decision-analysis-in-options-appraisal-of-economic-cases
- JevAgentHarness protocol: https://github.com/JevAgentHarness/JevAgentHarness/blob/f2932199e1ef1d9f089b51d39430c87be0f560b5/bench/PROTOCOL.md
- RouteLLM evaluation: https://github.com/lm-sys/RouteLLM

## Complementary cross-benchmark screening

Owner approval 2026-12-12: baseline-relative comparisons across studies are permitted as complementary evidence when a common benchmark is unavailable. See [RELATIVE-CONTROLS.md](RELATIVE-CONTROLS.md). Preserve weights and quality gate; do not infer causal equivalence across studies or replace missing evidence with zero. Report uncertainty and sensitivity separately.
