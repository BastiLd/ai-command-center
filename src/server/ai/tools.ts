import { z } from 'zod'
import { detect } from '@/shared/detect'
import { getProvider, PROVIDERS, type ProviderMeta } from '@/shared/providers'
import type { Db } from '../db'
import { checkPorts, ping } from '../tools/net'
import type { ToolRunner } from '../tools/runner'

/**
 * Tools the assistant can call. `kind` drives the permission modes:
 * read = only reads public data · write = sends data out / changes state at a provider ·
 * active = touches the network actively (ping, ports) · client = acts in the UI · memory = saves facts.
 */
export type AiToolKind = 'read' | 'write' | 'active' | 'client' | 'memory'

export interface AiTool {
  name: string
  description: string
  kind: AiToolKind | ((input: Record<string, unknown>) => AiToolKind)
  schema: z.ZodType<Record<string, unknown>>
  jsonSchema: Record<string, unknown>
}

const providerList = Object.values(PROVIDERS as Record<string, ProviderMeta>)
  .map(
    (p) =>
      `${p.id}: ${Object.entries(p.ops)
        .map(([op, m]) => `${op}(${m.kinds.join('|')})${m.write ? ' [write]' : ''}`)
        .join(', ')}`,
  )
  .join('\n')

export const AI_TOOLS: AiTool[] = [
  {
    name: 'run_lookup',
    description:
      `Run one lookup at a provider through the local backend (cache and rate limits apply). ` +
      `Available provider.operation(input kinds):\n${providerList}\n` +
      `Use detect_input first if unsure about the input type. urlscan.scan submits a URL to a sandbox (visibility private by default).`,
    kind: (input) =>
      getProvider(String(input.provider))?.ops[String(input.op)]?.write ? 'write' : 'read',
    schema: z.object({
      provider: z.string(),
      op: z.string(),
      input: z.string().min(1).max(2048),
      params: z.record(z.string(), z.unknown()).optional(),
    }),
    jsonSchema: {
      type: 'object',
      properties: {
        provider: { type: 'string', description: 'Provider id, e.g. "internetdb"' },
        op: { type: 'string', description: 'Operation, e.g. "ip"' },
        input: { type: 'string', description: 'The indicator (IP, domain, URL, hash …)' },
        params: {
          type: 'object',
          description: 'Optional parameters, e.g. {"visibility":"private"} for urlscan.scan',
        },
      },
      required: ['provider', 'op', 'input'],
      additionalProperties: false,
    },
  },
  {
    name: 'detect_input',
    description:
      'Detect the type of an indicator (ipv4, domain, url, email, sha256, cve, coordinates …), including defanged forms.',
    kind: 'read',
    schema: z.object({ text: z.string().max(2048) }),
    jsonSchema: {
      type: 'object',
      properties: { text: { type: 'string' } },
      required: ['text'],
      additionalProperties: false,
    },
  },
  {
    name: 'open_app',
    description:
      'Open an app window in the user interface, optionally with an input. App ids: lookup, ip-intel, dns, certs, wayback, url-check, file-check, pwned, cve, exif, toolbox, launcher, net-tools, flights, geo, keys, layouts, settings, history, cases, files, devices, homelab, status, alerts, audit, backups, theme-editor.',
    kind: 'client',
    schema: z.object({ appId: z.string(), input: z.string().max(2048).optional() }),
    jsonSchema: {
      type: 'object',
      properties: { appId: { type: 'string' }, input: { type: 'string' } },
      required: ['appId'],
      additionalProperties: false,
    },
  },
  {
    name: 'apply_layout',
    description:
      'Load a window layout in the current workspace. Built-in ids: phishing, security, osint, homelab, flights, morning.',
    kind: 'client',
    schema: z.object({ layoutId: z.string() }),
    jsonSchema: {
      type: 'object',
      properties: { layoutId: { type: 'string' } },
      required: ['layoutId'],
      additionalProperties: false,
    },
  },
  {
    name: 'save_layout',
    description: 'Save the current window arrangement as a named layout.',
    kind: 'client',
    schema: z.object({ name: z.string().min(1).max(80) }),
    jsonSchema: {
      type: 'object',
      properties: { name: { type: 'string' } },
      required: ['name'],
      additionalProperties: false,
    },
  },
  {
    name: 'remember',
    description:
      'Save a durable fact about the user\'s setup to the notebook (e.g. "My home router is a Fritz!Box 7590"). Only for facts the user confirmed.',
    kind: 'memory',
    schema: z.object({ fact: z.string().min(3).max(500) }),
    jsonSchema: {
      type: 'object',
      properties: { fact: { type: 'string' } },
      required: ['fact'],
      additionalProperties: false,
    },
  },
  {
    name: 'ping',
    description: 'Ping a host from the machine running the server (detection only).',
    kind: 'active',
    schema: z.object({ host: z.string().max(253) }),
    jsonSchema: {
      type: 'object',
      properties: { host: { type: 'string' } },
      required: ['host'],
      additionalProperties: false,
    },
  },
  {
    name: 'check_ports',
    description: 'Check whether TCP ports are open on a host (max 64 ports, detection only).',
    kind: 'active',
    schema: z.object({
      host: z.string().max(253),
      ports: z.array(z.number().int().min(1).max(65535)).min(1).max(64),
    }),
    jsonSchema: {
      type: 'object',
      properties: {
        host: { type: 'string' },
        ports: { type: 'array', items: { type: 'integer' } },
      },
      required: ['host', 'ports'],
      additionalProperties: false,
    },
  },
]

