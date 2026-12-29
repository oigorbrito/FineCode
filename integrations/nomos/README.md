# FineCode + Nomos — experimental integration

This opt-in adapter runs Nomos as an external process; it does not modify FineCode's vendored Pi core or fork Nomos. No paid inference or upstream change. Baseline: FineCode c1d66660f4d5368da68c64fe6a040a6fc50174e1 (distribution 0.0.1; core workspace dependencies 1.6.0), Nomos v4.49.1 (release commit f1c4516c79be7413655d1c4ddf1ef5c27e099269). Do not assume the distribution is equivalent to upstream Pi v1.10.0.

## Use in an isolated disposable workspace

Obtain and verify the Nomos release binary outside the writable workspace. Export PI_NOMOS_BIN as its absolute path and PI_NOMOS_STATE_DIR as an absolute trusted directory outside the workspace (one database directory per canonical working directory). Run FineCode with explicit extension path: `finecode -e /absolute/path/to/FineCode/integrations/nomos/extension.ts`. Do not use this prototype to protect production workloads.

The adapter translates read/write/edit/bash events to Nomos generic JSON stdin hooks and denies unknown tools/arguments, deny/ask, invalid responses, transport errors. Post-tool advisories are feedback, not rollback. A post-tool fault blocks subsequent intercepted calls until session restart; the governed extension now admits at most one intercepted tool at a time and denies direct user shell commands. No enforcement claim for other extensions, subprocess internals, bypassed extension loading, altered policies/binary, OS permissions, or CI branch rules. The binary and extension must be trusted. Git hooks are not mandatory security boundaries.

## Verification

- `node --test integrations/nomos/adapter.test.mjs`: local adapter contracts, mock decisions, process failure paths.
- `PI_NOMOS_BIN=/absolute/path/nomos node integrations/nomos/smoke-real.mjs`: real binary, disposable Git repository.
- With locked dependencies installed and build complete, run `cd packages/coding-agent && ../../node_modules/.bin/vitest run --reporter=verbose test/suite/nomos-integration.test.ts` with the same binary environment variable. Actual FineCode AgentSession + Nomos, simulated provider. If absent, this test skips; skip is not PASS. CI sets the binary explicitly.
- Canonical repository checks: `python scripts/harness.py`; `python -m unittest discover -s tests -v`.

## Gates (initial state; see CI evidence for actual outcomes)

G0 contracts: documented; validate real release behavior. G1 adapter tests: implemented, require run. G2 release download/digest/CLI: implemented, require run. G3 real runtime + Nomos: implemented, require run. G4 Git hooks/independent mandatory CI: GAP until exercised and enforcement verified externally. G5 session-start/agent_before_settle final validation: GAP. G6 MCP/Mneme: GAP. G7 concurrency/worktrees/OS isolation: GAP. G8 comparative ablation on task quality/cost: GAP, paid inference not authorized. No security, maturity, release or production readiness claim.

Sources: https://github.com/mgantlett/nomos/tree/v4.49.1 ; FineCode packages/coding-agent/docs/extensions.md; FineCode packages/coding-agent/test/suite/harness.ts. Architectural decision: separate processes, explicit opt-in, no changes to core.

## Additional controls and declared scope

- G4: **PASS** for the exercised controls. CI tests real native Git hooks and `verify`; GitHub API inspection on 2026-12-29 found active ruleset `29912669` targeting `~DEFAULT_BRANCH` and requiring status check `verify`. This branch does not change the ruleset.
- G5: **PASS** in Linux CI and the local Windows run for session orientation, `agent_before_settle`, bounded continuation, and visible NOT VERIFIED behavior. The Windows fixture uses a per-fixture `GOTMPDIR`, `GOFLAGS=-work`, and retrying temporary cleanup; these are test setup only. This is not a hard stop of the external runtime or proof of semantic correctness; aborted sessions remain unverified.
- G6: **PASS** for the bounded recall path over real Nomos MCP stdio, with separate databases per canonical workspace. Manual decision/reflection/axiom entries remain advisory, not verified lessons. Receipt-gated distillation and cross-project/arbitrary server access are not implemented or claimed.
- G7: **PASS** for the tested scope: per-session single-flight, two concurrent sessions sharing one workspace state, linked-checkout separation, and a non-root network-disabled Docker run. Native Nomos task lease/2PC is not used by this extension and is **NOT_APPLICABLE**; the integration does not claim task orchestration or process-wide mutual exclusion. The opt-in extension is not a security boundary: trusted loader, executable, policy, state and external OS sandbox remain essential.
- G8: **NOT_APPLICABLE to merging this experimental adapter as scoped**: it makes no general quality/cost superiority claim, and the pre-registered screening pilot found that L2 rejected no additional bad candidate but did reject one additional good candidate; L3-pre added no detections over L2. The pre-registered interpretation therefore prefers L1 for that authored corpus, so the larger real-task benchmark is not triggered for this merge. This is not evidence of real-agent quality or cost improvement. If representative quality/cost claims become a requirement, G8 remains **GAP** until the paired A/B/C/D experiment is run with held-out tasks, the same model/seeds/budgets, an independent oracle and complete costs. No paid inference was used or authorized.

## Observed evidence (2026-12-29)

At PR head `9deffbb4a8`, GitHub Actions runs `52587472196` and `52587482172` (`nomos-integration`), `52587482218` (`opencode-candidate`), `52587472372` and `52587482217` (`repository-harness`) all completed successfully. Their checks cover the adapter contracts, immutable release checksum/CLI, real hooks and lifecycle, scoped memory, worktrees, sandbox, decision pilot, FineCode runtime, headless OpenCode candidate, and SDK. The local Windows run used Nomos v4.49.1; its `nomos_Windows_x86_64.zip` SHA-256 `a1d8cf6a6c00eed5abe19c91e85419bfa5ca28494239ab2b8b8f01a5261d2b28` matched the release `checksums.txt`. `node --test integrations/nomos/real-gates.test.mjs` passed 5/5 on Windows after the test-only setup adjustments above. The synthetic pilot output was `cases=14`, `L2vsL1.additionalBadRejected=[]`, `L2vsL1.additionalGoodRejected=["valid-helper"]`, and `L3preVsL2.additionalBadRejected=[]`, `L3preVsL2.additionalGoodRejected=[]`.

No security, maturity, release or production-readiness claim is made. No ruleset or main-branch change was made by this branch.

## Decision pilot

See [pre-registered protocol](benchmark-protocol.md). Run `node integrations/nomos/benchmark.mjs` after locked dependencies are installed, with the verified Nomos binary. The comparison is limited to synthetic patch detection and local tool latency, not real-agent quality, token cost, repair behavior or production security. No optional feature gate is silently marked PASS.

## Arena transfer investigation

See [evidence and remaining gates](arena-evidence.md). The synthetic decision pilot and real-agent Arena results measure different properties. Run `node integrations/nomos/arena-analysis.mjs` for offline scoring of public trial metadata. The adapter now forwards session orientation to the model prompt and generic post-tool advisories to tool results; this is not a reproduction of the Arena adapter, its settings, or model performance.
