# Customer Voice Launch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Launch Customer Voice as it works today by proving the in-progress Cari surface is already on `main`, getting a human to approve the quality bar, and only then turning Cari and the AI summary on.

**Architecture:** No new product behavior. `main` of `sisisabia58/ELVSentiment_v2` is already commit `f228fe1fcf987a153dcf586251982dac59ea39dd`, the head of open PR https://github.com/sisisabia58/ELVsentiment/pull/8. Cari stays behind `CARI_SEKARANG_ENABLED` in `apps/web/src/monitor/search/feature.ts`. The summary UI stays behind `CARI_AI_PROVIDER` via `cariAiUiEnabled`, and the worker calls Gemini or OpenCode from that same variable. The quality bar is the human-written `config/eval-criteria.json` plus `eval_criteria` in `config/launch-approvals.json`. The running app does not read those two files; the plan's order is what keeps the flags off until the bar is approved.

**Tech Stack:** Next.js 16.4.5 / React 19 / TypeScript / Vitest 5 (`npm test --prefix apps/web`), Python 3.12 worker (`apps/worker/.venv/bin/pytest`), `eval/gate.py`, Railway service variables on the web service (`apps/web/railway.toml`) and the worker service (`apps/worker/railway.toml`).

**Spec:** `/cursor/stores/bc-fe0800a6-33d8-4b3b-b781-f121d02b165c/docs/product-roadmap.md`, section `Now — Launch` only. `GLOSSARY.md` is not in this repo and not at `/workspace/GLOSSARY.md`. This launch does not change lenses.

## Global Constraints

- Launch the Customer Voice product as it works today. This build does not include lens work.
- Finish the Cari work already in progress, and turn Cari on.
- Turn on the AI summary.
- Approve the quality bar for Cari and the AI summary before they go live.
- Do not implement the lens release, the product UI replacement, Google News, a YouTube change, billing, plans, quotas, team invites, alerts, posting, or replies. Those are a later plan.
- Leave `config/cari-providers.json` unchanged. YouTube is already `"provider": "scrapeatlas"`. The `web` row stays `"provider": "off"`. That row is not a Google News launch.
- Do not edit Cari UI, readiness, tokens, fonts, or the sonar wordmark. PR #8's deferred minors stay deferred.
- Do not change the code defaults. `cariSekarangEnabled` is true only for `CARI_SEKARANG_ENABLED` values `1` or `true` (trimmed, case-insensitive). Unset stays off. `cariAiProvider` defaults to `demo`. `cariAiUiEnabled` is false for `demo`, empty, and `off`.
- The repository does not choose the four rates in `config/eval-criteria.json`. A human supplies them. Do not invent `0`, `0.15`, or `1` and commit that.
- Change only `eval_criteria` inside `config/launch-approvals.json`. Leave every other key as it is today. `python eval/launch_gate.py` keeps printing `blocked` and exiting `2`.
- Do not set `CARI_MORE_ENABLED`, `CARI_PROVIDER_MODE=fixture`, or `PANTAU_FILTER_TRIAGE_ENABLED`.
- No live provider or model call in tests. No secret value is read into the plan, printed, or committed. `GEMINI_API_KEY`, `OPENCODE_API_KEY`, and `SCRAPEATLAS_API_KEY` are set with `railway variable set <NAME> --stdin`.
- Tasks 3 and 4 do not start until Task 2's test passes on the commit that will be deployed. Setting the Railway variables before that is a launch failure.
- Worker checks: `PYTHONPATH=eval apps/worker/.venv/bin/pytest <path> -q` from the repo root. Web checks: `npm test --prefix apps/web -- <paths>`.
- Commit only Task 2, and only after its test passes. Tasks 1, 3, and 4 change no repo file.

## File Map

