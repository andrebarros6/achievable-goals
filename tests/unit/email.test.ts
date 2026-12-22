import { expect, it } from 'vitest'
import { render, type Due } from '../../supabase/functions/send-emails/template'

const due = (o: Partial<Due>): Due => ({ user_id: 'u', kind: 'journey', local_date: '2027-01-02', email: 'a@example.com', name: 'Ana', token: 'tok', data: { stage: 3 }, ...o })

it('asks today’s question and links straight to it', () => {
  const m = render(due({}), 'App', 'https://app.example')
  expect(m.subject).toBe('Day 3 is ready: this year')
  expect(m.html).toContain('https://app.example/journey/3')
  expect(m.html).not.toMatch(/@TITLE@|@BUTTON@|undefined/)
  expect(m.text).toContain('Unsubscribe: https://app.example/email?do=stop&t=tok')
})
it('offers a smaller start after some quiet days', () => {
  const m = render(due({ data: { stage: 2, idle: 4, floor: true } }), 'App', 'https://app.example')
  expect(m.subject).toContain('two minutes')
  expect(m.html).toContain('/small')
})
it('escapes what the user wrote and never blames', () => {
  const m = render(due({ kind: 'missed', data: { steps: [{ anchor: 'lunch', action: 'x', floor: '<script>$& 1 €', run: 2 }] } }), 'App', 'https://app.example')
  expect(m.html).toContain('&lt;script&gt;$&amp; 1 €')
  expect(m.html).not.toContain('<script>')
  expect(m.html + m.text).not.toMatch(/fail|streak|broke|haven.t/i)
})
