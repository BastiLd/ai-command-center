import { describe, expect, it } from 'vitest'
import { dataPaths, isInOneDrive, resolveDataDir } from './paths.mjs'

describe('paths', () => {
  it('honours ACC_DATA_DIR', () => {
    expect(resolveDataDir({ ACC_DATA_DIR: 'some/dir' }, 'linux')).toMatch(/some[\\/]dir$/)
  })

  it('uses LOCALAPPDATA on Windows and XDG on Linux', () => {
    expect(resolveDataDir({ LOCALAPPDATA: 'C:\\Users\\x\\AppData\\Local' }, 'win32')).toMatch(
      /AI-Command-Center$/,
    )
    expect(resolveDataDir({ XDG_DATA_HOME: '/xdg' }, 'linux')).toMatch(/ai-command-center$/)
  })

  it('detects OneDrive folders', () => {
    expect(isInOneDrive('C:\\Users\\x\\OneDrive - Org\\Privat\\proj', {})).toBe(true)
    expect(isInOneDrive('/home/x/OneDrive/proj', {})).toBe(true)
    expect(isInOneDrive('/srv/sync/proj', { OneDrive: '/srv/sync' })).toBe(true)
    expect(isInOneDrive('/srv/data', { OneDrive: '/srv/sync' })).toBe(false)
  })

  it('builds the data layout', () => {
    const p = dataPaths('/data')
    expect(p.dbFile).toMatch(/db[\\/]acc\.db$/)
    expect(p.runFile).toMatch(/run[\\/]server\.json$/)
  })
})
