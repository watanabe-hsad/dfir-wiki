import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Compass,
  Database,
  Github,
  HardDrive,
  KeyRound,
  Moon,
  Pin,
  Search,
  Shield,
  Sun,
} from 'lucide-react'
import type {
  CrossLink,
  DatabasesDataset,
  EvtxDataset,
  ModulesDataset,
  PinItem,
  CuratedRegistryDataset,
  RegistryDataset,
  TargetsDataset,
  WorkspaceId,
} from './data/types'
import { DiskWorkspace } from './components/DiskWorkspace'
import { RegistryWorkspace, type RegistrySubMode } from './components/RegistryWorkspace'
import { EvtxWorkspace } from './components/EvtxWorkspace'
import { DatabaseWorkspace } from './components/DatabaseWorkspace'
import { PlaybooksWorkspace } from './components/PlaybooksWorkspace'
import { OmniboxModal } from './components/OmniboxModal'
import { PinboardDrawer } from './components/PinboardDrawer'

const PIN_STORAGE_KEY = 'dfir-wiki-pins-v1'
const THEME_STORAGE_KEY = 'dfir-wiki-theme-v1'
const DEFAULT_CURATED_REG = 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'

function readUrlState(): {
  view: WorkspaceId
  path: string
  hive: string
  regMode: RegistrySubMode
  regPath: string
  articleId: string
  channel: string
  q: string
} {
  const sp = new URLSearchParams(window.location.search)
  const rawView = sp.get('view')
  const view: WorkspaceId =
    rawView === 'registry' || rawView === 'evtx' || rawView === 'databases' || rawView === 'playbooks'
      ? rawView
      : 'disk'
  const rawRegMode = sp.get('regMode')
  const regMode: RegistrySubMode =
    rawRegMode === 'articles' || rawRegMode === 'hives' || rawRegMode === 'plugins' ? rawRegMode : 'curated'
  return {
    view,
    path: sp.get('path') || 'C:\\',
    hive: sp.get('hive') || 'SYSTEM',
    regMode,
    regPath: sp.get('regPath') || DEFAULT_CURATED_REG,
    articleId: sp.get('article') || 'run-vs-runonce',
    channel: sp.get('channel') || 'Security',
    q: sp.get('q') || '',
  }
}

