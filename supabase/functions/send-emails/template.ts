// The words and look of every email. No imports, so it runs in tests too.
export interface Due {
  user_id: string; kind: 'journey' | 'missed' | 'review'; local_date: string; email: string; name: string; token: string
  data: { stage?: number; idle?: number; floor?: boolean; steps?: { anchor: string; action: string; floor: string; run: number }[] }
}
export interface Mail { subject: string; html: string; text: string }

const NAMES = ['Life vision', 'Lifetime goals', 'This year', 'Areas', 'Yearly goals', 'Daily steps', 'Review and commit']
const QUESTIONS = [
  'What do you want your life to add up to?',
  'What are the 3 to 5 things you want your life to include?',
  'What would this year need to be, to move you toward your lifetime goals?',
  'Which parts of life will you focus on, and who do you want to become there?',
  'What is the one goal that matters most in each area this year?',
  'What small thing, done most days, moves each goal?',
  'Looking at the whole plan, what are you ready to commit to?',
]
const LINES: Record<number, string> = {
  2: '1% better each day is about 37 times better after a year.',
  4: '“Compound interest is the eighth wonder of the world.” So are small steps, taken most days.',
  7: 'You took the time. From here, it’s a few minutes a day.',
}
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const p = (html: string, size = 15, color = '#26305F') => `<p style="margin:0 0 14px;font-size:${size}px;line-height:1.5;color:${color}">${html}</p>`

function path(stage: number) {
  const cell = (d: number) => {
    const [bg, fg, bd] = d < stage ? ['#1C47FF', '#F5F8FF', '#1C47FF'] : d === stage ? ['#F5F8FF', '#1C47FF', '#1C47FF'] : ['#F5F8FF', '#4A5590', '#B3C0FF']
    return `<td style="padding-right:6px"><div style="width:26px;height:26px;line-height:26px;border-radius:14px;border:1px solid ${bd};background:${bg};color:${fg};font-size:12px;font-weight:bold;text-align:center">${d < stage ? '&#10003;' : d}</div></td>`
  }
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px"><tr>${[1, 2, 3, 4, 5, 6, 7].map(cell).join('')}</tr></table>`
}

export function render(due: Due, app: string, url: string): Mail {
  const hi = due.name.trim() ? `Hi ${due.name.trim()}, ` : ''
  let subject: string, title: string, body = '', words: string[], button: string, link: string, why: string
  if (due.kind === 'journey') {
    const n = due.data.stage ?? 1, q = QUESTIONS[n - 1]
    link = `${url}/journey/${n}`
    button = `Open Day ${n}`
    title = 'Today’s question'
    subject = due.data.floor ? `Just two minutes today? Day ${n} is here` : `Day ${n} is ready: ${NAMES[n - 1].toLowerCase()}`
    const two = due.data.floor ? 'Just the 2-minute version today? Read your last answers and add one line. That counts.' : 'No time today? The 2-minute version counts: read your last answers and add one line.'
    words = [`Day ${n} of 7 · ${NAMES[n - 1]}`, q, two]
    body = `<p style="margin:0 0 12px;font-size:12px;font-weight:bold;color:#4A5590;text-transform:uppercase;letter-spacing:.06em">Design your year · Day ${n} of 7</p>${path(n)}@TITLE@` +
      p(`“${q}”`, 18, '#050E45') + '@BUTTON@' + p(two, 14)
    if ((due.data.idle ?? 0) >= 4) {
      const small = 'If a week of reflection is too much right now, you can start with one area and one small step instead.'
      words.push(small, `${url}/small`)
      body += p(`${small} <a href="${url}/small" style="color:#1C47FF">Start small</a>`, 14)
    } else if (LINES[n]) { words.push(LINES[n]); body += p(`<i>${LINES[n]}</i>`, 14) }
    why = 'You get this because you’re designing your year. It stops after Day 7.'
  } else if (due.kind === 'missed') {
    const steps = due.data.steps ?? [], twice = steps.some((s) => s.run > 1)
    link = `${url}/today`
    button = twice ? 'Make it easier' : 'Open today'
    subject = twice ? 'Want to make a step smaller?' : 'Just the 2-minute version today?'
    title = twice ? 'Let’s make it easier, not harder.' : 'Rest days happen.'
    const intro = twice ? 'This hasn’t fit your days lately. That’s a design problem, not a you problem.' : 'One missed day doesn’t slow a habit down, and nothing was reset. A tiny version today is enough.'
    words = [hi + intro.charAt(0).toLowerCase() + intro.slice(1), ...steps.map((s) => `${s.anchor ? `After ${s.anchor}: ` : ''}${s.floor || s.action}`)]
    body = '@TITLE@' + p(intro) + steps.map((s) => `<div style="margin:0 0 12px;padding:12px 14px;background:#E3EAFF;border-radius:12px;font-size:15px;line-height:1.45;color:#050E45">${s.anchor ? `<b>After ${esc(s.anchor)}</b>, ` : ''}${esc(s.floor || s.action)}</div>`).join('') + '@BUTTON@'
    why = 'You get this only on the day after a missed step.'
  } else {
    link = `${url}/review`
    button = 'Start the check-in'
    subject = 'Five minutes to look at your week'
    title = 'Your weekly check-in'
    const intro = 'Look at your bars, name one win, and adjust one step. That’s all.'
    words = [hi + intro.charAt(0).toLowerCase() + intro.slice(1)]
    body = '@TITLE@' + p(intro) + '@BUTTON@'
    why = 'You get this once a week.'
  }
  const pause = `${url}/email?do=pause&t=${due.token}`, stop = `${url}/email?do=stop&t=${due.token}`
  const a = 'color:#F5F8FF;margin-right:16px'
  const inner = body.replace('@TITLE@', () => `<h1 style="margin:0 0 12px;font-size:24px;line-height:1.2;color:#050E45">${title}</h1>`)
    .replace('@BUTTON@', () => `<p style="margin:0 0 16px"><a href="${link}" style="display:block;background:#1C47FF;color:#F5F8FF;text-decoration:none;text-align:center;font-weight:bold;font-size:15px;padding:14px;border-radius:12px">${button}</a></p>`)
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#050E45;font-family:Figtree,Arial,sans-serif;color:#050E45"><div style="max-width:480px;margin:0 auto;padding:24px 16px"><div style="background:#F5F8FF;border:1px solid #F5F8FF;border-radius:16px;padding:22px 20px 8px">${inner}</div><div style="padding:14px 4px;font-size:13px;line-height:1.6;color:#B3C0FF">${why}<br><a href="${pause}" style="${a}">Pause for 3 days</a><a href="${url}/settings" style="${a}">Change the time</a><a href="${stop}" style="${a}">Unsubscribe</a><br>${esc(app)}</div></div></body></html>`
  const text = [title, ...words, `${button}: ${link}`, '--', why, `Pause for 3 days: ${pause}`, `Unsubscribe: ${stop}`].join('\n\n')
  return { subject, html, text }
}