| Path | Responsibility |
|---|---|
| `apps/web/src/monitor/search/feature.ts` | `cariSekarangEnabled`, `cariAiProvider`, `cariAiUiEnabled`. Already the launch switch. Not edited. |
| `apps/web/src/app/cari/page.tsx`, `apps/web/src/app/cari/riwayat/page.tsx`, `apps/web/src/app/cari/[id]/page.tsx`, `apps/web/src/app/api/cari/[id]/route.ts` | Return not found unless `cariSekarangEnabled()` is true. Not edited. |
| `apps/web/src/components/monitor/shell.tsx` | CARI nav (`/cari`, `/cari/riwayat`) when `searchEnabled`. Not edited. |
| `apps/web/src/components/monitor/cari/search-screen.tsx` | `showSummary` when `aiEnabled` and `summaryStatus !== "skipped"`. Not edited. |
| `apps/worker/sentiment_monitor/instant_search.py` | `_ai_provider` reads `CARI_AI_PROVIDER` (default `demo`). `_create_llm` sends `opencode` to OpenCode and everything else through `create_gemini`. `off` sets `summary_status='skipped'`. Not edited. |
| `apps/worker/sentiment_monitor/gemini.py` | `create_gemini`: `demo` returns `DemoGemini`; `gemini` requires `GEMINI_API_KEY` or raises `GeminiError("missing_key")`; any other value raises `GeminiError("unsupported_provider")`. Default model `gemini-3.5-flash-lite`. Not edited. |
| `apps/worker/sentiment_monitor/opencode.py` | `create_opencode` requires `OPENCODE_API_KEY` or raises `GeminiError("missing_key")`. Default model `deepseek-v4.1-flash`. Not edited. |
| `config/eval-criteria.json` | Human-approved quality bar. Today `approved` is false and the four rates are null. |
| `config/launch-approvals.json` | `eval_criteria` records that the bar is approved. Other keys stay put. |
| `eval/gate.py` | Exit `2` while `approved` is not true, `includes_informal_indonesian` is not true, any rate is null, or a label row has `launch_set` other than true. Exit `1` when a rate misses. Exit `0` when every check passes. Not edited. |
| `eval/test_customer_voice_quality_bar.py` | New test. Proves the human approved the bar and did not flip the other launch flags. |
| `apps/web/railway.toml` | Web service: `dockerfilePath = "deploy/web.Dockerfile"`, `startCommand = "npm run start"`, `healthcheckPath = "/masuk"`. |
| `apps/worker/railway.toml` | Worker service: `dockerfilePath = "deploy/worker.Dockerfile"`, `startCommand = "python -m sentiment_monitor.scheduler"`. |

The Railway service names are not in the repo. Discover them. Do not guess `web` or `worker`.

---

### Task 1: Prove the in-progress Cari work is already the launch surface

**Files:**
- Modify: none
- Test: `apps/web/src/monitor/search/feature.test.ts`
- Test: `apps/web/src/monitor/search/readiness.test.ts`
- Test: `apps/web/src/components/monitor/bits.test.tsx`
- Test: `apps/web/src/app/cari/page.test.tsx`
- Test: `apps/web/src/app/cari/riwayat/page.test.tsx`
- Test: `apps/web/src/app/api/cari/[id]/route.test.ts`

**Interfaces:**
- Consumes: nothing from an earlier task.
- Produces: the launch tree at or after `f228fe1fcf987a153dcf586251982dac59ea39dd`. Later tasks call these existing functions and do not redefine them:
  - `cariSekarangEnabled(env?: Env): boolean` with `Env = Record<string, string | undefined>`
  - `cariAiProvider(env?: Env): string`
  - `cariAiUiEnabled(env?: Env): boolean`
  - `cariReadiness(input: CariReadinessInput): CariReadiness` with `phase: "loading" | "final" | "timeout"`
  - constants `CARI_MIN_LOADER_MS = 800`, `CARI_CAP_MS = 90000`, `CARI_RECHECK_MS = 30000`

Open PR https://github.com/sisisabia58/ELVsentiment/pull/8 (`feat/cari-motion-refresh`, 14 commits, base `feature/elvsentiment-ux-refresh`) is the Cari work in progress. Its head SHA is `f228fe1fcf987a153dcf586251982dac59ea39dd`. This repo's `main` is that same SHA. `sisisabia58/ELVSentiment_v2` has no open pull request. The motion plan `docs/superpowers/plans/2026-12-01-cari-motion-visual-refresh.md` is already in the tree (`SonarMark` with `data-sonar-mark`, `cariReadiness`, the final-only loader). Do not rebuild it. Do not open a second PR for it. Do not merge that plan's deferred minors.

