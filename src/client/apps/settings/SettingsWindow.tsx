import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/client/lib/cn'
import { useSettings } from '@/client/os/settings'
import { LOCALES, MOTION_LEVELS } from '@/client/os/settings-schema'
import { THEMES } from '@/client/theme'
import { Section, Segmented } from '@/client/ui'
import { ShortcutsEditor } from './ShortcutsEditor'

export default function SettingsWindow() {
  const { t } = useTranslation()
  const theme = useSettings((s) => s.theme)
  const locale = useSettings((s) => s.locale)
  const motion = useSettings((s) => s.motion)
  const setTheme = useSettings((s) => s.setTheme)
  const setLocale = useSettings((s) => s.setLocale)
  const setMotion = useSettings((s) => s.setMotion)

  return (
    <div className="flex flex-col gap-6 p-4">
      <Section title={t('settings.theme')}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {THEMES.map((def) => {
            const active = def.id === theme
            return (
              <button
                key={def.id}
                type="button"
                data-testid={`theme-${def.id}`}
                aria-pressed={active}
                onClick={(e) => setTheme(def.id, { x: e.clientX, y: e.clientY })}
                className={cn(
                  'group relative overflow-hidden rounded-tile border text-left transition-colors',
                  active ? 'border-accent' : 'border-line hover:border-line-strong',
                )}
              >
                <span
                  className="block h-16"
                  style={{
                    background: `linear-gradient(135deg, ${def.semantic.bg} 0 55%, ${def.semantic['surface-2']} 55% 80%, ${def.semantic.accent} 80%)`,
                  }}
                />
                <span className="flex items-center justify-between gap-2 bg-surface-2 px-2.5 py-1.5 text-[13px]">
                  {def.name[locale]}
                  {active && <Check className="size-3.5 text-accent-text" aria-hidden />}
                </span>
              </button>
            )
          })}
        </div>
      </Section>

      <Section title={t('settings.language')}>
        <Segmented
          label={t('settings.language')}
          value={locale}
          options={LOCALES.map((l) => ({ value: l, label: t(`settings.languages.${l}`) }))}
          onChange={setLocale}
        />
      </Section>

      <Section title={t('settings.motion')}>
        <Segmented
          label={t('settings.motion')}
          value={motion}
          options={MOTION_LEVELS.map((m) => ({ value: m, label: t(`settings.motionLevels.${m}`) }))}
          onChange={setMotion}
        />
        <p className="text-[13px] text-fg-3">{t('settings.motionHint')}</p>
      </Section>

      <ShortcutsEditor />
    </div>
  )
}
