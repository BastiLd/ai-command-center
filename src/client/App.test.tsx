import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import '@/client/i18n'
import { App } from './App'
import { useWindows } from './os/windows'

describe('App', () => {
  it('renders the desktop and opens a singleton app once', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(screen.getByText('AI Command Center')).toBeInTheDocument()
    await user.click(screen.getByTestId('launch-settings'))
    await user.click(screen.getByTestId('launch-settings'))
    expect(useWindows.getState().windows.filter((w) => w.appId === 'settings')).toHaveLength(1)
    expect(await screen.findByRole('dialog', { name: 'Einstellungen' })).toBeInTheDocument()
  })

  it('computes hashes locally', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByTestId('launch-hash'))
    await user.type(await screen.findByRole('textbox'), 'abc')
    expect(await screen.findByTestId('hash-SHA-256')).toHaveTextContent(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
  })
})
