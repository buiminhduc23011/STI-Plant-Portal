import type {
  AdminApplication,
  AdminApplicationPayload,
  AdminSession,
  PortalInfo,
  PublicApplication,
} from '../types'

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ??
  (import.meta.env.DEV ? 'http://localhost:5280' : window.location.origin)

export class ApiError extends Error {
  status: number
  details?: Record<string, string[]>

  constructor(message: string, status: number, details?: Record<string, string[]>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

type RequestOptions = RequestInit & {
  token?: string
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers)

  if (!(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  if (options.token) {
    headers.set('Authorization', `Bearer ${options.token}`)
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  })

  if (!response.ok) {
    throw await toApiError(response)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

async function toApiError(response: Response): Promise<ApiError> {
  const fallback = `Request failed with status ${response.status}`

  try {
    const body = (await response.json()) as {
      message?: string
      title?: string
      detail?: string
      errors?: Record<string, string[]>
    }
    const detailMessage = body.errors
      ? Object.values(body.errors).flat().join(' ')
      : undefined

    return new ApiError(
      body.message ?? body.detail ?? detailMessage ?? body.title ?? fallback,
      response.status,
      body.errors,
    )
  } catch {
    return new ApiError(fallback, response.status)
  }
}

export function buildAssetUrl(path: string | null | undefined): string | null {
  if (!path) {
    return null
  }

  if (/^https?:\/\//i.test(path)) {
    return path
  }

  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
}

export const api = {
  getPortalInfo: () => request<PortalInfo>('/api/portal-info'),

  getApps: () => request<PublicApplication[]>('/api/apps'),

  login: (username: string, password: string) =>
    request<AdminSession>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  logout: (token: string) =>
    request<{ message: string }>('/api/auth/logout', {
      method: 'POST',
      token,
    }),

  getAdminApps: (token: string) =>
    request<AdminApplication[]>('/api/admin/apps', {
      token,
    }),

  createAdminApp: (token: string, payload: AdminApplicationPayload) =>
    request<AdminApplication>('/api/admin/apps', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }),

  updateAdminApp: (token: string, id: number, payload: AdminApplicationPayload) =>
    request<AdminApplication>(`/api/admin/apps/${id}`, {
      method: 'PUT',
      token,
      body: JSON.stringify(payload),
    }),

  deleteAdminApp: (token: string, id: number) =>
    request<{ message: string }>(`/api/admin/apps/${id}`, {
      method: 'DELETE',
      token,
    }),

  reorderApps: (token: string, ids: number[]) =>
    request<{ message: string }>('/api/admin/apps/reorder', {
      method: 'POST',
      token,
      body: JSON.stringify(ids),
    }),

  uploadLogo: (token: string, id: number, file: File) => {
    const formData = new FormData()
    formData.append('file', file)

    return request<AdminApplication>(`/api/admin/apps/${id}/upload-logo`, {
      method: 'POST',
      token,
      body: formData,
    })
  },

  changePassword: (token: string, currentPassword: string, newPassword: string) =>
    request<{ message: string }>('/api/admin/change-password', {
      method: 'POST',
      token,
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
}
