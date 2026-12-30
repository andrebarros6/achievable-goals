import { expect, it } from 'vitest'
import { linkTags } from '../../src/lib/source'

it('keeps only the three link tags, trimmed and capped', () => {
  expect(linkTags('?utm_source=linkedin&utm_medium=post&utm_campaign=northstep-1&fbclid=x&email=a@b.c')).toEqual({ utm_source: 'linkedin', utm_medium: 'post', utm_campaign: 'northstep-1' })
  expect(linkTags('?utm_source=%20&utm_medium=' + 'a'.repeat(300))).toEqual({ utm_medium: 'a'.repeat(100) })
  expect(linkTags('')).toEqual({})
})
