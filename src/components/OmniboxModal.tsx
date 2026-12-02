import { useEffect, useMemo, useRef, useState } from 'react'
import { Database, FileCode2, KeyRound, Search, Shield, Sparkles, X } from 'lucide-react'
import type {
  CrossLink,
  DatabasesDataset,
  EvtxDataset,
  ModulesDataset,
  RegistryDataset,
  TargetsDataset,
} from '../data/types'
import { DEEP_GUIDES } from '../data/deepGuides'

interface OmniboxModalProps {
  open: boolean
  initialQuery?: string
  onClose: () => void
  onNavigate: (link: CrossLink) => void
  targets: TargetsDataset | null
  registry: RegistryDataset | null
  evtx: EvtxDataset | null
  databases: DatabasesDataset | null
  modules: ModulesDataset | null
}

interface SearchHit {
  id: string
  kind: 'guide' | 'disk' | 'registry' | 'evtx' | 'database' | 'module'
  badge: string
  title: string
  sub: string
  link: CrossLink
}

export function OmniboxModal({
  open,
  initialQuery = '',
  onClose,
  onNavigate,
  targets,
  registry,
  evtx,
  databases,
  modules,
}: OmniboxModalProps) {
  const [query, setQuery] = useState(initialQuery)
  const [cursor, setCursor] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setQuery(initialQuery)
      setCursor(0)
      window.setTimeout(() => inputRef.current?.focus(), 10)
    }
  }, [open, initialQuery])

  const hits = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase()
    if (!q) {
      return DEEP_GUIDES.slice(0, 10).map((g) => ({
        id: `g-${g.id}`,
        kind: 'guide',
        badge: '深度精讲',
        title: g.title,
        sub: g.subtitle,
        link: g.correlateWith[0] ?? { view: 'disk', diskPath: 'C:\\' },
      }))
    }

    const out: SearchHit[] = []

    // 1. Deep Guides
    for (const g of DEEP_GUIDES) {
      if (
        g.title.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q) ||
        g.matchKeywords?.some((k) => k.includes(q))
      ) {
        const targetEntry = targets?.entries.find((e) =>
          g.matchTargets?.some((mt) => mt.toLowerCase() === e.targetName.toLowerCase()),
        )
        out.push({
          id: `g-${g.id}`,
          kind: 'guide',
          badge: '精讲',
          title: g.title,
          sub: g.subtitle,
          link: { view: 'disk', diskPath: targetEntry?.path ?? 'C:\\' },
        })
      }
      if (out.length >= 6) break
    }

    // 2. Disk Targets
    if (targets) {
      let c = 0
      for (const e of targets.entries) {
        if (
          e.path.toLowerCase().includes(q) ||
          e.name.toLowerCase().includes(q) ||
          e.targetName.toLowerCase().includes(q) ||
          e.fileMask.toLowerCase().includes(q) ||
          e.targetDesc.toLowerCase().includes(q)
        ) {
          out.push({
            id: e.id,
            kind: 'disk',
            badge: e.rawRead ? '磁盘 🔒Raw' : '磁盘',
            title: `${e.name} (${e.targetName})`,
            sub: `${e.path}${e.fileMask ? '\\' + e.fileMask : ''}`,
            link: { view: 'disk', diskPath: e.path },
          })
          if (++c >= 12) break
        }
      }
    }

    // 3. EVTX
    if (evtx) {
      let c = 0
      for (const e of evtx.events) {
        if (
          e.eventId === q ||
          e.eventId.includes(q) ||
          e.description.toLowerCase().includes(q) ||
          e.channel.toLowerCase().includes(q) ||
          e.provider.toLowerCase().includes(q)
        ) {
          out.push({
            id: e.id,
            kind: 'evtx',
            badge: `EVTX ${e.eventId}`,
            title: `${e.eventId} · ${e.description}`,
            sub: `${e.channel} (${e.provider})`,
            link: { view: 'evtx', channel: e.channel, query: e.eventId },
          })
          if (++c >= 10) break
        }
      }
    }

    // 4. Registry
    if (registry) {
      let c = 0
      for (const k of registry.keys) {
        if (
          k.keyPath.toLowerCase().includes(q) ||
          k.valueName.toLowerCase().includes(q) ||
          k.description.toLowerCase().includes(q) ||
          k.hive.toLowerCase().includes(q)
        ) {
          out.push({
            id: k.id,
            kind: 'registry',
            badge: k.hive,
            title: k.description || k.keyPath.split('\\').pop() || k.keyPath,
            sub: `${k.hive}\\${k.keyPath}${k.valueName ? ` -> ${k.valueName}` : ''}`,
            link: { view: 'registry', hive: k.hive, query: k.valueName || k.keyPath.split('\\').pop() || q },
          })
          if (++c >= 10) break
        }
      }
    }

    // 5. Databases
    if (databases) {
      let c = 0
      for (const s of databases.smaps) {
        if (
          s.fileName.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.app.toLowerCase().includes(q)
        ) {
          out.push({
            id: s.id,
            kind: 'database',
            badge: 'SQLite',
            title: `${s.description} (${s.fileName})`,
            sub: `${s.platform} · ${s.mapFile}`,
            link: { view: 'databases', query: s.fileName },
          })
          if (++c >= 6) break
        }
      }
    }

    // 6. Modules
    if (modules) {
      let c = 0
      for (const m of modules.modules) {
        if (m.name.toLowerCase().includes(q) || m.description.toLowerCase().includes(q)) {
          out.push({
            id: m.id,
            kind: 'module',
            badge: 'Module',
            title: m.name,
            sub: `${m.category} · ${m.description}`,
            link: { view: 'playbooks' },
          })
          if (++c >= 5) break
        }
      }
    }

    return out
  }, [query, targets, registry, evtx, databases, modules])

  if (!open) return null

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setCursor((c) => Math.min(c + 1, Math.max(hits.length - 1, 0)))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setCursor((c) => Math.max(c - 1, 0))
    } else if (e.key === 'Enter' && hits[cursor]) {
      e.preventDefault()
      onNavigate(hits[cursor].link)
      onClose()
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="omnibox" onClick={(e) => e.stopPropagation()} onKeyDown={handleKeyDown}>
        <div className="omnibox-input-row">
          <Search size={16} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setCursor(0)
            }}
            placeholder="全局搜索 4,900+ 取证条目：路径 ($MFT / Prefetch)、EventID (4624 / 7045)、注册表 (UserAssist / USBSTOR)、软件 (AnyDesk)..."
          />
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="omnibox-results">
          {hits.map((h, idx) => (
            <button
              key={h.id}
              type="button"
              className={`omni-row ${idx === cursor ? 'is-active' : ''}`}
              onMouseEnter={() => setCursor(idx)}
              onClick={() => {
                onNavigate(h.link)
                onClose()
              }}
            >
              <span className="omni-icon">
                {h.kind === 'guide' && <Sparkles size={14} />}
                {h.kind === 'disk' && <FileCode2 size={14} />}
                {h.kind === 'registry' && <KeyRound size={14} />}
                {h.kind === 'evtx' && <Shield size={14} />}
                {(h.kind === 'database' || h.kind === 'module') && <Database size={14} />}
              </span>
              <span className="omni-main">
                <span className="omni-title">{h.title}</span>
                <span className="omni-sub">{h.sub}</span>
              </span>
              <span className={`badge badge-omni-${h.kind}`}>{h.badge}</span>
            </button>
          ))}
          {hits.length === 0 && (
            <div className="omni-empty">未找到与 “{query}” 匹配的磁盘路径、注册表键、EventID 或数据库。</div>
          )}
        </div>

        <div className="omnibox-footer">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> 选择 · <kbd>Enter</kbd> 跳转 · <kbd>Esc</kbd> 关闭
          </span>
          <span>覆盖 2,406 磁盘规则 · 1,482 注册表键 · 474 EVTX · 88 SQLite · 465 Modules</span>
        </div>
      </div>
    </div>
  )
}
