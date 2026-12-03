import { create } from 'zustand'

export interface ConfirmRequest {
  title: string
  body?: string
  /** monospace details, e.g. the exact data that will be sent */
  details?: string
  confirmLabel?: string
  danger?: boolean
}

interface ConfirmState {
  current: (ConfirmRequest & { resolve: (ok: boolean) => void }) | null
  ask(req: ConfirmRequest): Promise<boolean>
  answer(ok: boolean): void
}

export const useConfirm = create<ConfirmState>()((set, get) => ({
  current: null,
  ask(req) {
    get().current?.resolve(false)
    return new Promise<boolean>((resolve) => set({ current: { ...req, resolve } }))
  },
  answer(ok) {
    get().current?.resolve(ok)
    set({ current: null })
  },
}))

/** Asks the user before an action that sends data out or changes something. */
export const confirmAction = (req: ConfirmRequest) => useConfirm.getState().ask(req)
