---
name: sync-daily-usage
description: Fill in the tracker's daily usage from the claude.ai usage page's daily spend chart. Use for the weekday scheduled run, or when the user says "sync usage", "fill in yesterday", "update from claude.ai".
---

# Sync daily usage

**Source of truth: the claude.ai daily spend chart** (Settings > Usage > "Daily spend by product"). Its day boundaries are UTC and they are the tracker's day boundaries: the chart's "Nov 3 (UTC)" bar is the tracker's 2026-11-03 row, no conversion. In the author's account the monthly spend limit also resets at the UTC month boundary, so a UTC month = a tracker month. Confirm the reset date on your own Usage page the first time.

Do **not** derive daily usage from `get_usage` month-to-date spend. It doesn't line up with the chart's UTC days (it ran about $11 higher than the chart's daily sum on 2026-11-05) and it would lump any gap into one day.

## First: make sure the month exists

Run `node scripts/usage.ts ensure-month`. If the current UTC month isn't in the tracker yet, this creates it from the latest earlier month (same allotment and target, **no days off**); otherwise it does nothing. Note in the report whether it created one, and that the user should say which weekdays are days off (or toggle them in the app under "Show all days"), since that changes the daily pace. The app does the same when it is opened in a new month, so whichever happens first wins.

## Which days to fill

Run from the repo root. A UTC day is final once it has ended (00:00 UTC), so:

1. Get today's UTC date: `date -u +%Y-%m-%d`. The target is **every UTC date before that** in the current UTC month that has `usage: null`, whether or not the tracker currently treats it as a workday (weekends and days off can have real spend, e.g. Friday evening in the Americas lands on Saturday UTC). Check with `node scripts/usage.ts show --all`. This also backfills any missed run.
2. Never fill a date whose tooltip says "in progress".
3. **Previous-month catch-up.** A month boundary can leave the previous month's last days unfilled (the 1st fell on a weekend, or a run was missed). If the current month has no logged day yet (no day with non-null `usage`) and the tracker has the previous month, also fill the previous month: every date after its last logged date through its last day, plus any workday there still null. Pick the previous month in the chart's date-range dropdown, read those dates, and write them like any others (use that month's file; see Writing). On the 1st, when no day of the current month has ended yet, this is all there is to fill. Once the current month has a logged day, skip this step and leave the dropdown alone.

## Reading the chart (built-in browser)

Use the app's built-in browser (tools named `mcp__Claude_Browser__*`, already loaded), signed in to claude.ai. Do **not** use Claude in Chrome: its tool refuses claude.ai Settings pages.

1. Open a **new** tab with `tabs_create`, then `navigate` it to `https://claude.ai/new#settings/usage`. The Settings modal opens on Usage. Wait about 4 seconds for the chart to load. The pane is phone-width, so the layout is narrow.
2. Scroll to "Daily spend by product". Check it shows **Daily** (not Weekly), **Group by Product**, and the current month's range.
3. Switch to the table view (the second icon next to Daily/Weekly) and read the **Total** column for each target date, with `get_page_text` or a screenshot. In the chart view, hover a bar and read the tooltip's `Total: $X` instead.
4. A date with no row or no bar means $0.00. A row marked "in progress" is today and is never filled.
5. Close the tab you opened when done.

If the page redirects to a login, shows `ERR_BLOCKED_BY_CLIENT`, or the chart or table doesn't load, stop and report that. Do not guess or fall back to another number.

## Writing

```bash
node scripts/usage.ts set 2026-11-04 7.11
```

- Workday with spend: `set` it. A workday with no bar: `set ... 0` (so it counts as logged and isn't refilled).
- **Non-workday (weekend or day off) with spend > 0**: turn it on as a workday, then log it:
  ```bash
  node scripts/usage.ts workday 2026-11-07 on
  node scripts/usage.ts set 2026-11-07 4.20
  ```
  This is intended: a day with activity counts as a workday. It changes the month's daily allotment, so mention the new pace in the report. A non-workday with no bar stays off and is left alone.
- If a day already has a different value, say what it was before overwriting, unless it was filled from an "in progress" read earlier.

## Report

Run `node scripts/usage.ts show` and give one short summary: whether a new month was created (and that its days off are not set yet), which dates were filled and the amounts, any non-workday that was turned on because it had spend, and the used vs linear pace. Also compare the tracker's total used to the "$X of $Y spent" headline on the same page. The headline updates in real time and includes the current UTC day, whose chart bar lags, so the headline is expected to be higher than the tracker by roughly that in-progress day's spend. Mention the gap in one line, and flag it only if it is much larger than a typical day's spend (say 3x or more), which would mean a closed day is wrong or missing.

## Rules

- Read-only on claude.ai: never click anything except the date-range dropdown. No settings changes.
- Don't edit `data/months/*.json` by hand; use the CLI.
- No commits, no messages to anyone.