- [ ] **Step 1: Prove the PR head is this repo's main**

Run from the repo root:

```bash
git rev-parse HEAD
git merge-base --is-ancestor f228fe1fcf987a153dcf586251982dac59ea39dd HEAD
```

Expected: the first command prints `f228fe1fcf987a153dcf586251982dac59ea39dd`. The second command exits 0.

If the ancestor check exits non-zero, stop. The Cari surface to finish is that commit, not a new UI. Do not start Tasks 2–4.

- [ ] **Step 2: Run the existing Cari launch tests**

Run:

```bash
npm test --prefix apps/web -- src/monitor/search/feature.test.ts src/monitor/search/readiness.test.ts src/components/monitor/bits.test.tsx src/app/cari/page.test.tsx src/app/cari/riwayat/page.test.tsx src/app/api/cari/[id]/route.test.ts
```

Expected: `Test Files  6 passed` and `Tests  31 passed`. These tests already pass on `f228fe1`. A pass means the in-progress Cari work is finished in this repo: the flag still defaults off, `/cari` is not found while it is off, the sonar mark renders, and a failed search is terminal.

If a test fails, fix only that failure inside the file the failure names. Do not add screens, sources, or a lens.

- [ ] **Step 3: Leave the Cari code alone**

Do not edit `apps/web/src/monitor/search/feature.ts`, `apps/web/src/monitor/search/readiness.ts`, `apps/web/src/components/monitor/cari/`, `apps/web/src/components/monitor/shell.tsx`, `apps/web/src/components/monitor/bits.tsx`, or `config/cari-providers.json`.

There is no commit for this task.

### Task 2: Approve the quality bar before Cari or the summary goes live

**Files:**
- Create: `eval/test_customer_voice_quality_bar.py`
- Modify: `config/eval-criteria.json`
- Modify: `config/launch-approvals.json` (the `eval_criteria` key only)
- Test: `eval/test_customer_voice_quality_bar.py`
- Do not modify: `eval/gate.py`, `eval/launch_gate.py`, `eval/test_gate.py`, `eval/test_launch_gate.py`, `eval/format-sample.jsonl`

**Interfaces:**
- Consumes: `evaluate(labels_path, predictions_path, criteria_path) -> int` from `eval/gate.py` (exit `2` unapproved, `1` missed rate, `0` pass). `launch_allowed(flags: dict) -> bool` from `eval/launch_gate.py`.
- Produces: `config/eval-criteria.json` with `approved: true`, `includes_informal_indonesian: true`, and the four rates as JSON numbers in `[0, 1]`. Produces `config/launch-approvals.json` with `eval_criteria: true` and every other key unchanged.

`eval/format-sample.jsonl` has `"launch_set": false`. `evaluate` on that file stays exit `2` even after this task, because a label row is not a launch row. `eval/test_gate.py::test_committed_criteria_block_launch` must keep passing. Do not flip `launch_set` on the format sample. The new test is the approval proof. The app never imports `eval-criteria.json`; do not add a runtime read.

- [ ] **Step 1: Write the failing test**

Create `eval/test_customer_voice_quality_bar.py`:

