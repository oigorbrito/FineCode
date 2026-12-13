# Harness and provider controls — 2026-12-12

Evidence checkpoint, not selection. No changes to official weights or quality margin. Models are controls; harness-model interaction must not be averaged away.

## Direct protocol implementation

Pinned Freehand microsoft/FreeHand 67a968330f376e5b3791e2778caf27cd908c5781, src/freehand/runtime/providers.py blob 5ac29f5cd313489b5d8abaf005b720585a1a0d77: Responses, Chat, Anthropic classes and Copilot(Chat). Three general wire families implemented; Copilot specialized connector not counted as fourth general protocol. Chat supports vendor-specific reasoning and tool metadata. Conversion through Responses drops incompatible encrypted reasoning or vendor fields. This is source evidence, not demonstrated lossless migration or economic routing. docs/config.md blob a19f21741fda886696233be06ea37df03f3892e6 documents connection snapshots, local endpoints, retry limits; pyproject.toml blob a32b933a7c9065c92779b792a6ccd9dcb10fa089 declares MIT, alpha, Python >=3.10, three main dependencies, uv.lock present. tests/test_provider_conformance.py blob be3b4beb397b2905b99ef6f874fe5f03bbf8cff4 includes real-format synthetic SSE, Gemini signatures, Mistral IDs, effort preservation, truncation and cache cost fixtures.

Pinned Codex openai/codex 8a04cbe3e1a7edeae9578cef9aa5ab4ba9f704a4, codex-rs/model-provider-info/src/lib.rs blob f50adc0421cd21b96e4ac07758b6c9fb7f8f4e39: WireApi Responses only; deserializer explicitly rejects chat. Custom Responses endpoints including Ollama/LM Studio remain possible. One of three general protocol families directly implemented at this boundary, not a count of accessible providers. Other wire protocols need external translation. Count is descriptive, not an official engineering score. Test end-to-end tool IDs, reasoning, effort, cache, error and all-in accounting before rating. Local git ls-remote failed DNS; no independent native tests executed.

## Matched harness comparisons

JevAgentHarness/JevAgentHarness f2932199e1ef1d9f089b51d39430c87be0f560b5, bench/results/test_argon_flash_per_task.csv blob 70f2a72f0007d2a4e708aa3d7eb2c0aa4bd9d4d1 and test_flash_lite_per_task.csv blob f34c6aeafe003bc1220becb95a1eb2b2bf5bba24. Previous independent calculations: 74 matching task IDs, 50000 paired resamples, LCG seed20261212 reset per comparison, multiplier1664525 increment1013904223 modulo2^32, percentile indices1250/48750. Relative to mini-swe-agent with same policy; savings positive means lower CPA.

| Campaign/policy | Comparator | Quality delta pp | Quality CI pp | CPA saving % | CPA saving CI % |
|---|---|---:|---|---:|---|
| Argon fixed | Pi | -13.51 | [-24.32,-2.70] | 14.93 | [-6.53,31.67] |
| Argon fixed | DSH | 0 | [-10.81,10.81] | -3.88 | [-34.29,19.37] |
| Argon/Flash Jev | Pi | -14.86 | [-24.32,-5.41] | 12.19 | [-9.85,29.17] |
| Argon/Flash Jev | DSH | -4.05 | [-13.51,4.05] | -18.35 | [-54.53,6.81] |
| Flash-Lite Jev | Pi | -6.76 | [-18.92,5.41] | -44.00 | [-89.26,-10.56] |
| Flash-Lite Jev | DSH | 2.70 | [-8.11,13.51] | -98.45 | [-167.90,-49.00] |

Pi routed Argon/Flash quality GAP relative to mini-swe-agent in that contrast only. Flash-Lite competitors have higher CPA; no general harness elimination. Fixed arm repeats across campaigns, not independent evidence. No familywise inference asserted. mini-swe-agent is experimental reference, not selected harness.

## Independent benchmark and external report

FrontierHarness frontier-harness-eval/eval 84a29789534af5b316df642be279c23c84caa2e4 README: 22 configs x5 models x62 tasks x4 attempts; fixed common proxy LiteLLM/Baseten max effort. Point aggregate three-objective Pareto (quality, CPA, time per pass): Codex 61.1%, $0.937, 43m48s; ZCode 61.9%, $1.06, 57m08s; OpenCode v2 57.3%, $0.978, 43m43s. Not per-model or uncertainty-aware dominance. List-price tokens not full cost. Raw task data unavailable in inspected repository. Freehand not in that campaign.
Independent owner-uploaded research branch research/parecer-independente-2026-12-12 commit 743a213921fcdd8a4288cef9f86f64fa92d39f87: aggregate evidence favors fixed per-task policy as provisional default; matched-mixture startup router CPA delta -1.1% CI [-4.86,2.62]; clean retry DeepSWE quality CI [-6.22,6.09]; native session migration failures. No raw data reproduction or ZIP hash verification. Independent evaluator more conservative than canonical bootstrap; use only as complementary robustness check, not retroactive gate replacement. Branch preserved. Freehand paper https://arxiv.org/abs/2612.02442 is a lead for interaction evidence; raw task records not recovered. No universal winner, no paid inference.

Next evidence: executable native conformance and matched per-task data; compare complete fixed and routed systems against relevant cheap and strong controls; do not assign arbitrary provider-count points.
