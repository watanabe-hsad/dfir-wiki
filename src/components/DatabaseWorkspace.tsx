import { useMemo, useState } from 'react'
import { Database, ExternalLink, FileSpreadsheet, Pin, PinOff, Search, Table2, Terminal } from 'lucide-react'
import type { DatabasesDataset, PinItem } from '../data/types'
import { CopyButton } from './CopyButton'

interface DatabaseWorkspaceProps {
  dataset: DatabasesDataset
  initialQuery?: string
  pinnedIds: Set<string>
  onTogglePin: (item: PinItem) => void
}

type DbSection = 'ese' | 'native' | 'smaps' | 'paths'

export function DatabaseWorkspace({
  dataset,
  initialQuery = '',
  pinnedIds,
  onTogglePin,
}: DatabaseWorkspaceProps) {
  const [section, setSection] = useState<DbSection>('smaps')
  const [platform, setPlatform] = useState<string>('ALL')
  const [filterText, setFilterText] = useState(initialQuery)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const q = filterText.trim().toLowerCase()

  const filteredSmaps = useMemo(() => {
    const list = dataset.smaps.filter((s) => {
      if (platform !== 'ALL' && s.platform !== platform) return false
      if (!q) return true
      return (
        s.fileName.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.app.toLowerCase().includes(q) ||
        s.mapFile.toLowerCase().includes(q) ||
        s.queries.some((qu) => qu.name.toLowerCase().includes(q))
      )
    })
    return [...list].sort((a, b) => {
      const pa = a.platform === 'Windows' ? 0 : 1
      const pb = b.platform === 'Windows' ? 0 : 1
      if (pa !== pb) return pa - pb
      return a.mapFile.localeCompare(b.mapFile)
    })
  }, [dataset.smaps, platform, q])

  const filteredPaths = useMemo(() => {
    if (!q) return dataset.kapeSqlitePaths
    return dataset.kapeSqlitePaths.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.path.toLowerCase().includes(q) ||
        p.fileMask.toLowerCase().includes(q),
    )
  }, [dataset.kapeSqlitePaths, q])

  const filteredEse = useMemo(() => {
    if (!q) return dataset.ese
    return dataset.ese.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.fileName.toLowerCase().includes(q) ||
        d.summary.toLowerCase().includes(q),
    )
  }, [dataset.ese, q])

  const filteredNative = useMemo(() => {
    if (!q) return dataset.nativeSqlite
    return dataset.nativeSqlite.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.fileName.toLowerCase().includes(q) ||
        d.summary.toLowerCase().includes(q),
    )
  }, [dataset.nativeSqlite, q])

  const activeSmap = useMemo(() => {
    if (section !== 'smaps') return null
    return filteredSmaps.find((s) => s.id === selectedId) ?? filteredSmaps[0] ?? null
  }, [section, filteredSmaps, selectedId])

  const activeEse = useMemo(() => {
    if (section !== 'ese') return null
    return filteredEse.find((s) => s.id === selectedId) ?? filteredEse[0] ?? null
  }, [section, filteredEse, selectedId])

  const activeNative = useMemo(() => {
    if (section !== 'native') return null
    return filteredNative.find((s) => s.id === selectedId) ?? filteredNative[0] ?? null
  }, [section, filteredNative, selectedId])

  const activePath = useMemo(() => {
    if (section !== 'paths') return null
    return filteredPaths.find((s) => s.id === selectedId) ?? filteredPaths[0] ?? null
  }, [section, filteredPaths, selectedId])

  return (
    <div className="workspace-grid">
      <aside className="pane pane-left">
        <div className="pane-header">
          <span className="pane-title">取证数据库引擎与映射</span>
          <span className="pane-meta">
            {dataset.ese.length + dataset.nativeSqlite.length + dataset.smaps.length + dataset.kapeSqlitePaths.length} 项
          </span>
        </div>

        <div className="pane-scroll">
          <div className="nav-group-label">数据库分类</div>
          <button
            type="button"
            className={`side-item ${section === 'ese' ? 'is-selected' : ''}`}
            onClick={() => {
              setSection('ese')
              setSelectedId(null)
            }}
          >
            <Database size={13} className="icon-hive" />
            <span className="side-item-label">Windows ESE 核心库 (JET Blue)</span>
            <span className="tree-count">{dataset.ese.length}</span>
          </button>

          <button
            type="button"
            className={`side-item ${section === 'native' ? 'is-selected' : ''}`}
            onClick={() => {
              setSection('native')
              setSelectedId(null)
            }}
          >
            <Table2 size={13} className="icon-evtx" />
            <span className="side-item-label">Win10/11 原生高价值 SQLite</span>
            <span className="tree-count">{dataset.nativeSqlite.length}</span>
          </button>

          <button
            type="button"
            className={`side-item ${section === 'smaps' ? 'is-selected' : ''}`}
            onClick={() => {
              setSection('smaps')
              setSelectedId(null)
            }}
          >
            <FileSpreadsheet size={13} className="icon-plugin" />
            <span className="side-item-label">SQLECmd 生产级 .smap 规则</span>
            <span className="tree-count">{dataset.smaps.length}</span>
          </button>

          <button
            type="button"
            className={`side-item ${section === 'paths' ? 'is-selected' : ''}`}
            onClick={() => {
              setSection('paths')
              setSelectedId(null)
            }}
          >
            <Database size={13} className="icon-folder" />
            <span className="side-item-label">Windows SQLite 磁盘路径</span>
            <span className="tree-count">{dataset.kapeSqlitePaths.length}</span>
          </button>

          {section === 'smaps' && (
            <>
              <div className="nav-group-label">按平台筛选 .smap</div>
              {(['ALL', 'Windows', 'iOS', 'Android'] as const).map((pl) => {
                const cnt = pl === 'ALL' ? dataset.smaps.length : dataset.smaps.filter((s) => s.platform === pl).length
                return (
                  <button
                    key={pl}
                    type="button"
                    className={`side-item side-item--sub ${platform === pl ? 'is-selected' : ''}`}
                    onClick={() => setPlatform(pl)}
                  >
                    <span className="side-item-label">{pl === 'ALL' ? '全部平台' : pl}</span>
                    <span className="tree-count">{cnt}</span>
                  </button>
                )
              })}
            </>
          )}
        </div>
      </aside>

      <section className="pane pane-center">
        <div className="toolbar-strip">
          <div className="toolbar-title">
            {section === 'ese' && <strong>Windows ESE (Extensible Storage Engine) 取证数据库</strong>}
            {section === 'native' && <strong>Windows 10/11 系统原生高价值 SQLite 数据库</strong>}
            {section === 'smaps' && (
              <>
                <strong>SQLECmd 全量 SQLite Maps</strong>
                <span className="toolbar-count">({filteredSmaps.length} 份)</span>
              </>
            )}
            {section === 'paths' && (
              <>
                <strong>Windows 应用 SQLite 数据库全量磁盘路径</strong>
                <span className="toolbar-count">({filteredPaths.length} 条)</span>
              </>
            )}
          </div>
          <div className="inline-filter inline-filter--wide">
            <Search size={12} />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="搜数据库名 (如 SRUDB / places.sqlite / wpndatabase / Chrome)..."
            />
          </div>
        </div>

        <div className="pane-scroll">
          {section === 'ese' && (
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '24%' }}>数据库名称</th>
                  <th style={{ width: '34%' }}>磁盘路径</th>
                  <th style={{ width: '42%' }}>核心取证价值</th>
                </tr>
              </thead>
              <tbody>
                {filteredEse.map((d) => (
                  <tr
                    key={d.id}
                    className={activeEse?.id === d.id ? 'is-selected' : ''}
                    onClick={() => setSelectedId(d.id)}
                  >
                    <td>
                      <div className="cell-primary">{d.name}</div>
                      <div className="cell-sub">{d.fileName}</div>
                    </td>
                    <td>
                      <div className="mono-path">{d.path}</div>
                    </td>
                    <td>
                      <div className="cell-desc">{d.summary}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {section === 'native' && (
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '24%' }}>数据库名称</th>
                  <th style={{ width: '36%' }}>磁盘路径</th>
                  <th style={{ width: '40%' }}>核心取证价值</th>
                </tr>
              </thead>
              <tbody>
                {filteredNative.map((d) => (
                  <tr
                    key={d.id}
                    className={activeNative?.id === d.id ? 'is-selected' : ''}
                    onClick={() => setSelectedId(d.id)}
                  >
                    <td>
                      <div className="cell-primary">{d.name}</div>
                      <div className="cell-sub">{d.fileName}</div>
                    </td>
                    <td>
                      <div className="mono-path">{d.path}</div>
                    </td>
                    <td>
                      <div className="cell-desc">{d.summary}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {section === 'smaps' && (
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '16%' }}>平台 / 应用</th>
                  <th style={{ width: '24%' }}>目标文件名 (FileName)</th>
                  <th style={{ width: '34%' }}>说明 (Description)</th>
                  <th style={{ width: '20%' }}>内置提取查询</th>
                  <th style={{ width: '6%' }}>钉选</th>
                </tr>
              </thead>
              <tbody>
                {filteredSmaps.map((s) => {
                  const isPin = pinnedIds.has(s.id)
                  return (
                    <tr
                      key={s.id}
                      className={activeSmap?.id === s.id ? 'is-selected' : ''}
                      onClick={() => setSelectedId(s.id)}
                    >
                      <td>
                        <div className="hive-pill">{s.platform}</div>
                        <div className="cell-sub">{s.app}</div>
                      </td>
                      <td>
                        <code className="val-code">{s.fileName}</code>
                      </td>
                      <td>
                        <div className="cell-desc">{s.description}</div>
                      </td>
                      <td>
                        <div className="prop-tags">
                          {s.queries.slice(0, 3).map((qu, i) => (
                            <span key={i} className="badge badge-muted">
                              {qu.name}
                            </span>
                          ))}
                          {s.queries.length > 3 && <span className="badge badge-muted">+{s.queries.length - 3}</span>}
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`icon-btn ${isPin ? 'is-pinned' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            onTogglePin({
                              id: s.id,
                              kind: 'database',
                              title: `[SQLite] ${s.description}`,
                              pathOrKey: `${s.fileName} (${s.mapFile})`,
                            })
                          }}
                        >
                          {isPin ? <PinOff size={13} /> : <Pin size={13} />}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}

          {section === 'paths' && (
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '24%' }}>数据库 / 应用名</th>
                  <th style={{ width: '50%' }}>磁盘路径 (Path)</th>
                  <th style={{ width: '18%' }}>文件掩码</th>
                  <th style={{ width: '8%' }}>递归</th>
                </tr>
              </thead>
              <tbody>
                {filteredPaths.map((p) => (
                  <tr
                    key={p.id}
                    className={activePath?.id === p.id ? 'is-selected' : ''}
                    onClick={() => setSelectedId(p.id)}
                  >
                    <td>
                      <div className="cell-primary">{p.name}</div>
                    </td>
                    <td>
                      <div className="mono-path">{p.path}</div>
                    </td>
                    <td>
                      <code className="val-code">{p.fileMask}</code>
                    </td>
                    <td>{p.recursive ? <span className="badge badge-muted">递归</span> : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <aside className="pane pane-right">
        <div className="pane-header">
          <span className="pane-title">数据库结构与解析命令</span>
        </div>
        <div className="pane-scroll inspector-body">
          {section === 'ese' && activeEse && (
            <>
              <div className="inspector-head">
                <div className="inspector-kicker">{activeEse.engine}</div>
                <h2 className="inspector-title">{activeEse.name}</h2>
                <div className="path-box">
                  <code className="path-box-text">{activeEse.path}</code>
                  <CopyButton compact text={activeEse.path} />
                </div>
              </div>
              <div className="info-block">
                <div className="info-lead">{activeEse.summary}</div>
              </div>
              <div className="info-block info-warn">
                <h4>跨平台注意</h4>
                <p>
                  <code>SrumECmd</code> 与 <code>SumECmd</code> 调用 Windows 原生 <code>ManagedEsent</code> 引擎，仅可在 Windows 主机运行；采集 ESE 库时务必连带采集同目录事务日志（<code>*.log</code> / <code>*.jrs</code>）。
                </p>
              </div>
              <div className="info-block">
                <h4>
                  <Terminal size={13} /> 解析命令
                </h4>
                <div className="cmd-card">
                  <div className="cmd-card-top">
                    <span className="cmd-tool">推荐命令</span>
                    <CopyButton text={activeEse.parser} />
                  </div>
                  <pre className="cmd-pre">{activeEse.parser}</pre>
                </div>
              </div>
            </>
          )}

          {section === 'native' && activeNative && (
            <>
              <div className="inspector-head">
                <div className="inspector-kicker">Windows 原生 SQLite</div>
                <h2 className="inspector-title">{activeNative.name}</h2>
                <div className="path-box">
                  <code className="path-box-text">{activeNative.path}</code>
                  <CopyButton compact text={activeNative.path} />
                </div>
              </div>
              <div className="info-block">
                <div className="info-lead">{activeNative.summary}</div>
              </div>
              <div className="info-block info-warn">
                <h4>SQLite WAL 模式提醒</h4>
                <p>
                  采集现代 Windows SQLite 文件时，务必同时采集同目录的 <code>-wal</code> 与 <code>-shm</code> 文件，否则最新未 Checkpoint 的事务记录将完全丢失！
                </p>
              </div>
              <div className="info-block">
                <h4>
                  <Terminal size={13} /> 解析命令
                </h4>
                <div className="cmd-card">
                  <div className="cmd-card-top">
                    <span className="cmd-tool">推荐命令</span>
                    <CopyButton text={activeNative.parser} />
                  </div>
                  <pre className="cmd-pre">{activeNative.parser}</pre>
                </div>
              </div>
            </>
          )}

          {section === 'smaps' && activeSmap && (
            <>
              <div className="inspector-head">
                <div className="inspector-kicker">
                  SQLECmd · {activeSmap.platform} / {activeSmap.app}
                </div>
                <h2 className="inspector-title">{activeSmap.description}</h2>
                <div className="path-box">
                  <code className="path-box-text">{activeSmap.fileName}</code>
                  <CopyButton compact text={activeSmap.fileName} />
                </div>
              </div>

              <div className="info-block">
                <h4>自动指纹识别 SQL (IdentifyQuery)</h4>
                <div className="cmd-card">
                  <div className="cmd-card-top">
                    <span className="cmd-tool">期望返回值: {activeSmap.identifyValue || 'N/A'}</span>
                    {activeSmap.identifyQuery && <CopyButton text={activeSmap.identifyQuery} />}
                  </div>
                  <pre className="cmd-pre">{activeSmap.identifyQuery || '(基于文件名匹配)'}</pre>
                </div>
              </div>

              <div className="info-block">
                <h4>内置 SQL 取证查询 ({activeSmap.queries.length})</h4>
                <ul className="bullet-list bullet-ok">
                  {activeSmap.queries.map((qu, i) => (
                    <li key={i}>
                      <strong>{qu.name}</strong> {qu.baseFile ? <code>({qu.baseFile})</code> : null}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="info-block">
                <h4>
                  <Terminal size={13} /> SQLECmd 解析与全盘狩猎命令
                </h4>
                <div className="cmd-card">
                  <div className="cmd-card-top">
                    <span className="cmd-tool">SQLECmd --hunt (抗改名识别)</span>
                    <CopyButton text='SQLECmd.exe -d "C:\out" --hunt --csv "C:\parsed"' />
                  </div>
                  <pre className="cmd-pre">{'SQLECmd.exe -d "C:\\out" --hunt --csv "C:\\parsed"'}</pre>
                </div>
              </div>

              {activeSmap.docs.length > 0 && (
                <div className="info-block">
                  <h4>参考资料</h4>
                  <ul className="ref-list">
                    {activeSmap.docs.map((url, i) => (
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
          )}

          {section === 'paths' && activePath && (
            <>
              <div className="inspector-head">
                <div className="inspector-kicker">Windows SQLite 磁盘路径索引</div>
                <h2 className="inspector-title">{activePath.name}</h2>
                <div className="path-box">
                  <code className="path-box-text">
                    {activePath.path}\{activePath.fileMask}
                  </code>
                  <CopyButton compact text={`${activePath.path}\\${activePath.fileMask}`} />
                </div>
              </div>
              <div className="info-block">
                <h4>SQLECmd 自动指纹狩猎（抗改名识别）</h4>
                <div className="cmd-list">
                  <div className="cmd-card">
                    <div className="cmd-card-top">
                      <span className="cmd-tool">SQLECmd 离线解析 (推荐)</span>
                      <CopyButton text='SQLECmd.exe -d "C:\out\Users" --hunt --csv "C:\parsed\SQLite"' />
                    </div>
                    <pre className="cmd-pre">
                      {'SQLECmd.exe -d "C:\\out\\Users" --hunt --csv "C:\\parsed\\SQLite"'}
                    </pre>
                  </div>
                  <div className="cmd-card">
                    <div className="cmd-card-top">
                      <span className="cmd-tool">Velociraptor 开源定向采集</span>
                      <CopyButton text="velociraptor.exe artifacts collect Windows.KapeFiles.Targets --args 'SQLiteDatabases=Y' --output sqlite_out.zip" />
                    </div>
                    <pre className="cmd-pre">
                      {"velociraptor.exe artifacts collect Windows.KapeFiles.Targets --args 'SQLiteDatabases=Y' --output sqlite_out.zip"}
                    </pre>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  )
}