```python
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RATE_KEYS = (
    "relevance_max_error_rate",
    "sentiment_max_error_rate",
    "topic_min_exact_agreement",
    "uncertain_routing_min_recall",
)
UNCHANGED_FLAGS = {
    "stack_reviewed": False,
    "credential_policy": True,
    "scoring_policy": True,
    "topic_labels": True,
    "topic_counting": True,
    "overview_formula": False,
    "jev_fallback_rule": False,
    "eval_criteria": False,
    "threads_public_search_demonstrated": False,
    "x_cost_understood": False,
    "reduced_source_launch": None,
    "high_impact": False,
}


def test_customer_voice_quality_bar_is_approved():
    criteria = json.loads((ROOT / "config" / "eval-criteria.json").read_text(encoding="utf-8"))
    flags = json.loads((ROOT / "config" / "launch-approvals.json").read_text(encoding="utf-8"))
    assert set(criteria) == {"approved", "includes_informal_indonesian", *RATE_KEYS}
    assert criteria["approved"] is True
    assert criteria["includes_informal_indonesian"] is True
    for key in RATE_KEYS:
        value = criteria[key]
        assert isinstance(value, (int, float)) and not isinstance(value, bool)
        assert 0 <= value <= 1
    assert flags["eval_criteria"] is True
    recorded = dict(flags)
    recorded["eval_criteria"] = False
    assert recorded == UNCHANGED_FLAGS
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```bash
PYTHONPATH=eval apps/worker/.venv/bin/pytest eval/test_customer_voice_quality_bar.py::test_customer_voice_quality_bar_is_approved -q
```

Expected: FAIL. `config/eval-criteria.json` today is `approved: false`, `includes_informal_indonesian: false`, and all four rates `null`. The assertion on `criteria["approved"] is True` fails.

- [ ] **Step 3: Human writes the four rates, then record the approval**

Stop until a human has supplied the four numbers. Do not choose them. Each number is in `[0, 1]`. `includes_informal_indonesian` is `true` because `eval/gate.py` returns `2` while it is false. That boolean is part of the approval, not a fifth rate.

The human exports the numbers, and only then this command writes `config/eval-criteria.json`. An unset variable makes the command exit before it writes:

```bash
python3 - <<'PY'
import json, os
from pathlib import Path

names = (
    "QUALITY_RELEVANCE_MAX_ERROR_RATE",
    "QUALITY_SENTIMENT_MAX_ERROR_RATE",
    "QUALITY_TOPIC_MIN_EXACT_AGREEMENT",
    "QUALITY_UNCERTAIN_ROUTING_MIN_RECALL",
)
keys = (
    "relevance_max_error_rate",
    "sentiment_max_error_rate",
    "topic_min_exact_agreement",
    "uncertain_routing_min_recall",
)
parsed = {}
for name, key in zip(names, keys):
    raw = os.environ[name]
    value = float(raw)
    if not 0 <= value <= 1:
        raise SystemExit(f"{key} out of range: {raw}")
    parsed[key] = value
doc = {
    "approved": True,
    "includes_informal_indonesian": True,
    **parsed,
}
Path("config/eval-criteria.json").write_text(json.dumps(doc, indent=2) + "\n", encoding="utf-8")
PY
```

In `config/launch-approvals.json`, change only this line:

```json
  "eval_criteria": false,
```

to:

```json
  "eval_criteria": true,
```

Leave `stack_reviewed`, `credential_policy`, `scoring_policy`, `topic_labels`, `topic_counting`, `overview_formula`, `jev_fallback_rule`, `threads_public_search_demonstrated`, `x_cost_understood`, `reduced_source_launch`, and `high_impact` exactly as they are.

- [ ] **Step 4: Run the tests to verify they pass**

Run:

```bash
PYTHONPATH=eval apps/worker/.venv/bin/pytest eval/test_customer_voice_quality_bar.py eval/test_gate.py eval/test_launch_gate.py -q
python eval/launch_gate.py; echo "exit=$?"
```

Expected: the pytest line is `5 passed`. `test_committed_criteria_block_launch` still passes because `eval/format-sample.jsonl` is not a launch label set. `test_committed_file_blocks` still passes because the other flags keep `launch_allowed` false. `launch_gate.py` prints `blocked` and `exit=2`.

- [ ] **Step 5: Commit**

```bash
git add eval/test_customer_voice_quality_bar.py config/eval-criteria.json config/launch-approvals.json
git commit -m "test: record the approved Customer Voice quality bar"
```

Do not commit if any rate is still null or if a rate was not supplied by the human.

### Task 3: Turn Cari on

**Files:**
- Modify: none in the repo
- Test: `apps/web/src/monitor/search/feature.test.ts` (already covers the flag; re-run it)

**Interfaces:**
- Consumes: `cariSekarangEnabled(env?: Env): boolean` from Task 1. True only when `CARI_SEKARANG_ENABLED` trims to `1` or `true`.
- Produces: Railway variable `CARI_SEKARANG_ENABLED=1` on the web service defined by `apps/web/railway.toml`. No new function.

Do not start until Task 2's test passes. Do not change `apps/web/src/monitor/search/feature.ts`. A code default of on would fail `cariSekarangEnabled({}) === false` in `feature.test.ts` and would turn every environment on.

The flag is read by the web process only. These return not found while it is off: `CariPageBody` in `apps/web/src/app/cari/page.tsx`, `apps/web/src/app/cari/riwayat/page.tsx`, `apps/web/src/app/cari/[id]/page.tsx`, and `GET` in `apps/web/src/app/api/cari/[id]/route.ts`. `WorkspaceShell` renders the CARI nav (`/cari`, `/cari/riwayat`) only when `searchEnabled` is true. The worker's `start_instant_search_worker` already polls with `env=os.environ` and does not read `CARI_SEKARANG_ENABLED`.

- [ ] **Step 1: Re-run the flag contract**

Run:

```bash
npm test --prefix apps/web -- src/monitor/search/feature.test.ts src/app/cari/page.test.tsx
```

Expected: both files passed. `enables only the explicit 1/true values` still expects unset to be false. That is the code contract. Production is the Railway variable, not a source change.

- [ ] **Step 2: Identify the web service**

From a Railway CLI session linked to the production project:

```bash
railway service list --json
```

Set `WEB_SERVICE` to the service whose config is `apps/web/railway.toml`: Dockerfile `deploy/web.Dockerfile`, start command `npm run start`, health check `/masuk`. If the JSON does not show the config path, stop and use the service the human names for that file. Do not guess a service name.

- [ ] **Step 3: Confirm the scrape credential is present, without printing it**

```bash
railway variable list --service "$WEB_SERVICE" --json | python3 -c '
import json, sys
data = json.load(sys.stdin)

