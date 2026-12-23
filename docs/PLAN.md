# Technical plan (version 1)

What is built, how, and why. The product itself is described in [SPEC.md](SPEC.md). The steps to go live are in [LAUNCH.md](LAUNCH.md).

## Parts

| Part | Choice | Why |
| --- | --- | --- |
| App | React and TypeScript, built with Vite into static files, installable on a phone | Runs on any static host, no server of our own |
| Accounts | Supabase, a 6-digit code by email | No passwords to forget or leak |
| Data | Supabase Postgres. The database itself decides who may read or change each row | Private data stays private even if the app has a bug |
| Offline | Everything is kept on the device and sent when there is a connection | Check-ins work on the metro |
| Email | A Supabase function every 15 minutes, delivered by Resend | Sent at each person's local time |

There is no AI, no visitor tracking, and no third-party script.

## Who can see what

- Everything a person writes is theirs alone by default.
- "Partner can cheer" shows one area's goal, steps and check-ins. "Ours" lets both change it.
- Lifetime goals and weekly wins are shown only when the person chooses to.
- Life-vision answers, yearly vision, commitment, reason and ratings are never shown to a partner.
- `tests/db` checks these rules against a real database.

## What launches

In: the 7-day journey and "Start small", Today, Progress with alignment and life balance, area pages, missed-day help, Your year (votes, path, recap, badges), couples, weekly check-in, journey and reminder emails, download and delete.

Later: phone push notifications (January), "Your compound year" (December), Circles (version 2).

## Decisions on the spec's open questions

These can all be changed.

1. Rest days: one planned rest day a week per step.
2. Withdrawals are allowed. The bar moves back without comment.
3. When a couple unlinks, each keeps a copy of the shared areas with the full history.
4. English only.
5. The next journey day is suggested for tomorrow, not locked.

## Where things are

- `src/brand.ts`: the app's name. `src/theme.css`: colours, fonts and corners. `src/ui/sky.tsx` draws the giant 1%, the turning sky and the constellations; `src/lib/sky.ts` holds their rules (any number of steps completes the 1%, shapes come from life areas, never from goal text).
- `src/lib`: the rules (misses, consistency, pace, milestones, votes, badges). `tests/unit` covers them.
- `src/data`: storage, sync and actions. `src/screens`: one file per part of the app.
- `supabase/migrations`: tables, privacy rules, couples, email timing. `supabase/functions/send-emails`: the emails.
