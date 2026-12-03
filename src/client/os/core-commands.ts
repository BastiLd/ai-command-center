import {
  AppWindow,
  ArrowLeftToLine,
  ArrowRightToLine,
  Columns3,
  Grid2x2,
  Languages,
  LayoutDashboard,
  LayoutTemplate,
  Maximize2,
  Minus,
  Monitor,
  Palette,
  PanelsTopLeft,
  Sparkles,
  X,
} from 'lucide-react'
import { i18n } from '@/client/i18n'
import { EDITION } from '@/client/lib/edition'
import { appsForEdition } from '@/client/registry'
import { THEMES } from '@/client/theme'
import { registerCommands, type Command } from './commands'
import { useLayouts } from './layouts'
import { useSettings } from './settings'
import { formatCombo, useShortcuts } from './shortcuts'
import { WORKSPACE_COUNT, useWindows } from './windows'

const t = (k: string, o?: Record<string, unknown>): string => (o ? i18n.t(k, o) : i18n.t(k))

function activeWindowId(): string | undefined {
  const s = useWindows.getState()
  return [...s.focusOrder].reverse().find((id) => {
    const w = s.windows.find((x) => x.id === id)
    return w && w.workspace === s.active && !w.minimized
  })
}

/** Registers the built-in command providers (apps, windows, workspaces, layouts, settings). */
export function registerCoreCommands(): void {
  registerCommands('apps', () =>
    appsForEdition(EDITION).map<Command>((app) => ({
      id: `app.${app.id}`,
      title: t(app.titleKey),
      subtitle: t(app.descriptionKey),
      group: 'apps',
      icon: app.icon,
      keywords: [app.id, app.category, ...(app.keywords ?? [])].join(' '),
      priority: 10,
      run: () => void useWindows.getState().open(app.id),
    })),
  )

  registerCommands('windows', () => {
    const id = activeWindowId()
    const sc = useShortcuts.getState().bindings
    const win = (
      key: string,
      icon: Command['icon'],
      run: (id: string) => void,
      shortcut?: string,
    ): Command | null =>
      id
        ? {
            id: `win.${key}`,
            title: t(`commands.window.${key}`),
            group: 'window',
            icon,
            ...(shortcut ? { shortcut: formatCombo(shortcut) } : {}),
            run: () => run(id),
          }
        : null
    const s = useWindows.getState()
    const list: (Command | null)[] = [
      win('snapLeft', ArrowLeftToLine, (i) => s.snapTo(i, 'left'), sc.snapLeft),
      win('snapRight', ArrowRightToLine, (i) => s.snapTo(i, 'right'), sc.snapRight),
      win('maximize', Maximize2, (i) => s.toggleMaximize(i), sc.maximize),
      win('minimize', Minus, (i) => s.minimize(i), sc.minimize),
      win('close', X, (i) => s.close(i), sc.closeWindow),
      ...Array.from({ length: WORKSPACE_COUNT }, (_, n) =>
        n === s.active ? null : win(`moveTo${n + 1}`, Monitor, (i) => s.moveToWorkspace(i, n)),
      ),
    ]
    return list.filter((c): c is Command => !!c)
  })

  registerCommands('workspaces', () => {
    const s = useWindows.getState()
    const sc = useShortcuts.getState().bindings
    const tiling = s.workspaces[s.active]?.tiling
    return [
      ...Array.from({ length: WORKSPACE_COUNT }, (_, n): Command => ({
        id: `ws.${n + 1}`,
        title: t('commands.workspace.goto', { n: n + 1 }),
        group: 'workspace',
        icon: Monitor,
        shortcut: formatCombo(sc[`workspace${n + 1}` as 'workspace1']),
        run: () => s.setWorkspace(n),
      })),
      {
        id: 'ws.tiling',
        title: t(tiling ? 'commands.workspace.tilingOff' : 'commands.workspace.tilingOn'),
        group: 'workspace',
        icon: PanelsTopLeft,
        shortcut: formatCombo(sc.toggleTiling),
        run: () => s.toggleTiling(),
      },
      {
        id: 'ws.layout.master',
        title: t('commands.workspace.masterStack'),
        group: 'workspace',
        icon: LayoutDashboard,
        run: () => s.setTilingLayout('master-stack'),
      },
      {
        id: 'ws.layout.grid',
        title: t('commands.workspace.grid'),
        group: 'workspace',
        icon: Grid2x2,
        run: () => s.setTilingLayout('grid'),
      },
      {
        id: 'ws.layout.columns',
        title: t('commands.workspace.columns'),
        group: 'workspace',
        icon: Columns3,
        run: () => s.setTilingLayout('columns'),
      },
      {
        id: 'ws.closeAll',
        title: t('commands.workspace.closeAll'),
        group: 'workspace',
        icon: X,
        run: () => s.closeWorkspace(),
      },
    ]
  })

  registerCommands('layouts', () => [
    ...useLayouts
      .getState()
      .all()
      .map<Command>((l) => ({
        id: `layout.${l.id}`,
        title: t('commands.layout.apply', { name: l.nameKey ? t(l.nameKey) : l.name }),
        group: 'layouts',
        icon: LayoutTemplate,
        keywords: 'layout vorlage template',
        run: () => void useLayouts.getState().apply(l.id),
      })),
    {
      id: 'layout.manage',
      title: t('commands.layout.manage'),
      group: 'layouts',
      icon: AppWindow,
      run: () => void useWindows.getState().open('layouts'),
    },
  ])

  registerCommands('settings', () => {
    const st = useSettings.getState()
    return [
      ...THEMES.map<Command>((th) => ({
        id: `theme.${th.id}`,
        title: t('commands.settings.theme', { name: th.name[st.locale] }),
        group: 'settings',
        icon: Palette,
        keywords: 'theme farbe color',
        run: () => st.setTheme(th.id),
      })),
      {
        id: 'locale.toggle',
        title: t('commands.settings.language'),
        group: 'settings',
        icon: Languages,
        run: () => st.setLocale(st.locale === 'de' ? 'en' : 'de'),
      },
      ...(['off', 'subtle', 'full'] as const).map<Command>((m) => ({
        id: `motion.${m}`,
        title: t('commands.settings.motion', { level: t(`settings.motionLevels.${m}`) }),
        group: 'settings',
        icon: Sparkles,
        run: () => st.setMotion(m),
      })),
    ]
  })
}
