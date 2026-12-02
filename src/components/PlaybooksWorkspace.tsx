import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  Boxes,
  CheckSquare,
  Compass,
  ExternalLink,
  Search,
  Terminal,
  Wrench,
} from 'lucide-react'
import type { CrossLink, ModulesDataset, TargetsDataset } from '../data/types'
import { EXECUTION_COMPARE_MATRIX, INVESTIGATION_PLAYBOOKS } from '../data/playbooks'
import { CopyButton } from './CopyButton'

interface PlaybooksWorkspaceProps {
  targetsDataset: TargetsDataset
  modulesDataset: ModulesDataset
  onNavigate: (link: CrossLink) => void
}

type SubTab = 'playbooks' | 'builder' | 'modules' | 'compounds'

export function PlaybooksWorkspace({
  targetsDataset,
  modulesDataset,
  onNavigate,
}: PlaybooksWorkspaceProps) {
  const [subTab, setSubTab] = useState<SubTab>('playbooks')
  const [activePlaybookId, setActivePlaybookId] = useState(INVESTIGATION_PLAYBOOKS[0].id)

  // KAPE Command Builder state
  const [selectedProfile, setSelectedProfile] = useState<string>('KapeTriage')
  const [extraTargets, setExtraTargets] = useState<string[]>([])
  const [selectedModules, setSelectedModules] = useState<string[]>(['!EZParser'])
  const [tsource, setTsource] = useState('C:')
  const [tdest, setTdest] = useState('D:\\Evidence\\%m_%d\\tout')
  const [mdest, setMdest] = useState('D:\\Evidence\\%m_%d\\mout')
  const [useVss, setUseVss] = useState(true)
  const [useTdd, setUseTdd] = useState(true)
  const [container, setContainer] = useState<'none' | 'vhdx' | 'zip'>('vhdx')
  const [zipPw, setZipPw] = useState('')
  const [useBatchCleanup, setUseBatchCleanup] = useState(false)

  // Modules & Compounds browser state
  const [modGroup, setModGroup] = useState('ALL')
  const [modSearch, setModSearch] = useState('')
  const [compSearch, setCompSearch] = useState('')

  const activePlaybook = useMemo(
    () => INVESTIGATION_PLAYBOOKS.find((p) => p.id === activePlaybookId) ?? INVESTIGATION_PLAYBOOKS[0],
    [activePlaybookId],
  )

  const compoundByName = useMemo(() => {
    const map = new Map<string, (typeof targetsDataset.compounds)[number]>()
    for (const c of targetsDataset.compounds) {
      map.set(c.name, c)
    }
    return map
  }, [targetsDataset.compounds])

  const allChosenTargets = useMemo(() => {
    const list = [selectedProfile, ...extraTargets].filter(Boolean)
    return Array.from(new Set(list))
  }, [selectedProfile, extraTargets])

  const builderStats = useMemo(() => {
    const leafSet = new Set<string>()
    let rules = 0
    for (const tn of allChosenTargets) {
      const comp = compoundByName.get(tn)
      if (comp) {
        for (const lf of comp.leafTargets) leafSet.add(lf)
        rules += comp.ruleCount
      } else {
        leafSet.add(tn)
        rules += targetsDataset.entries.filter((e) => e.targetName === tn).length
      }
    }
    return { leafCount: leafSet.size, ruleCount: rules }
  }, [allChosenTargets, compoundByName, targetsDataset.entries])

  const kapeCommand = useMemo(() => {
    const parts = [
      'kape.exe',
      `--tsource ${tsource}`,
      `--tdest "${tdest}"`,
      `--target ${allChosenTargets.join(',')}`,
    ]
    if (useVss) parts.push('--vss')
    if (useTdd) parts.push('--tdd')
    if (container === 'vhdx') parts.push('--vhdx %m --zv')
    if (container === 'zip') parts.push('--zip %m')
    if (zipPw.trim()) parts.push(`--zpw "${zipPw.trim()}"`)
    if (selectedModules.length > 0) {
      parts.push(`--mdest "${mdest}"`)
      parts.push(`--module ${selectedModules.join(',')}`)
    }
    if (useBatchCleanup) parts.push('--ul --cu')
    return parts.join(' ')
  }, [tsource, tdest, mdest, allChosenTargets, selectedModules, useVss, useTdd, container, zipPw, useBatchCleanup])

  const openSourcePipeline = useMemo(() => {
    return [
      '# 商用第三方 IR 合规替代方案（规避 2026-01-01 KAPE 商用授权终止限制）',
      '# 1. 使用开源采集器 (如 Velociraptor Windows.KapeFiles.Targets) 按 KapeFiles 路径拉取原始证据',
      '# 2. 使用 Eric Zimmerman .NET 10 开源 CLI（支持 Windows / Linux / macOS 自包含编译）离线解析：',
      'MFTECmd.exe -f "$MFT" --csv ".\\parsed\\FileSystem" --lowmem --ir',
      'MFTECmd.exe -f "$J" -m "$MFT" --mno --csv ".\\parsed\\FileSystem"',
      'EvtxECmd.exe -d ".\\Windows\\System32\\winevt\\Logs" --rr --csv ".\\parsed\\EventLogs"',
      'RECmd.exe -d ".\\Windows\\System32\\config" --bn "BatchExamples\\Kroll_Batch.reb" --nl false --csv ".\\parsed\\Registry"',
      'PECmd.exe -d ".\\Windows\\Prefetch" --csv ".\\parsed\\ProgramExecution" --mp',
      'AmcacheParser.exe -f ".\\Windows\\AppCompat\\Programs\\Amcache.hve" --csv ".\\parsed\\ProgramExecution" -i',
      'AppCompatCacheParser.exe -f ".\\Windows\\System32\\config\\SYSTEM" --csv ".\\parsed\\ProgramExecution"',
      'LECmd.exe -d ".\\Users" --csv ".\\parsed\\FileFolderAccess" --mp',
      'JLECmd.exe -d ".\\Users" --csv ".\\parsed\\FileFolderAccess" --mp',
      'RBCmd.exe -d ".\\$Recycle.Bin" --csv ".\\parsed\\FileDeletion"',
      'SQLECmd.exe -d ".\\Users" --hunt --csv ".\\parsed\\SQLite"',
      'SrumECmd.exe -d ".\\Windows\\System32\\sru" -r ".\\Windows\\System32\\config\\SOFTWARE" --csv ".\\parsed\\SRUM"',
    ].join('\n')
  }, [])

  const toggleExtraTarget = (name: string) => {
    setExtraTargets((prev) => (prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]))
  }

  const toggleModule = (name: string) => {
    setSelectedModules((prev) => (prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]))
  }

  const modGroups = useMemo(() => {
    const counts = new Map<string, number>()
    for (const m of modulesDataset.modules) {
      counts.set(m.group, (counts.get(m.group) ?? 0) + 1)
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])
  }, [modulesDataset.modules])

  const filteredModules = useMemo(() => {
    const q = modSearch.trim().toLowerCase()
    return modulesDataset.modules.filter((m) => {
      if (modGroup !== 'ALL' && m.group !== modGroup) return false
      if (!q) return true
      return (
        m.name.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.fileMask.toLowerCase().includes(q) ||
        m.processors.some((p) => p.executable.toLowerCase().includes(q) || p.commandLine.toLowerCase().includes(q))
      )
    })
  }, [modulesDataset.modules, modGroup, modSearch])

  const filteredCompounds = useMemo(() => {
    const q = compSearch.trim().toLowerCase()
    if (!q) return targetsDataset.compounds
    return targetsDataset.compounds.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.directRefs.some((r) => r.toLowerCase().includes(q)),
    )
  }, [targetsDataset.compounds, compSearch])

  return (
    <div className="playbooks-shell">
      <div className="subtab-bar">
        <button
          type="button"
          className={`subtab-btn ${subTab === 'playbooks' ? 'is-active' : ''}`}
          onClick={() => setSubTab('playbooks')}
        >
          <Compass size={14} /> 8 大取证调查剧本 & 执行对比矩阵
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'builder' ? 'is-active' : ''}`}
          onClick={() => setSubTab('builder')}
        >
          <Wrench size={14} /> KAPE & 开源 EZ Tools 命令生成器
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'compounds' ? 'is-active' : ''}`}
          onClick={() => setSubTab('compounds')}
        >
          <Boxes size={14} /> 36 套 Compound 组合展开
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'modules' ? 'is-active' : ''}`}
          onClick={() => setSubTab('modules')}
        >
          <BookOpen size={14} /> 全部 {modulesDataset.modules.length} 个 KAPE Modules
        </button>
      </div>

      {subTab === 'playbooks' && (
        <div className="playbooks-layout">
          <aside className="playbooks-nav">
            <div className="nav-group-label">实战应急响应剧本</div>
            {INVESTIGATION_PLAYBOOKS.map((pb) => (
              <button
                key={pb.id}
                type="button"
                className={`pb-nav-item ${activePlaybook.id === pb.id ? 'is-selected' : ''}`}
                onClick={() => setActivePlaybookId(pb.id)}
              >
                <span className="pb-code">{pb.code}</span>
                <span className="pb-title">{pb.title}</span>
              </button>
            ))}
          </aside>

          <div className="playbooks-content">
            <div className="pb-header-card">
              <div className="pb-kicker">
                {activePlaybook.code} · {activePlaybook.mitre}
              </div>
              <h2>{activePlaybook.title}</h2>
              <p>{activePlaybook.goal}</p>
            </div>

            <div className="pb-steps">
              {activePlaybook.steps.map((st, idx) => (
                <div key={idx} className="pb-step-card">
                  <h3>{st.step}</h3>
                  <p className="pb-step-what">{st.what}</p>
                  <div className="correlate-list">
                    {st.artifacts.map((art, i) => (
                      <button
                        key={i}
                        type="button"
                        className="correlate-chip"
                        onClick={() => onNavigate(art)}
                      >
                        {art.label} →
                      </button>
                    ))}
                  </div>
                  <div className="pb-pitfall">
                    <AlertTriangle size={13} />
                    <span>
                      <strong>边界与防踩坑：</strong>
                      {st.pitfall}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="matrix-card">
              <h3>9 大 Windows 程序执行证据横向对比矩阵</h3>
              <p className="small-muted">
                区分「仅存在证据」与「真正执行证据」、区分工作站与 Windows Server 默认行为，避免应急响应误判。
              </p>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>取证产物</th>
                      <th>是否证明执行</th>
                      <th>文件哈希</th>
                      <th>运行次数</th>
                      <th>用户归因</th>
                      <th>落盘时机</th>
                      <th>Server 默认</th>
                      <th>推荐解析工具</th>
                    </tr>
                  </thead>
                  <tbody>
                    {EXECUTION_COMPARE_MATRIX.map((row) => (
                      <tr key={row.artifact}>
                        <td>
                          <strong>{row.artifact}</strong>
                        </td>
                        <td>{row.provesExecution}</td>
                        <td>{row.hasHash}</td>
                        <td>{row.hasRunCount}</td>
                        <td>{row.hasUser}</td>
                        <td>{row.flushTiming}</td>
                        <td>{row.serverDefault}</td>
                        <td>
                          <code>{row.parser}</code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'builder' && (
        <div className="builder-layout">
          <div className="builder-controls">
            <div className="license-banner">
              <AlertTriangle size={15} />
              <div>
                <strong>KAPE 2026 授权边界提示（已核验自 KapeDocs commit 6fbfee8）</strong>：政府/执法、教育科研、<strong>企业内部自用免费</strong>；自 2026-01-01 起停止第三方商业 IR 授权。右侧同步提供零限制的开源 EZ Tools (.NET 10) 解析脚本。
              </div>
            </div>

            <div className="builder-group">
              <h4>1. 选择主分诊套装 (Compound Profile)</h4>
              <div className="radio-grid">
                {[
                  ['KapeTriage', 'KapeTriage（日常首选 · 152 叶 Target）'],
                  ['!SANS_Triage', '!SANS_Triage（全面排查 · 181 叶 Target）'],
                  ['!BasicCollection', '!BasicCollection（极速轻量 · 23 叶 Target）'],
                  ['ServerTriage', 'ServerTriage（服务器专项）'],
                  ['MiniTimelineCollection', 'MiniTimeline（仅 NTFS+Reg+EVTX）'],
                ].map(([val, label]) => (
                  <label key={val} className={`choice-card ${selectedProfile === val ? 'is-checked' : ''}`}>
                    <input
                      type="radio"
                      name="profile"
                      checked={selectedProfile === val}
                      onChange={() => setSelectedProfile(val)}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="builder-group">
              <h4>2. 追加专项 Targets（可选）</h4>
              <div className="chip-checks">
                {[
                  'RemoteAdmin',
                  'CloudStorage_Metadata',
                  'AICodingAgents',
                  'WSL',
                  'MemoryFiles',
                  'ActiveDirectoryNTDS',
                  'Exchange',
                  'WebServers',
                  'SQLiteDatabases',
                  'RDPCache',
                  'VPNClients',
                  'USBDetective',
                ].map((tn) => (
                  <button
                    key={tn}
                    type="button"
                    className={`pill-btn ${extraTargets.includes(tn) ? 'is-active' : ''}`}
                    onClick={() => toggleExtraTarget(tn)}
                  >
                    <CheckSquare size={12} /> {tn}
                  </button>
                ))}
              </div>
            </div>

            <div className="builder-group">
              <h4>3. 选择解析模块 (Modules)</h4>
              <div className="chip-checks">
                {[
                  '!EZParser',
                  'Hayabusa',
                  'RECmd_DFIRBatch',
                  'LiveResponse_NetworkDetails',
                  'LiveResponse_ProcessDetails',
                  '!!ToolSync',
                ].map((mn) => (
                  <button
                    key={mn}
                    type="button"
                    className={`pill-btn ${selectedModules.includes(mn) ? 'is-active' : ''}`}
                    onClick={() => toggleModule(mn)}
                  >
                    <CheckSquare size={12} /> {mn}
                  </button>
                ))}
              </div>
            </div>

            <div className="builder-group builder-form-grid">
              <label>
                <span>源盘 (--tsource)</span>
                <input value={tsource} onChange={(e) => setTsource(e.target.value)} />
              </label>
              <label>
                <span>采集输出 (--tdest)</span>
                <input value={tdest} onChange={(e) => setTdest(e.target.value)} />
              </label>
              <label>
                <span>解析输出 (--mdest)</span>
                <input value={mdest} onChange={(e) => setMdest(e.target.value)} />
              </label>
              <label>
                <span>容器打包</span>
                <select value={container} onChange={(e) => setContainer(e.target.value as 'none' | 'vhdx' | 'zip')}>
                  <option value="vhdx">VHDX + Zip 压缩（推荐，保留 ADS）</option>
                  <option value="zip">仅 Zip</option>
                  <option value="none">不打包容器</option>
                </select>
              </label>
              <label>
                <span>压缩包密码 (--zpw, 可选)</span>
                <input value={zipPw} onChange={(e) => setZipPw(e.target.value)} placeholder="留空不加密" />
              </label>
              <div className="builder-checks">
                <label className="check-toggle">
                  <input type="checkbox" checked={useVss} onChange={(e) => setUseVss(e.target.checked)} />
                  <span>--vss 卷影副本</span>
                </label>
                <label className="check-toggle">
                  <input type="checkbox" checked={useTdd} onChange={(e) => setUseTdd(e.target.checked)} />
                  <span>--tdd SHA-1 去重</span>
                </label>
                <label className="check-toggle">
                  <input
                    type="checkbox"
                    checked={useBatchCleanup}
                    onChange={(e) => setUseBatchCleanup(e.target.checked)}
                  />
                  <span>--ul --cu 批处理串行+自清理</span>
                </label>
              </div>
            </div>
          </div>

          <div className="builder-output">
            <div className="builder-stat-strip">
              <div className="stat-box">
                <span className="stat-num">{builderStats.leafCount}</span>
                <span className="stat-lbl">展开基础 Targets</span>
              </div>
              <div className="stat-box">
                <span className="stat-num">{builderStats.ruleCount.toLocaleString()}</span>
                <span className="stat-lbl">覆盖采集规则条数</span>
              </div>
              <div className="stat-box">
                <span className="stat-num">{selectedModules.length}</span>
                <span className="stat-lbl">解析 Modules</span>
              </div>
            </div>

            <div className="cmd-card">
              <div className="cmd-card-top">
                <span className="cmd-tool">
                  <Terminal size={13} /> 生成的 KAPE 命令行（需管理员/SYSTEM 权限）
                </span>
                <CopyButton text={kapeCommand} label="复制命令" />
              </div>
              <pre className="cmd-pre cmd-pre--wrap">{kapeCommand}</pre>
              <div className="cmd-note">
                镜像分析请用 Arsenal Image Mounter (AIM) 挂载为物理盘再运行；远程无人值守可将上述参数去掉 <code>kape.exe</code> 写入 <code>_kape.cli</code>。
              </div>
            </div>

            <div className="cmd-card">
              <div className="cmd-card-top">
                <span className="cmd-tool">开源平替：Velociraptor + EZ Tools (.NET 10) 离线批处理</span>
                <CopyButton text={openSourcePipeline} label="复制脚本" />
              </div>
              <pre className="cmd-pre">{openSourcePipeline}</pre>
            </div>
          </div>
        </div>
      )}

      {subTab === 'compounds' && (
        <div className="full-table-view">
          <div className="toolbar-strip">
            <div className="toolbar-title">
              <strong>全部 {targetsDataset.compounds.length} 套 Compound 组合采集方案递归展开</strong>
            </div>
            <div className="inline-filter inline-filter--wide">
              <Search size={12} />
              <input
                value={compSearch}
                onChange={(e) => setCompSearch(e.target.value)}
                placeholder="搜索组合包名或子 Target..."
              />
            </div>
          </div>
          <div className="pane-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '18%' }}>Compound Target</th>
                  <th style={{ width: '28%' }}>说明</th>
                  <th style={{ width: '9%' }}>直接引用</th>
                  <th style={{ width: '10%' }}>展开叶 Target</th>
                  <th style={{ width: '10%' }}>展开规则数</th>
                  <th style={{ width: '25%' }}>直接引用示例</th>
                </tr>
              </thead>
              <tbody>
                {filteredCompounds.map((c) => (
                  <tr key={c.name}>
                    <td>
                      <span className="target-badge">{c.name}</span>
                      <div className="cell-sub">v{c.version} · {c.author}</div>
                    </td>
                    <td>
                      <div className="cell-desc">{c.description}</div>
                    </td>
                    <td>{c.directRefs.length}</td>
                    <td>
                      <strong>{c.leafCount}</strong>
                    </td>
                    <td>{c.ruleCount.toLocaleString()}</td>
                    <td>
                      <div className="prop-tags">
                        {c.directRefs.slice(0, 5).map((r, i) => (
                          <span key={i} className="badge badge-muted">
                            {r.replace('.tkape', '')}
                          </span>
                        ))}
                        {c.directRefs.length > 5 && (
                          <span className="badge badge-muted">+{c.directRefs.length - 5}</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'modules' && (
        <div className="full-table-view">
          <div className="toolbar-strip toolbar-strip--wrap">
            <div className="filter-pills">
              <button
                type="button"
                className={`pill-btn ${modGroup === 'ALL' ? 'is-active' : ''}`}
                onClick={() => setModGroup('ALL')}
              >
                全部 ({modulesDataset.modules.length})
              </button>
              {modGroups.map(([g, cnt]) => (
                <button
                  key={g}
                  type="button"
                  className={`pill-btn ${modGroup === g ? 'is-active' : ''}`}
                  onClick={() => setModGroup(g)}
                >
                  {g} ({cnt})
                </button>
              ))}
            </div>
            <div className="inline-filter inline-filter--wide">
              <Search size={12} />
              <input
                value={modSearch}
                onChange={(e) => setModSearch(e.target.value)}
                placeholder="搜 Module / 工具名 (如 EvtxECmd / Hayabusa / Volatility / netstat)..."
              />
            </div>
          </div>
          <div className="pane-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '20%' }}>Module 文件</th>
                  <th style={{ width: '13%' }}>分类 / 掩码</th>
                  <th style={{ width: '22%' }}>执行程序</th>
                  <th style={{ width: '35%' }}>默认命令行与说明</th>
                  <th style={{ width: '10%' }}>下载源</th>
                </tr>
              </thead>
              <tbody>
                {filteredModules.slice(0, 300).map((m) => (
                  <tr key={m.id}>
                    <td>
                      <div className="cell-primary">{m.name}</div>
                      <div className="cell-sub">{m.group}</div>
                    </td>
                    <td>
                      <span className="hive-pill">{m.category}</span>
                      {m.fileMask && (
                        <div className="cell-sub">
                          <code>{m.fileMask}</code>
                        </div>
                      )}
                    </td>
                    <td>
                      {m.processors.slice(0, 2).map((p, i) => (
                        <div key={i} className="mono-path">
                          {p.executable}
                        </div>
                      ))}
                    </td>
                    <td>
                      <div className="cell-desc">{m.description}</div>
                      {m.processors[0]?.commandLine && (
                        <div className="mono-mask">
                          <code>{m.processors[0].commandLine}</code>
                        </div>
                      )}
                    </td>
                    <td>
                      {m.binaryUrl ? (
                        <a href={m.binaryUrl} target="_blank" rel="noreferrer" className="ext-link">
                          <ExternalLink size={11} /> BinaryUrl
                        </a>
                      ) : (
                        <span className="muted-ital">系统内置</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