export function App() {
  const initial = useMemo(() => readUrlState(), [])

  const [view, setView] = useState<WorkspaceId>(initial.view)
  const [diskPath, setDiskPath] = useState<string>(initial.path)
  const [regMode, setRegMode] = useState<RegistrySubMode>(initial.regMode)
  const [curatedRegPath, setCuratedRegPath] = useState<string>(initial.regPath)
  const [articleId, setArticleId] = useState<string>(initial.articleId)
  const [regHive, setRegHive] = useState<string>(initial.hive)
  const [regQuery, setRegQuery] = useState<string>(initial.view === 'registry' ? initial.q : '')
  const [evtxChannel, setEvtxChannel] = useState<string>(initial.channel)
  const [evtxQuery, setEvtxQuery] = useState<string>(initial.view === 'evtx' ? initial.q : '')
  const [dbQuery, setDbQuery] = useState<string>(initial.view === 'databases' ? initial.q : '')
  const [navNonce, setNavNonce] = useState(0)

  const [targets, setTargets] = useState<TargetsDataset | null>(null)
  const [registry, setRegistry] = useState<RegistryDataset | null>(null)
  const [curatedRegistry, setCuratedRegistry] = useState<CuratedRegistryDataset | null>(null)
  const [evtx, setEvtx] = useState<EvtxDataset | null>(null)
  const [databases, setDatabases] = useState<DatabasesDataset | null>(null)
  const [modules, setModules] = useState<ModulesDataset | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [omniOpen, setOmniOpen] = useState(false)
  const [pinOpen, setPinOpen] = useState(false)

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY)
      if (saved === 'dark' || saved === 'light') return saved
    } catch {
      // ignore storage errors
    }
    return 'light'
  })

  const [pins, setPins] = useState<PinItem[]>(() => {
    try {
      const raw = localStorage.getItem(PIN_STORAGE_KEY)
      if (raw) return JSON.parse(raw) as PinItem[]
    } catch {
      // ignore storage errors
    }
    return []
  })

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // ignore
    }
  }, [theme])

  useEffect(() => {
    try {
      localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(pins))
    } catch {
      // ignore
    }
  }, [pins])

  useEffect(() => {
    const base = import.meta.env.BASE_URL
    Promise.all([
      fetch(`${base}data/targets.json`).then((r) => r.json() as Promise<TargetsDataset>),
      fetch(`${base}data/registry.json`).then((r) => r.json() as Promise<RegistryDataset>),
      fetch(`${base}data/registry-tree.json`).then((r) => r.json() as Promise<CuratedRegistryDataset>),
      fetch(`${base}data/evtx.json`).then((r) => r.json() as Promise<EvtxDataset>),
      fetch(`${base}data/databases.json`).then((r) => r.json() as Promise<DatabasesDataset>),
      fetch(`${base}data/modules.json`).then((r) => r.json() as Promise<ModulesDataset>),
    ])
      .then(([t, r, cr, e, d, m]) => {
        setTargets(t)
        setRegistry(r)
        setCuratedRegistry(cr)
        setEvtx(e)
        setDatabases(d)
        setModules(m)
      })
      .catch((err) => {
        setLoadError(String(err))
      })
  }, [])

  // Sync URL query params
  useEffect(() => {
    const sp = new URLSearchParams()
    sp.set('view', view)
    if (view === 'disk') sp.set('path', diskPath)
    if (view === 'registry') {
      sp.set('regMode', regMode)
      if (regMode === 'curated') sp.set('regPath', curatedRegPath)
      if (regMode === 'articles') sp.set('article', articleId)
      if (regMode === 'hives') sp.set('hive', regHive)
    }
    if (view === 'evtx') sp.set('channel', evtxChannel)
    const nextUrl = `${window.location.pathname}?${sp.toString()}`
    window.history.replaceState(null, '', nextUrl)
  }, [view, diskPath, regMode, curatedRegPath, articleId, regHive, evtxChannel])

  // Global keyboard shortcuts (Ctrl+K, Cmd+K, /)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOmniOpen((o) => !o)
        return
      }
      if (
        e.key === '/' &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault()
        setOmniOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const pinnedIds = useMemo(() => new Set(pins.map((p) => p.id)), [pins])

  const togglePin = useCallback((item: PinItem) => {
    setPins((prev) => {
      if (prev.some((p) => p.id === item.id)) {
        return prev.filter((p) => p.id !== item.id)
      }
      return [item, ...prev]
    })
  }, [])

  const handleNavigate = useCallback((link: CrossLink) => {
    setView(link.view)
    if (link.diskPath) setDiskPath(link.diskPath)
    if (link.view === 'registry') {
      if (link.regMode) setRegMode(link.regMode)
      else if (link.regPath) setRegMode('curated')
      else if (link.articleId) setRegMode('articles')
      else if (link.hive) setRegMode('hives')
      if (link.regPath) setCuratedRegPath(link.regPath)
      if (link.articleId) setArticleId(link.articleId)
      if (link.hive) setRegHive(link.hive)
      setRegQuery(link.query ?? '')
    }
    if (link.channel) setEvtxChannel(link.channel)
    if (link.view === 'evtx') setEvtxQuery(link.query ?? '')
    if (link.view === 'databases') setDbQuery(link.query ?? '')
    setNavNonce((n) => n + 1)
  }, [])

  const addressDisplay = useMemo(() => {
    if (view === 'disk') return `ForensicImage\\${diskPath}`
    if (view === 'registry') {
      if (regMode === 'curated') return `Computer\\${curatedRegPath}`
      if (regMode === 'articles') return `Registry\\ComparisonArticles\\${articleId}`
      if (regMode === 'plugins') return 'Registry\\BinaryDecoderPlugins'
      return `OfflineHives\\${regHive}`
    }
    if (view === 'evtx') {
      return `C:\\Windows\\System32\\winevt\\Logs\\${evtxChannel === 'ALL' ? '*.evtx' : evtxChannel.replaceAll('/', '%4') + '.evtx'}`
    }
    if (view === 'databases') return 'ForensicDatabases\\SQLite_and_ESE'
    return 'DFIR\\Playbooks_and_Forensics_Workbench'
  }, [view, diskPath, regMode, curatedRegPath, articleId, regHive, evtxChannel])

  const dbTotal = databases
    ? databases.ese.length + databases.nativeSqlite.length + databases.smaps.length + databases.kapeSqlitePaths.length
    : 207

  const regTotalLabel =
    curatedRegistry && registry
      ? `${curatedRegistry.stats.totalNodes} 精校 · ${registry.keys.length.toLocaleString()}`
      : '294 · 1,482'

  const allReady = Boolean(targets && registry && curatedRegistry && evtx && databases && modules)

  return (
    <div className="app-shell">
      <header className="titlebar">
        <div className="titlebar-brand">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="brand-mark" />
          <span className="brand-name">DFIR Wiki</span>
          <span className="brand-sep">·</span>
          <span className="brand-sub">Windows 磁盘取证资源管理器</span>
        </div>

        <nav className="workspace-tabs" aria-label="取证工作区">
          <button
            type="button"
            className={`ws-tab ${view === 'disk' ? 'is-active' : ''}`}
            onClick={() => setView('disk')}
          >
            <HardDrive size={14} />
            <span>C:\ 磁盘取证</span>
            <span className="tab-count">{targets ? targets.stats.totalRules.toLocaleString() : '2,406'}</span>
          </button>
          <button
            type="button"
            className={`ws-tab ${view === 'registry' ? 'is-active' : ''}`}
            onClick={() => setView('registry')}
          >
            <KeyRound size={14} />
            <span>注册表取证</span>
            <span className="tab-count">{regTotalLabel}</span>
          </button>
          <button
            type="button"
            className={`ws-tab ${view === 'evtx' ? 'is-active' : ''}`}
            onClick={() => setView('evtx')}
          >
            <Shield size={14} />
            <span>事件日志 EVTX</span>
            <span className="tab-count">{evtx ? evtx.events.length : '474'}</span>
          </button>
          <button
            type="button"
            className={`ws-tab ${view === 'databases' ? 'is-active' : ''}`}
            onClick={() => setView('databases')}
          >
            <Database size={14} />
            <span>SQLite & ESE</span>
            <span className="tab-count">{dbTotal}</span>
          </button>
          <button
            type="button"
            className={`ws-tab ${view === 'playbooks' ? 'is-active' : ''}`}
            onClick={() => setView('playbooks')}
          >
            <Compass size={14} />
            <span>剧本 & 采集工作台</span>
            <span className="tab-count">8 剧本 · 4 引擎</span>
          </button>
        </nav>

        <div className="titlebar-actions">
          <button
            type="button"
            className={`action-pill ${pins.length > 0 ? 'has-pins' : ''}`}
            onClick={() => setPinOpen(true)}
            title="案件取证清单"
          >
            <Pin size={13} />
            <span>清单</span>
            {pins.length > 0 && <span className="pin-badge">{pins.length}</span>}
          </button>
          <button
            type="button"
            className="action-icon-btn"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            title={theme === 'light' ? '切换深色取证终端主题' : '切换浅色资源管理器主题'}
          >
            {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
          </button>
          <a
            className="action-icon-btn"
            href="https://github.com/watanabe-hsad/dfir-wiki"
            target="_blank"
            rel="noreferrer"
            title="GitHub 仓库"
          >
            <Github size={14} />
          </a>
        </div>
      </header>

      <div className="address-strip">
        <div className="address-label">位置</div>
        <button type="button" className="address-bar" onClick={() => setOmniOpen(true)}>
          <span className="address-path">{addressDisplay}</span>
          <span className="address-hint">
            <Search size={12} /> 全局搜索 5,200+ 磁盘路径 / 注册表 / EventID / 解码
            <kbd>Ctrl+K</kbd>
          </span>
        </button>
      </div>

      <main className="main-stage">
        {loadError && <div className="loading-state error-state">加载取证知识库数据失败：{loadError}</div>}
        {!loadError && !allReady && (
          <div className="loading-state">正在挂载虚拟 Windows 取证镜像与注册表知识库...</div>
        )}
        {allReady && targets && registry && curatedRegistry && evtx && databases && modules && (
          <>
            {view === 'disk' && (
              <DiskWorkspace
                dataset={targets}
                selectedPath={diskPath}
                onSelectPath={setDiskPath}
                onNavigate={handleNavigate}
                pinnedIds={pinnedIds}
                onTogglePin={togglePin}
              />
            )}
            {view === 'registry' && (
              <RegistryWorkspace
                key={`reg-${navNonce}`}
                dataset={registry}
                curated={curatedRegistry}
                subMode={regMode}
                onChangeSubMode={setRegMode}
                selectedCuratedPath={curatedRegPath}
                onSelectCuratedPath={setCuratedRegPath}
                selectedArticleId={articleId}
                onSelectArticleId={setArticleId}
                selectedHive={regHive}
                onSelectHive={setRegHive}
                initialQuery={regQuery}
                onNavigate={handleNavigate}
                pinnedIds={pinnedIds}
                onTogglePin={togglePin}
              />
            )}
            {view === 'evtx' && (
              <EvtxWorkspace
                key={`evtx-${navNonce}`}
                dataset={evtx}
                selectedChannel={evtxChannel}
                onSelectChannel={setEvtxChannel}
                initialQuery={evtxQuery}
                pinnedIds={pinnedIds}
                onTogglePin={togglePin}
              />
            )}
            {view === 'databases' && (
              <DatabaseWorkspace
                key={`db-${navNonce}`}
                dataset={databases}
                initialQuery={dbQuery}
                pinnedIds={pinnedIds}
                onTogglePin={togglePin}
              />
            )}
            {view === 'playbooks' && (
              <PlaybooksWorkspace
                targetsDataset={targets}
                modulesDataset={modules}
                onNavigate={handleNavigate}
              />
            )}
          </>
        )}
      </main>

      <footer className="statusbar">
        <div className="status-left">
          <span>只读 Windows 磁盘取证知识站 · 不接触本机磁盘</span>
          <span>·</span>
          <span>
            2,406 磁盘规则 · {curatedRegistry?.stats.totalNodes ?? 294} 精校注册表 + {curatedRegistry?.stats.articleCount ?? 21} 篇对照 + {registry?.keys.length ?? 1482} 离线键 · {evtx?.events.length ?? 474} EVTX · {dbTotal} 数据库
          </span>
        </div>
        <div className="status-right">
          <span>DFIR Wiki · 独立开源取证知识库</span>
        </div>
      </footer>

      <OmniboxModal
        open={omniOpen}
        onClose={() => setOmniOpen(false)}
        onNavigate={handleNavigate}
        targets={targets}
        registry={registry}
        curatedRegistry={curatedRegistry}
        evtx={evtx}
        databases={databases}
        modules={modules}
      />

      <PinboardDrawer
        open={pinOpen}
        onClose={() => setPinOpen(false)}
        pins={pins}
        onRemove={(id) => setPins((prev) => prev.filter((p) => p.id !== id))}
        onClear={() => setPins([])}
      />
    </div>
  )
}

export default App
