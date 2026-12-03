import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import '@/client/i18n'
import { App } from './App'
import { registerCoreCommands } from './os/core-commands'
import { useWindows } from './os/windows'

registerCoreCommands()

beforeEach(() => {
  act(() => useWindows.setState({ windows: [], focusOrder: [], active: 0 }))
})

describe('App', () => {
  it('renders the desktop and opens a singleton app once from the dock', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(screen.getByText('AI Command Center')).toBeInTheDocument()
    await user.click(screen.getByTestId('dock-settings'))
    expect(await screen.findByRole('dialog', { name: 'Einstellungen' })).toBeInTheDocument()
    await user.click(screen.getByTestId('dock-settings')) // front → minimize
    expect(useWindows.getState().windows.filter((w) => w.appId === 'settings')).toHaveLength(1)
    expect(useWindows.getState().windows[0]!.minimized).toBe(true)
  })

  it('opens apps from the command palette and computes hashes locally', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.keyboard('{Control>}k{/Control}')
    await user.type(await screen.findByTestId('palette-input'), 'hash')
    await user.keyboard('{Enter}')
    const box = await screen.findByRole('textbox')
    await user.type(box, 'abc')
    expect(await screen.findByTestId('hash-SHA-256')).toHaveTextContent(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
  })
})
