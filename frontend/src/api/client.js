// Small fetch wrapper: adds the JWT, parses JSON, supports AbortSignal/keepalive and turns backend errors into ApiError.
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
const TOKEN_KEY = 'cloudprep.token'

export class ApiError extends Error {
  constructor(status, code, message, errors) {
    super(message)
    this.status = status
    this.code = code
    this.errors = errors || {}
  }
}

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

let onUnauthorized = () => {}
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn
}

export async function request(method, path, body, options = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = tokenStore.get()
  if (token) headers.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(BASE + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: options.signal,
      keepalive: options.keepalive,
    })
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new ApiError(0, 'ABORTED', 'Request cancelled.')
    }
    throw new ApiError(0, 'NETWORK', "Can't reach the server. Check that the backend is running.")
  }

  if (res.status === 204) return null
  const text = await res.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }

  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized()
    throw new ApiError(
      res.status,
      data?.code || 'ERROR',
      data?.message || `Request failed (${res.status})`,
      data?.errors,
    )
  }
  return data
}

export const api = {
  get: (p, opts) => request('GET', p, undefined, opts),
  post: (p, b, opts) => request('POST', p, b ?? {}, opts),
  put: (p, b, opts) => request('PUT', p, b ?? {}, opts),
  patch: (p, b, opts) => request('PATCH', p, b ?? {}, opts),
  del: (p, opts) => request('DELETE', p, undefined, opts),
}
