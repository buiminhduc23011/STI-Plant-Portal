export type Category = 'All' | 'SCADA' | 'AGV' | 'MES' | 'Camera' | 'PLC' | 'Report' | 'Other'

export type PublicApplication = {
  id: number
  name: string
  slug: string
  description: string | null
  logoPath: string | null
  category: Exclude<Category, 'All'>
  sortOrder: number
  openInNewTab: boolean
}

export type AdminApplication = PublicApplication & {
  url: string
  isEnabled: boolean
  createdAt: string
  updatedAt: string
}

export type AdminApplicationPayload = {
  name: string
  slug: string
  url: string
  description: string | null
  logoPath: string | null
  category: Exclude<Category, 'All'>
  sortOrder: number
  isEnabled: boolean
  openInNewTab: boolean
}

export type AdminSession = {
  token: string
  username: string
  role: string
  mustChangePassword: boolean
}

export type Toast = {
  id: number
  tone: 'success' | 'error' | 'info'
  message: string
}
