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
2. **Reflect slowly, act simply.** The first plan is worth a few hours of thought, spread over a week. After that, daily use takes a few minutes.
3. **Only compare with your past self.** No leaderboards between people. Couples see contributions side by side, never ranked.
4. **One miss is fine, never miss twice.** No streaks, no resets, no red. One miss is a grey dot. The next day brings one gentle reminder with the 2-minute version.
5. **Tiny by design.** Every lead action has a normal version and a 2-minute floor version, and is anchored to an existing moment ("After X, I will Y").
6. **Real progress from the real start.** Bars start from the true baseline, and long goals get milestones so a finish line is always close.
7. **Kind copy.** The app sounds like a supportive friend. A missed step is a design problem, not a personal failing.
8. **Private by default.** Every area and goal is private unless the user shares it.

## 3. Users and modes

| Mode | Who | What changes |
|---|---|---|
| Solo | One person | Everything is personal. No "Us" tab. |
| Couple | Two people linked by invite | Each keeps private areas. Areas and goals can also be shared (see 4.2). Adds the "Us" tab. |

Version 1 supports exactly two people per couple. Groups of friends (Circles) are planned for version 2, see section 12.

## 4. Core objects

### 4.1 Data model

| Object | Key fields | Notes |
|---|---|---|
| User | id, name, email, timezone, couple_id? | Timezone drives "today" and reminder times. |
| Couple | id, member_ids (2), shared_vision, invite_code, created_at | Created by invite link. Either member can leave; shared items then become copies for each. |
| Life design | id, owner (user or couple), method (ikigai, odyssey, eighty, none), answers{}, updated_at | The raw answers to the chosen exercise. Kept across years. Each partner has their own. |
| Journey | id, user_id, pace (deep, start_small), current_day (1 to 7), days_done[], parked_questions[], commitment_text?, committed_at? | Tracks the "Design your year" onboarding. Answers are saved as drafts on their own objects, so pausing loses nothing. |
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

### 5.1 Onboarding: "Design your year", a reflective journey

The first setup is meant to be slow. Deciding where you want your life to go, what this year is for and which small actions will get you there takes real thought, usually a few hours. Daily use afterwards is the simple part. The onboarding is built so that depth never needs one long sitting: **each step is small, the whole is deep.**

**Design rules for the journey**

- **Be honest about the time.** Say up front that it takes about 3 to 4 hours, spread over a week, and that this is the point.
- **One question per screen.** Short screens, a calm journal feel, no countdowns and no rush-style progress bar. A quiet "Day 2 of 7" is enough.
- **Blank pages, examples on request.** Fields start empty. A "Show an example" link reveals one, so people think before they edit.
- **Let ideas settle.** Every day can be saved and resumed. "Sleep on it" parks a question and brings it back the next day. The next day opens the following morning (it can be opened early, but the app suggests waiting).
- **Something useful from day one.** The user starts one tiny habit on the first visit (coming back to reflect), so there is momentum while the plan is still being written.
- **Progress as a path, not a percentage.** The journey shows its 7 stages as a calm path: done, today, and ahead. No percentage, no countdown, no "x days left".
- **Re-read before moving on.** Each day starts by showing the previous day's answers, with a chance to change them.

**Before the journey: "Preview before you commit"** (first visit, about 3 minutes)

The user should know what they are getting into and what they get at the end, before they give it hours.

