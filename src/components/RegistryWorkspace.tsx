import { useEffect, useMemo, useState } from 'react'
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Database,
  ExternalLink,
  Folder,
  FolderOpen,
  KeyRound,
  Pin,
  PinOff,
  Puzzle,
  Search,
  ShieldAlert,
  Terminal,
} from 'lucide-react'
import type {
  CrossLink,
  CuratedArticle,
  CuratedRegistryNode,
  PinItem,
  CuratedRegistryDataset,
  RegistryDataset,
  RegistryKeyEntry,
  RegistryPluginEntry,
} from '../data/types'
import { CopyButton } from './CopyButton'

export type RegistrySubMode = 'curated' | 'articles' | 'hives' | 'plugins'

interface RegistryWorkspaceProps {
  dataset: RegistryDataset
  curated: CuratedRegistryDataset
  subMode: RegistrySubMode
  onChangeSubMode: (mode: RegistrySubMode) => void
  selectedCuratedPath: string
  onSelectCuratedPath: (path: string) => void
  selectedArticleId: string
  onSelectArticleId: (id: string) => void
  selectedHive: string
  onSelectHive: (hive: string) => void
  initialQuery?: string
  onNavigate: (link: CrossLink) => void
  pinnedIds: Set<string>
  onTogglePin: (item: PinItem) => void
}

function getCuratedAncestors(path: string): string[] {
  const parts = path.split('\\').filter(Boolean)
  const out: string[] = []
  for (let i = 1; i <= parts.length; i++) {
    out.push(parts.slice(0, i).join('\\'))
  }
  return out
}

function guessOfflineHiveFromFullPath(fullPath: string): { hive: string; relPath: string; diskPath: string } {
  const lp = fullPath.toLowerCase()
  if (lp.startsWith('hkey_local_machine\\system\\')) {
    return {
      hive: 'SYSTEM',
      relPath: fullPath.slice('HKEY_LOCAL_MACHINE\\SYSTEM\\'.length).replace(/^CurrentControlSet/i, 'ControlSet001'),
      diskPath: 'C:\\Windows\\System32\\config\\SYSTEM',
    }
  }
  if (lp.startsWith('hkey_local_machine\\software\\')) {
    return {
      hive: 'SOFTWARE',
      relPath: fullPath.slice('HKEY_LOCAL_MACHINE\\SOFTWARE\\'.length),
      diskPath: 'C:\\Windows\\System32\\config\\SOFTWARE',
    }
  }
  if (lp.startsWith('hkey_local_machine\\sam')) {
    return {
      hive: 'SAM',
      relPath: fullPath.slice('HKEY_LOCAL_MACHINE\\SAM'.length).replace(/^\\/, ''),
      diskPath: 'C:\\Windows\\System32\\config\\SAM',
    }
  }
  if (lp.startsWith('hkey_local_machine\\security')) {
    return {
      hive: 'SECURITY',
      relPath: fullPath.slice('HKEY_LOCAL_MACHINE\\SECURITY'.length).replace(/^\\/, ''),
      diskPath: 'C:\\Windows\\System32\\config\\SECURITY',
    }
  }
  if (lp.startsWith('hkey_current_user\\software\\classes\\')) {
    return {
      hive: 'UsrClass.dat',
      relPath: fullPath.slice('HKEY_CURRENT_USER\\Software\\Classes\\'.length),
      diskPath: 'C:\\Users\\%user%\\AppData\\Local\\Microsoft\\Windows\\UsrClass.dat',
    }
  }
  if (lp.startsWith('hkey_current_user\\')) {
    return {
      hive: 'NTUSER.DAT',
      relPath: fullPath.slice('HKEY_CURRENT_USER\\'.length),
      diskPath: 'C:\\Users\\%user%\\NTUSER.DAT',
    }
  }
  if (lp.startsWith('hkey_classes_root\\')) {
    return {
      hive: 'SOFTWARE / UsrClass.dat',
      relPath: 'Classes\\' + fullPath.slice('HKEY_CLASSES_ROOT\\'.length),
      diskPath: '合并视图：SOFTWARE\\Classes + UsrClass.dat',
    }
  }
  return {
    hive: 'NTUSER.DAT / SYSTEM',
    relPath: fullPath,
    diskPath: 'C:\\Windows\\System32\\config\\ 或用户目录',
  }
}

