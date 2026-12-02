import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  Boxes,
  CheckSquare,
  Clock,
  Compass,
  ExternalLink,
  Layers,
  Search,
  Terminal,
  Wrench,
} from 'lucide-react'
import type { CrossLink, ModulesDataset, TargetsDataset } from '../data/types'
import {
  EXECUTION_COMPARE_MATRIX,
  INVESTIGATION_PLAYBOOKS,
  PERSISTENCE_COMPARE_MATRIX,
  RDP_CORRELATION_MATRIX,
} from '../data/playbooks'
import { CopyButton } from './CopyButton'
import { DfirDecoder } from './DfirDecoder'

interface PlaybooksWorkspaceProps {
  targetsDataset: TargetsDataset
  modulesDataset: ModulesDataset
  onNavigate: (link: CrossLink) => void
}

type SubTab = 'playbooks' | 'workbench' | 'decoder' | 'catalog'
type MatrixTab = 'exec' | 'persist' | 'rdp'
type EngineTab = 'oss' | 'velociraptor' | 'offline' | 'kape'

interface EvidenceDomain {
  id: string
  label: string
  desc: string
  sizeHint: '小 (<20MB)' | '中 (20-300MB)' | '大 (>500MB)'
  rawNeeded: boolean
  kapeTargets: string[]
  velociraptorArgs: string[]
  psCollect: string[]
  parseSteps: { tool: string; purpose: string; cmd: string }[]
}

