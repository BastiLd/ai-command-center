import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/client/lib/cn'
import { useSettings } from '@/client/os/settings'
import { LOCALES, MOTION_LEVELS } from '@/client/os/settings-schema'
import { THEMES } from '@/client/theme'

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
      <section aria-labelledby="settings-theme">
        <h2
          id="settings-theme"
          className="mb-2 text-xs font-medium tracking-wide text-fg-3 uppercase"
        >
          {t('settings.theme')}
        </h2>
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
      </section>

      <section aria-labelledby="settings-language">
        <h2
          id="settings-language"
          className="mb-2 text-xs font-medium tracking-wide text-fg-3 uppercase"
        >
          {t('settings.language')}
        </h2>
        <Segmented
          value={locale}
          options={LOCALES.map((l) => ({ value: l, label: t(`settings.languages.${l}`) }))}
          onChange={setLocale}
        />
      </section>

      <section aria-labelledby="settings-motion">
        <h2
          id="settings-motion"
          className="mb-2 text-xs font-medium tracking-wide text-fg-3 uppercase"
        >
          {t('settings.motion')}
        </h2>
        <Segmented
          value={motion}
          options={MOTION_LEVELS.map((m) => ({ value: m, label: t(`settings.motionLevels.${m}`) }))}
          onChange={setMotion}
        />
        <p className="mt-2 text-[13px] text-fg-3">{t('settings.motionHint')}</p>
      </section>
    </div>
  )
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div
      role="radiogroup"
      className="inline-flex rounded-control border border-line bg-surface-2 p-0.5"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-[calc(var(--r-control)-2px)] px-3 py-1 text-[13px] transition-colors',
            o.value === value ? 'bg-accent text-on-accent' : 'text-fg-2 hover:text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
