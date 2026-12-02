import { useMemo, useState } from 'react'
import { Database, KeyRound, Pin, PinOff, Puzzle, Search, Terminal } from 'lucide-react'
import type { PinItem, RegistryDataset, RegistryKeyEntry, RegistryPluginEntry } from '../data/types'
import { CopyButton } from './CopyButton'

interface RegistryWorkspaceProps {
  dataset: RegistryDataset
  selectedHive: string
  onSelectHive: (hive: string) => void
  initialQuery?: string
  pinnedIds: Set<string>
  onTogglePin: (item: PinItem) => void
}

export function RegistryWorkspace({
  dataset,
  selectedHive,
  onSelectHive,
  initialQuery = '',
  pinnedIds,
  onTogglePin,
}: RegistryWorkspaceProps) {
  const [subMode, setSubMode] = useState<'keys' | 'plugins'>('keys')
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL')
  const [filterText, setFilterText] = useState(initialQuery)
  const [selectedKeyId, setSelectedKeyId] = useState<string | null>(null)
  const [selectedPluginId, setSelectedPluginId] = useState<string | null>(null)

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

  const visibleKeys = filteredKeys.slice(0, 300)

  return (
    <div className="workspace-grid">
      {/* Left Pane: 11 Offline Registry Hives */}
      <aside className="pane pane-left">
        <div className="pane-header">
          <span className="pane-title">离线 Registry Hives</span>
          <span className="pane-meta">{dataset.keys.length.toLocaleString()} 键</span>
        </div>

        <div className="mode-switch">
          <button
            type="button"
            className={subMode === 'keys' ? 'is-active' : ''}
            onClick={() => setSubMode('keys')}
          >
            <KeyRound size={13} /> 取证键 ({dataset.keys.length})
          </button>
          <button
            type="button"
            className={subMode === 'plugins' ? 'is-active' : ''}
            onClick={() => setSubMode('plugins')}
          >
            <Puzzle size={13} /> 专项插件 ({dataset.plugins.length})
          </button>
        </div>

        <div className="pane-scroll">
          <div className="nav-group-label">按 Hive 文件浏览</div>
          <button
            type="button"
            className={`side-item ${selectedHive === 'ALL' ? 'is-selected' : ''}`}
            onClick={() => {
              onSelectHive('ALL')
              setSelectedCategory('ALL')
              setSubMode('keys')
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
              className={`side-item ${selectedHive === h.hive && subMode === 'keys' ? 'is-selected' : ''}`}
              onClick={() => {
                onSelectHive(h.hive)
                setSelectedCategory('ALL')
                setSubMode('keys')
              }}
              title={h.diskPath}
            >
              <Database size={13} className="icon-hive" />
              <span className="side-item-label">{h.hive}</span>
              <span className="tree-count">{h.count}</span>
            </button>
          ))}

          {subMode === 'keys' && categories.length > 0 && (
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

      {/* Center Pane */}
      <section className="pane pane-center">
        <div className="toolbar-strip">
          <div className="toolbar-title">
            {subMode === 'keys' ? (
              <>
                <strong>{selectedHive === 'ALL' ? '全部 Registry Hives' : selectedHive}</strong>
                {selectedCategory !== 'ALL' && <span className="toolbar-crumb">/ {selectedCategory}</span>}
                <span className="toolbar-count">({filteredKeys.length} 项)</span>
              </>
            ) : (
              <>
                <strong>Eric Zimmerman RegistryPlugins</strong>
                <span className="toolbar-count">({filteredPlugins.length} 个二进制解析插件)</span>
              </>
            )}
          </div>
          <div className="inline-filter inline-filter--wide">
            <Search size={12} />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="搜键路径 / ValueName / Run / USBSTOR / UserAssist / ShellBags..."
            />
          </div>
        </div>

        <div className="pane-scroll">
          {subMode === 'keys' ? (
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
                {visibleKeys.map((k) => {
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
                        {k.binaryConvert && (
                          <span className="badge badge-raw">解码: {k.binaryConvert}</span>
                        )}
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
                      仅展示前 300 / {filteredKeys.length} 项，请通过左侧 Hive/分类或搜索框缩小范围。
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

      {/* Right Pane: Registry Inspector */}
      <aside className="pane pane-right">
        <div className="pane-header">
          <span className="pane-title">注册表取证详情</span>
        </div>
        <div className="pane-scroll inspector-body">
          {subMode === 'keys' && activeKey ? (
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
                  <code>RECmd --nl false</code> 或 <code>rla.exe</code> 重放日志，否则可能丢失最近写入的恶意持久化键。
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
  )
}
