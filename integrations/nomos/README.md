# FineCode + Nomos — experimental integration

This opt-in adapter runs Nomos as an external process; it does not modify FineCode's vendored Pi core or fork Nomos. No paid inference or upstream change. Baseline: FineCode c1d66660f4d5368da68c64fe6a040a6fc50174e1 (distribution 0.0.1; core workspace dependencies 1.6.0), Nomos v4.49.1 (release commit f1c4516c79be7413655d1c4ddf1ef5c27e099269). Do not assume the distribution is equivalent to upstream Pi v1.10.0.

## Use in an isolated disposable workspace

Obtain and verify the Nomos release binary outside the writable workspace. Export PI_NOMOS_BIN as its absolute path. Run FineCode with explicit extension path: `finecode -e /absolute/path/to/FineCode/integrations/nomos/extension.ts`. Do not use this prototype to protect production workloads.

The adapter translates read/write/edit/bash events to Nomos generic JSON stdin hooks and denies unknown tools/arguments, deny/ask, invalid responses, transport errors. Post-tool advisories are feedback, not rollback. A post-tool fault blocks subsequent intercepted calls until session restart; already preflighted concurrent calls may still run. No enforcement claim for direct user shell, other extensions, subprocess internals, bypassed extension loading, altered policies/binary, OS permissions, or CI branch rules. The binary and extension must be trusted. Git hooks are not mandatory security boundaries.

## Verification

- `node --test integrations/nomos/adapter.test.mjs`: local adapter contracts, mock decisions, process failure paths.
- `PI_NOMOS_BIN=/absolute/path/nomos node integrations/nomos/smoke-real.mjs`: real binary, disposable Git repository.
- With locked dependencies installed and build complete, run `cd packages/coding-agent && ../../node_modules/.bin/vitest run --reporter=verbose test/suite/nomos-integration.test.ts` with the same binary environment variable. Actual FineCode AgentSession + Nomos, simulated provider. If absent, this test skips; skip is not PASS. CI sets the binary explicitly.
- Canonical repository checks: `python scripts/harness.py`; `python -m unittest discover -s tests -v`.

## Gates (initial state; see CI evidence for actual outcomes)

G0 contracts: documented; validate real release behavior. G1 adapter tests: implemented, require run. G2 release download/digest/CLI: implemented, require run. G3 real runtime + Nomos: implemented, require run. G4 Git hooks/independent mandatory CI: GAP until exercised and enforcement verified externally. G5 session-start/agent_before_settle final validation: GAP. G6 MCP/Mneme: GAP. G7 concurrency/worktrees/OS isolation: GAP. G8 comparative ablation on task quality/cost: GAP, paid inference not authorized. No security, maturity, release or production readiness claim.

Sources: https://github.com/mgantlett/nomos/tree/v4.49.1 ; FineCode packages/coding-agent/docs/extensions.md; FineCode packages/coding-agent/test/suite/harness.ts. Architectural decision: separate processes, explicit opt-in, no changes to core.
