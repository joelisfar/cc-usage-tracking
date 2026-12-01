---
name: setup-daily-sync
description: One-time setup of the usage tracker and its weekday scheduled sync from claude.ai. Use when the user says "set this up", "set up the daily sync", "schedule the usage check", or has just cloned the repo and wants it running.
---

# Set up the tracker and the daily sync

Goal: a working tracker with the current month created, plus a scheduled task that fills in each closed day's spend from claude.ai every weekday. Run from the repo root. Tell the user what you are doing as you go, and confirm before creating the schedule.

## What this needs

- **Node >= 22.18** and **pnpm** (the CLI runs `.ts` files directly).
- **Claude Code in the Claude desktop app.** The sync reads claude.ai's chart in the app's built-in browser, so it has to run on the user's own machine. The desktop app's scheduled tasks (`mcp__scheduled-tasks__*` tools) do that: they run while the app is open, and a missed run fires on the next launch.
- **The built-in browser signed in to claude.ai.** (Claude in Chrome does not work for this: its tool refuses claude.ai Settings pages.)

If the scheduled-tasks tools are not available (for example a terminal-only Claude Code), do steps 1-2, then tell the user the daily sync needs the desktop app (its built-in browser reads the chart), and that without it they can log days themselves with the `log-usage` skill using the numbers on claude.ai's usage page.

## Steps

1. **Install and check.** Run `node --version` (must be >= 22.18; if not, tell the user and stop), then `pnpm install` and `pnpm test`. Report failures instead of working around them.

2. **Create the current month** if `node scripts/usage.ts list` shows none for the current UTC month, or ask about days off if it was just auto-created and none are set. Follow the `new-month` skill (allotment, optional target percent, days off). If the `get_usage` tool is available, its `plan.extraUsage.monthlyLimit` is the real monthly limit; offer it as the allotment.

3. **Check the browser path works.** In the built-in browser, open a NEW tab at `https://claude.ai/new#settings/usage`, wait about 4 seconds, and confirm the "Daily spend by product" chart is showing. Close the tab. If it lands on a sign-in page, ask the user to sign in to claude.ai in the browser pane (the sign-in persists), and stop until they have; do not continue to scheduling.

4. **Do one real sync by hand.** Run the `sync-daily-usage` skill once so the user sees it work. This also surfaces any tool approvals the user needs to grant now, because a scheduled run cannot stop to ask.

5. **Choose the schedule.** Default: weekdays at 9:30 AM local time (`30 9 * * 1-5`; cron is in local time). The tracker's days are UTC days and the sync only fills days that have already ended in UTC, so it never writes a half-finished day; a run time that is just before 00:00 UTC (a morning in far-east time zones) will simply lag by a day. Ask if they want a different time. Ask whether they run the app locally (`pnpm dev`, default `http://localhost:5173`); that URL goes in the completion notification.

6. **Create the task.** First call `mcp__scheduled-tasks__list_scheduled_tasks`; if a task with id `sync-daily-claude-usage` already exists, show it and offer `update_scheduled_task` instead of creating a duplicate. Otherwise read `scheduled-task-prompt.md` (next to this file), replace `<REPO_PATH>` with the absolute path of this repo (`pwd`) and `<TRACKER_URL>` with the URL from step 5, show the user the schedule and the final prompt, wait for a yes, then call `mcp__scheduled-tasks__create_scheduled_task` with:
   - `taskId`: `sync-daily-claude-usage`
   - `title`: `Sync daily Claude Code usage`
   - `description`: `Weekdays: fill closed UTC days in the usage tracker from the claude.ai daily spend chart`
   - `cronExpression`: the chosen schedule
   - `prompt`: the filled-in template

7. **Prove it.** Offer `mcp__scheduled-tasks__run_scheduled_task` for `sync-daily-claude-usage` so the user can watch one scheduled run end to end. The task shows up under Scheduled in the Code tab, and each run is its own session.

## Tell the user at the end

- The schedule only runs while the Claude desktop app is open (a missed run fires on the next launch), and the built-in browser must stay signed in to claude.ai.
- The tracker itself is just `pnpm dev` (http://localhost:5173); its data lives in `data/months/` and stays out of git.
- New months create themselves: the daily sync (and the app, when opened) copies the previous month's allotment and target with no days off. Tell the agent which weekdays are off, or toggle them under "Show all days", since that changes the daily pace.
- To change or stop the schedule, use the Scheduled page in the Code tab, or ask you.
