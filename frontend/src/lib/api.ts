import { useCallback, useEffect, useRef, useState } from "react"

export async function getJSON<T>(path: string): Promise<T> {
  const res = await fetch(path)
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  return res.json() as Promise<T>
}

/** Fetch `url` and refetch every `intervalMs` (0 = no polling). Keeps stale data visible while reloading. */
export function usePoll<T>(url: string | null, intervalMs = 0) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const current = useRef(url)
  current.current = url

  const load = useCallback(async () => {
    if (!url) return
    setLoading(true)
    try {
      const d = await getJSON<T>(url)
      if (current.current === url) {
        setData(d)
        setError(null)
      }
    } catch (e) {
      if (current.current === url) setError(e instanceof Error ? e.message : String(e))
    } finally {
      if (current.current === url) setLoading(false)
    }
  }, [url])

  useEffect(() => {
    load()
    if (!intervalMs) return
    const id = setInterval(() => {
      if (document.visibilityState === "visible") load()
    }, intervalMs)
    return () => clearInterval(id)
  }, [load, intervalMs])

  return { data, error, loading, reload: load }
}

/** GET JSON and surface the API's `detail` message on errors. */
export async function apiGet<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`
    try {
      msg = (await res.json()).detail ?? msg
    } catch {
      /* ignore */
    }
    throw new Error(msg)
  }
  return res.json() as Promise<T>
}
