// Two people, real accounts, on phone-size screens: sign up with an emailed code, link, share an area,
// check in offline, cheer, unlink, delete. Needs the local Supabase stack and the built app on APP.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const APP = process.env.APP ?? 'http://127.0.0.1:5173'
const MAIL = process.env.MAIL ?? 'http://127.0.0.1:54324'
const SHOTS = process.env.SHOTS
const tag = Date.now()
const errors = []

async function person(browser, name) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, timezoneId: 'Europe/Lisbon' })
  const p = await ctx.newPage()
  p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`))
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ERR_INTERNET_DISCONNECTED|Failed to fetch/.test(m.text())) errors.push(`${name}: ${m.text()}`) })
  return { ctx, p, name, email: `${name.toLowerCase()}-${tag}@example.com` }
}
const btn = (u, name) => u.p.getByRole('button', { name })
const link = (u, name) => u.p.getByRole('link', { name })
const see = (u, text) => u.p.getByText(text).first().waitFor()
const go = (u, path) => u.p.goto(APP + path)
const shot = async (u, n) => { if (SHOTS) { await u.p.waitForTimeout(200); await u.p.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true }) } }
const saved = async (u) => { await u.p.waitForTimeout(500); await u.p.waitForLoadState('networkidle') }

async function code(email) {
  for (let i = 0; i < 40; i++) {
    const { messages } = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json()
    if (messages.length) return /\b\d{6}\b/.exec((await (await fetch(`${MAIL}/api/v1/message/${messages[0].ID}`)).json()).Text)[0]
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('No email for ' + email)
}
const tagsOf = (u) => u.p.evaluate(() => { const k = Object.keys(localStorage).find((x) => /^sb-.*-auth-token$/.test(x)); return JSON.parse(localStorage.getItem(k)).user.user_metadata.utm_campaign })
async function signUp(u, couple) {
  await btn(u, /Start small/).click()
  if (couple) await btn(u, 'Me and my partner').click()
  await link(u, 'Next').click()
  await u.p.getByLabel('What should we call you?').fill(u.name)
  await btn(u, /save my plan/).click()
  await signIn(u)
}
async function signIn(u) {
  await u.p.getByLabel('Email').fill(u.email)
  await btn(u, 'Send me a code').click()
  await see(u, 'Check your email')
  await u.p.getByLabel('Code').fill('000000')
  await btn(u, 'Continue').click()
  await see(u, /That code didn’t work/)
  await u.p.getByLabel('Code').fill(await code(u.email))
  await btn(u, 'Continue').click()
}
async function startSmall(u, area) {
  await see(u, 'Where would one small step help most?')
  await btn(u, area).click()
  await btn(u, 'Start from this example').or(btn(u, 'Show an example')).first().click()
  await btn(u, 'Start from this example').click()
  await btn(u, 'Next: one goal').click()
  await btn(u, 'Show an example').click()
  await btn(u, 'Start from this example').click()
  await btn(u, 'Next: one daily step').click()
  await btn(u, 'Show an example').click()
  await btn(u, 'Start from this example').click()
  await btn(u, 'Start today').click()
  await see(u, /Get in the 1%/)
}

;(async () => {
  const browser = await chromium.launch()
  let step = ''
  const ana = await person(browser, 'Ana'), rui = await person(browser, 'Rui')
  const t = async (name, f) => { step = name; await f(); console.log('ok  ' + name) }
  try {
    await t('sign up with an emailed code and start small', async () => {
      await go(ana, '/start/4?utm_source=linkedin&utm_medium=post&utm_campaign=first')
      await signUp(ana, true)
      await startSmall(ana, 'Money')
      assert.equal(await tagsOf(ana), 'first')
      await shot(ana, 'today')
    })
    let invite
    await t('invite a partner, who signs up and is linked', async () => {
      await go(ana, '/settings')
      await btn(ana, 'Make an invite link').click()
      invite = await ana.p.getByLabel('Invite link').inputValue()
      await rui.p.goto(invite)
      await see(rui, /Ana invited you/)
      await btn(rui, 'Show me how it works').click()
      for (const l of ['How do I get there?', 'How long does it take?']) await link(rui, l).click()
      await signUp(rui)
      await see(rui, /linked with your partner/)
      await startSmall(rui, 'Health')
      assert.equal(await tagsOf(rui), undefined)
    })
    await t('private stays private', async () => {
      await saved(ana); await saved(rui)
      await go(rui, '/year')
      await rui.p.locator('.aims a[href^="/area/"], .aims a[href^="/goal/"]').first().waitFor()
      assert.equal(await rui.p.getByText(/fund/i).count(), 0)
    })
    await t('share an area as ours, the partner sees it', async () => {
      await go(ana, '/year')
      await link(ana, /fund/i).first().click()
      await link(ana, 'Edit area').click()
      await btn(ana, 'Ours, together').click()
      await saved(ana)
      await shot(ana, 'area')
      await go(rui, '/us')
      await see(rui, /fund/i)
      await shot(rui, 'us')
    })
    await t('check in offline, then it syncs', async () => {
      await go(ana, '/today')
      await btn(ana, /^Mark done/).first().waitFor()
      await saved(ana)
      await ana.ctx.setOffline(true)
      await btn(ana, /^Mark done/).first().click()
      await see(ana, /You’re in the 1%/)
      await ana.p.reload()
      await see(ana, /You’re in the 1%/)
      await shot(ana, 'offline')
      await ana.ctx.setOffline(false)
      await saved(ana)
      await go(rui, '/us')
      await btn(rui, /cheer/i).first().click()
      await shot(rui, 'us-cheer')
      await saved(rui)
      await go(ana, '/us')
      await see(ana, /Rui cheered/)
    })
    await t('unlink: each keeps a copy', async () => {
      await go(rui, '/settings')
      await btn(rui, 'Unlink from my partner').click()
      await btn(rui, 'Unlink').click()
      await see(rui, /no longer linked/)
      await go(rui, '/year')
      await link(rui, /fund/i).first().waitFor()
      await go(ana, '/year')
      await link(ana, /fund/i).first().waitFor()
      await go(ana, '/settings')
      await see(ana, 'Invite your partner')
    })
    await t('sign out clears the device, sign in brings it back', async () => {
      await btn(ana, 'Sign out').click()
      await see(ana, 'Your email, no password')
      await new Promise((r) => setTimeout(r, 1100))
      await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${ana.email}`)}`, { method: 'DELETE' })
      await go(ana, '/signin?utm_source=linkedin&utm_campaign=second')
      await signIn(ana)
      await see(ana, /You’re in the 1%/)
      assert.equal(await tagsOf(ana), 'first')
    })
    await t('delete the account', async () => {
      await go(ana, '/settings')
      await btn(ana, 'Delete my account').click()
      await btn(ana, 'Delete for good').click()
      await see(ana, 'Your email, no password')
      await go(ana, '/year')
      await see(ana, 'Your email, no password')
      assert.deepEqual(await ana.p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('fresh') || k.startsWith('sb-'))), [])
    })
    assert.deepEqual(errors.filter((e) => !/status of 40[03]/.test(e)), [])
    console.log('All passed')
  } catch (e) {
    console.error('FAILED at: ' + step + '\n', e.message, '\n', errors)
    if (SHOTS) for (const u of [ana, rui]) { await u.p.screenshot({ path: `${SHOTS}/fail-${u.name}.png` }); console.error(u.name, u.p.url()) }
    process.exitCode = 1
  } finally { await browser.close() }
})()
