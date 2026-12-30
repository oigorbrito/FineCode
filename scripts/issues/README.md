# Upstream Pi pull-request review

A local, read-only review tool for `earendil-works/pi`, the upstream Pi repository. It never writes to GitHub: requests use the REST API with explicit `GET` methods only.

1. **Sync.** Keeps a local copy of upstream issues and pull requests in `data/corpus.json`. The initial sync covers the last 120 days; later syncs run every 20 minutes and use the saved `since` cursor. Each sync also refreshes every currently open PR, so long-running open PRs remain visible. PRs found through both the issues and pull-request endpoints are deduplicated by number. Closed or merged PRs are fetched when updated within the sync window. Paginated timeline events are read for newly seen or updated PRs, and paginated commit lists are refreshed when a PR is first seen or its head changes.
2. **Review.** The web UI lists upstream PRs. Each card shows lifecycle state, branches, commits and observed changes. You can record a local decision (`Not reviewed`, `Port as-is`, `Adapt before porting`, or `Do not port`) and a private note. These are review markers only: no code is ported, merged, or otherwise integrated automatically.

The PR activity log deduplicates paginated GitHub timeline events and commit details, including lifecycle changes that occur between polling cycles. Timeline events are imported only from the shared sync cursor onward (120 days on first run); history already stored is not pruned. For GitHub-side notifications, use Watch settings for `earendil-works/pi`.

All state lives in `data/` (gitignored):

- `corpus.json`: local issue and PR copies, observed PR activity and commits, and PR review decisions and history
- `token`: the UI access token

A `triage.sqlite` file from the former issue-triage agent is no longer read and can be deleted.

Restarting the server preserves local decisions and sync cursors.

## Files

- `main.ts`: sync loop and HTTP server.
- `github.ts`: local corpus, read-only GitHub API access, and PR activity.
- `ui.html`: local review UI.
- `source-hooks.mjs`, `register.mjs`: run workspace packages from source, so no build is needed.

## Run

```bash
./scripts/issues/run.sh   # http://127.0.0.1:7788
```

Open `http://127.0.0.1:7788/?t=<token>` once, with the token from `scripts/issues/data/token`. The server then sets a cookie, so later visits don't need the token.

| Variable | Default | |
|---|---|---|
| `TRIAGE_CORPUS_DAYS` | `120` | Initial issue history; open PRs are listed regardless of age |
| `TRIAGE_SYNC_MINUTES` | `20` | Sync interval |
| `TRIAGE_PORT` | `7788` | Local port |
| `TRIAGE_SOCKET` | | Listen on this unix socket instead of the port, for a reverse proxy |
| `TRIAGE_DATA` | `scripts/issues/data` | State directory |

The variables keep their `TRIAGE_` prefix so existing configurations keep working.