1. **Welcome.** The promise in one line: small actions, done most days, add up. Uses the compounding messages: "Compound interest is the eighth wonder of the world. Habits compound too." and "1% better each day is about 37 times better after a year (1.01^365 ≈ 37.8)."
2. **What you'll have at the end.** A sample, filled-in dashboard (clearly labelled "Example"): the Alignment score, the life-balance spider chart (now vs. January), and one goal bar ("1,200 € of 3,000 €").
3. **How it works.** An example chain from life vision to today's step ("Raise a family in a calm, secure home → calm about money this year → emergency fund from 400 € to 3,000 € → after lunch, move 5 € to savings"), and the three phases: **Reflect** (one week, at your pace), **Commit** (review the whole plan and sign it), **Act** (a few minutes a day).
4. **Time and pace.** "About 3 to 4 hours, over 7 days, 20 to 40 minutes a day." The user picks a pace: **Reflect deeply** (the 7-day journey, recommended) or **Start small, deepen later** (one area now, the rest of the journey offered again in the weekly review). Solo or with a partner.
5. **Your first tiny habit: come back to reflect.** The journey's own habit is the first lead action: "After my morning coffee, open today's reflection" (the user picks the anchor and time). Its 2-minute floor version is "read yesterday's answers and add one line". It is checked in on Today like any lead, so the user practises the daily habit loop (anchor, tiny action, check-in) during the journey itself. It follows the usual rules: a missed day is a grey dot, the next day brings one gentle reminder with the floor version, and nothing resets. It retires automatically after Day 7, when the real daily actions take over.

**The journey: 7 days** (each 20 to 40 minutes; a journey home shows the path of 7 stages, today's reflection habit and what's done)

