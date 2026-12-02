import { useEffect, useMemo, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileCode2,
  Folder,
  FolderOpen,
  HardDrive,
  Lock,
  Pin,
  PinOff,
  Search,
  ShieldAlert,
  Sparkles,
  Terminal,
} from 'lucide-react'
import type { CrossLink, DiskTreeNode, PinItem, TargetsDataset } from '../data/types'
import { buildDiskTree, collectSubtreeEntries, getAncestorPaths } from '../data/diskTree'
import { matchDeepGuideForEntry, matchDeepGuideForPath } from '../data/deepGuides'
import { FORENSIC_HOTSPOT_GROUPS } from '../data/hotspots'
import { CopyButton } from './CopyButton'

interface DiskWorkspaceProps {
  dataset: TargetsDataset
  selectedPath: string
  onSelectPath: (path: string) => void
  onNavigate: (link: CrossLink) => void
  pinnedIds: Set<string>
  onTogglePin: (item: PinItem) => void
}

type FilterMode = 'all' | 'core' | 'extended' | 'raw' | 'supplement'

export function DiskWorkspace({
  dataset,
  selectedPath,
  onSelectPath,
  onNavigate,
  pinnedIds,
  onTogglePin,
}: DiskWorkspaceProps) {
  const treeIndex = useMemo(() => buildDiskTree(dataset.entries), [dataset.entries])

  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const init = new Set<string>([
      'C:\\',
      'C:\\Windows',
      'C:\\Windows\\System32',
      'C:\\Users',
      'C:\\Users\\%user%',
      'C:\\ProgramData',
      '\\EFI',
    ])
    for (const a of getAncestorPaths(selectedPath)) init.add(a)
    return init
  })

  const [hotspotGroupId, setHotspotGroupId] = useState<string>(FORENSIC_HOTSPOT_GROUPS[0].id)
  const [filterMode, setFilterMode] = useState<FilterMode>('all')
  const [includeSubdirs, setIncludeSubdirs] = useState(true)
  const [localFilter, setLocalFilter] = useState('')
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null)
  const [treeFilter, setTreeFilter] = useState('')

  useEffect(() => {
    const ancestors = getAncestorPaths(selectedPath)
    setExpanded((prev) => {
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
  }, [selectedPath])

  const activeHotspotGroup = useMemo(
    () => FORENSIC_HOTSPOT_GROUPS.find((g) => g.id === hotspotGroupId) ?? FORENSIC_HOTSPOT_GROUPS[0],
    [hotspotGroupId],
  )

  const currentNode = useMemo(() => {
    return treeIndex.nodeByPath.get(selectedPath) ?? treeIndex.roots[0]
  }, [treeIndex, selectedPath])

  const baseEntries = useMemo(() => {
    if (!currentNode) return []
    return includeSubdirs ? collectSubtreeEntries(currentNode) : currentNode.directEntries
  }, [currentNode, includeSubdirs])

  const filteredEntries = useMemo(() => {
    const q = localFilter.trim().toLowerCase()
    const list = baseEntries.filter((e) => {
      if (filterMode === 'core' && !e.triage.includes('KapeTriage')) return false
      if (filterMode === 'extended' && !e.triage.includes('!SANS_Triage')) return false
      if (filterMode === 'raw' && !e.rawRead) return false
      if (filterMode === 'supplement' && e.source !== 'Supplement') return false
      if (!q) return true
      return (
        e.name.toLowerCase().includes(q) ||
        e.targetName.toLowerCase().includes(q) ||
        e.path.toLowerCase().includes(q) ||
        e.fileMask.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.targetDesc.toLowerCase().includes(q) ||
        e.comment.toLowerCase().includes(q)
      )
    })
    const score = (e: (typeof list)[number]) => {
      if (e.group === '!Disabled') return 90
      if (e.rawRead && e.triage.includes('KapeTriage')) return 0
      if (e.rawRead && e.source === 'Supplement') return 5
      if (e.rawRead) return 10
      if (e.source === 'Supplement') return 15
      if (e.triage.includes('KapeTriage')) return 20
      if (e.triage.includes('!SANS_Triage')) return 30
      return 50
    }
    return [...list].sort((a, b) => {
      const sa = score(a)
      const sb = score(b)
      if (sa !== sb) return sa - sb
      return a.targetName.localeCompare(b.targetName) || a.name.localeCompare(b.name)
    })
  }, [baseEntries, filterMode, localFilter])

  const activeEntry = useMemo(() => {
    if (selectedEntryId) {
      const found = filteredEntries.find((e) => e.id === selectedEntryId)
      if (found) return found
    }
    return filteredEntries[0] ?? null
  }, [filteredEntries, selectedEntryId])

  const activeGuide = useMemo(() => {
    if (activeEntry) {
      const byEntry = matchDeepGuideForEntry(activeEntry)
      if (byEntry) return byEntry
    }
    return currentNode ? matchDeepGuideForPath(currentNode.path) : undefined
  }, [activeEntry, currentNode])

  const toggleExpand = (path: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }

  const tf = treeFilter.trim().toLowerCase()
  const nodeMatchesTreeFilter = (node: DiskTreeNode): boolean => {
    if (!tf) return true
    if (node.name.toLowerCase().includes(tf) || node.path.toLowerCase().includes(tf)) return true
    return node.children.some(nodeMatchesTreeFilter)
  }

  const renderTree = (node: DiskTreeNode) => {
    if (!nodeMatchesTreeFilter(node)) return null
    const hasChildren = node.children.length > 0
    const isExpanded = tf ? true : expanded.has(node.path)
    const isSelected = currentNode?.path === node.path

    return (
      <div key={node.path} className="tree-branch">
        <div
          className={`tree-row ${isSelected ? 'is-selected' : ''}`}
          style={{ paddingLeft: `${8 + node.depth * 14}px` }}
          onClick={() => {
            onSelectPath(node.path)
            setSelectedEntryId(null)
          }}
          title={node.path}
        >
          <span
            className={`tree-caret ${hasChildren ? '' : 'is-empty'}`}
            onClick={(e) => hasChildren && toggleExpand(node.path, e)}
          >
            {hasChildren ? (isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />) : null}
          </span>
          <span className="tree-icon">
            {node.depth === 0 ? (
              <HardDrive size={14} className="icon-drive" />
            ) : isExpanded ? (
              <FolderOpen size={14} className="icon-folder" />
            ) : (
              <Folder size={14} className="icon-folder" />
            )}
          </span>
          <span className="tree-label">{node.name}</span>
          {node.rawCount > 0 && (
            <span className="tree-raw-dot" title={`含 ${node.rawCount} 项需 Raw Disk Read 绕锁采集`} />
          )}
          <span className="tree-count">{node.totalCount}</span>
        </div>
        {hasChildren && isExpanded && (
          <div className="tree-children">{node.children.map((child) => renderTree(child))}</div>
        )}
      </div>
    )
  }

  const displayLimit = 250
  const visibleEntries = filteredEntries.slice(0, displayLimit)

  return (
    <div className="workspace-grid">
      {/* Left Pane: 43 Categorized Hotspots + Virtual C:\ Disk Tree */}
      <aside className="pane pane-left">
        <div className="pane-header">
          <span className="pane-title">高频落点 & 虚拟磁盘树</span>
          <span className="pane-meta">{dataset.stats.totalRules.toLocaleString()} 条</span>
        </div>

        <div className="hot-section">
          <div className="hot-header-row">
            <span className="hot-label">高频取证落点速达 (43)</span>
            <span className="hot-sub">跨磁盘/注册表/EVTX</span>
          </div>
          <div className="hot-tabs">
            {FORENSIC_HOTSPOT_GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                className={`hot-tab ${hotspotGroupId === g.id ? 'is-active' : ''}`}
                onClick={() => setHotspotGroupId(g.id)}
              >
                {g.shortTitle}
              </button>
            ))}
          </div>
          <div className="hot-chips">
            {activeHotspotGroup.items.map((hp) => {
              const isActiveDisk = hp.link.view === 'disk' && hp.link.diskPath === currentNode?.path
              return (
                <button
                  key={hp.id}
                  type="button"
                  className={`hot-chip ${isActiveDisk ? 'is-active' : ''}`}
                  title={hp.hint}
                  onClick={() => {
                    onNavigate(hp.link)
                    setSelectedEntryId(null)
                  }}
                >
                  <span>{hp.label}</span>
                  <span className={`hot-chip-tag hot-tag-${hp.tag.toLowerCase()}`}>{hp.tag}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="pane-search-box">
          <Search size={13} />
          <input
            type="text"
            value={treeFilter}
            onChange={(e) => setTreeFilter(e.target.value)}
            placeholder="过滤 C:\ 目录树 (如 Defender / WSL)..."
          />
        </div>

        <div className="pane-scroll tree-container">{treeIndex.roots.map((r) => renderTree(r))}</div>
      </aside>

      {/* Center Pane: Artifact File List */}
      <section className="pane pane-center">
        <div className="toolbar-strip">
          <div className="filter-pills">
            {(
              [
                ['all', `全部 (${baseEntries.length})`],
                ['core', '⭐ 核心必采'],
                ['extended', '📋 扩展全面'],
                ['raw', '🔒 Raw 绕锁'],
                ['supplement', '✨ 扩展高危面'],
              ] as [FilterMode, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`pill-btn ${filterMode === key ? 'is-active' : ''}`}
                onClick={() => setFilterMode(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="toolbar-right">
            <label className="check-toggle">
              <input
                type="checkbox"
                checked={includeSubdirs}
                onChange={(e) => setIncludeSubdirs(e.target.checked)}
              />
              <span>含子目录</span>
            </label>
            <div className="inline-filter">
              <Search size={12} />
              <input
                type="text"
                value={localFilter}
                onChange={(e) => setLocalFilter(e.target.value)}
                placeholder="筛选当前列表..."
              />
            </div>
          </div>
        </div>

        <div className="pane-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: '23%' }}>取证产物</th>
                <th style={{ width: '37%' }}>磁盘路径 / 掩码</th>
                <th style={{ width: '16%' }}>证据规则集</th>
                <th style={{ width: '17%' }}>采集属性</th>
                <th style={{ width: '7%' }}>清单</th>
              </tr>
            </thead>
            <tbody>
              {visibleEntries.map((entry) => {
                const isSelected = activeEntry?.id === entry.id
                const isPinned = pinnedIds.has(entry.id)
                return (
                  <tr
                    key={entry.id}
                    className={isSelected ? 'is-selected' : ''}
                    onClick={() => setSelectedEntryId(entry.id)}
                  >
                    <td>
                      <div className="cell-primary">
                        <FileCode2 size={13} className="icon-file" />
                        <span>{entry.name}</span>
                      </div>
                      <div className="cell-sub">{entry.category || entry.group}</div>
                    </td>
                    <td>
                      <div className="mono-path">{entry.path}</div>
                      <div className="mono-mask">
                        Mask: <code>{entry.fileMask || '*'}</code>
                        {entry.saveAs ? <span className="save-as"> → {entry.saveAs}</span> : null}
                      </div>
                    </td>
                    <td>
                      <span className="target-badge">{entry.targetName}</span>
                    </td>
                    <td>
                      <div className="badge-row">
                        {entry.rawRead && (
                          <span className="badge badge-raw" title="在线系统锁定，需 Raw Disk Read 绕锁">
                            <Lock size={10} /> Raw
                          </span>
                        )}
                        {entry.recursive && <span className="badge badge-muted">递归</span>}
                        {entry.triage.includes('KapeTriage') && <span className="badge badge-triage">核心必采</span>}
                        {entry.triage.includes('!SANS_Triage') && !entry.triage.includes('KapeTriage') && (
                          <span className="badge badge-sans">扩展</span>
                        )}
                        {entry.source === 'Supplement' && (
                          <span className="badge badge-supp">
                            <Sparkles size={10} /> 高危面
                          </span>
                        )}
                        {entry.group === '!Disabled' && <span className="badge badge-muted">按需模板</span>}
                      </div>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className={`icon-btn ${isPinned ? 'is-pinned' : ''}`}
                          title={isPinned ? '移出案件清单' : '加入案件清单'}
                          onClick={(e) => {
                            e.stopPropagation()
                            onTogglePin({
                              id: entry.id,
                              kind: 'disk',
                              title: `${entry.name} (${entry.targetName})`,
                              pathOrKey: `${entry.path}${entry.fileMask ? '\\' + entry.fileMask : ''}`,
                              targetName: entry.source === 'KapeFiles' ? entry.targetName : undefined,
                              note: entry.rawRead ? 'Raw Disk Read' : undefined,
                            })
                          }}
                        >
                          {isPinned ? <PinOff size={13} /> : <Pin size={13} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {filteredEntries.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty-cell">
                    当前目录与筛选条件下无匹配采集规则。尝试勾选「含子目录」或切换筛选标签。
                  </td>
                </tr>
              )}
              {filteredEntries.length > displayLimit && (
                <tr>
                  <td colSpan={5} className="limit-cell">
                    仅展示前 {displayLimit} / {filteredEntries.length} 条；请使用筛选框或展开左侧子目录精确定位。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Right Pane: Forensic Knowledge Inspector */}
      <aside className="pane pane-right">
        <div className="pane-header">
          <span className="pane-title">取证知识与证据边界</span>
          {activeGuide && <span className="badge badge-guide">深度精讲</span>}
        </div>
        <div className="pane-scroll inspector-body">
          {activeEntry ? (
            <>
              <div className="inspector-head">
                <div className="inspector-kicker">
                  {activeEntry.source === 'Supplement' ? '高危扩展取证面 · DPAPI / MOTW / $I30 / VSC / UEFI' : `${activeEntry.group} · ${activeEntry.targetName}`}
                </div>
                <h2 className="inspector-title">{activeGuide ? activeGuide.title : activeEntry.name}</h2>
                <p className="inspector-subtitle">
                  {activeGuide ? activeGuide.subtitle : activeEntry.targetDesc}
                </p>

                <div className="path-box">
                  <code className="path-box-text">
                    {activeEntry.rawPath}
                    {activeEntry.fileMask ? (activeEntry.rawPath.endsWith('\\') ? '' : '\\') + activeEntry.fileMask : ''}
                  </code>
                  <CopyButton
                    compact
                    text={`${activeEntry.rawPath}${activeEntry.fileMask ? (activeEntry.rawPath.endsWith('\\') ? '' : '\\') + activeEntry.fileMask : ''}`}
                  />
                </div>
              </div>

              {activeGuide ? (
                <>
                  <div className="info-block">
                    <div className="info-lead">{activeGuide.summary}</div>
                  </div>

                  <div className="info-block">
                    <h4>它能证明什么</h4>
                    <ul className="bullet-list bullet-ok">
                      {activeGuide.proves.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="info-block info-warn">
                    <h4>
                      <ShieldAlert size={13} /> 不能单独证明什么（证据边界）
                    </h4>
                    <ul className="bullet-list">
                      {activeGuide.cannotProve.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="info-block">
                    <h4>时间戳语义与反取证要点</h4>
                    <p>{activeGuide.timestampsAndAntiForensics}</p>
                  </div>

                  <div className="info-block">
                    <h4>采集策略</h4>
                    <p>{activeGuide.collectionTip}</p>
                  </div>

                  <div className="info-block">
                    <h4>
                      <Terminal size={13} /> 推荐解析与采集命令
                    </h4>
                    <div className="cmd-list">
                      {activeGuide.parsers.map((pr, i) => (
                        <div key={i} className="cmd-card">
                          <div className="cmd-card-top">
                            <span className="cmd-tool">{pr.tool}</span>
                            <CopyButton text={pr.command} />
                          </div>
                          <pre className="cmd-pre">{pr.command}</pre>
                          {pr.note && <div className="cmd-note">{pr.note}</div>}
                        </div>
                      ))}
                    </div>
                  </div>

                  {activeGuide.correlateWith.length > 0 && (
                    <div className="info-block">
                      <h4>建议一起看（交叉印证）</h4>
                      <div className="correlate-list">
                        {activeGuide.correlateWith.map((link, i) => (
                          <button
                            key={i}
                            type="button"
                            className="correlate-chip"
                            onClick={() => onNavigate(link)}
                          >
                            {link.label} →
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="info-block">
                  <h4>规则摘要</h4>
                  <p>{activeEntry.targetDesc || 'Windows 磁盘取证采集规则。'}</p>
                  {activeEntry.comment && (
                    <p className="comment-box">
                      <strong>备注：</strong>
                      {activeEntry.comment}
                    </p>
                  )}
                </div>
              )}

              <div className="info-block">
                <h4>磁盘采集规格</h4>
                <dl className="kv-list">
                  <div>
                    <dt>规则集名</dt>
                    <dd>
                      <code>{activeEntry.targetName}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>分类 / 组别</dt>
                    <dd>
                      {activeEntry.category} · {activeEntry.group}
                    </dd>
                  </div>
                  <div>
                    <dt>匹配掩码</dt>
                    <dd>
                      <code>{activeEntry.fileMask || '*'}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>采集方式</dt>
                    <dd>
                      {activeEntry.rawRead ? '🔒 Raw Disk Read 绕过系统锁' : '常规读取（遇锁降级 Raw）'}
                      {activeEntry.recursive ? ' · 递归子目录' : ''}
                    </dd>
                  </div>
                  {activeEntry.saveAs && (
                    <div>
                      <dt>落盘重命名</dt>
                      <dd>
                        <code>{activeEntry.saveAs}</code>
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt>优先级归属</dt>
                    <dd>
                      {activeEntry.triage.includes('KapeTriage')
                        ? '⭐ 核心分诊必采'
                        : activeEntry.triage.includes('!SANS_Triage')
                          ? '📋 扩展全面分诊'
                          : activeEntry.source === 'Supplement'
                            ? '✨ 高危扩展取证面'
                            : '按需专项采集'}
                    </dd>
                  </div>
                </dl>
              </div>

              {activeEntry.source === 'KapeFiles' && (
                <div className="info-block">
                  <h4>可选工具采集参考</h4>
                  <div className="cmd-list">
                    <div className="cmd-card">
                      <div className="cmd-card-top">
                        <span className="cmd-tool">Velociraptor (开源推荐)</span>
                        <CopyButton
                          text={`velociraptor.exe artifacts collect Windows.KapeFiles.Targets --args '${activeEntry.targetName}=Y' --output out.zip`}
                        />
                      </div>
                      <pre className="cmd-pre">
                        {`velociraptor.exe artifacts collect Windows.KapeFiles.Targets --args '${activeEntry.targetName}=Y' --output out.zip`}
                      </pre>
                    </div>
                    <div className="cmd-card">
                      <div className="cmd-card-top">
                        <span className="cmd-tool">KAPE (可选 · 仅内部/政府免费)</span>
                        <CopyButton
                          text={`kape.exe --tsource C: --tdest C:\\tout --target ${activeEntry.targetName} --vss --tdd`}
                        />
                      </div>
                      <pre className="cmd-pre">
                        {`kape.exe --tsource C: --tdest C:\\tout --target ${activeEntry.targetName} --vss --tdd`}
                      </pre>
                    </div>
                  </div>
                </div>
              )}

              {activeEntry.docs.length > 0 && (
                <div className="info-block">
                  <h4>参考资料</h4>
                  <ul className="ref-list">
                    {activeEntry.docs.map((url, i) => (
                      <li key={i}>
                        <a href={url} target="_blank" rel="noreferrer">
                          <ExternalLink size={11} />
                          <span>{url}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : (
            <div className="empty-inspector">点击左侧落点、目录或中间列表条目查看详细取证解析说明。</div>
          )}
        </div>
      </aside>
    </div>
  )
}
