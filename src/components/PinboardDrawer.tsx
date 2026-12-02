import { Download, Pin, Trash2, X } from 'lucide-react'
import type { PinItem } from '../data/types'
import { CopyButton } from './CopyButton'

interface PinboardDrawerProps {
  open: boolean
  onClose: () => void
  pins: PinItem[]
  onRemove: (id: string) => void
  onClear: () => void
}

export function PinboardDrawer({ open, onClose, pins, onRemove, onClear }: PinboardDrawerProps) {
  if (!open) return null

  const targetNames = Array.from(new Set(pins.map((p) => p.targetName).filter(Boolean))) as string[]
  const veloCli =
    targetNames.length > 0
      ? `velociraptor.exe artifacts collect Windows.KapeFiles.Targets ${targetNames.map((t) => `--args '${t}=Y'`).join(' ')} --output case_collection.zip`
      : ''
  const kapeCli =
    targetNames.length > 0
      ? `kape.exe --tsource C: --tdest C:\\tout --target ${targetNames.join(',')} --vss --tdd`
      : ''

  const markdownExport = [
    '# DFIR 案件取证排查清单',
    '',
    ...pins.map(
      (p) => `- [ ] **[${p.kind.toUpperCase()}]** ${p.title} — \`${p.pathOrKey}\`${p.note ? ` *(${p.note})*` : ''}`,
    ),
    ...(veloCli ? ['', '## 推荐采集命令 (Velociraptor 开源)', '', '```powershell', veloCli, '```'] : []),
    ...(kapeCli ? ['', '## 可选采集命令 (KAPE · 仅内部/政府免费)', '', '```powershell', kapeCli, '```'] : []),
  ].join('\n')

  const downloadMd = () => {
    const blob = new Blob([markdownExport], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'dfir-case-checklist.md'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div className="drawer-title">
            <Pin size={15} />
            <span>案件取证清单 ({pins.length})</span>
          </div>
          <div className="drawer-actions">
            {pins.length > 0 && (
              <>
                <button type="button" className="copy-btn" onClick={downloadMd}>
                  <Download size={12} /> 导出 MD
                </button>
                <button type="button" className="copy-btn" onClick={onClear}>
                  <Trash2 size={12} /> 清空
                </button>
              </>
            )}
            <button type="button" className="icon-btn" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="drawer-body">
          {pins.length === 0 ? (
            <div className="empty-inspector">
              在任意磁盘规则、注册表键、EventID 或数据库条目点击钉选图标，即可组建本次案件的专属取证采集与排查清单（数据仅保存在本地浏览器）。
            </div>
          ) : (
            <>
              {veloCli && (
                <div className="cmd-card" style={{ marginBottom: 10 }}>
                  <div className="cmd-card-top">
                    <span className="cmd-tool">Velociraptor 开源采集 ({targetNames.length} 项)</span>
                    <CopyButton text={veloCli} />
                  </div>
                  <pre className="cmd-pre cmd-pre--wrap">{veloCli}</pre>
                </div>
              )}
              {kapeCli && (
                <div className="cmd-card" style={{ marginBottom: 14 }}>
                  <div className="cmd-card-top">
                    <span className="cmd-tool">KAPE 可选命令 ({targetNames.length} 项)</span>
                    <CopyButton text={kapeCli} />
                  </div>
                  <pre className="cmd-pre cmd-pre--wrap">{kapeCli}</pre>
                </div>
              )}

              <div className="pin-list">
                {pins.map((p) => (
                  <div key={p.id} className="pin-item">
                    <div className="pin-item-main">
                      <div className="pin-item-title">
                        <span className={`badge badge-omni-${p.kind}`}>{p.kind}</span>
                        <span>{p.title}</span>
                      </div>
                      <code className="pin-item-path">{p.pathOrKey}</code>
                    </div>
                    <button type="button" className="icon-btn" onClick={() => onRemove(p.id)} title="移除">
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
