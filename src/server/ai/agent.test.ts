import { describe, expect, it, vi } from 'vitest'
import { migrate, openDb } from '../db'
import { kvSet } from '../kv'
import { silentLogger } from '../logger'
import { createToolRunner } from '../tools/runner'
import { Vault } from '../vault/vault'
import { AI_SETTINGS_KEY, ApprovalHub, DEFAULT_AI_SETTINGS, runChat, type AiEvent } from './agent'
import { needsApproval } from './tools'

function ndjson(lines: unknown[]) {
  return new Response(lines.map((l) => JSON.stringify(l)).join('\n') + '\n', { status: 200 })
}

function setup(
  mode: 'ask' | 'bypass' | 'plan',
  ollamaReplies: Response[],
  filter: 'all' | 'pseudonymized' = 'all',
) {
  const db = openDb(':memory:')
  migrate(db)
  kvSet(db, AI_SETTINGS_KEY, {
    ...DEFAULT_AI_SETTINGS,
    provider: 'ollama',
    ollamaModel: 'test',
    mode,
    filter: { claude: 'technical', ollama: filter },
  })
  const vault = new Vault(db, Buffer.alloc(32, 3))
  const toolFetch = vi.fn(
    async (_url: string) =>
      new Response(
        JSON.stringify({
          ip: '1.1.1.1',
          ports: [53],
          cpes: [],
          hostnames: [],
          tags: [],
          vulns: [],
        }),
        { status: 200 },
      ),
  )
  const runner = createToolRunner({
    db,
    vault,
    logger: silentLogger,
    version: 't',
    fetchImpl: toolFetch as unknown as typeof fetch,
  })
  const bodies: unknown[] = []
  const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
    bodies.push(JSON.parse(String(init?.body)))
    return ollamaReplies.shift()!
  })
  const approvals = new ApprovalHub()
  return {
    db,
    deps: {
      db,
      vault,
      runner,
      logger: silentLogger,
      approvals,
      ollamaUrl: 'http://ollama',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    },
    bodies,
    approvals,
    toolFetch,
  }
}

const toolCall = {
  message: {
    content: '',
    tool_calls: [
      {
        function: {
          name: 'run_lookup',
          arguments: { provider: 'internetdb', op: 'ip', input: '1.1.1.1' },
        },
      },
    ],
  },
  done: true,
}

describe('AI agent loop (ollama path)', () => {
  it('streams text and stores the conversation', async () => {
    const { deps, db } = setup('ask', [
      ndjson([{ message: { content: 'Hal' } }, { message: { content: 'lo' }, done: true }]),
    ])
    const events: AiEvent[] = []
    await runChat(deps, { message: 'Hi' }, (e) => events.push(e))
    expect(
      events
        .filter((e) => e.type === 'text')
        .map((e) => (e as { delta: string }).delta)
        .join(''),
    ).toBe('Hallo')
    expect(events.at(-1)?.type).toBe('done')
    expect(db.prepare('SELECT COUNT(*) AS n FROM ai_messages').get()).toEqual({ n: 2 })
  })

  it('asks before tools in ask mode and runs them after approval', async () => {
    const { deps, bodies, approvals, toolFetch } = setup('ask', [
      ndjson([toolCall]),
      ndjson([{ message: { content: 'Port 53 offen.' }, done: true }]),
    ])
    const events: AiEvent[] = []
    await runChat(deps, { message: 'Check 1.1.1.1' }, (e) => {
      events.push(e)
      if (e.type === 'tool_request') setTimeout(() => approvals.answer(e.id, true), 0)
    })
    expect(events.some((e) => e.type === 'tool_request')).toBe(true)
    expect(toolFetch).toHaveBeenCalledOnce()
    const second = bodies[1] as { messages: { role: string; content: string }[] }
    const toolMsg = second.messages.find((m) => m.role === 'tool')!
    expect(toolMsg.content).toContain('<untrusted_data')
    expect(toolMsg.content).toContain('"ports":[53]')
  })

  it('reports declined tool calls to the model', async () => {
    const { deps, bodies, approvals, toolFetch } = setup('ask', [
      ndjson([toolCall]),
      ndjson([{ message: { content: 'ok' }, done: true }]),
    ])
    await runChat(
      deps,
      { message: 'x' },
      (e) => e.type === 'tool_request' && setTimeout(() => approvals.answer(e.id, false), 0),
    )
    expect(toolFetch).not.toHaveBeenCalled()
    const toolMsg = (bodies[1] as { messages: { role: string; content: string }[] }).messages.find(
      (m) => m.role === 'tool',
    )!
    expect(toolMsg.content).toMatch(/declined/)
  })

  it('pseudonymizes outgoing data and restores it for tools', async () => {
    const { deps, bodies, toolFetch } = setup(
      'bypass',
      [
        ndjson([
          {
            message: {
              content: '',
              tool_calls: [
                {
                  function: {
                    name: 'run_lookup',
                    arguments: { provider: 'internetdb', op: 'ip', input: '<IP_1>' },
                  },
                },
              ],
            },
          },
        ]),
        ndjson([{ message: { content: 'Fertig <IP_1>' } }]),
      ],
      'pseudonymized',
    )
    const events: AiEvent[] = []
    await runChat(deps, { message: 'Prüfe 1.1.1.1' }, (e) => events.push(e))
    const first = bodies[0] as { messages: { role: string; content: string }[] }
    expect(first.messages.at(-1)!.content).toBe('Prüfe <IP_1>')
    expect(String(toolFetch.mock.calls[0]?.[0])).toContain('1.1.1.1')
    expect(
      events
        .filter((e) => e.type === 'text')
        .map((e) => (e as { delta: string }).delta)
        .join(''),
    ).toBe('Fertig 1.1.1.1')
  })

  it('offers no tools in plan mode', async () => {
    const { deps, bodies } = setup('plan', [ndjson([{ message: { content: '1. …' } }])])
    await runChat(deps, { message: 'plan' }, () => {})
    expect((bodies[0] as { tools?: unknown }).tools).toBeUndefined()
  })

  it('permission matrix', () => {
    expect(needsApproval('ask', 'read')).toBe(true)
    expect(needsApproval('auto-read', 'read')).toBe(false)
    expect(needsApproval('auto-read', 'client')).toBe(false)
    expect(needsApproval('auto-read', 'write')).toBe(true)
    expect(needsApproval('auto-read', 'active')).toBe(true)
    expect(needsApproval('bypass', 'write')).toBe(false)
  })

  it('errors without a model or key', async () => {
    const { deps } = setup('ask', [])
    kvSet(deps.db, AI_SETTINGS_KEY, { ...DEFAULT_AI_SETTINGS, provider: 'claude' })
    const events: AiEvent[] = []
    await runChat(deps, { message: 'x' }, (e) => events.push(e))
    expect(events[0]).toMatchObject({ type: 'error', code: 'missing_key' })
  })
})
