# Admin study stats

Use `GET /api/admin/stats` with the bearer token configured by `STATS_TOKEN`.
The default window covers the last 24 hours. Both bounds are inclusive.
An explicit `since` overrides the start calculated from `hours` and `until`.

## Excluding accounts

Use `?hours=24&excludeUserIds=00000000-0000-4000-8000-000000000001` with the account UUID substituted.
An ID avoids putting an email address in request logs.
Alternatively use `?excludeEmails=jonathan@example.org` with the actual address.
URL encode values, including any plus sign as `%2B`.

Both options accept repeated parameters or comma separated lists of up to 50 entries each.
Matching ignores surrounding whitespace and email case. Empty or malformed entries return HTTP 400.
Either match excludes the account from study counts, new users, grants, MCP events and feedback throughout this response.
Anonymous records and OAuth client registrations remain included. No account is excluded by default.

## Reading study

Each of `study.mcp`, `study.web`, `study.unknown` and `study.total` contains three counts.

- `sessions` counts study sessions started in the window.
- `activities` counts session activities completed in the window, including those from earlier sessions.
- `users` counts distinct owners of either kind of record.

The API records the channel that created the session. Activities inherit that channel even if the learner resumes elsewhere.
Sessions without recorded origin, including those predating migration 0044, appear under `unknown`.
The total deduplicates users across all channels. `study.bothUsers` counts users represented in both MCP and web.
Subtract it from each channel's user count to find users seen on only one known channel.

MCP calls can read or resume existing work. They remain in the original event statistics.
Attempts, review logs, diagnostic results and progress updates do not add separate activities.
