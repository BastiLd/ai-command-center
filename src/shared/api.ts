/** Response shapes of the own backend (shared by client and server). */
export interface HealthResponse {
  status: 'ok'
  version: string
  edition: 'full'
  time: string
}

export interface SystemInfoResponse {
  version: string
  node: string
  platform: string
  uptimeSec: number
}

export interface ApiErrorBody {
  error: { code: string; message: string }
}
