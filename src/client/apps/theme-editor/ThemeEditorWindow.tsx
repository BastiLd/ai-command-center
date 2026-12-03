import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings } from '@/client/os/settings'
import { THEMES, type ThemeId } from '@/client/theme'
import {
  computeVars,
  DEFAULT_CUSTOM,
  loadCustom,
  saveCustom,
  type CustomTheme,
} from '@/client/theme/custom'
import { Badge, Button, Section, Segmented, Select } from '@/client/ui'

export default function ThemeEditorWindow() {
  const { t } = useTranslation()
  const locale = useSettings((s) => s.locale)
  const [c, setC] = useState<CustomTheme>(loadCustom)
  const update = (p: Partial<CustomTheme>) => {
    const next = { ...c, ...p }
    next.vars = computeVars(next)
    setC(next)
    if (next.enabled) saveCustom(next)
  }
  const slider = (
    key: 'accentHue' | 'accentChroma' | 'grayHue' | 'grayChroma' | 'radius' | 'grain',
    min: number,
    max: number,
    step: number,
  ) => (
    <label className="grid grid-cols-[120px_1fr_48px] items-center gap-3 text-[13px]">
      <span className="text-fg-2">{t(`apps.theme-editor.${key}`)}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={c[key]}
        onChange={(e) => update({ [key]: Number(e.target.value) })}
        className="accent-[var(--accent)]"
      />
      <span className="text-right font-mono text-xs tnum">{c[key]}</span>
    </label>
  )
  return (
    <div className="flex flex-col gap-5 p-4">
      <Section title={t('apps.theme-editor.base')}>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={c.base}
            onChange={(e) => {
              useSettings.getState().setTheme(e.target.value as ThemeId)
              update({ base: e.target.value as ThemeId })
            }}
            aria-label={t('apps.theme-editor.base')}
          >
            {THEMES.map((th) => (
              <option key={th.id} value={th.id}>
                {th.name[locale]}
              </option>
            ))}
          </Select>
          {c.enabled ? (
            <Badge tone="success">{t('apps.theme-editor.active')}</Badge>
          ) : (
            <Badge>{t('apps.theme-editor.inactive')}</Badge>
          )}
        </div>
      </Section>
      <Section title={t('apps.theme-editor.colors')}>
        <div
          className="h-3 rounded-full"
          style={{
            background:
              'linear-gradient(90deg, oklch(0.65 0.17 0), oklch(0.65 0.17 60), oklch(0.65 0.17 120), oklch(0.65 0.17 180), oklch(0.65 0.17 240), oklch(0.65 0.17 300), oklch(0.65 0.17 360))',
          }}
          aria-hidden
        />
        {slider('accentHue', 0, 360, 1)}
        {slider('accentChroma', 0, 0.3, 0.01)}
        {slider('grayHue', 0, 360, 1)}
        {slider('grayChroma', 0, 0.05, 0.002)}
      </Section>
      <Section title={t('apps.theme-editor.shape')}>
        {slider('radius', 0, 2, 0.1)}
        {slider('grain', 0, 0.06, 0.005)}
        <Segmented
          label={t('apps.theme-editor.font')}
          value={c.font}
          onChange={(font) => update({ font })}
          options={(['inter', 'system', 'mono'] as const).map((v) => ({
            value: v,
            label: t(`apps.theme-editor.fonts.${v}`),
          }))}
        />
      </Section>
      <div
        className="flex flex-wrap gap-2 rounded-tile border border-line-subtle bg-surface-2 p-3"
        style={c.vars as React.CSSProperties}
      >
        <Button variant="primary">{t('apps.theme-editor.preview')}</Button>
        <Button>{t('common.cancel')}</Button>
        <Badge tone="accent">Badge</Badge>
        <span className="self-center text-[13px] text-fg-2">Aa Bb 0123</span>
      </div>
      <div className="flex gap-2">
        <Button
          variant="primary"
          onClick={() => {
            const next = { ...c, enabled: true, vars: computeVars(c) }
            setC(next)
            saveCustom(next)
          }}
          data-testid="theme-apply"
        >
          {t('apps.theme-editor.apply')}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            const next = { ...DEFAULT_CUSTOM, base: c.base }
            setC(next)
            saveCustom(next)
          }}
        >
          {t('apps.theme-editor.off')}
        </Button>
      </div>
      <p className="text-xs text-fg-3">{t('apps.theme-editor.hint')}</p>
    </div>
  )
}
