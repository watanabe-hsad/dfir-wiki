import type { CrossLink } from './types'

export interface HotspotItem {
  id: string
  label: string
  tag: string
  hint: string
  link: CrossLink
}

export interface HotspotGroup {
  id: string
  title: string
  shortTitle: string
  items: HotspotItem[]
}

export const FORENSIC_HOTSPOT_GROUPS: HotspotGroup[] = [
  {
    id: 'persistence',
    title: '持久化与自启动 (9)',
    shortTitle: '持久化',
    items: [
      {
        id: 'hs-run-hkcu',
        label: 'HKCU\\Run',
        tag: 'Reg',
        hint: '当前用户登录自启动',
        link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' },
      },
      {
        id: 'hs-runonce',
        label: 'RunOnce (用户/系统)',
        tag: 'Reg',
        hint: '单次登录自启动与 Run 区别',
        link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\RunOnce' },
      },
      {
        id: 'hs-services',
        label: 'Services 系统服务',
        tag: 'Reg',
        hint: '内核驱动与后台服务持久化',
        link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services' },
      },
      {
        id: 'hs-tasks-xml',
        label: '计划任务 XML/.job',
        tag: 'Disk',
        hint: 'C:\\Windows\\System32\\Tasks',
        link: { view: 'disk', diskPath: 'C:\\Windows\\System32\\Tasks' },
      },
      {
        id: 'hs-taskcache',
        label: 'TaskCache 任务索引',
        tag: 'Reg',
        hint: '排查幽灵计划任务与 SD 删除',
        link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Schedule\\TaskCache' },
      },
      {
        id: 'hs-winlogon',
        label: 'Winlogon / Shell',
        tag: 'Reg',
        hint: 'Userinit / Shell 登录劫持',
        link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Winlogon' },
      },
      {
        id: 'hs-ifeo',
        label: 'IFEO 映像劫持',
        tag: 'Reg',
        hint: 'Debugger / SilentProcessExit',
        link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Image File Execution Options' },
      },
      {
        id: 'hs-wmi',
        label: 'WMI 永久订阅',
        tag: 'Disk',
        hint: 'OBJECTS.DATA 无文件驻留',
        link: { view: 'disk', diskPath: 'C:\\Windows\\System32\\wbem' },
      },
      {
        id: 'hs-bits-startup',
        label: 'BITS / 启动目录 / EFI',
        tag: 'Disk',
        hint: 'qmgr.db / Startup / BCD',
        link: { view: 'disk', diskPath: 'C:\\ProgramData\\Microsoft\\Network\\Downloader' },
      },
    ],
  },
  {
    id: 'execution',
    title: '程序执行证据 (8)',
    shortTitle: '执行',
    items: [
      {
        id: 'hs-prefetch',
        label: 'Prefetch (.pf)',
        tag: 'Disk',
        hint: '最近 8 次执行时间与加载文件',
        link: { view: 'disk', diskPath: 'C:\\Windows\\Prefetch' },
      },
      {
        id: 'hs-amcache',
        label: 'Amcache / 26H1 DB',
        tag: 'Disk',
        hint: '文件 SHA-1 与 Win11 SQLite',
        link: { view: 'disk', diskPath: 'C:\\Windows\\AppCompat\\Programs' },
      },
      {
        id: 'hs-shimcache',
        label: 'ShimCache',
        tag: 'Reg',
        hint: 'AppCompatCache 存在顺序',
        link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\AppCompatCache' },
      },
      {
        id: 'hs-bam',
        label: 'BAM / DAM',
        tag: 'Reg',
        hint: '按用户 SID 实时记录末次执行',
        link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\bam\\State\\UserSettings' },
      },
      {
        id: 'hs-userassist',
        label: 'UserAssist (ROT-13)',
        tag: 'Reg',
        hint: 'GUI 启动次数与焦点时长',
        link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\UserAssist' },
      },
      {
        id: 'hs-pca',
        label: 'Win11 PCA 日志',
        tag: 'Disk',
        hint: 'PcaAppLaunchDic.txt 实时落盘',
        link: { view: 'disk', diskPath: 'C:\\Windows\\AppCompat\\pca' },
      },
      {
        id: 'hs-srum',
        label: 'SRUM 进程与流量',
        tag: 'ESE',
        hint: 'SRUDB.dat 外传字节统计',
        link: { view: 'disk', diskPath: 'C:\\Windows\\System32\\sru' },
      },
      {
        id: 'hs-wer',
        label: 'WER / CrashDumps',
        tag: 'Disk',
        hint: '崩溃程序路径与转储',
        link: { view: 'disk', diskPath: 'C:\\ProgramData\\Microsoft\\Windows\\WER' },
      },
    ],
  },
  {
    id: 'ntfs',
    title: 'NTFS 与删除恢复 (8)',
    shortTitle: 'NTFS',
    items: [
      {
        id: 'hs-mft',
        label: '$MFT / $LogFile / $SDS',
        tag: 'Raw',
        hint: 'SI vs FN 时间伪造与驻留恢复',
        link: { view: 'disk', diskPath: 'C:\\' },
      },
      {
        id: 'hs-usn',
        label: '$UsnJrnl:$J',
        tag: 'Raw',
        hint: '文件创建/改名/删除流水',
        link: { view: 'disk', diskPath: 'C:\\$Extend' },
      },
      {
        id: 'hs-recycle',
        label: '回收站 $I / $R',
        tag: 'Disk',
        hint: '原路径与精确删除时间',
        link: { view: 'disk', diskPath: 'C:\\$Recycle.Bin' },
      },
      {
        id: 'hs-vsc',
        label: '卷影副本 VSC',
        tag: 'VSS',
        hint: '历史时间点快照回溯',
        link: { view: 'disk', diskPath: 'C:\\System Volume Information' },
      },
      {
        id: 'hs-motw',
        label: ':Zone.Identifier (MOTW)',
        tag: 'ADS',
        hint: '下载文件 Referrer/HostUrl',
        link: { view: 'disk', diskPath: 'C:\\Users\\%user%\\Downloads' },
      },
      {
        id: 'hs-hives',
        label: '离线 Registry Hives',
        tag: 'Raw',
        hint: 'System32\\config + .LOG1/.LOG2',
        link: { view: 'disk', diskPath: 'C:\\Windows\\System32\\config' },
      },
      {
        id: 'hs-efi',
        label: 'EFI / BCD 启动分区',
        tag: 'Boot',
        hint: 'Bootkit 与 TestSigning 排查',
        link: { view: 'disk', diskPath: '\\EFI\\Microsoft\\Boot' },
      },
      {
        id: 'hs-lastaccess',
        label: 'LastAccess 与长路径',
        tag: '对照',
        hint: 'NTFS 时间戳更新边界说明',
        link: { view: 'registry', regMode: 'articles', articleId: 'last-access-and-paths' },
      },
    ],
  },
  {
    id: 'activity',
    title: '用户活动与文件访问 (7)',
    shortTitle: '活动',
    items: [
      {
        id: 'hs-lnk',
        label: 'LNK & JumpLists',
        tag: 'Disk',
        hint: '打开路径 + 主机名/MAC 追踪',
        link: { view: 'disk', diskPath: 'C:\\Users\\%user%\\AppData\\Roaming\\Microsoft\\Windows\\Recent' },
      },
      {
        id: 'hs-shellbags',
        label: 'ShellBags (BagMRU)',
        tag: 'Reg',
        hint: '已删目录/U盘/网络共享浏览铁证',
        link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\Shell\\BagMRU' },
      },
      {
        id: 'hs-recentdocs',
        label: 'RecentDocs / ComDlg32',
        tag: 'Reg',
        hint: '最近打开与上传文件选择框 MRU',
        link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\RecentDocs' },
      },
      {
        id: 'hs-wordwheel',
        label: 'WordWheelQuery 搜索词',
        tag: 'Reg',
        hint: '资源管理器搜索历史关键词',
        link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\WordWheelQuery' },
      },
      {
        id: 'hs-timeline',
        label: 'Windows Timeline',
        tag: 'SQLite',
        hint: 'ActivitiesCache.db 焦点时长',
        link: { view: 'databases', query: 'ActivitiesCache' },
      },
      {
        id: 'hs-win11',
        label: 'Win11 Notepad / Recall',
        tag: 'Win11',
        hint: '未保存草稿 TabState & OCR 库',
        link: { view: 'disk', diskPath: 'C:\\Users\\%user%\\AppData\\Local\\Packages' },
      },
      {
        id: 'hs-browsers',
        label: '浏览器 SQLite & 缓存',
        tag: 'SQLite',
        hint: 'Chrome / Edge / Firefox 历史下载',
        link: { view: 'databases', query: 'Chromium' },
      },
    ],
  },
  {
    id: 'lateral',
    title: '登录、横向与外设 (7)',
    shortTitle: '横向/USB',
    items: [
      {
        id: 'hs-evtx-sec',
        label: 'Security EVTX (4624/4688)',
        tag: 'EVTX',
        hint: '登录、提权、命令行与 1102 清日志',
        link: { view: 'evtx', channel: 'Security' },
      },
      {
        id: 'hs-rdp-evtx',
        label: 'RDP 入站/出站 EVTX',
        tag: 'EVTX',
        hint: 'RCM 1149 + LSM 21-25 + RDPClient',
        link: { view: 'evtx', channel: 'Microsoft-Windows-TerminalServices-LocalSessionManager/Operational' },
      },
      {
        id: 'hs-rdp-cache',
        label: 'RDP 位图缓存 (.bmc)',
        tag: 'Disk',
        hint: '拼图还原跳板机远程操作画面',
        link: { view: 'disk', diskPath: 'C:\\Users\\%user%\\AppData\\Local\\Microsoft\\Terminal Server Client\\Cache' },
      },
      {
        id: 'hs-ps',
        label: 'PowerShell 历史 & 4104',
        tag: 'EVTX',
        hint: 'PSReadLine 明文命令 + 脚本块日志',
        link: { view: 'evtx', channel: 'Microsoft-Windows-PowerShell/Operational' },
      },
      {
        id: 'hs-sysmon',
        label: 'Sysmon 全景监控',
        tag: 'EVTX',
        hint: '进程/外联/注入/文件/DNS 29 类事件',
        link: { view: 'evtx', channel: 'Microsoft-Windows-Sysmon/Operational' },
      },
      {
        id: 'hs-usb',
        label: 'USBSTOR + setupapi',
        tag: 'Reg',
        hint: 'U 盘序列号、首次接入与盘符映射',
        link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Enum\\USBSTOR' },
      },
      {
        id: 'hs-dpapi',
        label: 'DPAPI 主密钥 & SUM',
        tag: 'Creds',
        hint: '离线凭据解密与服务器 UAL 库',
        link: { view: 'disk', diskPath: 'C:\\Users\\%user%\\AppData\\Roaming\\Microsoft\\Protect' },
      },
    ],
  },
  {
    id: 'av-rmm',
    title: '杀软、远控与专项 (4)',
    shortTitle: 'AV/远控',
    items: [
      {
        id: 'hs-defender',
        label: 'Windows Defender',
        tag: 'AV',
        hint: '隔离区 / MPLog / mpenginedb.db',
        link: { view: 'disk', diskPath: 'C:\\ProgramData\\Microsoft\\Windows Defender' },
      },
      {
        id: 'hs-rmm',
        label: 'RMM 合法远控 (66+)',
        tag: 'Apps',
        hint: 'AnyDesk / TeamViewer / ScreenConnect',
        link: { view: 'disk', diskPath: 'C:\\ProgramData\\AnyDesk' },
      },
      {
        id: 'hs-ad',
        label: '域控 NTDS.dit / SYSVOL',
        tag: 'AD',
        hint: '活动目录凭据库与策略脚本',
        link: { view: 'disk', diskPath: 'C:\\Windows\\NTDS' },
      },
      {
        id: 'hs-memory-wsl',
        label: '内存转储 & WSL2',
        tag: 'Mem',
        hint: 'hiberfil / pagefile / ext4.vhdx',
        link: { view: 'disk', diskPath: 'C:\\Windows\\Minidump' },
      },
    ],
  },
]

export const ALL_HOTSPOTS: HotspotItem[] = FORENSIC_HOTSPOT_GROUPS.flatMap((g) => g.items)
