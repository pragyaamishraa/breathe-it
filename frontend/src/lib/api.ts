const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000').replace(/\/$/, '')

export const apiUrl = (path: string) => `${BASE_URL}/api/v1${path}`

export class ApiError extends Error {
  constructor(public code: string, message: string) {
    super(message)
  }
}

export async function toApiError(response: Response) {
  const body = await response.json().catch(() => null)
  return new ApiError(
    body?.error?.code ?? 'http_error',
    body?.error?.message ?? 'The request failed.',
  )
}

export async function apiFetch(path: string, init?: RequestInit) {
  try {
    return await fetch(apiUrl(path), init)
  } catch (error) {
    if (init?.signal?.aborted) throw error
    throw new ApiError('network_error', 'Could not reach the server. It may be waking up.')
  }
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const response = await apiFetch(path, init)
  if (!response.ok) throw await toApiError(response)
  const body = await response.json().catch(() => null)
  if (body === null) throw new ApiError('invalid_response', 'The server sent an unreadable reply.')
  return body as T
}

export const apiGet = <T>(path: string, signal?: AbortSignal) => request<T>(path, { signal })

export const apiPost = <T>(path: string, payload: unknown, signal?: AbortSignal) =>
  request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  })