| Day | Theme | What the user does |
|---|---|---|
| 1 | Life vision | Pick one life-design exercise and write freely: **Ikigai** (what I love, what I'm good at, what the world needs, what I can be paid for), **Three possible lives** (Odyssey plans: the path I'm on, if that path disappeared, if money and opinions didn't matter) or **My 80th birthday** (what would you love people to say, and what would you regret not having done). One prompt per screen. Can be revisited any time. |
| 2 | Lifetime goals | Re-read Day 1. Turn it into 3 to 5 lifetime goals, each tagged with the areas it touches. These rarely change and are revisited each January. |
| 3 | This year | "What would this year need to be, to move you toward those goals?" plus an optional "Why this matters". |
| 4 | Areas | Pick up to 7 areas, rate each 1 to 10 (these ratings start the spider chart; the lowest-rated area is suggested first for the next days), and write an identity line per area ("I am someone who…" / "We are…"). In couple mode, choose the sharing level. |
| 5 | Yearly goals | One goal per area in "from X to Y by when" form, with a live preview of its bar. The user's own lifetime goals and vision are shown back, word for word, with "Which of these does this goal move?" (the one tagged with this area is pre-selected, see 6.10). |
| 6 | Daily actions | One lead action per goal, with the **tiny check** (section 6.6) and the offer to split it, the owner in couple mode, then the obstacle and if-then plan (WOOP). |
| 7 | Review and commit | The whole chain on one screen, from lifetime goal to today's step, a final chance to change anything, then a short commitment the user writes in their own words and confirms. It has two parts: "This year I will…" and "This matters to me because…". The second part is there to make the user stop and name the reason behind the plan, so it can be read again on hard days (it is shown on the dashboard and in the missed-day flow). It opens the dashboard. |

A user on "Start small, deepen later" does Days 3 to 6 for one area in one sitting (no life-design exercise yet), and the dashboard shows a gentle "Finish designing your year" card until the journey is done. Their lifetime goals start empty, so the Alignment score is shown as "not set yet" rather than 0.

**Solo mode.** The same 7 days without the couple steps: Day 3 goes straight to the year vision with no matching step, Day 4 has no sharing levels, Day 6 has no owner choice, and the journey home, emails and dashboard never mention a partner. A solo user can invite a partner later, and the partner then does their own Days 1 to 3 before the shared areas are set up.

**Couple mode.** Each partner does Days 1 and 2 alone and privately, at their own pace. Day 3 has a "Look for matches together" step once both are done: the two lifetime-goal lists side by side, with the prompt "Look for matches, or areas you'd both like to commit to." The couple taps "This one is ours too" on any goal they share, and the app can point out areas both partners tagged ("You both have goals in Money and Fun"). The app never decides that two goals match: it only counts the couple's own taps and tags (see 6.10). Then the shared vision is written together. Days 4 to 7 are done together for shared areas and alone for private ones. If one partner is ahead, the app says so kindly ("Your partner is on Day 2, you can carry on with your private areas").

**Daily journey email.** During the journey, one email a day at a time the user picks (default: their reflection-habit anchor time). It names today's stage and shows its first question as a teaser ("Day 3 · This year. What would 2027 need to be, to move you toward your lifetime goals?"), with one button that deep-links straight into that stage, already signed in on that device or after a magic link. It also shows the path of 7 stages (done, today, ahead) and, on some days, one compounding line. The email is the cue for the reflection habit, so it is an invitation, not a nag: no "you haven't…" copy, and on the day after a miss it offers the 2-minute version instead. One-tap "Pause the emails for a few days" and unsubscribe links in every email. Web push can carry the same message for users who prefer it. After 3 days without progress, the email offers to switch to "Start small, deepen later". The emails stop after Day 7, and nothing is lost when someone pauses.

### 5.2 Progress dashboard ("How am I tracking?")

- "Today" card: steps left today, links to the check-in.
- **Alignment score** (0 to 100): one number for how well daily steps serve the lifetime goals, compared with last month, with a bar per lifetime goal and a prompt for any lifetime goal that has no step this year. See 6.8.
- **Life balance spider chart**: the 6 life areas on a radar chart, using the 1 to 10 self-ratings. The current ratings are a filled shape, and the comparison is a dashed outline. A toggle switches the comparison between "a year ago" (year over year) and "January" (start of this year). Below it, a small table of each area's rating and change, so nothing relies on the chart alone. See 6.9.
- **Your year** card: a small preview of the year path (6.11) with this year's votes cast, linking to the Your year screen (5.7).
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

### 5.7 Your year (rewards for yourself)

Opened from the dashboard's "Your year" card. It holds everything in 6.11:

- The **year path**, full size, with this year's votes cast and the milestones reached so far.
- The latest **monthly recap** ("March vs February"), with earlier recaps below.
- **Badges** earned this year, and the next one within reach ("3 more 2-minute versions to Small wins x10").
- In December and January, a card that opens **Your compound year**.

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

Weekly review on Sunday (user can choose Monday). A monthly nudge on the 1st. A yearly redesign in January: a shorter version of the reflective journey (about 3 days: re-read last year's life design and lifetime goals, then this year, then goals and actions), copying areas and identity lines into the new year.

### 6.8 Alignment score

For each active lifetime goal, take the 30-day consistency of all lead actions that roll up to it (lead → WIG → lifetime goal). A lifetime goal with no active lead counts as 0. The score is the average across lifetime goals, rounded to a whole number. The user can mark a lifetime goal as "resting this year", which removes it from the average. Leads not linked to any lifetime goal don't change the score but are listed as "not linked" so the user can connect them. Shown only against the user's own previous month, never against other people.

Example: four lifetime goals at 87%, 73%, 63% and one with no step gives (87 + 73 + 63 + 0) / 4 = 56.

### 6.9 Life balance chart

Uses the life-area self-ratings (1 to 10) taken at onboarding and each quarter. The chart shows the 6 default areas (or the user's own areas, 3 to 8 axes). It compares the latest rating with the same quarter a year earlier, or with January. In a user's first year, "a year ago" falls back to the onboarding ratings. In couple mode each partner has their own chart. A shared chart for joint areas is a later idea.

### 6.10 Suggestions without AI

Version 1 never reads or interprets what users write, and uses no AI model. Every suggestion comes from what the user chose (tags, ratings, links, taps) or from a fixed library, and free text is only ever shown back to its author as written.

- **Echo, don't interpret.** Earlier answers are shown back word for word where they help: yesterday's answers at the start of each day, and the lifetime goals and vision on the yearly-goals step with "Which of these does this goal move?".
- **Ratings.** Areas are offered in order of their rating, lowest first ("Health is your 4 out of 10. Start here?"). The user can reorder.
- **Tags.** A lifetime goal tagged with an area is pre-selected as the one that area's yearly goal moves. The user can change it.
- **Gaps.** A lifetime goal with no yearly goal linked gets a gentle prompt ("'See the world' has no yearly goal yet. Leave it resting this year, or add one?"). Same for an area with no daily step.
- **Couples.** Areas that both partners tagged are pointed out ("You both have goals in Money and Fun"). Shared lifetime goals are only the ones the couple marks with "This one is ours too". The app never claims two goals match.
- **Template library.** A fixed set of example goals, tiny habits and if-then plans per area, shown on "Show an example" and picked by area and type, not by what the user wrote.

AI help (suggesting splits, spotting matching goals, writing identity lines) stays a possible later addition, opt-in and clearly labelled.

### 6.11 Rewards for yourself (version 1)

The game is against your past self only. Rewards go to showing up, starting small and coming back, never to long unbroken runs. Nothing is ever lost or reset, and nothing is compared with other people. Like everything else in version 1, all of it is worked out from check-ins, numbers and choices, never from what the user writes, and it uses no AI.

**Votes cast.** Every check-in, full or 2-minute version, is a vote for the person the user wants to become (the identity lines). The year's vote count only ever goes up. It is the main number on the Your year screen ("418 votes cast this year").

**The year path.** The year is drawn as one winding path from January to December. Each vote adds a step to it, so the path visibly grows through the year. Lag milestones (6.4) appear as landmarks along it, and the reflective journey is the first landmark. A missed day adds nothing and leaves no gap or mark, so a slow week only means a shorter stretch. Planned rest days show as a small bench. A couple's shared areas add to both partners' paths. The first version uses one calm visual (a path); a garden or other themes are a later idea.

**Monthly recap ("you vs past you").** On the 1st of each month, a short card compares the month just ended with the one before it, and only with it:

- votes cast, and consistency per area (6.2), for example "Money: 26 of 30 days, up from 21"
- lag progress made in the month ("+400 € toward the emergency fund") and milestones reached
- comebacks: how often the user checked in the day after a miss
- one gentle observation from the data, from a fixed set of templates, such as "Most of your votes came after lunch" or "The 2-minute version saved 6 days this month"

If a month was lower than the one before, the recap leads with what did happen, never with the drop ("You cast 48 votes in a hard month. Want to make one step smaller?").

**Badges.** Earned once, never lost, shown with the date earned. No badge counts unbroken days. The version 1 set:

| Badge | Earned when |
|---|---|
| Designed my year | The 7-day journey is complete. |
| First vote | The first check-in on a real daily step. |
| Small wins x10, x50 | 10 or 50 check-ins done with the 2-minute version. |
| Came back x5, x25 | 5 or 25 check-ins on the day after a miss. |
| Never missed twice | A full calendar month in which no step was missed two days in a row. |
| Votes x100, x500, x1,000 | 100, 500 or 1,000 votes cast in the year. |
| Milestone | Each lag milestone reached (one badge per goal, with a count). |
| Grown | A step was made bigger through 6.5 (1% better). |
| Fresh start | A step was restarted after a pause of 7 days or more. |

**Your compound year.** In the last week of December and at the start of the January redesign, a short story of the year in 6 to 8 cards, filled from the user's own numbers with fixed templates:

1. Votes cast this year, with the line "Small actions, done most days, add up."
2. The year path, start to finish, with its landmarks.
3. Each yearly goal from its real start to where it ended ("400 € to 2,850 €").
4. The life-balance spider chart, January vs now.
5. Comebacks and 2-minute versions ("You came back 31 times after a miss").
6. The badges earned.
7. The commitment's "This matters to me because…" line, shown back word for word.
8. "Ready to design next year?", which opens the January redesign (6.7).

The 1% idea is used as a message ("1% better a day is about 37 times better after a year"), never as a number worked out from the user's data, so the app never claims a made-up "you are 12x better".

## 7. Notifications

- Web push for the installed web app (home-screen install on iPhone is required for push on iOS), with email as a fallback.
- At most one reminder per lead per day, only on the day after a miss, at the anchor time the user set.
- During the onboarding journey only: one daily journey email at the user's chosen time (see 5.1), which can be paused or turned off from the email itself.
- A weekly review reminder.
- Cheers from a partner.
- Never from the partner as a nudge. Partners can cheer, not remind.
- Quiet hours and a global off switch in settings.

## 8. Copy and tone

- Second person, short, warm. Celebrate the floor version as a full win.
- Never: "You failed", "You broke your streak", red crosses, guilt, countdowns.
- After a miss, frame it as the step needing a better fit ("a design problem, not a you problem").
- Show real numbers with units and the starting point counted.
- The core message is compounding: small actions, done most days, add up. Lines the copy can use: "Compound interest is the eighth wonder of the world. Habits compound too." and "1% better each day is about 37 times better after a year." Use them in the preview, at the commitment, and on milestones, not on every screen.
- During onboarding the tone is calm and unhurried: "Take your time", "Sleep on it", never "Almost done!".

## 9. Scope

**In version 1**
- Accounts, solo and couple mode with invite link.
- Onboarding, dashboard, area pages, Today check-in, missed-day flow, Us view, weekly review, Your year screen.
- Rewards for yourself (6.11): votes cast, year path, monthly recap, badges, Your compound year.
- Number and yes/no lag measures, manual entries, lead check-ins that add to the lag.
- Rules in section 6, web push and email reminders.
- Works offline for check-ins and syncs later.

**Later**
- A guided quarterly re-rating screen (version 1 asks for the ratings in the weekly review once a quarter and shows them in the life balance chart).
- Auto-logging from bank or health data.
- AI help to split actions and write identity lines.
- Circles, groups of friends who support each other (version 2, see section 12).
- More themes for the year path, such as a garden.
- Native apps, widgets, more than two people.

## 10. Success measures (for us, not shown to users)

- Share of users who complete onboarding with at least one area, WIG and lead, and the share who complete the full 7-day journey (and in how many days).
- Share of users who start the journey after seeing the preview.
- Share of active users who check in on 4 or more days a week after week 4.
- Share of single misses followed by a check-in the next day.
- For couples: share of joint goals where both partners check in weekly.

## 11. Open questions

1. Should a planned rest day be limited per week, and is 1 the right default?
2. Should the lag bar for money goals allow negative entries (withdrawals) and how should that look kindly?
3. When a couple splits, who keeps the joint goals' history?
4. Which language first: English only, or English and Portuguese?
5. Should the next journey day be locked until the next morning, or only suggested? The current draft suggests waiting but allows opening early.

## 12. Version 2: Circles (friend support groups)

Not in version 1. This section is here so version 1 decisions don't block it later.

**What it is.** A Circle is a small private group of 3 to 8 people who trust each other. Each member works on their own plan. The Circle is there to share visions, cheer each other on, and keep going together. It is support, never competition.

**Rules**

- **Private by default, shared by choice.** Each member picks what the Circle sees: their year in a sentence, one or more areas, milestones, or only "showed up today". Nothing else is visible. These are the same sharing levels as 4.2, with a new "Circle" option per area.
- **Cheers, not scores.** Members cheer check-ins and milestones. There is no ranking, no leaderboard and no per-person totals side by side. The only group number is a shared count of showing up ("The circle cast 142 votes this week").
- **Weekly circle moment.** On the weekly review day, each member is invited to share one win and one thing they'd like help with. Answering is optional.
- **Never miss twice, together.** If a member misses two days in a row on a step they share, the other members may get a quiet suggestion to send a kind word, from a set of supportive messages. It is never shown as a failure and the member can turn it off.
- **Shared rituals.** An optional Circle challenge, such as "everyone does their 2-minute version on Monday", with one bar the whole Circle fills together.
- **Celebrations.** When a member reaches a milestone they share, the Circle sees a small celebration and can cheer it.
- **Leaving.** Anyone can leave at any time, and their shared items disappear from the Circle.

**Model sketch.** Circle (id, name, member_ids, created_by, invite_code); CircleShare (circle_id, user_id, what: vision, area, milestones or showed_up); CircleChallenge (circle_id, title, dates, target_votes). Cheers reuse the Cheer object.

**Open questions for version 2.** How members are invited and removed, whether a person can be in more than one Circle, and how Circles work alongside couple mode.