def pick(payload, key):
    if isinstance(payload, dict) and key in payload and not isinstance(payload[key], (dict, list)):
        return payload[key]
    rows = payload if isinstance(payload, list) else []
    if isinstance(payload, dict):
        for name in ("variables", "edges"):
            if isinstance(payload.get(name), list):
                rows = payload[name]
                break
    for row in rows:
        if isinstance(row, dict) and (row.get("name") or row.get("key")) == key:
            return row.get("value")
    return None

key = pick(data, "SCRAPEATLAS_API_KEY")
if not isinstance(key, str) or not key.strip():
    raise SystemExit("SCRAPEATLAS_API_KEY missing")
print("SCRAPEATLAS_API_KEY set")
'
```

Expected: `SCRAPEATLAS_API_KEY set`. If it is missing, stop. The human sets it with `printf "%s" "$SCRAPEATLAS_API_KEY" | railway variable set SCRAPEATLAS_API_KEY --stdin --service "$WEB_SERVICE"`. Do not put the value in the command line or in git. The worker needs the same name on its own service; repeat the check there after Step 4's discovery if the worker is a separate service. Do not copy the value into the repo.

- [ ] **Step 4: Set the flag on the web service**

```bash
railway variable set CARI_SEKARANG_ENABLED=1 --service "$WEB_SERVICE"
```

Do not pass `--skip-deploys`. A variable change redeploys the service, which is what makes `cariSekarangEnabled()` read `1`. Do not set `CARI_MORE_ENABLED`.

- [ ] **Step 5: Prove the flag is on and the deploy succeeded**

```bash
railway variable list --service "$WEB_SERVICE" --json | python3 -c '
import json, sys
data = json.load(sys.stdin)

def pick(payload, key):
    if isinstance(payload, dict) and key in payload and not isinstance(payload[key], (dict, list)):
        return payload[key]
    rows = payload if isinstance(payload, list) else []
    if isinstance(payload, dict):
        for name in ("variables", "edges"):
            if isinstance(payload.get(name), list):
                rows = payload[name]
                break
    for row in rows:
        if isinstance(row, dict) and (row.get("name") or row.get("key")) == key:
            return row.get("value")
    return None

raw = pick(data, "CARI_SEKARANG_ENABLED")
normalized = raw.strip().lower() if isinstance(raw, str) else ""
if normalized not in {"1", "true"}:
    raise SystemExit("CARI_SEKARANG_ENABLED is off")
