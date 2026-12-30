# Going live

Do these in order. Never put the secrets in this repository: it is public.

## 1. Database and accounts (Supabase)

1. Create a project in an EU region. The free plan works to start, but it pauses after a week without activity and has no backups. Pro is the safer choice once real people use it.
2. Run `npx supabase link --project-ref <ref>` and `npx supabase db push`.
3. In Authentication, URL Configuration: set the site URL to `https://northstep.barrosbuilds.com`. Under the Email provider, set the code length to 6. New projects use 8, and the app and emails expect 6.

## 2. Email (Resend)

1. Add the sending domain in Resend and create the DNS records it shows.
2. In Supabase, Authentication, SMTP settings: use Resend's SMTP details. This is required. Without it Supabase only emails the project's own team.
3. In Authentication, Email templates: paste `supabase/templates/code.html` into both "Magic link" and "Confirm signup", with the subject `{{ .Token }} is your sign-in code`. Without this, people get a link and no code.
4. In Authentication, Rate limits: raise emails per hour from 30 to fit the launch.
5. Resend's free plan sends 100 emails a day, sign-in codes included. Move to a paid plan before a public launch post.

## 3. Reminder emails

1. `npx supabase functions deploy send-emails`
2. Set its secrets with `npx supabase secrets set`: `CRON_SECRET` (a long random value), `RESEND_API_KEY`, `EMAIL_FROM` (`Name <hello@domain>`), `APP_URL`, `APP_NAME`.
3. Fill in the two values in `supabase/setup/schedule-emails.sql` and run it in the SQL editor. Don't save the filled-in copy here.

## 4. The app

1. On any static host, build with `npm run build` and serve `dist`. Send unknown addresses to `index.html`.
2. On Vercel, import the repository; `vercel.json` has the settings. On your own server, use the `Dockerfile`, which builds the app and serves it on port 80. Pass the three values as build arguments.
3. Set the three values from `.env.example`; they are read when the app is built, not when it starts. Without the two Supabase values the app is only a demo.

## 5. Name and address

NorthStep, at `https://northstep.barrosbuilds.com`. Installed apps and saved data belong to the address, so moving it later makes people sign in and install again.

To rename the app, change `src/brand.ts` and the `APP_NAME` secret.

## 6. See which posts bring signups

Add `utm_source`, `utm_medium` and `utm_campaign` to every link you share. They are saved with new accounts only. Run `supabase/setup/signups-by-link.sql` in the SQL editor to see the counts.

## 7. Check on a real phone

Sign up with a code, add it to the home screen, link two accounts, check in offline, wait for one journey email, use its pause link, delete a test account.
