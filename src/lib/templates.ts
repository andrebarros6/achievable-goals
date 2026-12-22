// The fixed example library (6.10). Picked by area, never by what the user wrote.
import type { LagType, Method, Part } from './types'

export const DEFAULT_AREAS = ['Health', 'Money', 'Work', 'Relationships', 'Growth', 'Fun']

export interface AreaExample {
  identity: string; we: string
  goal: { title: string; from: number; to: number; unit: string; type: LagType }
  step: { anchor: string; action: string; floor: string; add?: number; floorAdd?: number }
  obstacle: string; ifThen: string
}
const X: Record<string, AreaExample> = {
  Health: {
    identity: 'I am someone who moves every day', we: 'We are a couple who moves together',
    goal: { title: 'Run without stopping', from: 1, to: 5, unit: 'km', type: 'latest' },
    step: { anchor: 'my morning coffee', action: 'put on running shoes and go outside for 10 minutes', floor: 'put the shoes on' },
    obstacle: 'It rains all week', ifThen: 'I do 10 squats in the kitchen instead',
  },
  Money: {
    identity: 'I am someone who is calm about money', we: 'We are a couple who is calm about money',
    goal: { title: 'Emergency fund', from: 400, to: 3000, unit: '€', type: 'sum' },
    step: { anchor: 'lunch', action: 'move 5 € to savings', floor: 'move 1 €', add: 5, floorAdd: 1 },
    obstacle: 'A big unexpected expense', ifThen: 'I still move 1 €, and move the goal date, not the habit',
  },
  Work: {
    identity: 'I am someone who finishes what I start', we: 'We are a team that protects time to build',
    goal: { title: 'Milestones of my side project', from: 0, to: 6, unit: 'milestones', type: 'sum' },
    step: { anchor: 'breakfast', action: 'work 25 minutes on the project', floor: 'open the project and write one line' },
    obstacle: 'A busy week at work', ifThen: 'I open the project and write one line, then close it',
  },
  Relationships: {
    identity: 'I am someone who makes time for people I love', we: 'We are a couple who makes time for us',
    goal: { title: 'Date nights', from: 0, to: 40, unit: 'evenings', type: 'sum' },
    step: { anchor: 'dinner', action: 'spend 10 phone-free minutes together', floor: 'ask one question, no phones' },
    obstacle: 'One of us is travelling', ifThen: 'we do it on a call before bed',
  },
  Growth: {
    identity: 'I am a reader', we: 'We are a couple who keeps learning',
    goal: { title: 'Books read', from: 0, to: 12, unit: 'books', type: 'sum' },
    step: { anchor: 'getting into bed', action: 'read 10 pages', floor: 'read one sentence' },
    obstacle: 'I am too tired to read', ifThen: 'I read one sentence and turn off the light',
  },
  Fun: {
    identity: 'I am someone who makes room for play', we: 'We are a couple who tries new things',
    goal: { title: 'New places visited', from: 0, to: 12, unit: 'places', type: 'sum' },
    step: { anchor: 'dinner', action: 'add one idea to the list of things to try', floor: 'look at the list' },
    obstacle: 'The weekend fills up with chores', ifThen: 'I book the fun thing first, on Thursday',
  },
}
const OTHER: AreaExample = {
  identity: 'I am someone who shows up, a little, most days', we: 'We are people who show up, a little, most days',
  goal: { title: 'Hours of practice', from: 0, to: 100, unit: 'hours', type: 'sum' },
  step: { anchor: 'breakfast', action: 'practise for 15 minutes', floor: 'practise for 1 minute' },
  obstacle: 'A day with no free time', ifThen: 'I do the 2-minute version before bed',
}
export const exampleFor = (area: string): AreaExample => X[area] ?? OTHER

export const ANCHORS: { text: string; time: string; part: Part }[] = [
  { text: 'my morning coffee', time: '08:00', part: 'morning' },
  { text: 'breakfast', time: '08:30', part: 'morning' },
  { text: 'lunch', time: '13:00', part: 'afternoon' },
  { text: 'work', time: '18:00', part: 'evening' },
  { text: 'dinner', time: '20:30', part: 'evening' },
  { text: 'getting into bed', time: '22:30', part: 'evening' },
]

export const METHODS: Record<Method, { name: string; about: string; prompts: { q: string; ex: string }[] }> = {
  eighty: {
    name: 'My 80th birthday', about: 'Look back from far away to see what matters.',
    prompts: [
      { q: 'Imagine your 80th birthday, with the people you love. What would you love them to say about you?', ex: 'That we were always there for each other, and that I never stopped learning.' },
      { q: 'What would you regret not having done?', ex: 'Not building something of my own. Not seeing more of the world.' },
    ],
  },
  ikigai: {
    name: 'Ikigai', about: 'Four questions. Your direction is where the answers overlap.',
    prompts: [
      { q: 'What do you love doing, so much that you lose track of time?', ex: 'Time outdoors, cooking for friends, building things.' },
      { q: 'What are you good at? What do people ask you for?', ex: 'Data, explaining ideas simply, sticking with things.' },
      { q: 'What does the world need that you care about?', ex: 'Tools that help people make better decisions.' },
      { q: 'What could you be paid for?', ex: 'Building useful products.' },
    ],
  },
  odyssey: {
    name: 'Three possible lives', about: 'Sketch three versions of your next five years.',
    prompts: [
      { q: "Life 1: the path you're on. Where are you in five years?", ex: 'Grown at work, in a home of our own, starting a family.' },
      { q: 'Life 2: if that path disappeared tomorrow, what would you do?', ex: 'Run my own small studio.' },
      { q: "Life 3: if money and opinions didn't matter, what would you do?", ex: 'A year travelling and cooking around Asia.' },
    ],
  },
}

export const JOURNEY: { name: string; sub: string; minutes: number }[] = [
  { name: 'Life vision', sub: 'What you want your life to add up to', minutes: 30 },
  { name: 'Lifetime goals', sub: '3 to 5 that rarely change', minutes: 30 },
  { name: 'This year', sub: 'A direction for the year', minutes: 20 },
  { name: 'Areas', sub: 'Rate them, name who you want to be', minutes: 30 },
  { name: 'Yearly goals', sub: 'From X to Y by when', minutes: 40 },
  { name: 'Daily steps', sub: 'Tiny, anchored, with an if-then plan', minutes: 40 },
  { name: 'Review and commit', sub: 'See it all, then commit', minutes: 20 },
]
