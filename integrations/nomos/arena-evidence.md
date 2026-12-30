# Arena evidence and transfer gates — 2026-12-16

## Sources and observed configurations
Historical Claude Code 2.1.308 cohort: [PR 4](https://github.com/frontier-harness-eval/arena/pull/4) GLM-5.3-Flash, Nomos 4.34.1, Harbor [job](https://hub.harborframework.com/jobs/a0aa3735-65fe-4b08-87fc-518613eaea75), [adapter revision](https://gist.github.com/mgantlett/35b5891c43c2d28a7b67d140257e287c/38f78e57a777eecd7032555a2d10ce357150e02e); [PR 5](https://github.com/frontier-harness-eval/arena/pull/5) DeepSeek, Nomos 4.34.0, Harbor [job](https://hub.harborframework.com/jobs/7eeca9ac-4f96-405a-b9b4-02ff239e4f79), [adapter revision](https://gist.github.com/mgantlett/35b5891c43c2d28a7b67d140257e287c/78f0798fbf2c4cb28fa842c0ca892afb83e9ce08).
Merged submissions state container-sandbox pre/post hooks, task-specific budget 65% warning / 80% critical, read-spiral protection, disabled WebSearch/WebFetch, max effort. GLM submission also states 92% final deadline. These are submitter-declared settings, not a byte-for-byte execution audit.

OpenCode 2.4.3 + Nomos 4.39.1 cohort: [18](https://github.com/frontier-harness-eval/arena/pull/18), [19](https://github.com/frontier-harness-eval/arena/pull/19), [20](https://github.com/frontier-harness-eval/arena/pull/20), [21](https://github.com/frontier-harness-eval/arena/pull/21), [22](https://github.com/frontier-harness-eval/arena/pull/22), all merged. [Pinned adapter](https://gist.github.com/mgantlett/35b5891c43c2d28a7b67d140257e287c/b8cf02a92ea11ec67cdbbb51c663264bec9b8577). Declared Turn-0 cache-stable injection, container hooks, shell/heredoc verification, 65/80 pacing, read spiral protection, native web tools disabled; Muse xhigh rather than max. Different OpenCode version (baseline 2.2.7), potentially different provider and execution settings. Not a causal ablation. Raw integrity flags retained, pass flags count as failures; 1 infra outcome excluded. PR [67](https://github.com/frontier-harness-eval/arena/pull/67) open as of audit identifies missing reasoning tokens in OpenCode community cost accounting. Treat cost as UNKNOWN_EXTERNAL for Nomos OpenCode cohort. Do not impute zero tokens.

The two trial JSON files are derived subsets of the immutable public Arena snapshots specified in their source fields, filtered to listed arms/models and remapped only the harness/model indices. They contain outcome and telemetry metadata, not task instructions, hidden tests, or solutions. No benchmark task solution is used in agent context. Run `node integrations/nomos/arena-analysis.mjs` for reproducible aggregate and per-task comparison. Times are sums per successful trial, not necessarily the official task-weighted display. Incomplete cost/timing becomes null; quoted price is list-price estimate, not invoice. No independence of repeats or statistical significance assumed.

## Gate status
| Gate | Status | Evidence / blocker |
|---|---|---|
| A0 Original submission identity | PASS | 7 merged PRs, historical and current cohorts distinguished |
| A1 Raw per-trial outcome scoring | PASS (data recovered) | 600 historical and 2000 current selected rows, 25 tasks, 4 trials, flags and infra retained |
| A2 Exact adapter revision IDs | PASS | immutable Gist references in submitted manifests |
| A3 Exact adapter content and full raw trajectories | UNKNOWN_EXTERNAL | Gist and Harbor job fetch inaccessible in session, no byte-level reproduction |
| A4 Operational configuration | PASS (declared) | lifecycle, pacing, container mode, lookup restrictions; exact argv and prompts remain A3 |
| A5 Current cost validity | UNKNOWN_EXTERNAL | PR 67 not merged; reasoning counts missing, provider pricing not invoices |
| A6 Causal ablation and Pi transfer | GAP | real model controlled comparison not executed |
| A7 FineCode model-visible control parity | GAP until CI verifies local tests | orientation and post-hook response fixes are a proxy, not exact Arena adapter |
| A8 Live benchmark | GAP | no paid inference authorized; no production or economic superiority claims |

## Next decision
Timeout reduction is a concrete signal: Nomos OpenCode 12 vs 52 baseline timeouts, 428/499 vs 398/500 successes; older Claude Code cohort 171/200 vs 158/200. No claim of causality or universal transfer. Prioritize a controlled real-model comparison of identical FineCode versions, providers, task budgets, tool exposure and evaluator, with standard, pacing-only and full runtime hooks arms; no memory or task orchestration unless required. Predefine success/cost/timeout margins and infrastructure handling before executing. Avoid repeating all gates or building an equivalent platform without demonstrated benefit.