const EVIDENCE_DOMAINS: EvidenceDomain[] = [
  {
    id: 'ntfs',
    label: 'NTFS 元文件与回收站',
    desc: '$MFT / $UsnJrnl:$J / $LogFile / $Secure:$SDS / $Boot / $Recycle.Bin $I',
    sizeHint: '中 (20-300MB)',
    rawNeeded: true,
    kapeTargets: ['FileSystem', 'RecycleBin_InfoFiles'],
    velociraptorArgs: ['FileSystem=Y', 'RecycleBin_InfoFiles=Y'],
    psCollect: [
      '# NTFS 元文件被内核锁定，需借助 RawCopy / Velociraptor NTFS Accessor 提取 $MFT、$LogFile、$UsnJrnl:$J、$Secure:$SDS',
      'RawCopy.exe /FileNamePath:C:\\$MFT /OutputPath:"$OUT\\NTFS"',
      'RawCopy.exe /FileNamePath:C:\\$LogFile /OutputPath:"$OUT\\NTFS"',
      'Copy-Item "C:\\$Recycle.Bin\\*\\$I*" "$OUT\\RecycleBin" -Force -ErrorAction SilentlyContinue',
    ],
    parseSteps: [
      { tool: 'MFTECmd ($MFT)', purpose: '全盘文件记录 + SI/FN 时间伪造检测 + 驻留 $I 自动解码', cmd: 'MFTECmd.exe -f "$IN\\$MFT" --csv "$PARSED\\NTFS" --lowmem --ir' },
      { tool: 'MFTECmd ($J)', purpose: '文件创建/重命名/删除流水（联动 $MFT 还原父路径）', cmd: 'MFTECmd.exe -f "$IN\\$Extend\\$J" -m "$IN\\$MFT" --mno --csv "$PARSED\\NTFS"' },
      { tool: 'RBCmd', purpose: '回收站 $I 原路径与精确删除 UTC 时间', cmd: 'RBCmd.exe -d "$IN\\$Recycle.Bin" --csv "$PARSED\\NTFS"' },
    ],
  },
  {
    id: 'registry',
    label: '离线注册表 Hives (+ .LOG1/.LOG2)',
    desc: 'SYSTEM / SOFTWARE / SAM / SECURITY / DEFAULT / NTUSER.DAT / UsrClass.dat',
    sizeHint: '中 (20-300MB)',
    rawNeeded: true,
    kapeTargets: ['RegistryHives'],
    velociraptorArgs: ['RegistryHives=Y'],
    psCollect: [
      '# 优先通过卷影副本 (VSCMount) 或 RawCopy 连同 .LOG1/.LOG2 事务日志一并采集，避免 Dirty Hive 丢最新键',
      'reg save HKLM\\SYSTEM "$OUT\\Hives\\SYSTEM" /y; reg save HKLM\\SOFTWARE "$OUT\\Hives\\SOFTWARE" /y',
      'reg save HKLM\\SAM "$OUT\\Hives\\SAM" /y; reg save HKLM\\SECURITY "$OUT\\Hives\\SECURITY" /y',
    ],
    parseSteps: [
      { tool: 'rla (脏 Hive 重放)', purpose: '将 .LOG1/.LOG2 事务日志合并生成干净 Hive', cmd: 'rla.exe -d "$IN\\Hives" --out "$PARSED\\CleanHives"' },
      { tool: 'RECmd (Kroll + ASEPs)', purpose: '批量提取系统信息/USB/持久化/用户活动（自动重放日志）', cmd: 'RECmd.exe -d "$IN\\Hives" --bn "BatchExamples\\Kroll_Batch.reb" --nl false --csv "$PARSED\\Registry"' },
      { tool: 'RECmd (持久化专项)', purpose: '扫描 492 条 ASEPs 自启动与劫持键', cmd: 'RECmd.exe -d "$IN\\Hives" --bn "BatchExamples\\RegistryASEPs.reb" --nl false --csv "$PARSED\\Registry"' },
      { tool: 'SBECmd', purpose: '解析 UsrClass.dat / NTUSER ShellBags 目录访问铁证', cmd: 'SBECmd.exe -d "$IN\\Users" --csv "$PARSED\\Registry"' },
    ],
  },
  {
    id: 'evtx',
    label: 'Windows 事件日志 (EVTX)',
    desc: 'Security / System / PowerShell / Sysmon / RDP / TaskScheduler / WMI / Defender',
    sizeHint: '中 (20-300MB)',
    rawNeeded: false,
    kapeTargets: ['EventLogs'],
    velociraptorArgs: ['EventLogs=Y'],
    psCollect: [
      'Copy-Item "C:\\Windows\\System32\\winevt\\Logs\\*.evtx" "$OUT\\EventLogs" -Force -ErrorAction SilentlyContinue',
    ],
    parseSteps: [
      { tool: 'EvtxECmd (--rr)', purpose: '474 份 Maps 标准化 CSV + 从 Slack 与清空日志 Chunk 恢复残留事件', cmd: 'EvtxECmd.exe -d "$IN\\EventLogs" --rr --csv "$PARSED\\EventLogs"' },
      { tool: 'Hayabusa (Sigma)', purpose: '使用 3,000+ Sigma 规则在秒级输出高危入侵告警时间线', cmd: 'hayabusa.exe csv-timeline -d "$IN\\EventLogs" -o "$PARSED\\EventLogs\\hayabusa.csv" -p standard' },
    ],
  },
  {
    id: 'execution',
    label: '程序执行证据 (Prefetch / Amcache / PCA / SRUM)',
    desc: 'Prefetch / Amcache.hve + Win11 26H1 Inventory*.db / PCA / SRUDB.dat / WER',
    sizeHint: '小 (<20MB)',
    rawNeeded: true,
    kapeTargets: ['EvidenceOfExecution', 'SRUM', 'WER'],
    velociraptorArgs: ['EvidenceOfExecution=Y', 'SRUM=Y', 'WER=Y'],
    psCollect: [
      'Copy-Item "C:\\Windows\\Prefetch\\*.pf" "$OUT\\Prefetch" -Force -ErrorAction SilentlyContinue',
      'Copy-Item "C:\\Windows\\AppCompat\\pca\\*" "$OUT\\PCA" -Force -ErrorAction SilentlyContinue',
      'Copy-Item "C:\\Windows\\AppCompat\\Programs\\Inventory*.db*" "$OUT\\Amcache" -Force -ErrorAction SilentlyContinue',
    ],
    parseSteps: [
      { tool: 'PECmd', purpose: 'Prefetch 最近 8 次执行时间、次数与加载 DLL/文件', cmd: 'PECmd.exe -d "$IN\\Prefetch" --csv "$PARSED\\Execution" --mp' },
      { tool: 'AmcacheParser', purpose: 'Amcache.hve 与 Win11 26H1 Inventory*.db 文件 SHA-1', cmd: 'AmcacheParser.exe -f "$IN\\Amcache\\Amcache.hve" --csv "$PARSED\\Execution" -i' },
      { tool: 'AppCompatCacheParser', purpose: 'SYSTEM Hive ShimCache 存在与修改时间序列', cmd: 'AppCompatCacheParser.exe -f "$IN\\Hives\\SYSTEM" --csv "$PARSED\\Execution"' },
      { tool: 'SrumECmd (仅 Win)', purpose: '进程按小时 CPU/磁盘/网络外传字节定量分析', cmd: 'SrumECmd.exe -d "$IN\\SRUM" -r "$IN\\Hives\\SOFTWARE" --csv "$PARSED\\Execution"' },
    ],
  },
  {
    id: 'activity',
    label: '用户活动与文件访问 (LNK / JumpLists / Timeline / Win11)',
    desc: 'Recent LNK / JumpLists / ActivitiesCache.db / Win11 Notepad / Windows Search',
    sizeHint: '小 (<20MB)',
    rawNeeded: false,
    kapeTargets: ['LNKFilesAndJumpLists', 'WindowsTimeline', 'Notepad', 'WindowsIndexSearch'],
    velociraptorArgs: ['LNKFilesAndJumpLists=Y', 'WindowsTimeline=Y', 'Notepad=Y'],
    psCollect: [
      'Copy-Item "C:\\Users\\*\\AppData\\Roaming\\Microsoft\\Windows\\Recent\\*" "$OUT\\Recent" -Recurse -Force -ErrorAction SilentlyContinue',
      'Copy-Item "C:\\Users\\*\\AppData\\Local\\ConnectedDevicesPlatform\\*\\ActivitiesCache.db*" "$OUT\\Timeline" -Force -ErrorAction SilentlyContinue',
    ],
    parseSteps: [
      { tool: 'LECmd', purpose: 'LNK 快捷方式目标路径、卷序列号与源主机 MAC/NetBIOS', cmd: 'LECmd.exe -d "$IN\\Users" --csv "$PARSED\\Activity" --mp' },
      { tool: 'JLECmd', purpose: 'JumpLists 应用打开文件次数与最近交互时间', cmd: 'JLECmd.exe -d "$IN\\Users" --csv "$PARSED\\Activity" --mp' },
      { tool: 'WxTCmd', purpose: 'ActivitiesCache.db 窗口焦点时长与文档路径', cmd: 'WxTCmd.exe -f "$IN\\Timeline\\ActivitiesCache.db" --csv "$PARSED\\Activity"' },
    ],
  },
  {
    id: 'persistence',
    label: '计划任务 / WMI / BITS / 启动项 / SDB',
    desc: 'System32\\Tasks XML / WMI OBJECTS.DATA / BITS qmgr.db / Startup / AppPatch SDB',
    sizeHint: '小 (<20MB)',
    rawNeeded: false,
    kapeTargets: ['ScheduledTasks', 'WBEM', 'BITS', 'StartupFolders', 'SDB'],
    velociraptorArgs: ['ScheduledTasks=Y', 'WBEM=Y', 'BITS=Y', 'StartupFolders=Y'],
    psCollect: [
      'Copy-Item "C:\\Windows\\System32\\Tasks\\*" "$OUT\\Tasks" -Recurse -Force -ErrorAction SilentlyContinue',
      'Copy-Item "C:\\Windows\\System32\\wbem\\Repository\\*" "$OUT\\WMI" -Force -ErrorAction SilentlyContinue',
      'Copy-Item "C:\\ProgramData\\Microsoft\\Network\\Downloader\\*" "$OUT\\BITS" -Force -ErrorAction SilentlyContinue',
    ],
    parseSteps: [
      { tool: 'PyWMIPersistenceFinder', purpose: '提取 WMI OBJECTS.DATA 中的永久事件订阅三元组', cmd: 'python3 PyWMIPersistenceFinder.py "$IN\\WMI\\OBJECTS.DATA"' },
      { tool: 'bstrings (BITS URL)', purpose: '提取 qmgr.db（含未分配空闲页）残留恶意下载 URL', cmd: 'bstrings.exe -f "$IN\\BITS\\qmgr.db" --lr url' },
    ],
  },
  {
    id: 'ps-rdp',
    label: 'PowerShell 历史 / RDP 位图缓存 / SUM 服务器库',
    desc: 'PSReadLine ConsoleHost_history / Transcripts / RDPCache .bmc / SUM *.mdb',
    sizeHint: '小 (<20MB)',
    rawNeeded: false,
    kapeTargets: ['PowerShellConsole', 'PowerShellTranscripts', 'RDPCache', 'SUM'],
    velociraptorArgs: ['PowerShellConsole=Y', 'RDPCache=Y', 'SUM=Y'],
    psCollect: [
      'Copy-Item "C:\\Users\\*\\AppData\\Roaming\\Microsoft\\Windows\\PowerShell\\PSReadLine\\ConsoleHost_history.txt" "$OUT\\PS" -Force -ErrorAction SilentlyContinue',
      'Copy-Item "C:\\Users\\*\\AppData\\Local\\Microsoft\\Terminal Server Client\\Cache\\*" "$OUT\\RDPCache" -Force -ErrorAction SilentlyContinue',
    ],
    parseSteps: [
      { tool: 'BMC-Tools', purpose: '将跳板机 RDPCache .bmc/.bin 拼图还原为远程操作画面', cmd: 'python3 bmc-tools.py -s "$IN\\RDPCache" -d "$PARSED\\RDPTiles" -b' },
      { tool: 'SumECmd (仅 Win)', purpose: '解析 Windows Server SUM 用户访问历史 IP 与账号', cmd: 'SumECmd.exe -d "$IN\\SUM" --csv "$PARSED\\SUM"' },
    ],
  },
  {
    id: 'browsers',
    label: '全系浏览器历史、下载与扩展',
    desc: 'Chrome / Edge / Firefox / Brave / Opera SQLite 库与扩展配置',
    sizeHint: '中 (20-300MB)',
    rawNeeded: false,
    kapeTargets: ['WebBrowsers'],
    velociraptorArgs: ['WebBrowsers=Y'],
    psCollect: [
      'Copy-Item "C:\\Users\\*\\AppData\\Local\\Google\\Chrome\\User Data\\Default\\History" "$OUT\\Browsers" -Force -ErrorAction SilentlyContinue',
      'Copy-Item "C:\\Users\\*\\AppData\\Roaming\\Mozilla\\Firefox\\Profiles\\*\\places.sqlite" "$OUT\\Browsers" -Force -ErrorAction SilentlyContinue',
    ],
    parseSteps: [
      { tool: 'SQLECmd (--hunt)', purpose: '88 份 .smap 自动指纹识别并导出浏览器历史/下载/Cookie/自动填充', cmd: 'SQLECmd.exe -d "$IN\\Browsers" --hunt --csv "$PARSED\\SQLite"' },
    ],
  },
  {
    id: 'av',
    label: '杀软 / EDR 日志与隔离区 (Defender mpenginedb)',
    desc: 'Windows Defender MPLog / DetectionHistory / Quarantine / mpenginedb.db 及 28 款杀软',
    sizeHint: '中 (20-300MB)',
    rawNeeded: false,
    kapeTargets: ['Antivirus'],
    velociraptorArgs: ['Antivirus=Y'],
    psCollect: [
      'Copy-Item "C:\\ProgramData\\Microsoft\\Windows Defender\\Support\\MPLog-*.log" "$OUT\\Defender" -Force -ErrorAction SilentlyContinue',
      'Copy-Item "C:\\ProgramData\\Microsoft\\Windows Defender\\Scans\\mpenginedb.db*" "$OUT\\Defender" -Force -ErrorAction SilentlyContinue',
    ],
    parseSteps: [
      { tool: 'Defender Quarantine', purpose: '解封装隔离区 RC4 样本恢复攻击者载荷原文件', cmd: 'python3 defender-dump.py "$IN\\Defender\\Quarantine"' },
    ],
  },
  {
    id: 'rmm',
    label: '66+ 款合法远控 / RMM 日志',
    desc: 'AnyDesk / TeamViewer / ScreenConnect / RustDesk / Splashtop / Atera / MeshAgent',
    sizeHint: '小 (<20MB)',
    rawNeeded: false,
    kapeTargets: ['RemoteAdmin'],
    velociraptorArgs: ['RemoteAdmin=Y'],
    psCollect: [
      'Copy-Item "C:\\ProgramData\\AnyDesk\\*.trace","C:\\Users\\*\\AppData\\Roaming\\AnyDesk\\*.trace" "$OUT\\RMM" -Force -ErrorAction SilentlyContinue',
    ],
    parseSteps: [
      { tool: 'bstrings (RMM IP/ID)', purpose: '批量提取远控日志中的公网 IP、会话 ID 与传输路径', cmd: 'bstrings.exe -d "$IN\\RMM" --lr ipv4 -o "$PARSED\\rmm_ips.txt"' },
    ],
  },
  {
    id: 'cloud',
    label: '云盘元数据 / Rclone / FTP 外传痕迹',
    desc: 'OneDrive / Dropbox / GoogleDrive / Rclone / FileZilla / WinSCP',
    sizeHint: '小 (<20MB)',
    rawNeeded: false,
    kapeTargets: ['CloudStorage_Metadata', 'FTPClients'],
    velociraptorArgs: ['CloudStorage_Metadata=Y', 'FTPClients=Y'],
    psCollect: [
      'Copy-Item "C:\\Users\\*\\AppData\\Roaming\\rclone\\rclone.conf" "$OUT\\Cloud" -Force -ErrorAction SilentlyContinue',
    ],
    parseSteps: [
      { tool: 'SQLECmd', purpose: '解析 Dropbox / GoogleDrive / FileZilla 同步队列数据库', cmd: 'SQLECmd.exe -d "$IN\\Cloud" --hunt --csv "$PARSED\\Cloud"' },
    ],
  },
  {
    id: 'advanced',
    label: '专项：DPAPI / 内存转储 / WSL2 / 域控 NTDS',
    desc: 'DPAPI Protect & Vault / hiberfil / pagefile / ext4.vhdx / NTDS.dit（大体积按需）',
    sizeHint: '大 (>500MB)',
    rawNeeded: true,
    kapeTargets: ['MemoryFiles', 'WSL', 'ActiveDirectoryNTDS'],
    velociraptorArgs: ['MemoryFiles=Y', 'WSL=Y', 'ActiveDirectoryNTDS=Y'],
    psCollect: [
      'Copy-Item "C:\\Users\\*\\AppData\\Roaming\\Microsoft\\Protect\\*" "$OUT\\DPAPI" -Recurse -Force -ErrorAction SilentlyContinue',
      '# 域控 NTDS.dit 需通过卷影副本或 ntdsutil ifm 提取',
    ],
    parseSteps: [
      { tool: 'bstrings (Pagefile IOC)', purpose: '在 pagefile/hiberfil 中快速检索 IP/URL/钱包地址', cmd: 'bstrings.exe -f "$IN\\pagefile.sys" --lr url -o "$PARSED\\mem_urls.txt"' },
    ],
  },
]

