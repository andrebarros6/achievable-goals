import { APP_NAME, CONTACT_EMAIL } from '../brand'
import { Page } from '../ui/kit'

const owner = import.meta.env.VITE_OPERATOR_NAME as string | undefined

export const Privacy = () => (
  <Page title="Privacy" back="/">
    <div className="prose">
      <h1>Privacy</h1>
      <p className="s13" style={{ marginTop: 8 }}>Last updated 30 December 2026</p>
      <p>What you write here is personal, so the rules are short: it's yours, it's private, and nobody reads it to sell you anything.</p>
      <h2>What we keep</h2>
      <ul><li>Your email address and the name you choose.</li><li>What you write and log: reflections, goals, steps, check-ins, ratings and reviews.</li><li>Your timezone and email settings, so reminders come at the right time.</li><li>A copy on your device, so the app works offline.</li><li>If you signed up from a tagged link, such as one in a LinkedIn post, which link it was.</li></ul>
      <h2>What we use it for</h2>
      <p>Only to run the app for you: to show your plan, sync it between your devices, and send the emails you left on. The link you came from only tells us which posts bring people here. There are no ads, no tracking cookies and no outside analytics, and no AI reads what you write.</p>
      <h2>Who can see it</h2>
      <p>You. If you link with a partner, they see only the areas you mark "partner can cheer" or "ours", plus your lifetime goals and weekly wins if you choose to show them. Your life-vision answers, yearly vision, commitment and ratings always stay yours alone.</p>
      <p>We use two companies to run the service: Supabase stores the data and handles sign-in, and Resend delivers the emails. They process it only on our behalf. The person who runs {APP_NAME} has technical access to the database, and uses it only to keep the service working or to help when you ask.</p>
      <h2>How long, and your rights</h2>
      <p>We keep your data while you have an account. In Settings you can correct it, download all of it, or delete your account, which removes everything at once from the live service. Backups expire on their own shortly after. If you're in the EU you also have the right to object, to restrict use, and to complain to your data protection authority.</p>
      <h2>Contact</h2>
      <p>{owner ? `${APP_NAME} is run by ${owner}. ` : ''}Write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
    </div>
  </Page>
)
