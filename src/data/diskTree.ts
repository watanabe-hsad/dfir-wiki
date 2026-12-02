import type { DiskTreeNode, TargetEntry } from './types'

const ROOT_PRIORITY: Record<string, number> = {
  'C:': 0,
  '\\EFI': 1,
}

const CHILD_PRIORITY: Record<string, number> = {
  '$Extend': 1,
  '$Recycle.Bin': 2,
  'System Volume Information': 3,
  'Boot': 4,
  'Windows': 5,
  'Users': 6,
  'ProgramData': 7,
  'Program Files': 8,
  'Program Files (x86)': 9,
  'inetpub': 10,
  'Windows.old': 20,
}

function splitSegments(normalizedPath: string): string[] {
  if (normalizedPath.startsWith('\\EFI')) {
    const rest = normalizedPath.slice(1).split('\\').filter(Boolean)
    return ['\\EFI', ...rest.slice(1)]
  }
  const parts = normalizedPath.split('\\').filter(Boolean)
  if (parts.length === 0) return ['C:']
  return parts
}

function joinSegments(segs: string[]): string {
  if (segs.length === 1) {
    return segs[0] === 'C:' ? 'C:\\' : segs[0]
  }
  if (segs[0] === '\\EFI') {
    return '\\EFI\\' + segs.slice(1).join('\\')
  }
  return segs.join('\\')
}

export interface DiskTreeIndex {
  roots: DiskTreeNode[]
  nodeByPath: Map<string, DiskTreeNode>
}

export function buildDiskTree(entries: TargetEntry[]): DiskTreeIndex {
  const nodeByPath = new Map<string, DiskTreeNode>()
  const rootMap = new Map<string, DiskTreeNode>()

  function getOrCreate(segs: string[]): DiskTreeNode {
    const fullPath = joinSegments(segs)
    const existing = nodeByPath.get(fullPath)
    if (existing) return existing

    const node: DiskTreeNode = {
      path: fullPath,
      name: segs.length === 1 ? (segs[0] === 'C:' ? 'C:\\ (系统卷)' : '\\EFI (启动分区)') : segs[segs.length - 1],
      depth: segs.length - 1,
      children: [],
      directEntries: [],
      totalCount: 0,
      rawCount: 0,
      triageCount: 0,
    }
    nodeByPath.set(fullPath, node)

    if (segs.length === 1) {
      rootMap.set(segs[0], node)
    } else {
      const parent = getOrCreate(segs.slice(0, -1))
      parent.children.push(node)
    }
    return node
  }

  for (const entry of entries) {
    const segs = splitSegments(entry.path)
    const node = getOrCreate(segs)
    node.directEntries.push(entry)
  }

  function finalize(node: DiskTreeNode): { total: number; raw: number; triage: number } {
    node.children.sort((a, b) => {
      if (node.depth === 0) {
        const pa = CHILD_PRIORITY[a.name] ?? 50
        const pb = CHILD_PRIORITY[b.name] ?? 50
        if (pa !== pb) return pa - pb
      }
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
    })

    let total = node.directEntries.length
    let raw = node.directEntries.filter((e) => e.rawRead).length
    let triage = node.directEntries.filter((e) => e.triage.includes('KapeTriage') || e.triage.includes('!SANS_Triage')).length

    for (const child of node.children) {
      const sub = finalize(child)
      total += sub.total
      raw += sub.raw
      triage += sub.triage
    }

    node.totalCount = total
    node.rawCount = raw
    node.triageCount = triage
    return { total, raw, triage }
  }

  const roots = Array.from(rootMap.entries())
    .sort(([a], [b]) => (ROOT_PRIORITY[a] ?? 10) - (ROOT_PRIORITY[b] ?? 10))
    .map(([, n]) => n)

  for (const r of roots) {
    finalize(r)
  }

  return { roots, nodeByPath }
}

export function collectSubtreeEntries(node: DiskTreeNode): TargetEntry[] {
  const out: TargetEntry[] = [...node.directEntries]
  for (const child of node.children) {
    out.push(...collectSubtreeEntries(child))
  }
  return out
}

export function getAncestorPaths(path: string): string[] {
  const segs = splitSegments(path)
  const ancestors: string[] = []
  for (let i = 1; i <= segs.length; i++) {
    ancestors.push(joinSegments(segs.slice(0, i)))
  }
  return ancestors
}
