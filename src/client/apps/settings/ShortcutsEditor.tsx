import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/client/lib/cn'
import {
  comboFromEvent,
  formatCombo,
  SHORTCUT_ACTIONS,
  useShortcuts,
  type ShortcutAction,
} from '@/client/os/shortcuts'
import { Button, Section } from '@/client/ui'

export function ShortcutsEditor() {
  const { t } = useTranslation()
  const bindings = useShortcuts((s) => s.bindings)
  const setBinding = useShortcuts((s) => s.set)
  const reset = useShortcuts((s) => s.reset)
  const [recording, setRecording] = useState<ShortcutAction | null>(null)

  return (
    <Section
      title={t('settings.shortcuts')}
      actions={
        <Button size="sm" variant="ghost" onClick={reset}>
          {t('common.reset')}
        </Button>
      }
    >
      <p className="text-[13px] text-fg-3">{t('settings.shortcutsHint')}</p>
      <ul className="grid gap-1 sm:grid-cols-2">
        {SHORTCUT_ACTIONS.map((a) => (
          <li
            key={a}
            className="flex items-center justify-between gap-2 rounded-control bg-surface-2 px-2.5 py-1.5 text-[13px]"
          >
            <span className="text-fg-2">{t(`settings.actions.${a}`)}</span>
            <button
              type="button"
              onClick={() => setRecording(a)}
              onBlur={() => recording === a && setRecording(null)}
              onKeyDown={(e) => {
                if (recording !== a) return
                e.preventDefault()
                e.stopPropagation()
                if (e.key === 'Escape') return setRecording(null)
                const combo = comboFromEvent(e.nativeEvent)
                if (
                  !combo ||
                  ['Ctrl', 'Alt', 'Shift', 'Meta'].includes(combo.split('+').at(-1) ?? '')
                )
                  return
                setBinding(a, combo)
                setRecording(null)
              }}
              className={cn(
                'rounded-[5px] border px-1.5 py-0.5 font-mono text-[11px]',
                recording === a
                  ? 'border-accent text-accent-text'
                  : 'border-line text-fg-2 hover:border-line-strong',
              )}
            >
              {recording === a ? t('settings.pressKeys') : formatCombo(bindings[a])}
            </button>
          </li>
        ))}
      </ul>
    </Section>
  )
}