print("CARI_SEKARANG_ENABLED on")
'
railway deployment list --service "$WEB_SERVICE" --json
```

Expected: the Python prints `CARI_SEKARANG_ENABLED on`. The newest deployment `status` is `SUCCESS`. `FAILED` or `CRASHED` stops the task. There is no repo commit.

### Task 4: Turn on the AI summary

**Files:**
- Modify: none in the repo
- Test: `apps/web/src/monitor/search/feature.test.ts`
- Test: `apps/worker/tests/test_gemini.py`
- Test: `apps/worker/tests/test_opencode.py`

**Interfaces:**
- Consumes: `cariAiProvider(env?: Env): string` and `cariAiUiEnabled(env?: Env): boolean` from Task 1. Consumes `_ai_provider(env) -> str`, `_create_llm(env, conn=None)`, and `create_gemini(env, conn=None)`. `create_opencode(env, conn=None, opener=None) -> OpenCodeClient`.
- Produces: the same `CARI_AI_PROVIDER` value, either `gemini` or `opencode`, on the web service and the worker service. The worker also has the matching key: `GEMINI_API_KEY` for `gemini`, `OPENCODE_API_KEY` for `opencode`. No new function.

Do not start until Task 2's test passes. Do not change the default in `feature.ts` or `gemini.py`. Unset stays `demo`, and `demo` writes a zero-cost summary while `cariAiUiEnabled` hides it. `off` stores `summary_status='skipped'` and `SearchBody` hides the summary when status is `skipped`.

`cariAiUiEnabled` is true for `gemini` and for `opencode` only. The web process uses it for `workspace.cariAiEnabled`, which `SearchScreen` passes as `aiEnabled`. The worker's `start_instant_search_worker` passes `os.environ` into `run_instant_search_poll` and `run_question_cycle`, so the worker must carry the same provider or it will keep calling `DemoGemini`.

The human picks one provider. Both branches are fully specified. Do not set a third value: `create_gemini` raises `GeminiError("unsupported_provider")` for anything other than `demo` and `gemini`, and `_create_llm` only special-cases `opencode`.

- [ ] **Step 1: Re-run the provider contract**

Run:

```bash
npm test --prefix apps/web -- src/monitor/search/feature.test.ts
apps/worker/.venv/bin/pytest apps/worker/tests/test_gemini.py::test_create_gemini_defaults_to_demo_and_requires_explicit_live_mode apps/worker/tests/test_opencode.py::test_gemini_provider_is_unchanged_and_opencode_is_a_separate_client -q
```

Expected: the web file passes, and pytest prints `2 passed`. `create_gemini({"CARI_AI_PROVIDER": "gemini"})` raises `GeminiError` matching `missing_key`. `create_opencode({"CARI_AI_PROVIDER": "opencode"})` raises `GeminiError` matching `missing_key`. `create_gemini` with `opencode` raises `unsupported_provider`.

- [ ] **Step 2: Identify both services**

```bash
railway service list --json
```

`WEB_SERVICE` is the `apps/web/railway.toml` service from Task 3. `WORKER_SERVICE` is the service whose config is `apps/worker/railway.toml`: Dockerfile `deploy/worker.Dockerfile`, start command `python -m sentiment_monitor.scheduler`. Stop if either name is ambiguous.

- [ ] **Step 3: Set one live provider on both services**

Gemini branch. The key goes through stdin and is never echoed:

```bash
railway variable set CARI_AI_PROVIDER=gemini --service "$WEB_SERVICE"
railway variable set CARI_AI_PROVIDER=gemini --service "$WORKER_SERVICE"
printf "%s" "$GEMINI_API_KEY" | railway variable set GEMINI_API_KEY --stdin --service "$WORKER_SERVICE"
```

OpenCode branch, instead of the three commands above:

```bash
railway variable set CARI_AI_PROVIDER=opencode --service "$WEB_SERVICE"
railway variable set CARI_AI_PROVIDER=opencode --service "$WORKER_SERVICE"
printf "%s" "$OPENCODE_API_KEY" | railway variable set OPENCODE_API_KEY --stdin --service "$WORKER_SERVICE"
```

Leave `GEMINI_MODEL` and `OPENCODE_MODEL` unset unless the human names a model. Unset Gemini uses `gemini-3.5-flash-lite` (`GEMINI_DEFAULT_MODEL`). Unset OpenCode uses `deepseek-v4.1-flash` (`OPENCODE_DEFAULT_MODEL`). Do not set `CARI_AI_PROVIDER=demo` or `off`. Do not set `CARI_PROVIDER_MODE=fixture`.

- [ ] **Step 4: Prove both services match, without printing secrets**

```bash
python3 - <<'PY'
import json, os, subprocess, sys

