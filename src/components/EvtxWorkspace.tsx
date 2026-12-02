import { useMemo, useState } from 'react'
import { FileText, Pin, PinOff, Search, Shield, Terminal } from 'lucide-react'
import type { EvtxDataset, EvtxEventEntry, PinItem } from '../data/types'
import { CopyButton } from './CopyButton'

interface EvtxWorkspaceProps {
  dataset: EvtxDataset
  selectedChannel: string
  onSelectChannel: (ch: string) => void
  initialQuery?: string
  pinnedIds: Set<string>
  onTogglePin: (item: PinItem) => void
}

const ATTACK_STAGES = [
  '全部',
  '登录与横向',
  'RDP链路',
  '账号与提权',
  '进程与脚本',
  '持久化',
  'SMB与远程管理',
  '防御对抗与清日志',
  '开关机与外设',
]

export function EvtxWorkspace({
  dataset,
  selectedChannel,
  onSelectChannel,
  initialQuery = '',
  pinnedIds,
  onTogglePin,
}: EvtxWorkspaceProps) {
  const [stage, setStage] = useState('全部')
  const [filterText, setFilterText] = useState(initialQuery)
  const [chanFilter, setChanFilter] = useState('')
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null)

  const filteredChannels = useMemo(() => {
    const q = chanFilter.trim().toLowerCase()
    if (!q) return dataset.channels
    return dataset.channels.filter((c) => c.channel.toLowerCase().includes(q))
  }, [dataset.channels, chanFilter])

  const filteredEvents = useMemo(() => {
    const q = filterText.trim().toLowerCase()
    return dataset.events.filter((e) => {
      if (selectedChannel !== 'ALL' && e.channel !== selectedChannel) return false
      if (stage !== '全部' && !e.stages.includes(stage)) return false
      if (!q) return true
      return (
        e.eventId.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        e.channel.toLowerCase().includes(q) ||
        e.provider.toLowerCase().includes(q) ||
        e.properties.some(
          (p) => p.property.toLowerCase().includes(q) || p.template.toLowerCase().includes(q),
        )
      )
    })
  }, [dataset.events, selectedChannel, stage, filterText])

  const activeEvent: EvtxEventEntry | null = useMemo(() => {
    if (selectedEventId) {
      const f = filteredEvents.find((e) => e.id === selectedEventId)
      if (f) return f
    }
    return filteredEvents[0] ?? null
  }, [filteredEvents, selectedEventId])

  const evtxDiskFile = activeEvent
    ? `C:\\Windows\\System32\\winevt\\Logs\\${activeEvent.channel.replaceAll('/', '%4')}.evtx`
    : ''

  return (
    <div className="workspace-grid">
      {/* Left Pane: 74 EVTX Channels */}
      <aside className="pane pane-left">
        <div className="pane-header">
          <span className="pane-title">EVTX 日志通道</span>
          <span className="pane-meta">{dataset.channels.length} 通道</span>
        </div>

        <div className="pane-search-box">
          <Search size={13} />
          <input
            type="text"
            value={chanFilter}
            onChange={(e) => setChanFilter(e.target.value)}
            placeholder="过滤通道 (如 Sysmon / RDP)..."
          />
        </div>

        <div className="pane-scroll">
          <button
            type="button"
            className={`side-item ${selectedChannel === 'ALL' ? 'is-selected' : ''}`}
            onClick={() => onSelectChannel('ALL')}
          >
            <FileText size={13} />
            <span className="side-item-label">全部 74 个通道</span>
            <span className="tree-count">{dataset.events.length}</span>
          </button>

          {filteredChannels.map((c) => (
            <button
              key={c.channel}
              type="button"
              className={`side-item ${selectedChannel === c.channel ? 'is-selected' : ''}`}
              onClick={() => {
                onSelectChannel(c.channel)
                setStage('全部')
              }}
              title={c.evtxFile}
            >
              <Shield size={13} className="icon-evtx" />
              <span className="side-item-label">{c.channel}</span>
              <span className="tree-count">{c.count}</span>
            </button>
          ))}
        </div>
      </aside>

      {/* Center Pane: EventIDs */}
      <section className="pane pane-center">
        <div className="toolbar-strip toolbar-strip--wrap">
          <div className="filter-pills">
            {ATTACK_STAGES.map((st) => (
              <button
                key={st}
                type="button"
                className={`pill-btn ${stage === st ? 'is-active' : ''}`}
                onClick={() => {
                  setStage(st)
                  if (st !== '全部') onSelectChannel('ALL')
                }}
              >
                {st}
              </button>
            ))}
          </div>
          <div className="inline-filter">
            <Search size={12} />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="搜 EventID (如 4624 / 7045 / 1149)..."
            />
          </div>
        </div>

        <div className="pane-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: '11%' }}>EventID</th>
                <th style={{ width: '28%' }}>日志通道 (Channel)</th>
                <th style={{ width: '35%' }}>事件说明 (Description)</th>
                <th style={{ width: '20%' }}>标准化提取列</th>
                <th style={{ width: '6%' }}>钉选</th>
              </tr>
            </thead>
            <tbody>
              {filteredEvents.map((e) => {
                const isSel = activeEvent?.id === e.id
                const isPin = pinnedIds.has(e.id)
                return (
                  <tr
                    key={e.id}
                    className={isSel ? 'is-selected' : ''}
                    onClick={() => setSelectedEventId(e.id)}
                  >
                    <td>
                      <span className="eid-badge">{e.eventId}</span>
                    </td>
                    <td>
                      <div className="cell-primary-sm">{e.channel}</div>
                      <div className="cell-sub">{e.provider}</div>
                    </td>
                    <td>
                      <div className="cell-desc">{e.description}</div>
                      {e.stages.length > 0 && (
                        <div className="badge-row" style={{ marginTop: 4 }}>
                          {e.stages.map((s) => (
                            <span key={s} className="badge badge-triage">
                              {s}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="prop-tags">
                        {e.properties.slice(0, 4).map((p, i) => (
                          <span key={i} className="badge badge-muted">
                            {p.property}
                          </span>
                        ))}
                        {e.properties.length > 4 && (
                          <span className="badge badge-muted">+{e.properties.length - 4}</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`icon-btn ${isPin ? 'is-pinned' : ''}`}
                        onClick={(ev) => {
                          ev.stopPropagation()
                          onTogglePin({
                            id: e.id,
                            kind: 'evtx',
                            title: `EventID ${e.eventId} · ${e.description}`,
                            pathOrKey: `${e.channel} (EventID ${e.eventId})`,
                          })
                        }}
                      >
                        {isPin ? <PinOff size={13} /> : <Pin size={13} />}
                      </button>
                    </td>
                  </tr>
                )
              })}
              {filteredEvents.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty-cell">
                    无匹配的 EventID 映射。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Right Pane: Event Inspector */}
      <aside className="pane pane-right">
        <div className="pane-header">
          <span className="pane-title">EventID 映射与解析</span>
        </div>
        <div className="pane-scroll inspector-body">
          {activeEvent ? (
            <>
              <div className="inspector-head">
                <div className="inspector-kicker">
                  {activeEvent.channel} · {activeEvent.provider}
                </div>
                <h2 className="inspector-title">
                  EventID {activeEvent.eventId} — {activeEvent.description}
                </h2>
                <div className="path-box">
                  <code className="path-box-text">{evtxDiskFile}</code>
                  <CopyButton compact text={evtxDiskFile} />
                </div>
              </div>

              <div className="info-block">
                <h4>EvtxECmd 标准化提取字段 ({activeEvent.properties.length})</h4>
                <div className="prop-table">
                  {activeEvent.properties.map((p, i) => (
                    <div key={i} className="prop-row">
                      <code className="prop-key">{p.property}</code>
                      <span className="prop-val">{p.template || '(直接映射)'}</span>
                    </div>
                  ))}
                  {activeEvent.properties.length === 0 && <p className="small-muted">使用默认 BinXML Payload 展示。</p>}
                </div>
              </div>

              <div className="info-block info-warn">
                <h4>清空日志与损坏 Chunk 恢复技巧</h4>
                <p>
                  使用 <strong>EvtxECmd 2026.11+</strong> 的 <code>--rr</code> 选项，即使目标日志被 <code>wevtutil cl</code> 清空，也能自动扫描 Chunk Slack 与残留 Chunk 恢复历史事件并在 <code>Recovered</code> 列标注来源。
                </p>
              </div>

              <div className="info-block">
                <h4>
                  <Terminal size={13} /> 解析与狩猎命令
                </h4>
                <div className="cmd-list">
                  <div className="cmd-card">
                    <div className="cmd-card-top">
                      <span className="cmd-tool">EvtxECmd 定点提取此 EventID</span>
                      <CopyButton
                        text={`EvtxECmd.exe -f "${evtxDiskFile}" --inc ${activeEvent.eventId} --rr --csv "C:\\parsed"`}
                      />
                    </div>
                    <pre className="cmd-pre">
                      {`EvtxECmd.exe -f "${evtxDiskFile}" --inc ${activeEvent.eventId} --rr --csv "C:\\parsed"`}
                    </pre>
                  </div>
                  <div className="cmd-card">
                    <div className="cmd-card-top">
                      <span className="cmd-tool">EvtxECmd 全目录解析 + 残留恢复</span>
                      <CopyButton
                        text={`EvtxECmd.exe -d "C:\\out\\Windows\\System32\\winevt\\Logs" --rr --csv "C:\\parsed"`}
                      />
                    </div>
                    <pre className="cmd-pre">
                      {`EvtxECmd.exe -d "C:\\out\\Windows\\System32\\winevt\\Logs" --rr --csv "C:\\parsed"`}
                    </pre>
                  </div>
                </div>
              </div>

              <div className="info-block">
                <h4>Map 规则源文件</h4>
                <p className="small-muted">
                  <code>evtx/evtx/Maps/{activeEvent.mapFile}</code>
                </p>
              </div>
            </>
          ) : (
            <div className="empty-inspector">选择任意 EventID 查看详细映射字段与命令。</div>
          )}
        </div>
      </aside>
    </div>
  )
}