const CURATED_HOT_KEYS: { label: string; path: string }[] = [
  { label: 'HKCU\\Run', path: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' },
  { label: 'HKLM\\RunOnce', path: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\RunOnce' },
  { label: 'Services', path: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services' },
  { label: 'IFEO 劫持', path: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Image File Execution Options' },
  { label: 'Winlogon', path: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Winlogon' },
  { label: 'TaskCache', path: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Schedule\\TaskCache' },
  { label: 'ShimCache', path: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\AppCompatCache' },
  { label: 'BAM', path: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\bam\\State\\UserSettings' },
  { label: 'UserAssist', path: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\UserAssist' },
  { label: 'ShellBags', path: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\Shell\\BagMRU' },
  { label: 'USBSTOR', path: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Enum\\USBSTOR' },
  { label: 'MountedDevices', path: 'HKEY_LOCAL_MACHINE\\SYSTEM\\MountedDevices' },
  { label: 'RDP 客户端', path: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Terminal Server Client\\Servers' },
  { label: 'RecentDocs', path: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\RecentDocs' },
]

export function RegistryWorkspace({
  dataset,
  curated,
  subMode,
  onChangeSubMode,
  selectedCuratedPath,
  onSelectCuratedPath,
  selectedArticleId,
  onSelectArticleId,
  selectedHive,
  onSelectHive,
  initialQuery = '',
  onNavigate,
  pinnedIds,
  onTogglePin,
}: RegistryWorkspaceProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL')
  const [filterText, setFilterText] = useState(initialQuery)
  const [treeFilter, setTreeFilter] = useState('')
  const [selectedKeyId, setSelectedKeyId] = useState<string | null>(null)
  const [selectedPluginId, setSelectedPluginId] = useState<string | null>(null)
  const [selectedValueIdx, setSelectedValueIdx] = useState<number>(0)

  const curatedByPath = useMemo(() => {
    const map = new Map<string, CuratedRegistryNode>()
    const lowerMap = new Map<string, CuratedRegistryNode>()
    const walk = (nodes: CuratedRegistryNode[]) => {
      for (const n of nodes) {
        map.set(n.path, n)
        lowerMap.set(n.path.toLowerCase(), n)
        if (n.children) walk(n.children)
      }
    }
    walk(curated.roots)
    return { map, lowerMap }
  }, [curated.roots])

  const [expandedCurated, setExpandedCurated] = useState<Set<string>>(() => {
    const s = new Set<string>([
      'HKEY_CURRENT_USER',
      'HKEY_LOCAL_MACHINE',
      'HKEY_CURRENT_USER\\Software',
      'HKEY_CURRENT_USER\\Software\\Microsoft',
      'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows',
      'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion',
      'HKEY_LOCAL_MACHINE\\SOFTWARE',
      'HKEY_LOCAL_MACHINE\\SYSTEM',
    ])
    for (const a of getCuratedAncestors(selectedCuratedPath)) s.add(a)
    return s
  })

  useEffect(() => {
    const ancestors = getCuratedAncestors(selectedCuratedPath)
    setExpandedCurated((prev) => {
      const next = new Set(prev)
      let changed = false
      for (const a of ancestors) {
        if (!next.has(a)) {
          next.add(a)
          changed = true
        }
      }
      return changed ? next : prev
    })
    setSelectedValueIdx(0)
  }, [selectedCuratedPath])

  const activeCuratedNode = useMemo(() => {
    return (
      curatedByPath.map.get(selectedCuratedPath) ??
      curatedByPath.lowerMap.get(selectedCuratedPath.toLowerCase()) ??
      curatedByPath.map.get('HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run') ??
      curated.roots[1]
    )
  }, [curatedByPath, selectedCuratedPath, curated.roots])

  const activeOfflineInfo = useMemo(
    () => (activeCuratedNode ? guessOfflineHiveFromFullPath(activeCuratedNode.path) : null),
    [activeCuratedNode],
  )

  // Match offline RECmd keys related to current curated node
  const matchedOfflineForCurated = useMemo(() => {
    if (!activeCuratedNode || !activeOfflineInfo) return []
    const needle = activeOfflineInfo.relPath.toLowerCase()
    const leaf = activeCuratedNode.name.toLowerCase()
    if (needle.length < 4) return []
    return dataset.keys
      .filter((k) => {
        const kp = k.keyPath.toLowerCase()
        return kp.includes(needle) || needle.includes(kp) || (leaf.length >= 4 && kp.endsWith('\\' + leaf))
      })
      .slice(0, 12)
  }, [activeCuratedNode, activeOfflineInfo, dataset.keys])

  const activeArticle: CuratedArticle = useMemo(() => {
    return curated.articles.find((a) => a.id === selectedArticleId) ?? curated.articles[0]
  }, [curated.articles, selectedArticleId])

  const activeHiveSummary = useMemo(() => {
    return dataset.hives.find((h) => h.hive === selectedHive) ?? null
  }, [dataset.hives, selectedHive])

  const hiveKeys = useMemo(() => {
    if (selectedHive === 'ALL') return dataset.keys
    return dataset.keys.filter((k) => k.hive === selectedHive)
  }, [dataset.keys, selectedHive])

  const categories = useMemo(() => {
    const map = new Map<string, number>()
    for (const k of hiveKeys) {
      map.set(k.category, (map.get(k.category) ?? 0) + 1)
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
  }, [hiveKeys])

  const filteredKeys = useMemo(() => {
    const q = filterText.trim().toLowerCase()
    return hiveKeys.filter((k) => {
      if (selectedCategory !== 'ALL' && k.category !== selectedCategory) return false
      if (!q) return true
      return (
        k.keyPath.toLowerCase().includes(q) ||
        k.valueName.toLowerCase().includes(q) ||
        k.description.toLowerCase().includes(q) ||
        k.comment.toLowerCase().includes(q) ||
        k.category.toLowerCase().includes(q) ||
        k.sources.some((s) => s.toLowerCase().includes(q))
      )
    })
  }, [hiveKeys, selectedCategory, filterText])

  const filteredPlugins = useMemo(() => {
    const q = filterText.trim().toLowerCase()
    return dataset.plugins.filter((p) => {
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        p.shortDesc.toLowerCase().includes(q) ||
        p.longDesc.toLowerCase().includes(q) ||
        p.keyPaths.some((kp) => kp.toLowerCase().includes(q))
      )
    })
  }, [dataset.plugins, filterText])

  const activeKey: RegistryKeyEntry | null = useMemo(() => {
    if (selectedKeyId) {
      const f = filteredKeys.find((k) => k.id === selectedKeyId)
      if (f) return f
    }
    return filteredKeys[0] ?? null
  }, [filteredKeys, selectedKeyId])

  const activePlugin: RegistryPluginEntry | null = useMemo(() => {
    if (selectedPluginId) {
      const f = filteredPlugins.find((p) => p.id === selectedPluginId)
      if (f) return f
    }
    return filteredPlugins[0] ?? null
  }, [filteredPlugins, selectedPluginId])

  const tf = treeFilter.trim().toLowerCase()
  const curatedNodeMatches = (node: CuratedRegistryNode): boolean => {
    if (!tf) return true
    if (
      node.name.toLowerCase().includes(tf) ||
      node.path.toLowerCase().includes(tf) ||
      node.summary.toLowerCase().includes(tf) ||
      node.aliases?.some((a) => a.toLowerCase().includes(tf))
    ) {
      return true
    }
    return Boolean(node.children?.some(curatedNodeMatches))
  }

  const toggleCuratedExpand = (path: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setExpandedCurated((prev) => {
      const next = new Set(prev)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }

  const renderCuratedTree = (node: CuratedRegistryNode, depth = 0) => {
    if (!curatedNodeMatches(node)) return null
    const hasChildren = Boolean(node.children && node.children.length > 0)
    const isExpanded = tf ? true : expandedCurated.has(node.path)
    const isSelected = activeCuratedNode?.path === node.path
    const hasRich = Boolean(node.forensics || (node.values && node.values.length > 0))

    return (
      <div key={node.path} className="tree-branch">
        <div
          className={`tree-row ${isSelected ? 'is-selected' : ''}`}
          style={{ paddingLeft: `${8 + depth * 13}px` }}
          onClick={() => onSelectCuratedPath(node.path)}
          title={`${node.path}\n${node.summary}`}
        >
          <span
            className={`tree-caret ${hasChildren ? '' : 'is-empty'}`}
            onClick={(e) => hasChildren && toggleCuratedExpand(node.path, e)}
          >
            {hasChildren ? (isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />) : null}
          </span>
          <span className="tree-icon">
            {isExpanded ? <FolderOpen size={13} className="icon-folder" /> : <Folder size={13} className="icon-folder" />}
          </span>
          <span className="tree-label">{node.name}</span>
          {hasRich && <span className="tree-curated-dot" title="含中文取证边界与示例值" />}
        </div>
        {hasChildren && isExpanded && (
          <div className="tree-children">{node.children!.map((c) => renderCuratedTree(c, depth + 1))}</div>
        )}
      </div>
    )
  }

  // Sub-mode switcher bar shared at top of RegistryWorkspace
  return (
    <div className="playbooks-shell">
      <div className="subtab-bar">
        <button
          type="button"
          className={`subtab-btn ${subMode === 'curated' ? 'is-active' : ''}`}
          onClick={() => onChangeSubMode('curated')}
        >
          <FolderOpen size={14} /> 核心注册表树（5 根键 · {curated.stats.totalNodes} 节点）
        </button>
        <button
          type="button"
          className={`subtab-btn ${subMode === 'articles' ? 'is-active' : ''}`}
          onClick={() => onChangeSubMode('articles')}
        >
          <BookOpen size={14} /> 深度对照说明（{curated.stats.articleCount} 篇）
        </button>
        <button
          type="button"
          className={`subtab-btn ${subMode === 'hives' ? 'is-active' : ''}`}
          onClick={() => onChangeSubMode('hives')}
        >
          <KeyRound size={14} /> 离线 Hive 全量取证键（{dataset.keys.length.toLocaleString()}）
        </button>
        <button
          type="button"
          className={`subtab-btn ${subMode === 'plugins' ? 'is-active' : ''}`}
          onClick={() => onChangeSubMode('plugins')}
        >
          <Puzzle size={14} /> 二进制解析插件（{dataset.plugins.length}）
        </button>
      </div>

      {/* Mode 1: Curated Windows Registry Tree */}
      {subMode === 'curated' && (
        <div className="workspace-grid">
          <aside className="pane pane-left">
            <div className="pane-header">
              <span className="pane-title">Windows 注册表树 (5 根键)</span>
              <span className="pane-meta">{curated.stats.nodesWithForensics} 取证精讲</span>
            </div>

            <div className="hot-section">
              <div className="hot-label">高频注册表落点速达</div>
              <div className="hot-chips">
                {CURATED_HOT_KEYS.map((hk) => (
                  <button
                    key={hk.path}
                    type="button"
                    className={`hot-chip ${activeCuratedNode?.path === hk.path ? 'is-active' : ''}`}
                    onClick={() => onSelectCuratedPath(hk.path)}
                  >
                    <span>{hk.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pane-search-box">
              <Search size={13} />
              <input
                type="text"
                value={treeFilter}
                onChange={(e) => setTreeFilter(e.target.value)}
                placeholder="搜键名或别名 (自启动 / USB / 代理 / RDP)..."
              />
            </div>

            <div className="pane-scroll tree-container">
              {curated.roots.map((r) => renderCuratedTree(r, 0))}
            </div>
          </aside>

          {/* Center Pane: Registry Value Table + Subkeys + Matched Offline Keys */}
          <section className="pane pane-center">
            <div className="toolbar-strip">
              <div className="toolbar-title">
                <strong>{activeCuratedNode.name}</strong>
                <span className="toolbar-crumb">· {activeCuratedNode.category}</span>
                {activeCuratedNode.version && <span className="badge badge-muted">{activeCuratedNode.version}</span>}
              </div>
              <div className="toolbar-right">
                <CopyButton text={activeCuratedNode.path} label="复制键路径" />
                <button
                  type="button"
                  className={`icon-btn ${pinnedIds.has(`cur-${activeCuratedNode.id}`) ? 'is-pinned' : ''}`}
                  title="加入案件清单"
                  onClick={() =>
                    onTogglePin({
                      id: `cur-${activeCuratedNode.id}`,
                      kind: 'registry',
                      title: `${activeCuratedNode.name} (${activeCuratedNode.category})`,
                      pathOrKey: activeCuratedNode.path,
                    })
                  }
                >
                  {pinnedIds.has(`cur-${activeCuratedNode.id}`) ? <PinOff size={13} /> : <Pin size={13} />}
                </button>
              </div>
            </div>

            <div className="pane-scroll">
              {/* Sample Values Table (Regedit style!) */}
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: '24%' }}>名称 (Value Name)</th>
                    <th style={{ width: '16%' }}>类型 (Type)</th>
                    <th style={{ width: '32%' }}>示例数据 (教学占位)</th>
                    <th style={{ width: '28%' }}>含义说明</th>
                  </tr>
                </thead>
                <tbody>
                  {activeCuratedNode.values && activeCuratedNode.values.length > 0 ? (
                    activeCuratedNode.values.map((v, idx) => (
                      <tr
                        key={`${v.name}-${idx}`}
                        className={selectedValueIdx === idx ? 'is-selected' : ''}
                        onClick={() => setSelectedValueIdx(idx)}
                      >
                        <td>
                          <code className="val-code">{v.name}</code>
                        </td>
                        <td>
                          <span className="hive-pill">{v.type}</span>
                        </td>
                        <td>
                          <div className="mono-path">{v.data}</div>
                        </td>
                        <td>
                          <div className="cell-desc">{v.description}</div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="empty-cell">
                        该节点为容器键或动态子键结构（无固定示例值）；请查看下方子键列表或右侧取证分析说明。
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              {/* Child Subkeys Quick List */}
              {activeCuratedNode.children && activeCuratedNode.children.length > 0 && (
                <div className="center-subblock">
                  <div className="center-subblock-title">下级子键 ({activeCuratedNode.children.length})</div>
                  <div className="subkey-grid">
                    {activeCuratedNode.children.map((ch) => (
                      <button
                        key={ch.path}
                        type="button"
                        className="subkey-card"
                        onClick={() => onSelectCuratedPath(ch.path)}
                      >
                        <div className="subkey-card-name">
                          <Folder size={13} className="icon-folder" />
                          <span>{ch.name}</span>
                        </div>
                        <div className="subkey-card-sum">{ch.summary}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Matched Offline Forensic Keys */}
              {matchedOfflineForCurated.length > 0 && (
                <div className="center-subblock">
                  <div className="center-subblock-title">
                    关联的离线取证批处理规则与插件 ({matchedOfflineForCurated.length})
                  </div>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th style={{ width: '16%' }}>离线 Hive</th>
                        <th style={{ width: '44%' }}>离线键路径</th>
                        <th style={{ width: '20%' }}>值名 / 解码</th>
                        <th style={{ width: '20%' }}>规则来源</th>
                      </tr>
                    </thead>
                    <tbody>
                      {matchedOfflineForCurated.map((rk) => (
                        <tr
                          key={rk.id}
                          onClick={() => {
                            onSelectHive(rk.hive)
                            setFilterText(rk.valueName || rk.keyPath.split('\\').pop() || '')
                            onChangeSubMode('hives')
                          }}
                        >
                          <td>
                            <span className="hive-pill">{rk.hive}</span>
                          </td>
                          <td>
                            <div className="mono-path">{rk.keyPath}</div>
                          </td>
                          <td>
                            <code className="val-code">{rk.valueName || '(全键)'}</code>
                          </td>
                          <td>
                            <span className="cell-sub">{rk.sources.slice(0, 2).join(', ')}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          {/* Right Pane: Full Curated Chinese Forensics Inspector */}
          <aside className="pane pane-right">
            <div className="pane-header">
              <span className="pane-title">精校取证说明与证据边界</span>
              <span className="badge badge-guide">精校中文</span>
            </div>
            <div className="pane-scroll inspector-body">
              <div className="inspector-head">
                <div className="inspector-kicker">
                  {activeCuratedNode.category}
                  {activeCuratedNode.lastVerified ? ` · 核验 ${activeCuratedNode.lastVerified}` : ''}
                </div>
                <h2 className="inspector-title">{activeCuratedNode.name}</h2>
                <p className="inspector-subtitle">{activeCuratedNode.summary}</p>
                <div className="path-box">
                  <code className="path-box-text">{activeCuratedNode.path}</code>
                  <CopyButton compact text={activeCuratedNode.path} />
                </div>
              </div>

              <div className="info-block">
                <div className="info-lead">{activeCuratedNode.description}</div>
              </div>

              <div className="info-block">
                <h4>系统行为机制</h4>
                <dl className="kv-list">
                  <div>
                    <dt>适用范围</dt>
                    <dd>{activeCuratedNode.scope}</dd>
                  </div>
                  <div>
                    <dt>谁读取</dt>
                    <dd>{activeCuratedNode.reader}</dd>
                  </div>
                  <div>
                    <dt>读取时机</dt>
                    <dd>{activeCuratedNode.readWhen}</dd>
                  </div>
                  <div>
                    <dt>写入权限</dt>
                    <dd>{activeCuratedNode.permissions}</dd>
                  </div>
                  <div>
                    <dt>生效条件</dt>
                    <dd>{activeCuratedNode.effect}</dd>
                  </div>
                  {activeOfflineInfo && (
                    <div>
                      <dt>离线 Hive</dt>
                      <dd>
                        <code>{activeOfflineInfo.diskPath}</code>
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              {activeCuratedNode.forensics && (
                <>
                  <div className="info-block">
                    <h4>取证价值（它能说明什么）</h4>
                    <p>{activeCuratedNode.forensics.value}</p>
                  </div>
                  <div className="info-block info-warn">
                    <h4>
                      <ShieldAlert size={13} /> 不能单独证明什么（证据边界）
                    </h4>
                    <p>{activeCuratedNode.forensics.doesNotProve}</p>
                  </div>
                  {activeCuratedNode.forensics.correlateWith &&
                    activeCuratedNode.forensics.correlateWith.length > 0 && (
                      <div className="info-block">
                        <h4>建议一起看（交叉印证）</h4>
                        <ul className="bullet-list">
                          {activeCuratedNode.forensics.correlateWith.map((c, i) => (
                            <li key={i}>{c}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                </>
              )}

              {activeCuratedNode.highlights && activeCuratedNode.highlights.length > 0 && (
                <div className="info-block">
                  <h4>先看什么</h4>
                  <ul className="bullet-list">
                    {activeCuratedNode.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeCuratedNode.cautions && activeCuratedNode.cautions.length > 0 && (
                <div className="info-block">
                  <h4>常见误区与注意</h4>
                  <ul className="bullet-list">
                    {activeCuratedNode.cautions.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeOfflineInfo && activeOfflineInfo.relPath && (
                <div className="info-block">
                  <h4>
                    <Terminal size={13} /> 离线提取命令（含事务日志重放）
                  </h4>
                  <div className="cmd-card">
                    <div className="cmd-card-top">
                      <span className="cmd-tool">RECmd 定点提取</span>
                      <CopyButton
                        text={`RECmd.exe -f "${activeOfflineInfo.hive}" --kn "${activeOfflineInfo.relPath}" --nl false`}
                      />
                    </div>
                    <pre className="cmd-pre">
                      {`RECmd.exe -f "${activeOfflineInfo.hive}" --kn "${activeOfflineInfo.relPath}" --nl false`}
                    </pre>
                  </div>
                </div>
              )}

              {activeCuratedNode.relatedPaths && activeCuratedNode.relatedPaths.length > 0 && (
                <div className="info-block">
                  <h4>相关路径（点击跳转）</h4>
                  <div className="correlate-list">
                    {activeCuratedNode.relatedPaths.map((rp) => (
                      <button
                        key={rp}
                        type="button"
                        className="correlate-chip"
                        onClick={() => onSelectCuratedPath(rp)}
                        title={rp}
                      >
                        {rp.split('\\').slice(-2).join('\\')} →
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeCuratedNode.references && activeCuratedNode.references.length > 0 && (
                <div className="info-block">
                  <h4>参考资料</h4>
                  <ul className="ref-list">
                    {activeCuratedNode.references.map((ref, i) => (
                      <li key={i}>
                        <a href={ref.url} target="_blank" rel="noreferrer">
                          <ExternalLink size={11} />
                          <span>{ref.label}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Mode 2: 21 Curated Comparison Articles */}
      {subMode === 'articles' && (
        <div className="playbooks-layout">
          <aside className="playbooks-nav">
            <div className="nav-group-label">21 篇注册表深度对照说明</div>
            {curated.articles.map((art, idx) => (
              <button
                key={art.id}
                type="button"
                className={`pb-nav-item ${activeArticle.id === art.id ? 'is-selected' : ''}`}
                onClick={() => onSelectArticleId(art.id)}
              >
                <span className="pb-code">{String(idx + 1).padStart(2, '0')}</span>
                <span className="pb-title">{art.title}</span>
              </button>
            ))}
          </aside>

          <div className="playbooks-content">
            <div className="pb-header-card">
              <div className="pb-kicker">注册表核心对照说明 · 核验 {activeArticle.lastVerified}</div>
              <h2>{activeArticle.title}</h2>
              <p>{activeArticle.summary}</p>
            </div>

            <div className="pb-steps">
              {activeArticle.sections.map((sec, i) => (
                <div key={i} className="pb-step-card">
                  <h3>{sec.heading}</h3>
                  <p className="pb-step-what">{sec.body}</p>
                </div>
              ))}
            </div>

            {activeArticle.relatedPaths.length > 0 && (
              <div className="pb-step-card">
                <h3>文中涉及的注册表路径（点击直达精校树）</h3>
                <div className="correlate-list">
                  {activeArticle.relatedPaths.map((rp) => (
                    <button
                      key={rp}
                      type="button"
                      className="correlate-chip"
                      onClick={() =>
                        onNavigate({
                          view: 'registry',
                          regMode: 'curated',
                          regPath: rp,
                        })
                      }
                    >
                      {rp} →
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeArticle.references && activeArticle.references.length > 0 && (
              <div className="pb-step-card">
                <h3>参考资料</h3>
                <ul className="ref-list">
                  {activeArticle.references.map((ref, i) => (
                    <li key={i}>
                      <a href={ref.url} target="_blank" rel="noreferrer">
                        <ExternalLink size={11} />
                        <span>{ref.label}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mode 3 & 4: Offline 11 Hives (1,482 keys) & 69 Binary Plugins */}
      {(subMode === 'hives' || subMode === 'plugins') && (
        <div className="workspace-grid">
          <aside className="pane pane-left">
            <div className="pane-header">
              <span className="pane-title">离线 Registry Hives</span>
              <span className="pane-meta">{dataset.keys.length.toLocaleString()} 键</span>
            </div>

            <div className="pane-scroll">
              <div className="nav-group-label">按 Hive 文件浏览</div>
              <button
                type="button"
                className={`side-item ${selectedHive === 'ALL' && subMode === 'hives' ? 'is-selected' : ''}`}
                onClick={() => {
                  onSelectHive('ALL')
                  setSelectedCategory('ALL')
                  onChangeSubMode('hives')
                }}
              >
                <Database size={13} />
                <span className="side-item-label">全部 11 类 Hives</span>
                <span className="tree-count">{dataset.keys.length}</span>
              </button>

              {dataset.hives.map((h) => (
                <button
                  key={h.hive}
                  type="button"
                  className={`side-item ${selectedHive === h.hive && subMode === 'hives' ? 'is-selected' : ''}`}
                  onClick={() => {
                    onSelectHive(h.hive)
                    setSelectedCategory('ALL')
                    onChangeSubMode('hives')
                  }}
                  title={h.diskPath}
                >
                  <Database size={13} className="icon-hive" />
                  <span className="side-item-label">{h.hive}</span>
                  <span className="tree-count">{h.count}</span>
                </button>
              ))}

              {subMode === 'hives' && categories.length > 0 && (
                <>
                  <div className="nav-group-label">当前 Hive 分类筛选</div>
                  <button
                    type="button"
                    className={`side-item side-item--sub ${selectedCategory === 'ALL' ? 'is-selected' : ''}`}
                    onClick={() => setSelectedCategory('ALL')}
                  >
                    <span className="side-item-label">全部分类</span>
                    <span className="tree-count">{hiveKeys.length}</span>
                  </button>
                  {categories.slice(0, 30).map(([cat, cnt]) => (
                    <button
                      key={cat}
                      type="button"
                      className={`side-item side-item--sub ${selectedCategory === cat ? 'is-selected' : ''}`}
                      onClick={() => setSelectedCategory(cat)}
                    >
                      <span className="side-item-label">{cat}</span>
                      <span className="tree-count">{cnt}</span>
                    </button>
                  ))}
                </>
              )}
            </div>
          </aside>

          <section className="pane pane-center">
            <div className="toolbar-strip">
              <div className="toolbar-title">
                {subMode === 'hives' ? (
                  <>
                    <strong>{selectedHive === 'ALL' ? '全部 Registry Hives' : selectedHive}</strong>
                    {selectedCategory !== 'ALL' && <span className="toolbar-crumb">/ {selectedCategory}</span>}
                    <span className="toolbar-count">({filteredKeys.length} 项)</span>
                  </>
                ) : (
                  <>
                    <strong>RegistryPlugins 二进制解析插件</strong>
                    <span className="toolbar-count">({filteredPlugins.length} 个)</span>
                  </>
                )}
              </div>
              <div className="inline-filter inline-filter--wide">
                <Search size={12} />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="搜键路径 / ValueName / RunOnce / USBSTOR / UserAssist..."
                />
              </div>
            </div>

            <div className="pane-scroll">
              {subMode === 'hives' ? (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '13%' }}>Hive / 分类</th>
                      <th style={{ width: '40%' }}>键路径 (KeyPath)</th>
                      <th style={{ width: '17%' }}>值名 (ValueName)</th>
                      <th style={{ width: '24%' }}>取证说明</th>
                      <th style={{ width: '6%' }}>钉选</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredKeys.slice(0, 300).map((k) => {
                      const isSel = activeKey?.id === k.id
                      const isPin = pinnedIds.has(k.id)
                      return (
                        <tr
                          key={k.id}
                          className={isSel ? 'is-selected' : ''}
                          onClick={() => setSelectedKeyId(k.id)}
                        >
                          <td>
                            <div className="hive-pill">{k.hive}</div>
                            <div className="cell-sub">{k.category}</div>
                          </td>
                          <td>
                            <div className="mono-path">{k.keyPath}</div>
                            {k.binaryConvert && <span className="badge badge-raw">解码: {k.binaryConvert}</span>}
                          </td>
                          <td>
                            {k.valueName ? (
                              <code className="val-code">{k.valueName}</code>
                            ) : (
                              <span className="muted-ital">{k.recursive ? '(全键递归)' : '(键)'}</span>
                            )}
                          </td>
                          <td>
                            <div className="cell-desc">{k.description || k.comment || '—'}</div>
                          </td>
                          <td>
                            <button
                              type="button"
                              className={`icon-btn ${isPin ? 'is-pinned' : ''}`}
                              onClick={(e) => {
                                e.stopPropagation()
                                onTogglePin({
                                  id: k.id,
                                  kind: 'registry',
                                  title: `[${k.hive}] ${k.description || k.keyPath.split('\\').pop()}`,
                                  pathOrKey: `${k.hive}\\${k.keyPath}${k.valueName ? ` -> ${k.valueName}` : ''}`,
                                })
                              }}
                            >
                              {isPin ? <PinOff size={13} /> : <Pin size={13} />}
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                    {filteredKeys.length > 300 && (
                      <tr>
                        <td colSpan={5} className="limit-cell">
                          仅展示前 300 / {filteredKeys.length} 项，请通过左侧分类或搜索框缩小范围。
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '24%' }}>插件名 (PluginName)</th>
                      <th style={{ width: '44%' }}>监听注册表路径 (KeyPaths)</th>
                      <th style={{ width: '32%' }}>解析能力</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPlugins.map((p) => (
                      <tr
                        key={p.id}
                        className={activePlugin?.id === p.id ? 'is-selected' : ''}
                        onClick={() => setSelectedPluginId(p.id)}
                      >
                        <td>
                          <div className="cell-primary">
                            <Puzzle size={13} className="icon-plugin" />
                            <code>{p.name}</code>
                          </div>
                          <div className="cell-sub">{p.author}</div>
                        </td>
                        <td>
                          {p.keyPaths.map((kp, i) => (
                            <div key={i} className="mono-path">
                              {kp}
                            </div>
                          ))}
                        </td>
                        <td>
                          <div className="cell-desc">{p.shortDesc || p.longDesc}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>

          <aside className="pane pane-right">
            <div className="pane-header">
              <span className="pane-title">离线注册表取证详情</span>
            </div>
            <div className="pane-scroll inspector-body">
              {subMode === 'hives' && activeKey ? (
                <>
                  <div className="inspector-head">
                    <div className="inspector-kicker">
                      {activeKey.hive} · {activeKey.category}
                    </div>
                    <h2 className="inspector-title">{activeKey.description || activeKey.keyPath.split('\\').pop()}</h2>
                    <div className="path-box">
                      <code className="path-box-text">
                        {activeKey.hive}\{activeKey.keyPath}
                      </code>
                      <CopyButton compact text={`${activeKey.hive}\\${activeKey.keyPath}`} />
                    </div>
                  </div>

                  {activeKey.comment && (
                    <div className="info-block">
                      <h4>取证分析说明</h4>
                      <p>{activeKey.comment}</p>
                    </div>
                  )}

                  {activeHiveSummary && (
                    <div className="info-block">
                      <h4>所属 Hive 磁盘位置</h4>
                      <div className="path-box">
                        <code className="path-box-text">{activeHiveSummary.diskPath}</code>
                        <CopyButton compact text={activeHiveSummary.diskPath} />
                      </div>
                      <p className="small-muted">{activeHiveSummary.summary}</p>
                    </div>
                  )}

                  <div className="info-block">
                    <h4>键值属性与来源</h4>
                    <dl className="kv-list">
                      <div>
                        <dt>目标值名</dt>
                        <dd>
                          <code>{activeKey.valueName || '(全部键值)'}</code>
                        </dd>
                      </div>
                      <div>
                        <dt>递归子键</dt>
                        <dd>{activeKey.recursive ? '是 (Recursive)' : '否'}</dd>
                      </div>
                      {activeKey.binaryConvert && (
                        <div>
                          <dt>二进制解码器</dt>
                          <dd>
                            <code>{activeKey.binaryConvert}</code>
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt>规则来源</dt>
                        <dd>
                          <div className="badge-row">
                            {activeKey.sources.map((s, i) => (
                              <span key={i} className="badge badge-muted">
                                {s}
                              </span>
                            ))}
                          </div>
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="info-block info-warn">
                    <h4>脏 Hive 与删除恢复提醒</h4>
                    <p>
                      在线采集的 Hive 务必连同 <code>.LOG1</code> / <code>.LOG2</code> 事务日志一起获取，并使用{' '}
                      <code>RECmd --nl false</code> 或 <code>rla.exe</code> 重放日志，否则可能丢失最近写入的持久化键。
                    </p>
                  </div>

                  <div className="info-block">
                    <h4>
                      <Terminal size={13} /> RECmd 定点查询命令
                    </h4>
                    <div className="cmd-card">
                      <div className="cmd-card-top">
                        <span className="cmd-tool">RECmd 单键查询</span>
                        <CopyButton
                          text={`RECmd.exe -f "${activeKey.hive}" --kn "${activeKey.keyPath}"${activeKey.valueName ? ` --vn "${activeKey.valueName}"` : ''} --nl false`}
                        />
                      </div>
                      <pre className="cmd-pre">
                        {`RECmd.exe -f "${activeKey.hive}" --kn "${activeKey.keyPath}"${activeKey.valueName ? ` --vn "${activeKey.valueName}"` : ''} --nl false`}
                      </pre>
                    </div>
                  </div>
                </>
              ) : subMode === 'plugins' && activePlugin ? (
                <>
                  <div className="inspector-head">
                    <div className="inspector-kicker">RegistryPlugins · {activePlugin.author || 'Eric Zimmerman'}</div>
                    <h2 className="inspector-title">{activePlugin.name}</h2>
                    <p className="inspector-subtitle">{activePlugin.shortDesc}</p>
                  </div>
                  {activePlugin.longDesc && (
                    <div className="info-block">
                      <h4>详细解析原理</h4>
                      <p>{activePlugin.longDesc}</p>
                    </div>
                  )}
                  <div className="info-block">
                    <h4>自动触发路径 (KeyPaths)</h4>
                    {activePlugin.keyPaths.map((kp, i) => (
                      <div key={i} className="path-box" style={{ marginBottom: 6 }}>
                        <code className="path-box-text">{kp}</code>
                        <CopyButton compact text={kp} />
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="empty-inspector">选择任意注册表键或插件查看详情。</div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