def values(service):
    raw = subprocess.check_output(
        ["railway", "variable", "list", "--service", service, "--json"],
        text=True,
    )
    payload = json.loads(raw)

    def pick(key):
        if isinstance(payload, dict) and key in payload and not isinstance(payload[key], (dict, list)):
            return payload[key]
        rows = payload if isinstance(payload, list) else []
        if isinstance(payload, dict):
            for name in ("variables", "edges"):
                if isinstance(payload.get(name), list):
                    rows = payload[name]
                    break
        for row in rows:
            if isinstance(row, dict) and (row.get("name") or row.get("key")) == key:
                return row.get("value")
        return None

    return {key: pick(key) for key in ("CARI_AI_PROVIDER", "GEMINI_API_KEY", "OPENCODE_API_KEY", "CARI_PROVIDER_MODE")}

web = values(os.environ["WEB_SERVICE"])
worker = values(os.environ["WORKER_SERVICE"])
provider = (web["CARI_AI_PROVIDER"] or "").strip().lower()
if provider not in {"gemini", "opencode"}:
    raise SystemExit(f"web provider {provider!r} does not show the summary")
if (worker["CARI_AI_PROVIDER"] or "").strip().lower() != provider:
    raise SystemExit("web and worker CARI_AI_PROVIDER differ")
secret_name = "GEMINI_API_KEY" if provider == "gemini" else "OPENCODE_API_KEY"
secret = worker[secret_name]
if not isinstance(secret, str) or not secret.strip():
    raise SystemExit(f"worker {secret_name} missing")
mode = worker["CARI_PROVIDER_MODE"]
if isinstance(mode, str) and mode.strip().lower() not in {"", "live"}:
    raise SystemExit(f"CARI_PROVIDER_MODE is {mode.strip()!r}")
print(f"summary provider {provider} on web and worker; key set; mode live")
PY
railway deployment list --service "$WEB_SERVICE" --json
railway deployment list --service "$WORKER_SERVICE" --json
```

Expected: one line `summary provider gemini on web and worker; key set; mode live`, or the same line with `opencode`. Both newest deployments have `status` `SUCCESS`. The script must not print the key. There is no repo commit.

## Self-review

Spec coverage against `Now — Launch`:

1. Finish the Cari work already in progress — Task 1. The work is PR #8, and that commit is already `main`. The proof is the ancestor check plus the 31 existing tests. No second implementation.
2. Turn Cari on — Task 3. The switch is Railway `CARI_SEKARANG_ENABLED=1` on the web service. The code default stays off.
3. Turn on the AI summary — Task 4. The switch is `CARI_AI_PROVIDER=gemini` or `opencode` on web and worker, plus the matching key on the worker. `demo` and `off` leave the summary hidden.
4. Approve the quality bar before they go live — Task 2, and Tasks 3 and 4 cannot start until its test passes. The human file is `config/eval-criteria.json`. The human flag is `config/launch-approvals.json` key `eval_criteria`. The check is `eval/test_customer_voice_quality_bar.py`.

Not in this plan, on purpose: lens release, Brand & Media topics, crisis defaults, product UI replacement, Google News, YouTube changes, billing, teams, alerts, posting, replies. `GLOSSARY.md` is absent, so lenses are unchanged. `python eval/launch_gate.py` stays `blocked` because the other approval flags are a later decision.

Placeholder scan: the four rates are human inputs to a command that exits when they are missing. Service names come from `railway service list --json`, matched to the two `railway.toml` files. No `TBD`.

Type check: Tasks 3 and 4 use `cariSekarangEnabled`, `cariAiProvider`, and `cariAiUiEnabled` as Task 1 lists them. The provider strings are `demo`, `off`, `gemini`, and `opencode` in every task.

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-12-14-customer-voice-launch.md`. Two execution options:

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**
