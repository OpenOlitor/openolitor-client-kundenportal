import Cookies from 'js-cookie'
import { getConfig } from './config'

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?(Z|[+-]\d{2}:\d{2})$/

function convertDates(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj
  if (typeof obj === 'string' && ISO_DATE_REGEX.test(obj)) {
    return new Date(obj)
  }
  if (Array.isArray(obj)) {
    return obj.map(convertDates)
  }
  if (typeof obj === 'object') {
    const result: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      result[key] = convertDates(value)
    }
    return result
  }
  return obj
}

function getXsrfHeader(): Record<string, string> {
  const token = Cookies.get('XSRF-TOKEN')
  if (!token) return {}
  const now = new Date().toISOString()
  return { 'XSRF-TOKEN': `${token}::${now}` }
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function api<T>(
  method: string,
  path: string,
  body?: unknown,
  options?: { responseType?: 'json' | 'blob' }
): Promise<T> {
  const config = getConfig()
  const url = `${config.API_URL}${path}`

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...getXsrfHeader(),
  }

  const fetchOptions: RequestInit = {
    method,
    headers,
    credentials: 'include',
  }

  if (body !== undefined) {
    fetchOptions.body = JSON.stringify(body)
  }

  const response = await fetch(url, fetchOptions)

  if (response.status === 401) {
    Cookies.remove('XSRF-TOKEN')
    // Notify the app (BrowserRouter-compatible) to perform a clean logout redirect
    window.dispatchEvent(new CustomEvent('oo:sessionExpired'))
    throw new ApiError('Session expired', 401)
  }

  if (!response.ok) {
    const errorText = await response.text()
    throw new ApiError(errorText || `HTTP ${response.status}`, response.status)
  }

  if (options?.responseType === 'blob') {
    return response.blob() as Promise<T>
  }

  if (response.status === 204 || response.headers.get('content-length') === '0') {
    return {} as T
  }

  const data = await response.json()
  return convertDates(data) as T
}

export function get<T>(path: string) {
  return api<T>('GET', path)
}

export function post<T>(path: string, body?: unknown) {
  return api<T>('POST', path, body)
}

export function del<T>(path: string) {
  return api<T>('DELETE', path)
}
