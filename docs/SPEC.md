# Goal app: product spec (version 1)

Status: draft for review · December 2026
Research: [Goal app research: from life design to daily actions](https://claude.ai/artifact/2itQGQb8f4uYRuevkx9iXd)
Prototype: [Goal app clickable prototype](https://claude.ai/artifact/74oyUA1J2BeCY4tFjD6f1u)

## 1. What we are building

A web app that works well on phones, where a person (or a couple) designs their year from the big picture down to one tiny action for today, and then sees each daily tick move a real progress bar.

The chain is the product. Habit trackers stop at the habit and goal trackers stop at the number. This app links them:

```
Lifetime goals → This year's vision → Life areas (+ identity line)
  → Yearly goal (WIG) per area → Lag measure (progress bar)
  → Daily lead actions (check-ins)
```

It combines the 4 Disciplines of Execution (WIG, lag and lead measures, scoreboard, weekly cadence) with Atomic Habits and Tiny Habits (identity, tiny anchored actions, never miss twice, 1% better).

## 2. Principles

1. **Plan top-down, act bottom-up.** Onboarding goes from lifetime goals to today's step. Daily use goes from today's step up to the dashboard.
2. **Only compare with your past self.** No leaderboards between people. Couples see contributions side by side, never ranked.
3. **One miss is fine, never miss twice.** No streaks, no resets, no red. One miss is a grey dot. The next day brings one gentle reminder with the 2-minute version.
4. **Tiny by design.** Every lead action has a normal version and a 2-minute floor version, and is anchored to an existing moment ("After X, I will Y").
5. **Real progress from the real start.** Bars start from the true baseline, and long goals get milestones so a finish line is always close.
6. **Kind copy.** The app sounds like a supportive friend. A missed step is a design problem, not a personal failing.
7. **Private by default.** Every area and goal is private unless the user shares it.

## 3. Users and modes

| Mode | Who | What changes |
|---|---|---|
| Solo | One person | Everything is personal. No "Us" tab. |
| Couple | Two people linked by invite | Each keeps private areas. Areas and goals can also be shared (see 4.2). Adds the "Us" tab. |

Version 1 supports exactly two people per couple. Groups and friends are out of scope.

## 4. Core objects

### 4.1 Data model

| Object | Key fields | Notes |
|---|---|---|
| User | id, name, email, timezone, couple_id? | Timezone drives "today" and reminder times. |
| Couple | id, member_ids (2), shared_vision, invite_code, created_at | Created by invite link. Either member can leave; shared items then become copies for each. |
| Life design | id, owner (user or couple), method (ikigai, odyssey, eighty, none), answers{}, updated_at | The raw answers to the chosen exercise. Kept across years. |
| Lifetime goal | id, owner, text, area_ids[], status (active, achieved, retired), created_at | 3 to 5 per person (couples can add shared ones). Rarely change; revisited each January. |
| Plan (year) | id, owner (user or couple), year, vision, why_note | One per user per year, plus one shared plan per couple. |
| Life area | id, plan_id, name, identity_line, sharing, rating_history[] | Defaults: Health, Money, Work, Relationships, Growth, Fun. Max 7 active. Rating 1 to 10, taken at onboarding and every quarter. |
| WIG (yearly goal) | id, area_id, lifetime_goal_id?, title, from_value, to_value, unit, deadline, obstacle, if_then_plan | One active WIG per area. Written as "from X to Y by when". Linked to the lifetime goal it moves. |
| Lag measure | id, wig_id, unit, start_value, target_value, current_value, milestones[], entries[] | Entries are dated values, each with the user who added it. Current value is the sum or latest, depending on type. |
| Lead action | id, wig_id, anchor ("After…"), action, floor_version, schedule, owner (me / partner / both), lag_increment?, status (active, paused, archived), created_at | lag_increment lets a check-in add to the lag (e.g. +5 €). |
| Check-in | id, lead_id, user_id, date, result (full, floor, skipped), value?, created_at | Missing days are not stored; they are derived. |
| Cheer | id, from_user, check_in_id, created_at | Partner reaction on a check-in. |
| Review | id, owner, type (weekly, quarterly, yearly), date, notes, changes[] | Weekly 4DX cadence; couples have a shared one. |

### 4.2 Sharing levels (per area, inherited by its WIG and leads)

- **Only me.** Partner sees nothing.
- **Mine, partner can cheer.** Partner sees progress and check-ins and can send cheers.
- **Ours.** Joint WIG and lag measure. Each lead has a named owner. A joint goal can't be saved until each partner owns at least one lead (or a "both" lead).

## 5. Screens (version 1)

All six are in the prototype. Navigation: bottom bar with **Today**, **Progress** and **Us** (Us only in couple mode).

### 5.1 Onboarding (about 15 minutes)

1. Welcome: solo or with a partner.
2. **Lifetime goals, part 1: a life-design exercise.** "What do you want your life to add up to?" The user picks one guided method:
   - **Ikigai:** four prompts (what I love, what I'm good at, what the world needs, what I can be paid for). The overlap is the direction.
   - **Three possible lives** (Odyssey plans, from Designing Your Life): sketch three versions of the next five years: the path I'm on, if that path disappeared, and if money and opinions didn't matter.
   - **My 80th birthday:** what would you love people to say about you, and what would you regret not having done?
   Answers are pre-filled with examples the user overwrites, and the step can be skipped and done later.
3. **Lifetime goals, part 2:** turn the answers into 3 to 5 lifetime goals, each tagged with the life areas it touches. These rarely change and are revisited each January.
4. This year's vision: "What would this year need to be, to move you toward those goals?" plus an optional "Why this matters".
5. Life areas: pick up to 7 from the defaults (rename, add, drop), rate each 1 to 10.
6. Identity line per area: "I am someone who…" / "We are…". In couple mode, choose the sharing level.
7. Yearly goal per area in "from X to Y by when" form, with a live preview of its bar. The app suggests which lifetime goal it moves (from the area tags).
8. Lead action per goal, with the **tiny check** (section 6.6) and an offer to split it. Pick the owner in couple mode.
9. Obstacle and if-then plan (WOOP).
10. Summary showing the whole chain, from lifetime goal to today's step, then the dashboard.

A user can finish with just one area and add the rest later. Steps 6 to 9 repeat per area, with a "do the rest later" exit.

### 5.2 Progress dashboard ("How am I tracking?")

- "Today" card: steps left today, links to the check-in.
- **Alignment score** (0 to 100): one number for how well daily steps serve the lifetime goals, compared with last month, with a bar per lifetime goal and a prompt for any lifetime goal that has no step this year. See 6.8.
- **Life balance spider chart**: the 6 life areas on a radar chart, using the 1 to 10 self-ratings. The current ratings are a filled shape, and the comparison is a dashed outline. A toggle switches the comparison between "a year ago" (year over year) and "January" (start of this year). Below it, a small table of each area's rating and change, so nothing relies on the chart alone. See 6.9.
- Filter: Mine / Ours / All.
- One card per area: name, sharing tag, WIG, lag bar with numbers ("1,200 € of 3,000 € · 40%"), pace tick and label ("Ahead of pace", "On pace", "2 weeks behind pace"), and a "you vs. past you" line (this month's consistency vs. last month's).

### 5.3 Life area page

- Header: area name, identity line, why note, and the lifetime goal this area's WIG moves.
- Goal card: big number, lag bar (split by partner for joint goals), pace tick, milestones, next milestone and distance to it, "add an entry" for the lag.
- Daily steps: each lead with its anchor recipe, owner, schedule, floor version, "Mark done" and "Did the 2-min version", and a 30-day consistency bar. Partner-owned steps show who did them and a Cheer button.
- Last 4 weeks: dot grid per lead. Filled = done, outlined = skipped (planned rest), grey = missed. No streak counters.
- If-then plan card.

### 5.4 Daily check-in (Today)

- All of today's leads across areas, grouped Morning / Afternoon / Evening by anchor.
- One tap to mark done, or a "2-min version" button. A short line confirms it: "Vote cast for 'I move every day'."
- A banner when a step was missed yesterday, linking to the reminder.
- When everything is done: "All done. See you tomorrow."

### 5.5 Missed-day flow

See the rules in 6.1. The screen shows the notification text, the dots (nothing reset), and three choices: do the 2-minute version, do the full version, or plan a rest day. After two misses in a row it asks what got in the way and offers a fix: make it smaller, move it, or pause until Monday.

### 5.6 Couple view (Us)

- Shared vision line.
- Joint goals with contribution bars (each partner's part, side by side, never ranked).
- "Today together": the partner's visible check-ins, with Cheer.
- Weekly check-in: look at the shared bars, celebrate one win each, adjust one step, ask whether the split still works.
- Note on what stays private.

## 6. Rules behind the screens

### 6.1 Misses (never miss twice)

| Situation | What the user sees | Copy tone |
|---|---|---|
| Done | Check fills, bar moves, one-line celebration | "Vote cast for 'I'm a saver'." |
| Planned rest (skip) | Outlined dot. Not counted as a miss. Up to 1 per lead per week by default. | "Rest day planned." |
| Missed 1 day | Grey dot, nothing reset, consistency dips slightly | Nothing, or "Rest days happen." |
| Day after a miss | One reminder at the anchor time offering the floor version | "Just the 2-minute version today?" |
| Missed 2 in a row | A check-in: too big, wrong time, or life happened? Offers to shrink, move or pause | "Let's make it easier, not harder." |
| Missed 7+ days | Suggest a fresh start on the next Monday or 1st | "New week, clean page." |

### 6.2 Consistency

Rolling share of scheduled days done in the last 30 days ("26 of 30 days"). Floor versions count as done. Planned rest days and paused days are removed from the count. Compared with the previous 30 days.

### 6.3 Pace

For a goal from `start` to `target` between `start_date` and `deadline`, expected value today is `start + (target − start) × elapsed / total`. The tick sits at that point on the bar. Label: "Ahead of pace" if current ≥ expected, "On pace" within 5% of the range, otherwise "N weeks behind pace", where N is how far back in time the current value was the expected value. Behind is shown in neutral text, never red.

### 6.4 Milestones

Default to about 6 equal steps between start and target, rounded to friendly numbers. The next milestone and the distance to it are always shown.

### 6.5 Growing a habit (1% better)

After 66 days, or 80% consistency over 4 weeks, suggest a slightly bigger version once. Never automatic.

### 6.6 Tiny check (when creating or editing a lead)

1. Can you do it in under 2 minutes on a bad day?
2. Does it start right after something you already do daily?
3. Can you say yes or no to it tonight (or log a number)?

If 1 or 2 fails, offer a split: an anchored normal version plus a floor version. Version 1 uses a library of templates per area. Suggestions written by an AI model are a possible later addition.

### 6.7 Fresh starts

Weekly review on Sunday (user can choose Monday). A monthly nudge on the 1st. A yearly redesign in January: revisit the lifetime goals (and optionally redo the exercise), then copy areas and identity lines into the new year.

### 6.8 Alignment score

For each active lifetime goal, take the 30-day consistency of all lead actions that roll up to it (lead → WIG → lifetime goal). A lifetime goal with no active lead counts as 0. The score is the average across lifetime goals, rounded to a whole number. The user can mark a lifetime goal as "resting this year", which removes it from the average. Leads not linked to any lifetime goal don't change the score but are listed as "not linked" so the user can connect them. Shown only against the user's own previous month, never against other people.

Example: four lifetime goals at 87%, 73%, 63% and one with no step gives (87 + 73 + 63 + 0) / 4 = 56.

### 6.9 Life balance chart

Uses the life-area self-ratings (1 to 10) taken at onboarding and each quarter. The chart shows the 6 default areas (or the user's own areas, 3 to 8 axes). It compares the latest rating with the same quarter a year earlier, or with January. In a user's first year, "a year ago" falls back to the onboarding ratings. In couple mode each partner has their own chart. A shared chart for joint areas is a later idea.

## 7. Notifications

- Web push for the installed web app (home-screen install on iPhone is required for push on iOS), with email as a fallback.
- At most one reminder per lead per day, only on the day after a miss, at the anchor time the user set.
- A weekly review reminder.
- Cheers from a partner.
- Never from the partner as a nudge. Partners can cheer, not remind.
- Quiet hours and a global off switch in settings.

## 8. Copy and tone

- Second person, short, warm. Celebrate the floor version as a full win.
- Never: "You failed", "You broke your streak", red crosses, guilt, countdowns.
- After a miss, frame it as the step needing a better fit ("a design problem, not a you problem").
- Show real numbers with units and the starting point counted.

## 9. Scope

**In version 1**
- Accounts, solo and couple mode with invite link.
- Onboarding, dashboard, area pages, Today check-in, missed-day flow, Us view, weekly review.
- Number and yes/no lag measures, manual entries, lead check-ins that add to the lag.
- Rules in section 6, web push and email reminders.
- Works offline for check-ins and syncs later.

**Later**
- A guided quarterly re-rating screen (version 1 asks for the ratings in the weekly review once a quarter and shows them in the life balance chart).
- Auto-logging from bank or health data.
- AI help to split actions and write identity lines.
- Native apps, widgets, more than two people.

## 10. Success measures (for us, not shown to users)

- Share of users who complete onboarding with at least one area, WIG and lead.
- Share of active users who check in on 4 or more days a week after week 4.
- Share of single misses followed by a check-in the next day.
- For couples: share of joint goals where both partners check in weekly.

## 11. Open questions

1. Should a planned rest day be limited per week, and is 1 the right default?
2. Should the lag bar for money goals allow negative entries (withdrawals) and how should that look kindly?
3. When a couple splits, who keeps the joint goals' history?
4. Which language first: English only, or English and Portuguese?
