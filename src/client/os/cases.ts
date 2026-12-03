import { api } from '@/client/lib/api'
import { i18n } from '@/client/i18n'
import { notify } from './notify'

const ACTIVE_KEY = 'acc.activeCase.v1'

export const getActiveCase = (): number | null => {
  const v = Number(localStorage.getItem(ACTIVE_KEY))
  return Number.isFinite(v) && v > 0 ? v : null
}
export const setActiveCase = (id: number | null) =>
  id ? localStorage.setItem(ACTIVE_KEY, String(id)) : localStorage.removeItem(ACTIVE_KEY)

/** Adds an item to the active case (creates "Fall <date>" if none is active). */
export async function addToActiveCase(item: {
  kind: 'note' | 'indicator' | 'result'
  title: string
  content: unknown
}) {
  let id = getActiveCase()
  if (id) {
    const exists = await api(`/cases/${id}`).then(
      () => true,
      () => false,
    )
    if (!exists) id = null
  }
  if (!id) {
    const r = await api<{ id: number }>('/cases', {
      method: 'POST',
      body: JSON.stringify({
        title: i18n.t('apps.cases.autoTitle', {
          date: new Date().toLocaleDateString(i18n.language),
        }),
      }),
    })
    id = r.id
    setActiveCase(id)
  }
  await api(`/cases/${id}/items`, { method: 'POST', body: JSON.stringify(item) })
  notify({ kind: 'success', title: i18n.t('apps.cases.added') }, 2000)
}
