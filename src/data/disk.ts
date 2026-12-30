// A tiny key-value store on IndexedDB. If the browser blocks it (some private modes), the app still runs from memory.
let db: Promise<IDBDatabase> | null = null
const open = () => (db ??= new Promise((res, rej) => {
  const r = indexedDB.open('goal-app', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('kv')
  r.onsuccess = () => res(r.result)
  r.onerror = () => rej(r.error)
}))
const run = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> => {
  try {
    const d = await open()
    return await new Promise((res, rej) => {
      const t = d.transaction('kv', mode)
      const r = f(t.objectStore('kv'))
      t.oncomplete = () => res(r.result)
      t.onerror = t.onabort = () => rej(t.error)
    })
  } catch { return undefined }
}
export const load = <T>(key: string) => run<T>('readonly', (s) => s.get(key))
export const save = (key: string, v: unknown) => run('readwrite', (s) => s.put(v, key))
export const remove = (key: string) => run('readwrite', (s) => s.delete(key))
