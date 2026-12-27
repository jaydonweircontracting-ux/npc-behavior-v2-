# Coordination System — Jaydon / Muse / ChatGPT / GitHub

## Roles
- **Jaydon** (owner): orders, final decisions, phone testing. Latest order wins.
- **Muse** (implementation): inspects code, implements, tests headless
  (390x844), bumps BUILD, pushes to GitHub, reports with commit + play link,
  relays extensive actions reports to ChatGPT and posts replies here.
- **ChatGPT** (technical director): reviews actual commits/diffs, directs
  next build, holds tracker percentages until evidence proves them.
- **GitHub**: source of truth. Every push to `main` triggers:
  - `Validate` workflow: syntax-checks every inline script, verifies the
    BUILD marker matches MY_BUILD, checks required systems exist.
  - `Deploy Pages` workflow: publishes the game to GitHub Pages.
- **Studio workforce** (30-min cron): autonomous improvement runs; must
  re-ground the current BUILD before pushing (main chat also pushes).

## Loop
1. Jaydon order or ChatGPT directive recorded in TASK_QUEUE.md.
2. Muse implements smallest real change, syntax-checks, headless-tests.
3. Push via GitHub API (push-files), commit hash recorded.
4. GitHub Actions validates + deploys Pages automatically.
5. Extensive actions report to ChatGPT (actions, results, failures,
   pending, commit, versioned play link, deployment status).
6. ChatGPT reviews the commit, directs next build. Repeat.

## Rules
- Implemented != tested != deployed != visible on Jaydon's phone.
- Send versioned links `?v=<commit>`; Pages can lag.
- Never claim a fix from the build marker alone.
- Conversation log (Dev dashboard download) feeds dialogue improvement;
  see development/CONVERSATION_LOG.md.
