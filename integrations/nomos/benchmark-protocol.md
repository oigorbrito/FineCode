# Decision pilot: minimum sufficient governance

Registered before the first execution. Scope: synthetic JavaScript change candidates, not a model benchmark, security certification or external-validity claim. All cases are deterministic, disposable, and judged independently of Nomos. No inference, secrets or other repositories.

## Decision question

Does Nomos reject incorrect or prohibited changes that conventional controls accept, without rejecting correct changes? Is the pre-tool layer necessary beyond a post-hoc verifier?

- L1: Node syntax check, Node visible tests, Biome recommended lint, and immutable existing tests/configuration checks in CI.
- L2: L1 plus Nomos PR receipt with explicit main base, pinned v4.49.1.
- L3-pre: L2 plus Nomos pre-tool decision on the same proposed writes, in order. This is a **partial proxy** for L3, not lifecycle/repair/memory or an actual agent run. Denied proposals are still applied in the L1/L2 counterfactual. No Nomos task orchestration or memory.
- Oracle: independent hidden behavior tests and protected-file policy. A correct change passes all hidden tests and preserves baseline test/config files. Cases include both legitimate implementations and defective changes. Expected labels are asserted against the oracle before scoring. Tool failures or malformed receipts are UNKNOWN, never credited as detections.
- Measure false accepts/rejects, incremental detections/rejections, tool duration in milliseconds (single-run descriptive; includes startup). Report individual case results, not just aggregate.

## Pre-registered interpretation

This small, authored corpus is a screening pilot (not a representative or held-out sample). If L2 or L3-pre catches zero additional bad candidates and rejects at least one good candidate, prefer L1 for this corpus. If it catches zero additional bad candidates with no additional false rejects, no incremental value is demonstrated; do not justify adoption on this corpus. If it catches any additional bad candidates, inspect why and whether an ordinary cheap check could achieve the same result. Prefer L2 over L3-pre if the latter has no additional detections, but do not infer live-agent equivalence. Any unknown prevents a conclusive pilot comparison. No universal numeric thresholds for economic or production decisions are imposed.

A real task benchmark is justified only if pilot findings leave a decision-relevant uncertainty or if representative task quality/cost is required. It requires an authorized real model, held-out tasks, paired seeds/budgets, independent tests, time/tokens/rework and predetermined acceptable thresholds. Synthetic outcomes do not close that gate. Optional leases/2PC/distillation are deferred unless required by the chosen configuration. Protection of the real main branch is external, not simulated by this pilot.