export const getAiTool = (name: string) => AI_TOOLS.find((t) => t.name === name)

export function toolKind(tool: AiTool, input: Record<string, unknown>): AiToolKind {
  return typeof tool.kind === 'function' ? tool.kind(input) : tool.kind
}

export type PermissionMode = 'ask' | 'auto-read' | 'plan' | 'bypass'

/** Whether a call needs the user's confirmation in the given mode. */
export function needsApproval(mode: PermissionMode, kind: AiToolKind): boolean {
  if (mode === 'bypass') return false
  if (mode === 'ask') return true
  if (mode === 'auto-read') return kind !== 'read' && kind !== 'client'
  return true
}

export interface ToolOutcome {
  ok: boolean
  /** text for the model (wrapped as untrusted by the caller) */
  content: string
  /** UI action the client should perform */
  clientAction?: { type: string; [k: string]: unknown }
}

const MAX_RESULT_CHARS = 24_000

export async function executeAiTool(
  name: string,
  input: Record<string, unknown>,
  deps: { runner: ToolRunner; db: Db },
): Promise<ToolOutcome> {
  try {
    switch (name) {
      case 'run_lookup': {
        const r = await deps.runner.run(
          String(input.provider),
          String(input.op),
          String(input.input),
          (input.params as Record<string, unknown>) ?? {},
          { source: 'ai' },
        )
        const text = JSON.stringify(r.data)
        return {
          ok: true,
          content:
            text.length > MAX_RESULT_CHARS
              ? `${text.slice(0, MAX_RESULT_CHARS)}… [truncated]`
              : text,
        }
      }
      case 'detect_input':
        return { ok: true, content: JSON.stringify(detect(String(input.text))) }
      case 'open_app':
        return {
          ok: true,
          content: `Requested the UI to open "${input.appId}".`,
          clientAction: { type: 'open_app', appId: input.appId, input: input.input },
        }
      case 'apply_layout':
        return {
          ok: true,
          content: `Requested the UI to load layout "${input.layoutId}".`,
          clientAction: { type: 'apply_layout', layoutId: input.layoutId },
        }
      case 'save_layout':
        return {
          ok: true,
          content: `Requested the UI to save the layout "${input.name}".`,
          clientAction: { type: 'save_layout', name: input.name },
        }
      case 'remember':
        deps.db.prepare('INSERT INTO ai_memory (text) VALUES (?)').run(String(input.fact))
        return { ok: true, content: 'Saved to the notebook.' }
      case 'ping':
        return { ok: true, content: JSON.stringify(await ping(String(input.host))) }
      case 'check_ports':
        return {
          ok: true,
          content: JSON.stringify(await checkPorts(String(input.host), input.ports as number[])),
        }
      default:
        return { ok: false, content: `Unknown tool ${name}` }
    }
  } catch (e) {
    const err = e as { code?: string; message?: string }
    return {
      ok: false,
      content: `Error${err.code ? ` (${err.code})` : ''}: ${err.message ?? String(e)}`,
    }
  }
}