const SCENARIO_PRESETS: { id: string; label: string; desc: string; domains: string[] }[] = [
  { id: 'triage', label: '⚡ 极速分诊 (5分钟)', desc: 'NTFS + 注册表 + EVTX + 执行证据', domains: ['ntfs', 'registry', 'evtx', 'execution'] },
  { id: 'standard', label: '🔍 标准全量调查', desc: '覆盖工作站 95% 核心磁盘证据面', domains: ['ntfs', 'registry', 'evtx', 'execution', 'activity', 'persistence', 'ps-rdp', 'browsers', 'av', 'rmm', 'cloud'] },
  { id: 'ransomware', label: '🚨 勒索软件与外传专项', desc: 'SRUM 流量 + 66款 RMM + 云盘/Rclone + Defender + 影卷恢复', domains: ['ntfs', 'registry', 'evtx', 'execution', 'ps-rdp', 'av', 'rmm', 'cloud'] },
  { id: 'persistence', label: '🕸️ 持久化与隐蔽后门深查', desc: '注册表 ASEPs + 计划任务 + WMI + BITS + EVTX + SDB', domains: ['registry', 'evtx', 'persistence', 'execution', 'ps-rdp'] },
  { id: 'server', label: '🖥️ 域控与服务器专项', desc: 'NTFS + 注册表 + EVTX + SUM + RDP + 域控 NTDS', domains: ['ntfs', 'registry', 'evtx', 'execution', 'persistence', 'ps-rdp', 'advanced'] },
  { id: 'usb', label: '💾 USB / 涉密数据拷贝溯源', desc: '注册表 USBSTOR/MountedDevices/ShellBags + LNK + 浏览器 + 云盘', domains: ['ntfs', 'registry', 'evtx', 'activity', 'browsers', 'cloud'] },
]

