/** The tags on the link someone opened, such as utm_source=linkedin. Saved with a new account, and nowhere else. */
export function linkTags(search: string): Record<string, string> {
  const q = new URLSearchParams(search), tags: Record<string, string> = {}
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign']) { const v = q.get(k)?.trim().slice(0, 100); if (v) tags[k] = v }
  return tags
}
// Read once when the app opens and kept in memory only, so nothing about the link is stored on the device.
export const LINK_TAGS = typeof location === 'undefined' ? {} : linkTags(location.search)
