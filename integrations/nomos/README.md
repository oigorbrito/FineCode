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

## Additional controls under validation

- G4: real native Git hooks and verify in a disposable repository; external mandatory status checks on actual main still require platform authority. Existing ruleset 27858949 applies to readiness-fixture/r6-base, not main. The GitHub App cannot read branch protection (403) or edit rulesets. Do not infer main protection.
- G5: orientation at session start, stop at agent_before_settle, at most one automatic repair continuation, visible NOT VERIFIED on rejection/transport failure. This is not a hard stop of the external runtime, nor proof of semantic correctness. Aborts are not verified.
- G6: expose only a bounded recall tool via real Nomos MCP stdio, with explicit per-canonical-workspace database paths. The upstream MCP recall method does not filter repo ID, so no shared DB is permitted. Manual decision/reflection/axiom entries are advisory, not verified lessons. Receipt-gated distillation still requires separate evidence. No cross-project or arbitrary server access.
- G7: single-flight admission, deny direct user shell, linked checkout test and a non-root network-disabled Docker test. Opt-in extension is not a security boundary: trusted loader, executable, policy, state and external OS sandbox remain essential. Native Nomos task lease/2PC and concurrent multi-agent contention still require tests.
- G8: no paid inference permitted. Scripted test results are functional evidence, not quality or cost improvement. A paired A/B/C/D experiment needs held-out tasks, same models/seeds/budgets, independent oracle and all costs; do not claim superiority.

All additional tests must actually run and pass; see workflow evidence. No ruleset or main change is made by this branch.

## Decision pilot

See [pre-registered protocol](benchmark-protocol.md). Run `node integrations/nomos/benchmark.mjs` after locked dependencies are installed, with the verified Nomos binary. The comparison is limited to synthetic patch detection and local tool latency, not real-agent quality, token cost, repair behavior or production security. No optional feature gate is silently marked PASS.

## Arena transfer investigation

See [evidence and remaining gates](arena-evidence.md). The synthetic decision pilot and real-agent Arena results measure different properties. Run `node integrations/nomos/arena-analysis.mjs` for offline scoring of public trial metadata. The adapter now forwards session orientation to the model prompt and generic post-tool advisories to tool results; this is not a reproduction of the Arena adapter, its settings, or model performance.
