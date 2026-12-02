import type { CrossLink } from './types'

export interface PlaybookStep {
  step: string
  what: string
  artifacts: CrossLink[]
  pitfall: string
}

export interface InvestigationPlaybook {
  id: string
  code: string
  title: string
  goal: string
  mitre: string
  steps: PlaybookStep[]
}

export const INVESTIGATION_PLAYBOOKS: InvestigationPlaybook[] = [
  {
    id: 'pb-execution',
    code: 'PB-01',
    title: '程序执行溯源（Evidence of Execution）',
    goal: '确认某恶意程序或黑客工具是否在主机上真正执行过、执行了多少次、由哪个账号运行、文件哈希与命令行参数是什么。',
    mitre: 'TA0002 Execution',
    steps: [
      {
        step: '1. 查实时/精确执行时间与次数',
        what: '先看 Prefetch（最近 8 次运行时间+加载文件）与 Win11 PCA（实时落盘），若为 Windows Server 则改以 BAM/DAM + SRUM + 事件日志为主。',
        artifacts: [
          { label: 'Prefetch (.pf)', view: 'disk', diskPath: 'C:\\Windows\\Prefetch' },
          { label: 'Win11 PCA', view: 'disk', diskPath: 'C:\\Windows\\AppCompat\\pca' },
          { label: 'BAM/DAM (精校树)', view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\bam\\State\\UserSettings' },
        ],
        pitfall: 'Windows Server 默认关闭 Prefetch；仅凭单一条目缺席不能证明未执行。',
      },
      {
        step: '2. 补齐文件哈希（SHA-1）与存在历史',
        what: '解析 Amcache.hve（及 Win11 26H1+ Inventory*.db）提取已删样本 SHA-1；用 AppCompatCache (ShimCache) 核对文件存在顺序与修改时间。',
        artifacts: [
          { label: 'Amcache / Inventory*.db', view: 'disk', diskPath: 'C:\\Windows\\AppCompat\\Programs' },
          { label: 'ShimCache (精校树)', view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\AppCompatCache' },
          { label: '对照：执行痕迹不在一个键里', view: 'registry', regMode: 'articles', articleId: 'execution-traces' },
        ],
        pitfall: 'Amcache 与 ShimCache 仅能证明文件存在/被兼容性扫描，需与 Prefetch / BAM / 4688 交叉确权。',
      },
      {
        step: '3. 关联执行账号、命令行与外联流量',
        what: '用 UserAssist（GUI 交互）、Security 4688 / Sysmon 1（完整命令行与父进程）、PowerShell 4104 / PSReadLine 及 SRUM 闭环归因。',
        artifacts: [
          { label: 'UserAssist (精校树)', view: 'registry', regMode: 'curated', regPath: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\UserAssist' },
          { label: 'Security 4688 / Sysmon 1', view: 'evtx', channel: 'Security' },
          { label: 'SRUDB.dat 进程流量', view: 'disk', diskPath: 'C:\\Windows\\System32\\sru' },
        ],
        pitfall: '命令行启动不写 UserAssist，无文件脚本不写 Prefetch，务必多源印证。',
      },
    ],
  },
  {
    id: 'pb-timestomp',
    code: 'PB-02',
    title: '文件落地、删除与时间伪造（Timestomping）检测',
    goal: '还原攻击者投放载荷、修改时间戳掩盖痕迹、批量加密或事后删文件的完整时间线。',
    mitre: 'TA0005 Defense Evasion · T1070.006',
    steps: [
      {
        step: '1. 全卷 $MFT 扫描 SI vs FN 时间异常',
        what: 'MFTECmd 解析 $MFT，筛选 SI<FN=True、SI 纳秒位全 0、以及 $MFT EntryNumber 与周围同时期文件创建时间明显倒挂的异常条目。',
        artifacts: [
          { label: '$MFT 主文件表', view: 'disk', diskPath: 'C:\\' },
          { label: '$Secure:$SDS 属主 SID', view: 'disk', diskPath: 'C:\\' },
          { label: '对照：LastAccess 与长路径', view: 'registry', regMode: 'articles', articleId: 'last-access-and-paths' },
        ],
        pitfall: '文件从其他卷复制到本卷时也可能出现 SI.Modified < SI.Created（正常现象），只有 SI.Created < FN.Created 才是强 Timestomping 信号。',
      },
      {
        step: '2. 还原删除与改名流水',
        what: '联立 $UsnJrnl:$J（-m $MFT）与 $LogFile 追踪 Create → Write → Rename → Delete 完整链条，并用 $I30 Slack 与 $Recycle.Bin $I 恢复已删文件名。',
        artifacts: [
          { label: '$UsnJrnl:$J', view: 'disk', diskPath: 'C:\\$Extend' },
          { label: '$I30 目录索引 Slack', view: 'disk', diskPath: 'C:\\' },
          { label: '回收站 $I/$R', view: 'disk', diskPath: 'C:\\$Recycle.Bin' },
          { label: ':Zone.Identifier (MOTW)', view: 'disk', diskPath: 'C:\\Users\\%user%\\Downloads' },
        ],
        pitfall: '不要忘记检查 :Zone.Identifier (MOTW) 追溯初始下载直链与 ReferrerUrl。',
      },
    ],
  },
  {
    id: 'pb-persistence',
    code: 'PB-03',
    title: '持久化驻留全面排查（Persistence & ASEPs）',
    goal: '系统性清点磁盘、注册表、计划任务、WMI、服务与启动引导层的全部隐蔽后门。',
    mitre: 'TA0003 Persistence',
    steps: [
      {
        step: '1. 注册表核心自启动与劫持核查',
        what: '先用 rla/RECmd --nl false 重放脏 Hive 事务日志，重点核查 Run / RunOnce / Services / IFEO / Winlogon / AppInit / LSA / COM，再跑全量 RegistryASEPs.reb（492 键）。',
        artifacts: [
          { label: 'HKCU\\Run', view: 'registry', regMode: 'curated', regPath: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' },
          { label: 'RunOnce', view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\RunOnce' },
          { label: 'Services 服务', view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services' },
          { label: 'IFEO 映像劫持', view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Image File Execution Options' },
          { label: '对照：Run 和 RunOnce', view: 'registry', regMode: 'articles', articleId: 'run-vs-runonce' },
        ],
        pitfall: '不要漏掉 HKEY_USERS\\.DEFAULT（DEFAULT Hive）和 WOW6432Node 32 位视图！',
      },
      {
        step: '2. 计划任务、WMI、BITS 与引导层',
        what: '交叉比对 System32\\Tasks XML 与注册表 TaskCache（识别幽灵计划任务），解析 WMI OBJECTS.DATA 永久订阅、BITS qmgr.db、SDB 恶意 Shim 与 EFI BCD。',
        artifacts: [
          { label: 'ScheduledTasks XML', view: 'disk', diskPath: 'C:\\Windows\\System32\\Tasks' },
          { label: 'TaskCache (精校树)', view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Schedule\\TaskCache' },
          { label: '对照：TaskCache 只是索引', view: 'registry', regMode: 'articles', articleId: 'taskcache-vs-xml' },
          { label: 'WMI OBJECTS.DATA', view: 'disk', diskPath: 'C:\\Windows\\System32\\wbem' },
          { label: 'BITS qmgr.db', view: 'disk', diskPath: 'C:\\ProgramData\\Microsoft\\Network\\Downloader' },
        ],
        pitfall: '同时核查 EFI/BCD 是否开启 TestSigning 或加载未签名内核驱动。',
      },
    ],
  },
  {
    id: 'pb-rdp-lateral',
    code: 'PB-04',
    title: 'RDP 完整链路与内网横向移动溯源',
    goal: '串联被控端与跳板机双侧日志、位图缓存与 SUM 数据库，重构攻击者内网漫游路径。',
    mitre: 'TA0008 Lateral Movement · T1021',
    steps: [
      {
        step: '1. 被控端 RDP 入站 4 日志闭环',
        what: '按时间线串联：RdpCoreTS 131（TCP 接入）→ RCM 1149（NLA 认证与源 IP）→ Security 4624 Type 10/7（认证成功）→ LSM 21/22/24/25（桌面会话登录/断开/重连）。',
        artifacts: [
          { label: 'TerminalServices-LSM (21-25)', view: 'evtx', channel: 'Microsoft-Windows-TerminalServices-LocalSessionManager/Operational' },
          { label: 'TerminalServices-RCM (1149)', view: 'evtx', channel: 'Microsoft-Windows-TerminalServices-RemoteConnectionManager/Operational' },
          { label: 'RdpCoreTS (131/140)', view: 'evtx', channel: 'Microsoft-Windows-RemoteDesktopServices-RdpCoreTS/Operational' },
          { label: 'Security (4624/4625/4648)', view: 'evtx', channel: 'Security' },
        ],
        pitfall: 'RCM 1149 仅说明通过网络层预认证，并不保证最终登录成功；必须以 Security 4624 + LSM 21 确认真正进入桌面。',
      },
      {
        step: '2. 跳板机 RDP 出站 + 画面缓存 + SMB/WinRM/SUM',
        what: '在疑似跳板机查 RDPClient 1024/1102、NTUSER Terminal Server Client 服务器列表、RDPCache 位图碎片，在服务器上解析 SUM (User Access Logging) 还原跨年 IP→账号访问记录。',
        artifacts: [
          { label: 'Terminal Server Client (精校树)', view: 'registry', regMode: 'curated', regPath: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Terminal Server Client\\Servers' },
          { label: '对照：远程桌面的两边', view: 'registry', regMode: 'articles', articleId: 'rdp-both-sides' },
          { label: 'RDP 位图缓存 (RDPCache)', view: 'disk', diskPath: 'C:\\Users\\%user%\\AppData\\Local\\Microsoft\\Terminal Server Client\\Cache' },
          { label: 'SUM / UAL 数据库', view: 'databases', query: 'SUM' },
        ],
        pitfall: 'Impacket smbexec/wmiexec/psexec 走 Security 4624 Type 3 + 5140/5145 + System 7045，不经过 RDP 通道。',
      },
    ],
  },
  {
    id: 'pb-usb',
    code: 'PB-05',
    title: 'USB / 外部存储设备 6 步完整溯源链',
    goal: '定位某 U 盘的型号序列号、首次/末次插入时间、分配盘符、使用账号以及从 U 盘打开或拷出的具体文件。',
    mitre: 'TA0010 Exfiltration · T1052.001',
    steps: [
      {
        step: '1. 识别设备型号与唯一序列号 (Serial)',
        what: '查 SYSTEM\\ControlSet001\\Enum\\USBSTOR 与 Enum\\USB（获取 VID/PID、设备序列号；注意序列号第 2 位为 & 表示无硬件序列号由 Windows 生成）。',
        artifacts: [
          { label: 'USBSTOR (精校树)', view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Enum\\USBSTOR' },
          { label: 'MountedDevices (精校树)', view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SYSTEM\\MountedDevices' },
        ],
        pitfall: 'U 盘序列号若含前缀 & 则跨主机不唯一，不能仅凭此认定同一物理设备。',
      },
      {
        step: '2. 确定首次接入精确时间与卷 GUID / 盘符',
        what: '查 C:\\Windows\\INF\\setupapi.dev.log（首次安装精确本地时间）、SYSTEM\\MountedDevices（匹配盘符与 Volume GUID）及 SOFTWARE\\Windows Portable Devices（卷标名）。',
        artifacts: [
          { label: 'setupapi.dev.log', view: 'disk', diskPath: 'C:\\Windows\\INF' },
          { label: 'MountPoints2 (精校树)', view: 'registry', regMode: 'curated', regPath: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\MountPoints2' },
        ],
        pitfall: 'setupapi.dev.log 记录的是本机当地时间而非 UTC，需结合 SYSTEM\\TimeZoneInformation 换算！',
      },
      {
        step: '3. 归因到具体用户账号与操作文件',
        what: '用 Volume GUID 匹配 NTUSER\\MountPoints2 锁定插入用户，再查 LNK（含卷序列号）、JumpList、ShellBags 与 Kernel-PnP / Partition EVTX 还原完整文件访问与拷出证据。',
        artifacts: [
          { label: 'LNK & JumpLists', view: 'disk', diskPath: 'C:\\Users\\%user%\\AppData\\Roaming\\Microsoft\\Windows\\Recent' },
          { label: 'ShellBags (精校树)', view: 'registry', regMode: 'curated', regPath: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\Shell\\BagMRU' },
          { label: 'Kernel-PnP EVTX', view: 'evtx', channel: 'Microsoft-Windows-Kernel-PnP/Configuration' },
        ],
        pitfall: 'U 盘本身是 FAT32/exFAT 时目标盘无 $MFT/$J，必须靠宿主机的 LNK / ShellBags / OpenSavePidlMRU 佐证拷出文件。',
      },
    ],
  },
  {
    id: 'pb-file-access',
    code: 'PB-06',
    title: '文件打开、浏览与涉密文档访问溯源',
    goal: '证明用户是否浏览过特定敏感目录（即便目录已删或位于网络共享/U 盘）、打开过哪些文档或搜索过什么关键词。',
    mitre: 'TA0009 Collection · T1005',
    steps: [
      {
        step: '1. 目录浏览铁证：ShellBags',
        what: '用 SBECmd 解析 UsrClass.dat 与 NTUSER.DAT 中的 BagMRU/Bags，还原用户通过资源管理器打开过的本地、网络共享、移动卷甚至 ZIP 压缩包内部目录树。',
        artifacts: [
          { label: 'ShellBags (精校树)', view: 'registry', regMode: 'curated', regPath: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\Shell\\BagMRU' },
          { label: 'WordWheelQuery (精校树)', view: 'registry', regMode: 'curated', regPath: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\WordWheelQuery' },
        ],
        pitfall: 'ShellBags 证明“浏览过文件夹”，不直接证明打开了文件夹里的某个具体文件。',
      },
      {
        step: '2. 具体文件交互：LNK / JumpLists / MRU / Timeline / Notepad',
        what: '组合检查 Recent LNK、JumpLists、RecentDocs、OpenSavePidlMRU、Office MRU、ActivitiesCache.db、ThumbCache 与 Win11 Notepad TabState。',
        artifacts: [
          { label: 'LNK & JumpLists', view: 'disk', diskPath: 'C:\\Users\\%user%\\AppData\\Roaming\\Microsoft\\Windows\\Recent' },
          { label: 'RecentDocs (精校树)', view: 'registry', regMode: 'curated', regPath: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\RecentDocs' },
          { label: 'OpenSavePidlMRU (精校树)', view: 'registry', regMode: 'curated', regPath: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\ComDlg32\\OpenSavePidlMRU' },
          { label: 'ActivitiesCache.db', view: 'databases', query: 'ActivitiesCache' },
        ],
        pitfall: 'OpenSavePidlMRU 同样会记录攻击者通过浏览器“上传文件选择框”选中的打包压缩文件！',
      },
    ],
  },
  {
    id: 'pb-exfil-rmm',
    code: 'PB-07',
    title: '数据外传（Exfiltration）、浏览器与 RMM 远控排查',
    goal: '定量识别异常外传流量，定位 Rclone/云盘/FTP/浏览器上传与合法 RMM 远控工具通道。',
    mitre: 'TA0010 Exfiltration · TA0011 C2',
    steps: [
      {
        step: '1. 定量筛查大流量进程（SRUM）',
        what: '使用 SrumECmd 导出 NetworkDataUsage，按 BytesSent 倒序排列，一眼锁定短时间外传数百 MB/GB 的进程（如 rclone.exe、7z/curl/chrome/AnyDesk/FileZilla）。',
        artifacts: [
          { label: 'SRUDB.dat', view: 'disk', diskPath: 'C:\\Windows\\System32\\sru' },
          { label: 'ESE SRUM 说明', view: 'databases', query: 'SRUM' },
        ],
        pitfall: '云盘同步客户端或系统更新也会产生大流量，需对比运行时间窗与非工作时间异常峰值。',
      },
      {
        step: '2. 核查 66+ 款 RMM 远控、云盘元数据与浏览器记录',
        what: '采集 RemoteAdmin（AnyDesk/ScreenConnect/TeamViewer/RustDesk/Splashtop 等）、CloudStorage_Metadata（OneDrive/Dropbox/GoogleDrive/Rclone）并用 SQLECmd --hunt 扫描全部浏览器与传输客户端 SQLite。',
        artifacts: [
          { label: 'SQLECmd 88 份 SQLite 映射', view: 'databases', query: 'Chromium' },
          { label: '浏览器 History / Downloads', view: 'disk', diskPath: 'C:\\Users\\%user%\\AppData\\Local\\Google\\Chrome\\User Data' },
          { label: 'Windows Defender 隔离与日志', view: 'disk', diskPath: 'C:\\ProgramData\\Microsoft\\Windows Defender' },
        ],
        pitfall: '不要漏掉 OpenSavePidlMRU（通过 Web 页面上传至 MEGA / WeTransfer / 网盘时会留存选中的压缩包路径）。',
      },
    ],
  },
  {
    id: 'pb-antiforensics',
    code: 'PB-08',
    title: '日志清理与反取证痕迹恢复',
    goal: '识别并反制攻击者清日志、删影卷、关 Defender、擦 USN 与篡改系统时间等反取证手段。',
    mitre: 'TA0005 Defense Evasion · T1070',
    steps: [
      {
        step: '1. 检测日志清除并执行残留 Chunk 恢复',
        what: '检查 Security 1102 / System 104 / Security 4616（改时间）/ Defender 5001 & 5007；立即用 EvtxECmd --rr 从 Chunk Slack 和被清空日志的残留 Chunk 中恢复被抹除的原始事件！',
        artifacts: [
          { label: 'Security 1102 / 4616', view: 'evtx', channel: 'Security' },
          { label: 'System 104 / 7036', view: 'evtx', channel: 'System' },
          { label: 'Defender 5001 / 5007', view: 'evtx', channel: 'Microsoft-Windows-Windows Defender/Operational' },
        ],
        pitfall: '切勿在原镜像上启动目标系统，否则新写入的日志会瞬间覆写掉 ClearedChunk 中的宝贵残留。',
      },
      {
        step: '2. 从卷影副本（VSC）、$MFT 驻留与注册表未分配 Cell 抢救历史',
        what: '使用 VSCMount 或 --vss 挂载历史快照对比清空前的日志与 Hive；利用 Registry 库 RecoverDeleted 恢复已删键，利用 MFTECmd 恢复 $MFT 驻留 $I 与 $I30 Slack。',
        artifacts: [
          { label: 'Volume Shadow Copies', view: 'disk', diskPath: 'C:\\System Volume Information' },
          { label: '$MFT / $I30 恢复', view: 'disk', diskPath: 'C:\\' },
          { label: 'Registry 脏 Hive 与删除恢复', view: 'disk', diskPath: 'C:\\Windows\\System32\\config' },
        ],
        pitfall: '若发现主机上所有 VSC 消失，立刻查 Prefetch/4688/PowerShell 中的 vssadmin / wmic / wbadmin 删影卷命令。',
      },
    ],
  },
]

export interface ExecCompareRow {
  artifact: string
  provesExecution: string
  hasHash: string
  hasRunCount: string
  hasUser: string
  flushTiming: string
  serverDefault: string
  parser: string
}

export const EXECUTION_COMPARE_MATRIX: ExecCompareRow[] = [
  { artifact: 'Prefetch (.pf)', provesExecution: '✅ 强证明', hasHash: '仅路径哈希', hasRunCount: '✅ 次数+最近8次', hasUser: '❌', flushTiming: '启动后 ~10s 落盘', serverDefault: '❌ 默认关闭', parser: 'PECmd' },
  { artifact: 'BAM / DAM (SYSTEM)', provesExecution: '✅ 强证明', hasHash: '❌', hasRunCount: '❌ 仅末次', hasUser: '✅ 精确 SID', flushTiming: '实时写入', serverDefault: '✅ Win10 1709+', parser: 'RECmd (Bam 插件)' },
  { artifact: 'Win11 PCA', provesExecution: '✅ 强证明 (GUI)', hasHash: '❌', hasRunCount: '❌ 仅末次', hasUser: '❌', flushTiming: '实时写入', serverDefault: '❌ 仅 Win11 22H2+', parser: '文本/CSV' },
  { artifact: 'UserAssist (NTUSER)', provesExecution: '✅ 强证明 (GUI)', hasHash: '❌', hasRunCount: '✅ 次数+焦点时长', hasUser: '✅ 单用户 Hive', flushTiming: '实时/注销', serverDefault: '✅ 仅 GUI 启动', parser: 'RECmd (UserAssist)' },
  { artifact: 'SRUM (SRUDB.dat)', provesExecution: '✅ 强证明', hasHash: '❌', hasRunCount: '✅ 按小时资源/流量', hasUser: '✅ 精确 SID', flushTiming: '每小时刷盘', serverDefault: '✅ 大多数启用', parser: 'SrumECmd' },
  { artifact: 'Amcache / Inventory*.db', provesExecution: '⚠️ 仅存在/扫描', hasHash: '✅ 完整 SHA-1', hasRunCount: '❌', hasUser: '❌', flushTiming: '安装/扫描/运行', serverDefault: '✅ 开启', parser: 'AmcacheParser' },
  { artifact: 'ShimCache (SYSTEM)', provesExecution: '⚠️ 仅存在顺序', hasHash: '❌', hasRunCount: '❌ (文件修改时间)', hasUser: '❌', flushTiming: '⚠️ 仅重启时刷盘', serverDefault: '✅ 开启', parser: 'AppCompatCacheParser' },
  { artifact: 'Security 4688 / Sysmon 1', provesExecution: '✅ 强证明+命令行', hasHash: 'Sysmon ✅ 多哈希', hasRunCount: '✅ 每次全记', hasUser: '✅ 精确账号+父进程', flushTiming: '实时写入', serverDefault: '需策略/装 Sysmon', parser: 'EvtxECmd' },
  { artifact: 'WER (Report.wer)', provesExecution: '✅ 崩溃时强证明', hasHash: '部分版本含', hasRunCount: '❌ 单次崩溃', hasUser: '✅ 用户路径', flushTiming: '进程崩溃瞬间', serverDefault: '✅ 开启', parser: '文本/bstrings' },
]

export interface PersistenceCompareRow {
  name: string
  location: string
  privilege: string
  trigger: string
  evasion: string
  link: CrossLink
}

export const PERSISTENCE_COMPARE_MATRIX: PersistenceCompareRow[] = [
  { name: 'HKCU\\Run', location: 'NTUSER.DAT\\Software\\...\\CurrentVersion\\Run', privilege: '普通用户', trigger: '该用户交互登录', evasion: '常见，配合 StartupApproved 判断是否禁用', link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' } },
  { name: 'HKLM\\Run (+ WOW6432)', location: 'SOFTWARE\\...\\CurrentVersion\\Run', privilege: '管理员', trigger: '任意用户登录', evasion: '易忽略 32 位 WOW6432Node 路径', link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run' } },
  { name: 'RunOnce (用户/系统)', location: 'CurrentVersion\\RunOnce', privilege: '用户 / 管理员', trigger: '下次登录执行一次后自删', evasion: '值名前缀 ! 延迟删除，前缀 * 安全模式仍执行', link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\RunOnce' } },
  { name: 'Windows Services', location: 'SYSTEM\\ControlSet001\\Services', privilege: '管理员 / SYSTEM', trigger: '开机(Start=2)/按需(3)', evasion: 'Svchost DLL ServiceDll 劫持，关注 System 7045', link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services' } },
  { name: 'Scheduled Tasks + TaskCache', location: 'System32\\Tasks\\* + SOFTWARE\\...\\TaskCache', privilege: '用户 / SYSTEM', trigger: '定时/登录/事件触发', evasion: '删除 TaskCache SD 值制造“幽灵计划任务”', link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Schedule\\TaskCache' } },
  { name: 'Startup 启动目录', location: 'AppData\\...\\Startup & ProgramData\\...\\Startup', privilege: '用户 / 管理员', trigger: '用户登录 Explorer 启动', evasion: '可被 User Shell Folders 重定向到隐藏目录', link: { view: 'disk', diskPath: 'C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\StartUp' } },
  { name: 'Winlogon Shell/Userinit', location: 'SOFTWARE\\...\\Windows NT\\CurrentVersion\\Winlogon', privilege: '管理员', trigger: '任意用户登录桌面', evasion: '在 explorer.exe / userinit.exe 后逗号追加木马', link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Winlogon' } },
  { name: 'IFEO / SilentProcessExit', location: 'SOFTWARE\\...\\Image File Execution Options', privilege: '管理员', trigger: '目标进程启动或退出时', evasion: 'Debugger 劫持 sethc/utilman 或无感回调 MonitorProcess', link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Image File Execution Options' } },
  { name: 'WMI 永久事件订阅', location: 'System32\\wbem\\Repository\\OBJECTS.DATA', privilege: '管理员 / SYSTEM', trigger: '系统启动/定时/自定义 WQL', evasion: '纯无文件驻留 CIM 库，核查 WMI-Activity 5861', link: { view: 'disk', diskPath: 'C:\\Windows\\System32\\wbem' } },
  { name: 'BITS 后台任务', location: 'ProgramData\\Microsoft\\Network\\Downloader\\qmgr.db', privilege: '用户 / SYSTEM', trigger: '任务完成或失败重试回调', evasion: 'SetNotifyCmdLine 隐蔽执行 + Bits-Client 59/60', link: { view: 'disk', diskPath: 'C:\\ProgramData\\Microsoft\\Network\\Downloader' } },
  { name: 'COM / CLSID 劫持', location: 'UsrClass.dat\\CLSID & SOFTWARE\\Classes\\CLSID', privilege: '普通用户即可劫持 HKCU', trigger: '合法程序加载 COM 对象', evasion: '优先读 HKCU 覆盖 HKLM，隐蔽性极高', link: { view: 'registry', regMode: 'hives', hive: 'UsrClass.dat', query: 'InprocServer32' } },
  { name: 'Application Shim (SDB)', location: 'Windows\\AppPatch\\Custom\\*.sdb + AppCompatFlags', privilege: '管理员', trigger: '指定合法程序启动时注入', evasion: 'sdbinst 安装自定义 Shim 注入 DLL', link: { view: 'disk', diskPath: 'C:\\Windows\\AppPatch' } },
  { name: 'DEFAULT Hive (.DEFAULT)', location: 'System32\\config\\DEFAULT', privilege: 'SYSTEM', trigger: 'SYSTEM 上下文 / 锁屏界面', evasion: '常规排查常漏扫 DEFAULT Hive', link: { view: 'registry', regMode: 'hives', hive: 'DEFAULT' } },
  { name: 'EFI / BCD 引导层', location: '\\EFI\\Microsoft\\Boot\\BCD & bootmgfw.efi', privilege: '管理员 / 物理', trigger: 'OS 内核加载前', evasion: '开启 TestSigning / Bootkit 劫持', link: { view: 'disk', diskPath: '\\EFI\\Microsoft\\Boot' } },
]

export interface RdpLinkRow {
  side: string
  stage: string
  source: string
  eventOrKey: string
  proves: string
  link: CrossLink
}

export const RDP_CORRELATION_MATRIX: RdpLinkRow[] = [
  { side: '被控端 (入站)', stage: '1. TCP 建连', source: 'RdpCoreTS/Operational', eventOrKey: 'EventID 131 / 140', proves: '记录发起连接的客户端 IP（即使认证失败也有）', link: { view: 'evtx', channel: 'Microsoft-Windows-RemoteDesktopServices-RdpCoreTS/Operational' } },
  { side: '被控端 (入站)', stage: '2. NLA 预认证', source: 'RemoteConnectionManager/Operational', eventOrKey: 'EventID 1149', proves: '记录用户名、域名与源 IP（注意：不等于最终登录成功）', link: { view: 'evtx', channel: 'Microsoft-Windows-TerminalServices-RemoteConnectionManager/Operational' } },
  { side: '被控端 (入站)', stage: '3. 账号认证', source: 'Security.evtx', eventOrKey: '4624 (Type 10/7) / 4625', proves: '确认认证成功/失败、LogonID、源 IP 与 NTLM/Kerberos', link: { view: 'evtx', channel: 'Security', query: '4624' } },
  { side: '被控端 (入站)', stage: '4. 桌面会话', source: 'LocalSessionManager/Operational', eventOrKey: 'EventID 21 / 22 / 23 / 24 / 25', proves: '铁证进入图形桌面（21 登录 / 24 断开 / 25 重连）', link: { view: 'evtx', channel: 'Microsoft-Windows-TerminalServices-LocalSessionManager/Operational' } },
  { side: '发起端 (出站)', stage: '5. 主动外连', source: 'RDPClient/Operational + NTUSER', eventOrKey: 'EventID 1024 / 1102 + Terminal Server Client', proves: '证明本机作为跳板机主动 RDP 连向哪些内网目标 IP', link: { view: 'registry', regMode: 'curated', regPath: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Terminal Server Client\\Servers' } },
  { side: '发起端 (出站)', stage: '6. 画面还原', source: 'RDPCache (.bmc / Cache*.bin)', eventOrKey: 'AppData\\Local\\...\\Terminal Server Client\\Cache', proves: 'BMC-Tools 可拼图还原远程桌面的窗口、命令行与敏感画面', link: { view: 'disk', diskPath: 'C:\\Users\\%user%\\AppData\\Local\\Microsoft\\Terminal Server Client\\Cache' } },
]
