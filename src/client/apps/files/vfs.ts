import { create } from 'zustand'
import { load, remove, save } from '@/client/os/persist'

/**
 * Virtual file system in IndexedDB (this browser only). Nodes are stored in one index; file
 * contents as separate Blob entries so the index stays small.
 */
export interface VNode {
  id: string
  parent: string | null
  name: string
  type: 'dir' | 'file'
  mime?: string
  size?: number
  updatedAt: number
}

const INDEX = 'acc.vfs.index.v1'
const blobKey = (id: string) => `acc.vfs.blob.${id}`
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

interface VfsState {
  nodes: VNode[]
  loaded: boolean
  load(): Promise<void>
  mkdir(parent: string | null, name: string): VNode
  writeFile(parent: string | null, name: string, data: Blob): Promise<VNode>
  readFile(id: string): Promise<Blob | undefined>
  rename(id: string, name: string): void
  remove(id: string): Promise<void>
  children(parent: string | null): VNode[]
}

export const useVfs = create<VfsState>()((set, get) => {
  const persist = () => void save(INDEX, get().nodes)
  const uniqueName = (parent: string | null, name: string) => {
    const taken = new Set(
      get()
        .children(parent)
        .map((n) => n.name),
    )
    if (!taken.has(name)) return name
    const m = name.match(/^(.*?)(\.[^.]*)?$/)!
    for (let i = 2; ; i++) {
      const cand = `${m[1]} (${i})${m[2] ?? ''}`
      if (!taken.has(cand)) return cand
    }
  }
  return {
    nodes: [],
    loaded: false,
    async load() {
      const nodes = (await load<VNode[]>(INDEX)) ?? []
      set({ nodes, loaded: true })
    },
    children(parent) {
      return get()
        .nodes.filter((n) => n.parent === parent)
        .sort((a, b) =>
          a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'dir' ? -1 : 1,
        )
    },
    mkdir(parent, name) {
      const node: VNode = {
        id: newId(),
        parent,
        name: uniqueName(parent, name.trim() || 'Ordner'),
        type: 'dir',
        updatedAt: Date.now(),
      }
      set({ nodes: [...get().nodes, node] })
      persist()
      return node
    },
    async writeFile(parent, name, data) {
      const existing = get()
        .children(parent)
        .find((n) => n.type === 'file' && n.name === name)
      const node: VNode = existing
        ? { ...existing, size: data.size, mime: data.type, updatedAt: Date.now() }
        : {
            id: newId(),
            parent,
            name: uniqueName(parent, name),
            type: 'file',
            mime: data.type,
            size: data.size,
            updatedAt: Date.now(),
          }
      await save(blobKey(node.id), data)
      set({ nodes: [...get().nodes.filter((n) => n.id !== node.id), node] })
      persist()
      return node
    },
    readFile(id) {
      return load<Blob>(blobKey(id))
    },
    rename(id, name) {
      set({
        nodes: get().nodes.map((n) =>
          n.id === id ? { ...n, name: name.trim() || n.name, updatedAt: Date.now() } : n,
        ),
      })
      persist()
    },
    async remove(id) {
      const all = get().nodes
      const doomed = new Set<string>([id])
      let grew = true
      while (grew) {
        grew = false
        for (const n of all) {
          if (n.parent && doomed.has(n.parent) && !doomed.has(n.id)) {
            doomed.add(n.id)
            grew = true
          }
        }
      }
      for (const n of all) if (doomed.has(n.id) && n.type === 'file') await remove(blobKey(n.id))
      set({ nodes: all.filter((n) => !doomed.has(n.id)) })
      persist()
    },
  }
})