export function PlaybooksWorkspace({
  targetsDataset,
  modulesDataset,
  onNavigate,
}: PlaybooksWorkspaceProps) {
  const [subTab, setSubTab] = useState<SubTab>('playbooks')
  const [activePlaybookId, setActivePlaybookId] = useState(INVESTIGATION_PLAYBOOKS[0].id)
  const [matrixTab, setMatrixTab] = useState<MatrixTab>('exec')

  // Multi-Engine Workbench state
  const [activePreset, setActivePreset] = useState<string>('standard')
  const [selectedDomains, setSelectedDomains] = useState<string[]>(SCENARIO_PRESETS[1].domains)
  const [engineTab, setEngineTab] = useState<EngineTab>('oss')
  const [sourceDrive, setSourceDrive] = useState('C:')
  const [outRoot, setOutRoot] = useState('D:\\DFIR_Case\\%COMPUTERNAME%')
  const [useVss, setUseVss] = useState(true)
  const [container, setContainer] = useState<'vhdx' | 'zip' | 'none'>('vhdx')

  // Catalog state (36 Compounds + 465 Modules)
  const [catalogView, setCatalogView] = useState<'modules' | 'compounds'>('modules')
  const [modGroup, setModGroup] = useState('ALL')
  const [modSearch, setModSearch] = useState('')
  const [compSearch, setCompSearch] = useState('')

  const activePlaybook = useMemo(
    () => INVESTIGATION_PLAYBOOKS.find((p) => p.id === activePlaybookId) ?? INVESTIGATION_PLAYBOOKS[0],
    [activePlaybookId],
  )

  const compoundByName = useMemo(() => {
    const map = new Map<string, (typeof targetsDataset.compounds)[number]>()
    for (const c of targetsDataset.compounds) map.set(c.name, c)
    return map
  }, [targetsDataset.compounds])

  const chosenDomains = useMemo(
    () => EVIDENCE_DOMAINS.filter((d) => selectedDomains.includes(d.id)),
    [selectedDomains],
  )

  const workbenchStats = useMemo(() => {
    const targetNames = Array.from(new Set(chosenDomains.flatMap((d) => d.kapeTargets)))
    const leafSet = new Set<string>()
    let rules = 0
    for (const tn of targetNames) {
      const comp = compoundByName.get(tn)
      if (comp) {
        for (const lf of comp.leafTargets) leafSet.add(lf)
        rules += comp.ruleCount
      } else {
        leafSet.add(tn)
        rules += targetsDataset.entries.filter((e) => e.targetName === tn).length
      }
    }
    const rawDomains = chosenDomains.filter((d) => d.rawNeeded).length
    const hasHeavy = chosenDomains.some((d) => d.sizeHint.startsWith('大'))
    return {
      targetNames,
      leafCount: leafSet.size,
      ruleCount: rules,
      rawDomains,
      sizeEstimate: hasHeavy ? '大 (>1 GB，含内存/WSL/NTDS)' : rules > 500 ? '中 (约 100–600 MB)' : '轻量 (<100 MB)',
    }
  }, [chosenDomains, compoundByName, targetsDataset.entries])

  const ossPipelineScript = useMemo(() => {
    const psOutRoot = outRoot.replace(/%([^%]+)%/g, '$env:$1')
    const lines = [
      '# ===================================================================',
      '# DFIR Wiki · 零商业授权限制开源采集 + 解析脚本 (PowerShell + EZ Tools .NET 10)',
      '# 说明：适用于任意商业 IR / 内部应急 / 离线镜像（使用 AIM 挂载后替换盘符）',
      '# ===================================================================',
      `$OUT = "${psOutRoot}\\raw"`,
      `$PARSED = "${psOutRoot}\\parsed"`,
      'New-Item -ItemType Directory -Force -Path $OUT, $PARSED | Out-Null',
      '',
    ]
    if (useVss) {
      lines.push('# 0. 如需访问历史卷影副本，先挂载本卷全部 VSC：')
      lines.push(`VSCMount.exe --dl ${sourceDrive.replace(':', '')} --mp "$OUT\\VSC"`)
      lines.push('')
    }
    lines.push('# --- 阶段一：分域采集原始证据 ---')
    for (const d of chosenDomains) {
      lines.push(`# [${d.label}]${d.rawNeeded ? ' (含锁文件，需 RawCopy / VSC)' : ''}`)
      lines.push(...d.psCollect)
      lines.push('')
    }
    lines.push('# --- 阶段二：离线批量结构化解析 (EZ Tools .NET 10 + Hayabusa) ---')
    lines.push('$IN = $OUT')
    for (const d of chosenDomains) {
      for (const st of d.parseSteps) {
        lines.push(`# ${st.tool}: ${st.purpose}`)
        lines.push(st.cmd)
      }
    }
    return lines.join('\n')
  }, [chosenDomains, outRoot, sourceDrive, useVss])

  const velociraptorCmd = useMemo(() => {
    const args = chosenDomains.flatMap((d) => d.velociraptorArgs)
    const argStr = args.length > 0 ? args.map((a) => `--args '${a}'`).join(' ') : "--args 'KapeTriage=Y'"
    return [
      '# Velociraptor 开源单文件离线采集器（商业 IR 零授权限制，原生 NTFS 绕锁读取）',
      `velociraptor.exe artifacts collect Windows.KapeFiles.Targets ${argStr} ${useVss ? "--args 'VSSAnalysis=Y'" : ''} --output "${outRoot}\\velociraptor_collection.zip"`,
      '',
      '# 仅需生成独立免部署 Offline Collector（可在 Web GUI 一键打包成单 exe 投放终端）：',
      '# Artifacts -> Server.Utils.CreateCollector -> 选择 Windows.KapeFiles.Targets 并勾选以上证据项',
    ].join('\n')
  }, [chosenDomains, outRoot, useVss])

  const kapeOptionalCmd = useMemo(() => {
    const targets = workbenchStats.targetNames.length > 0 ? workbenchStats.targetNames.join(',') : 'KapeTriage'
    const parts = [
      'kape.exe',
      `--tsource ${sourceDrive}`,
      `--tdest "${outRoot}\\tout"`,
      `--target ${targets}`,
    ]
    if (useVss) parts.push('--vss')
    parts.push('--tdd')
    if (container === 'vhdx') parts.push('--vhdx %m --zv')
    if (container === 'zip') parts.push('--zip %m')
    parts.push(`--mdest "${outRoot}\\mout"`)
    parts.push('--module !EZParser,Hayabusa')
    return parts.join(' ')
  }, [workbenchStats.targetNames, sourceDrive, outRoot, useVss, container])

  const applyPreset = (presetId: string) => {
    const p = SCENARIO_PRESETS.find((x) => x.id === presetId)
    if (!p) return
    setActivePreset(presetId)
    setSelectedDomains(p.domains)
  }

  const toggleDomain = (id: string) => {
    setActivePreset('custom')
    setSelectedDomains((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const modGroups = useMemo(() => {
    const counts = new Map<string, number>()
    for (const m of modulesDataset.modules) counts.set(m.group, (counts.get(m.group) ?? 0) + 1)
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
          <Compass size={14} /> 8 大取证剧本 & 3 大对比矩阵
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'workbench' ? 'is-active' : ''}`}
          onClick={() => setSubTab('workbench')}
        >
          <Wrench size={14} /> 多引擎采集与解析工作台（开源 / Velociraptor / KAPE）
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'decoder' ? 'is-active' : ''}`}
          onClick={() => setSubTab('decoder')}
        >
          <Clock size={14} /> 现场解码器（FILETIME / ROT-13 / PS Base64）
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'catalog' ? 'is-active' : ''}`}
          onClick={() => setSubTab('catalog')}
        >
          <Boxes size={14} /> 生态工具库（{modulesDataset.modules.length} 解析器 · {targetsDataset.compounds.length} 组合包）
        </button>
      </div>

      {/* Subtab 1: 8 Playbooks + 3 Matrices */}
      {subTab === 'playbooks' && (
        <div className="playbooks-layout">
          <aside className="playbooks-nav">
            <div className="nav-group-label">实战应急响应剧本 (8)</div>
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

            {/* 3 Authoritative DFIR Comparison Matrices */}
            <div className="matrix-card">
              <div className="matrix-header">
                <h3>核心取证横向对比矩阵</h3>
                <div className="filter-pills">
                  <button
                    type="button"
                    className={`pill-btn ${matrixTab === 'exec' ? 'is-active' : ''}`}
                    onClick={() => setMatrixTab('exec')}
                  >
                    9 大程序执行证据
                  </button>
                  <button
                    type="button"
                    className={`pill-btn ${matrixTab === 'persist' ? 'is-active' : ''}`}
                    onClick={() => setMatrixTab('persist')}
                  >
                    14 处 Windows 持久化落点
                  </button>
                  <button
                    type="button"
                    className={`pill-btn ${matrixTab === 'rdp' ? 'is-active' : ''}`}
                    onClick={() => setMatrixTab('rdp')}
                  >
                    RDP 入站/出站 6 步链路
                  </button>
                </div>
              </div>

              <div className="table-wrap">
                {matrixTab === 'exec' && (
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
                        <th>解析工具</th>
                      </tr>
                    </thead>
                    <tbody>
                      {EXECUTION_COMPARE_MATRIX.map((row) => (
                        <tr key={row.artifact}>
                          <td><strong>{row.artifact}</strong></td>
                          <td>{row.provesExecution}</td>
                          <td>{row.hasHash}</td>
                          <td>{row.hasRunCount}</td>
                          <td>{row.hasUser}</td>
                          <td>{row.flushTiming}</td>
                          <td>{row.serverDefault}</td>
                          <td><code>{row.parser}</code></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {matrixTab === 'persist' && (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>持久化机制</th>
                        <th>落点位置</th>
                        <th>所需权限</th>
                        <th>触发时机</th>
                        <th>隐蔽变种与排查重点</th>
                      </tr>
                    </thead>
                    <tbody>
                      {PERSISTENCE_COMPARE_MATRIX.map((row) => (
                        <tr key={row.name} onClick={() => onNavigate(row.link)} title="点击跳转至对应取证条目">
                          <td><strong className="link-accent">{row.name} →</strong></td>
                          <td><code className="val-code">{row.location}</code></td>
                          <td>{row.privilege}</td>
                          <td>{row.trigger}</td>
                          <td>{row.evasion}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {matrixTab === 'rdp' && (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>方向</th>
                        <th>阶段</th>
                        <th>证据来源</th>
                        <th>关键 EventID / 路径</th>
                        <th>它能证明什么</th>
                      </tr>
                    </thead>
                    <tbody>
                      {RDP_CORRELATION_MATRIX.map((row) => (
                        <tr key={row.stage} onClick={() => onNavigate(row.link)} title="点击跳转至对应通道或路径">
                          <td><span className="hive-pill">{row.side}</span></td>
                          <td><strong className="link-accent">{row.stage} →</strong></td>
                          <td>{row.source}</td>
                          <td><code className="val-code">{row.eventOrKey}</code></td>
                          <td>{row.proves}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Subtab 2: Detailed Multi-Engine Forensics Workbench (Vendor-Neutral!) */}
      {subTab === 'workbench' && (
        <div className="builder-layout">
          <div className="builder-controls">
            <div className="builder-group">
              <h4>1. 选择应急响应场景预设</h4>
              <div className="preset-grid">
                {SCENARIO_PRESETS.map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    className={`preset-card ${activePreset === pr.id ? 'is-checked' : ''}`}
                    onClick={() => applyPreset(pr.id)}
                  >
                    <div className="preset-title">{pr.label}</div>
                    <div className="preset-desc">{pr.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="builder-group">
              <h4>2. 按证据域精细勾选（共 12 大取证域，已选 {chosenDomains.length}）</h4>
              <div className="domain-grid">
                {EVIDENCE_DOMAINS.map((d) => {
                  const checked = selectedDomains.includes(d.id)
                  return (
                    <label key={d.id} className={`domain-card ${checked ? 'is-checked' : ''}`}>
                      <input type="checkbox" checked={checked} onChange={() => toggleDomain(d.id)} />
                      <div className="domain-main">
                        <div className="domain-top">
                          <span className="domain-name">{d.label}</span>
                          <span className="badge badge-muted">{d.sizeHint}</span>
                          {d.rawNeeded && <span className="badge badge-raw">Raw</span>}
                        </div>
                        <div className="domain-desc">{d.desc}</div>
                      </div>
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="builder-group builder-form-grid">
              <label>
                <span>源卷盘符</span>
                <input value={sourceDrive} onChange={(e) => setSourceDrive(e.target.value)} />
              </label>
              <label>
                <span>证据输出根目录</span>
                <input value={outRoot} onChange={(e) => setOutRoot(e.target.value)} />
              </label>
              <label>
                <span>封装格式 (可选工具)</span>
                <select value={container} onChange={(e) => setContainer(e.target.value as 'vhdx' | 'zip' | 'none')}>
                  <option value="vhdx">VHDX + Zip（保留 NTFS ADS / MOTW）</option>
                  <option value="zip">Zip 压缩包</option>
                  <option value="none">原始目录树</option>
                </select>
              </label>
              <div className="builder-checks" style={{ alignItems: 'center' }}>
                <label className="check-toggle">
                  <input type="checkbox" checked={useVss} onChange={(e) => setUseVss(e.target.checked)} />
                  <span>包含卷影副本 (VSC / --vss)</span>
                </label>
              </div>
            </div>
          </div>

          <div className="builder-output">
            <div className="builder-stat-strip">
              <div className="stat-box">
                <span className="stat-num">{workbenchStats.leafCount}</span>
                <span className="stat-lbl">覆盖基础规则集</span>
              </div>
              <div className="stat-box">
                <span className="stat-num">{workbenchStats.ruleCount.toLocaleString()}</span>
                <span className="stat-lbl">磁盘采集路径规则</span>
              </div>
              <div className="stat-box">
                <span className="stat-num" style={{ fontSize: 13, lineHeight: '26px' }}>{workbenchStats.sizeEstimate}</span>
                <span className="stat-lbl">预估体积 · {workbenchStats.rawDomains} 域需 Raw 绕锁</span>
              </div>
            </div>

            <div className="engine-tabs">
              {(
                [
                  ['oss', '① 开源脚本 (推荐)'],
                  ['velociraptor', '② Velociraptor'],
                  ['offline', '③ 分步解析清单'],
                  ['kape', '④ KAPE (可选)'],
                ] as [EngineTab, string][]
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  className={`engine-tab ${engineTab === k ? 'is-active' : ''}`}
                  onClick={() => setEngineTab(k)}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {engineTab === 'oss' && (
              <div className="cmd-card">
                <div className="cmd-card-top">
                  <span className="cmd-tool">
                    <Terminal size={13} /> PowerShell + RawCopy + Eric Zimmerman .NET 10 开源工具链
                  </span>
                  <CopyButton text={ossPipelineScript} label="复制完整脚本" />
                </div>
                <pre className="cmd-pre">{ossPipelineScript}</pre>
                <div className="cmd-note">
                  除依赖 Windows ESE 的 SrumECmd / SumECmd 外，其余 .NET 10 CLI 均可在 Linux / macOS / Windows 跨平台离线运行。
                </div>
              </div>
            )}

            {engineTab === 'velociraptor' && (
              <div className="cmd-card">
                <div className="cmd-card-top">
                  <span className="cmd-tool">
                    <Terminal size={13} /> Velociraptor 开源企业级离线采集命令（支持原生 NTFS Raw 绕锁）
                  </span>
                  <CopyButton text={velociraptorCmd} label="复制命令" />
                </div>
                <pre className="cmd-pre cmd-pre--wrap">{velociraptorCmd}</pre>
                <div className="cmd-note">
                  Velociraptor 原生内置社区开源采集规则集与 NTFS 底层解析器，无商业第三方 IR 授权限制，适合大规模端点与商业应急响应。
                </div>
              </div>
            )}

            {engineTab === 'offline' && (
              <div className="step-parse-list">
                <div className="info-lead" style={{ marginBottom: 8 }}>
                  <strong>镜像挂载提示：</strong>Windows 分析 E01/VHDX 请使用 <strong>Arsenal Image Mounter (AIM)</strong> 挂载为物理设备以暴露卷影副本；Linux/macOS 可用 <code>ewfmount</code> + <code>mount -o ro,loop</code> 配合跨平台 .NET 10 CLI 离线解析。
                </div>
                {chosenDomains.flatMap((d) =>
                  d.parseSteps.map((st, idx) => (
                    <div key={`${d.id}-${idx}`} className="cmd-card">
                      <div className="cmd-card-top">
                        <span className="cmd-tool">
                          <Layers size={12} /> [{d.label}] {st.tool}
                        </span>
                        <CopyButton text={st.cmd} />
                      </div>
                      <pre className="cmd-pre cmd-pre--wrap">{st.cmd}</pre>
                      <div className="cmd-note">{st.purpose}</div>
                    </div>
                  )),
                )}
              </div>
            )}

            {engineTab === 'kape' && (
              <>
                <div className="license-banner">
                  <AlertTriangle size={15} />
                  <div>
                    <strong>可选推荐说明</strong>：KAPE 采集效率极高，但 <code>kape.exe</code> 为 Kroll 闭源工具；自 <strong>2026-01-01</strong> 起仅对政府/执法、教育科研与<strong>企业内部自用免费</strong>，不再向第三方商业 IR 授权。商业项目请切回 ①/② 开源方案。
                  </div>
                </div>
                <div className="cmd-card">
                  <div className="cmd-card-top">
                    <span className="cmd-tool">
                      <Terminal size={13} /> 对应 KAPE 快捷命令（需管理员/SYSTEM 权限）
                    </span>
                    <CopyButton text={kapeOptionalCmd} label="复制命令" />
                  </div>
                  <pre className="cmd-pre cmd-pre--wrap">{kapeOptionalCmd}</pre>
                  <div className="cmd-note">
                    无人值守可将参数去掉 <code>kape.exe</code> 写入 <code>_kape.cli</code>，追加 <code>--ul --cu</code> 串行执行并自动清理规则目录。
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Subtab 3: DFIR Timestamp & Encoding Decoder */}
      {subTab === 'decoder' && (
        <div className="decoder-wrap">
          <DfirDecoder />
        </div>
      )}

      {/* Subtab 4: 465 Parser Modules & 36 Collection Bundles */}
      {subTab === 'catalog' && (
        <div className="full-table-view">
          <div className="toolbar-strip toolbar-strip--wrap">
            <div className="filter-pills">
              <button
                type="button"
                className={`pill-btn ${catalogView === 'modules' ? 'is-active' : ''}`}
                onClick={() => setCatalogView('modules')}
              >
                <BookOpen size={12} /> 全部解析工具模块 ({modulesDataset.modules.length})
              </button>
              <button
                type="button"
                className={`pill-btn ${catalogView === 'compounds' ? 'is-active' : ''}`}
                onClick={() => setCatalogView('compounds')}
              >
                <CheckSquare size={12} /> 采集规则组合包 ({targetsDataset.compounds.length})
              </button>
              {catalogView === 'modules' && (
                <>
                  <span style={{ color: 'var(--line)', margin: '0 4px' }}>|</span>
                  <button
                    type="button"
                    className={`pill-btn ${modGroup === 'ALL' ? 'is-active' : ''}`}
                    onClick={() => setModGroup('ALL')}
                  >
                    全部分组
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
                </>
              )}
            </div>
            <div className="inline-filter inline-filter--wide">
              <Search size={12} />
              <input
                value={catalogView === 'modules' ? modSearch : compSearch}
                onChange={(e) =>
                  catalogView === 'modules' ? setModSearch(e.target.value) : setCompSearch(e.target.value)
                }
                placeholder={
                  catalogView === 'modules'
                    ? '搜解析工具 (EvtxECmd / Hayabusa / Volatility / netstat)...'
                    : '搜组合包名或子规则...'
                }
              />
            </div>
          </div>

          <div className="pane-scroll">
            {catalogView === 'modules' ? (
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: '20%' }}>模块名</th>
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
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: '18%' }}>组合包名称</th>
                    <th style={{ width: '28%' }}>说明</th>
                    <th style={{ width: '9%' }}>直接引用</th>
                    <th style={{ width: '10%' }}>展开规则集</th>
                    <th style={{ width: '10%' }}>展开路径数</th>
                    <th style={{ width: '25%' }}>包含子规则示例</th>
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
                      <td><strong>{c.leafCount}</strong></td>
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
            )}
          </div>
        </div>
      )}
    </div>
  )
}
