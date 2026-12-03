import { ArrowRight, ExternalLink, ScanSearch } from 'lucide-react'
import { i18n } from '@/client/i18n'
import { EDITION } from '@/client/lib/edition'
import { registerCommands, type Command } from '@/client/os/commands'
import { useWindows } from '@/client/os/windows'
import { APPS } from '@/client/registry'
import { detect } from '@/shared/detect'
import { allLinkTools, fillTemplate, linksFor } from './catalog'

/** Palette suggestions for a pasted IP / domain / hash … (decisions: "erkennen + vorschlagen"). */
export function registerInputCommands(): void {
  registerCommands('input', (query) => {
    const q = query.trim()
    if (q.length < 3) return []
    const det = detect(q)[0]
    if (!det || det.kind === 'text' || det.kind === 'username') return []
    const kind = i18n.t(`kinds.${det.kind}`)
    const out: Command[] = [
      {
        id: `input.lookup`,
        title: i18n.t('commands.input.lookup', { value: det.value }),
        subtitle: kind,
        group: 'input',
        icon: ScanSearch,
        keywords: q,
        priority: 100,
        run: () => void useWindows.getState().open('lookup', { initialInput: det.value }),
      },
    ]
    for (const app of APPS) {
      if (
        app.id === 'lookup' ||
        !app.editions.includes(EDITION) ||
        !app.accepts?.includes(det.kind)
      )
        continue
      out.push({
        id: `input.app.${app.id}`,
        title: i18n.t('commands.input.openIn', { app: i18n.t(app.titleKey) }),
        subtitle: kind,
        group: 'input',
        icon: app.icon ?? ArrowRight,
        keywords: q,
        priority: 90,
        run: () => void useWindows.getState().open(app.id, { initialInput: det.value }),
      })
    }
    for (const l of linksFor(allLinkTools(), det.kind).slice(0, 8)) {
      out.push({
        id: `input.link.${l.id}`,
        title: i18n.t('commands.input.link', { name: l.name }),
        subtitle: kind,
        group: 'input',
        icon: ExternalLink,
        keywords: q,
        priority: 80,
        run: () =>
          void window.open(
            fillTemplate(l.template, det.kind, det.value),
            '_blank',
            'noopener,noreferrer',
          ),
      })
    }
    return out
  })
}
