# OpenCode candidate qualification (no production decision)

Compare Pi and OpenCode as peers; do not assume either is the final base. Arena OpenCode 2.4.3 + Nomos 4.39.1 had 428/499 successes vs OpenCode 2.2.7 398/500, Pi 391/500; nonmatched versions, providers and configs; costs for Nomos OpenCode UNKNOWN_EXTERNAL (Arena PR 67). Candidate experiment preserves the complete official motor and tests headless first. No upstream modifications, paid inference, user credentials, or change to FineCode dependencies.

## Gates
- O0: pin official binaries and SHA256 from GitHub release assets, exact Arena versions.
- O1: real headless CLI starts, runs one read against local scripted OpenAI-compatible endpoint, returns expected marker; no model inference. Nonroot network-none container.
- O2: same fixture with unmodified upstream generated Nomos plugin, trace of session-start/pre-tool/post-tool. Trace proves invocation, not every policy or model improvement. Upstream v4.39.1 plugin treats transport failure as null and only denies explicit deny; not fail-closed. No claim of security boundary.
- O3: SDK package resolves, in-process session create/get, plugin prompt admission with resume:false, no external listener, close. Separate disposable dependencies; top-level exact version, transitive resolution not frozen in this exploratory probe.
- O4: binary/distribution size, SDK dependency size descriptive. Headless mode does not shrink binary. True slim build and parity remain GAP until tested. Do not fork before evidence.
- O5: controlled real-model factorial Pi / Pi+Nomos / OpenCode / OpenCode+Nomos. GAP: no paid inference authorized. Same provider/model, tasks, version within each pair, tool/policy configuration, budget, independent verifier, token accounting, cluster by task. Compare quality, timeout, time, complete cost, complexity. Scripted test is not benchmark.
- O6: exact Arena adapter and live reproduction UNKNOWN_EXTERNAL (pinned Gist inaccessible in prior audit); plugin is upstream stock, not guaranteed same custom adapter.

SDK source: https://github.com/anomalyco/opencode/tree/v2.4.3/packages/sdk ; native plugin: https://github.com/mgantlett/nomos/blob/v4.39.1/substrate/cli/templates/hooks/nomos.ts.tmpl ; slim proposal: https://github.com/anomalyco/opencode/issues/69918. Prefer upstream CLI/SDK before custom build; investigate minimal distribution only if runtime performance justifies. Run statuses are established by CI logs, not this plan.
