# Architecture-first comparison

Owner clarification 2026-12-12. Unit of selection: complete agent execution system, not model, classifier, or checkpoint. A system includes its harness, routing policy (if any), transport, escalation, verification, and accounting. Architecture labels may overlap; classify the actual mechanism rather than branding. Models and inference settings are controlled variables where possible. Do not pursue standalone model leaderboards.

| Contrast | Change | Hold fixed |
|---|---|---|
| Harness effect | Harness | Model, task, effort, tariff, verifier |
| Router effect | Router vs bypass | Harness, model pool, task, effort, tariff, verifier |
| Cascade effect | Plan/execute or escalation vs fixed | Harness, model pool, task, effort, tariff, verifier |
| Native vs external | Integration architecture | Where feasible same policy, harness behavior, models, task and verifier |
| Complete-system choice | Whole system | Task set, verifier and accounting; disclose all other differences |

Evidence retained:
- Switchyard + Codex: DeepSWE Astra/Luna fixed vs Stage, Plan/Execute and Composite; Plan/Execute 235/339 vs strong 245/339, estimated CPA saving 81.34%; analytic matched-budget mixture +5.34 pp. SWE-Atlas Plan/Execute +6.18 pp over mixture but -12.37 pp vs strong. Quality gate not established. External proxy with staged handoff, not a separate harness.
- Jev + mini-swe-agent: external per-step router, paired 74-task campaign 55 vs49, recorded CPA saving 22.78%, quality CI [0,17.57] pp, economic CI [7.42,35.78]%; conditional qualification; missing fast-only arm and complete billing reconciliation. Not universal.
- UncommonRoute + host: trained dynamic policy published 75/100 vs74/100, CPA saving 53.74%; exact policy/paired outcomes unresolved. vLLM external semantic routing: agent-task economics unresolved.
- ACRouter affected API path suspended after reproduced response selection failure. Relay-Router suspended pending exact policy availability; Raven's inspected task-level routers are not the paper's policy. Do not expand model artifact research unless it reopens an actual architecture candidate.
- Fixed harness remains an eligible complete solution; no automatic penalty from absence of adaptive routing or silent weight renormalization.
- Existing sources: docs/RELATIVE-CONTROLS.md, docs/EXACT-QUALITY-BOUNDS.md, docs/ROUTER-VS-FIXED.md, docs/ECONOMIC-EVIDENCE.md.

Prioritize matched fixed-harness comparisons and architecture-level contrasts. Separate live results, replay, analytic mixture and claims. Complementary normalization is screening only, not cross-study causal identification. Preserve official weights and quality gate. Do not claim native routing or cascade superiority from comparisons with changing model pools. Report engineering evidence and applicability explicitly.

Current decision: no verified architecture winner. No production selection or paid benchmark authorization. Next: recover matched task-level fixed-harness evidence and compare router/cascade benefit with matched bypass controls; close only materially discriminating engineering gaps.

## Owner exclusion — 2026-12-13

Oh My Pi (can1357/oh-my-pi) is excluded from SWH selection by explicit owner direction. Stop candidate-specific testing and scoring and exclude systems that use Oh My Pi as their harness. Preserve historical measurements, including FIXED-HARNESS-SENSITIVITY.md, for reproducibility only. This is a scope decision, not statistical or technical failure. Original Pi is unaffected. Reopening requires explicit owner direction. All official weights, quality gates and other candidate eligibility remain unchanged.
