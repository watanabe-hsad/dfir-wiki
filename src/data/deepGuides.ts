import type { DeepGuide, TargetEntry } from './types'

export const DEEP_GUIDES: DeepGuide[] = [
  {
    id: 'ntfs-mft',
    title: '$MFT · 主文件表 (Master File Table)',
    subtitle: 'NTFS 卷上一切文件与目录的“户口本”',
    domain: 'NTFS 文件系统',
    matchTargets: ['$MFT', '$MFTMirr'],
    matchKeywords: ['$mft', 'mft', 'timestomping', '主文件表', 'si', 'fn'],
    summary: 'NTFS 卷上每个文件与目录在 $MFT 中至少占用一条 1024 字节记录，完整记录文件名、父目录引用号、双份四时间戳（$SI 与 $FN）、安全描述符 ID、文件大小以及小文件（<~700 B）的驻留内容本体。',
    proves: [
      '文件/目录在卷上曾经或正在存在、完整路径及磁盘大小；',
      '通过对比 $STANDARD_INFORMATION (SI) 与 $FILE_NAME (FN) 的四时间戳，可精准识破 Timestomping（如 SI 创建时间早于 FN，或纳秒位为全 0）；',
      '可从驻留数据（Resident Data）直接还原小脚本、批处理、已清空回收站残留的 $I 记录（MFTECmd 2026.11 自动解码）。',
    ],
    cannotProve: [
      '$MFT 本身不记录“哪个用户/进程”执行或访问了该文件，也不记录历史上每一次修改的中间过程（需联动 $UsnJrnl:$J 与事件日志）；',
      '文件删除后记录标记为未分配，若后续新文件复用该 MFT Entry，旧记录会被覆盖。',
    ],
    timestampsAndAntiForensics: 'Windows 常规 API（如 SetFileTime / PowerShell）仅改 $SI 时间戳，只有内核或底层写盘能改 $FN；当 SI.Created < FN.Created（MFTECmd 标记 SI<FN=True）或 SI 纳秒归零时高度怀疑时间伪造。',
    collectionTip: '实时系统被内核独占锁定，必须走 Raw Disk Read（可使用 Velociraptor NTFS Accessor、RawCopy，或 KAPE 配合 AlwaysAddToQueue）。',
    parsers: [
      { tool: 'MFTECmd (.NET 10)', command: 'MFTECmd.exe -f "C:\\out\\$MFT" --csv "C:\\parsed" --ir', note: '大文件（>1GB）加 --lowmem 省 ~30% 内存；-d 可递归合并多份 $MFT' },
      { tool: 'RawCopy (实时绕锁提取)', command: 'RawCopy.exe /FileNamePath:C:\\$MFT /OutputPath:"C:\\out"' },
    ],
    correlateWith: [
      { label: '$UsnJrnl:$J 变更日志', view: 'disk', diskPath: 'C:\\$Extend' },
      { label: '$LogFile 事务日志', view: 'disk', diskPath: 'C:\\' },
      { label: '$I30 目录索引 Slack', view: 'disk', diskPath: 'C:\\' },
      { label: '回收站 $I 记录', view: 'disk', diskPath: 'C:\\$Recycle.Bin' },
    ],
    references: [
      { label: 'SANS Windows Forensics Poster', url: 'https://www.sans.org/posters/windows-forensic-analysis/' },
      { label: 'Eric Zimmerman MFTECmd', url: 'https://github.com/EricZimmerman/MFTECmd' },
    ],
  },
  {
    id: 'ntfs-usnjrnl',
    title: '$UsnJrnl:$J · NTFS 变更日志 (USN Journal)',
    subtitle: '记录文件创建、重命名、写入、删除的循环流水账',
    domain: 'NTFS 文件系统',
    matchTargets: ['$J'],
    matchKeywords: ['$j', 'usnjrnl', 'usn', '变更日志', '重命名', '删除'],
    summary: '位于 C:\\$Extend\\$UsnJrnl 的备用数据流 :$J，按时间顺序追加记录卷上文件/目录的创建、数据追加、重命名（旧名+新名）、安全属性变更与删除事件。',
    proves: [
      '即使攻击者在运行后彻底删除了工具与载荷，$J 中仍会保留 FileCreate → DataExtend → Close → FileDelete 完整生命周期与精确时间戳；',
      '通过 RenameOldName / RenameNewName 可追踪勒索软件批量加密改后缀（如 .locked）的全过程与起始时间；',
      '与 $MFT 联合（-m $MFT）可把 ParentEntryNumber 还原为完整目录路径。',
    ],
    cannotProve: [
      '$J 是稀疏循环文件（默认约 32 MB），高 IO 服务器可能仅保留数小时到几天；',
      '不记录操作者用户名或进程 PID（需同时间窗关联 Security 4663 / Sysmon 11 / Prefetch）。',
    ],
    timestampsAndAntiForensics: 'fsutil usn deletejournal /d C: 会清除 USN 日志（属于高危反取证行为，需检查 Prefetch/PowerShell/4688/Sysmon 是否执行过 fsutil）。对已提取的 VHDX 镜像二次分析时，该 ADS 流已落盘为独立文件 $J。',
    collectionTip: 'NTFS ADS 流，必须 Raw Disk Read 并将 SaveAsFileName 设为 $J（同时采集 $UsnJrnl:$Max）。',
    parsers: [
      { tool: 'MFTECmd', command: 'MFTECmd.exe -f "C:\\out\\$Extend\\$J" -m "C:\\out\\$MFT" --mno --csv "C:\\parsed"', note: '--mno 仅用 $MFT 还原路径而不重复输出 $MFT 的 CSV' },
    ],
    correlateWith: [
      { label: '$MFT 主文件表', view: 'disk', diskPath: 'C:\\' },
      { label: 'Sysmon Event 11 (文件创建)', view: 'evtx', channel: 'Microsoft-Windows-Sysmon/Operational' },
    ],
    references: [
      { label: 'Microsoft Change Journal Records', url: 'https://learn.microsoft.com/en-us/windows/win32/fileio/change-journal-records' },
    ],
  },
  {
    id: 'ntfs-logfile',
    title: '$LogFile · NTFS 事务日志',
    subtitle: '比 USN 更底层的近期元操作记录（64 MB 循环）',
    domain: 'NTFS 文件系统',
    matchTargets: ['$LogFile'],
    matchKeywords: ['$logfile', 'logfile', '事务日志'],
    summary: 'NTFS 为保证崩溃一致性维护的底层 Redo/Undo 事务日志（通常 64 MB），以极高粒度记录近期磁盘元数据修改。',
    proves: [
      '覆盖数小时内的细粒度文件创建、改名、属性与时间戳修改（即使 $UsnJrnl 被禁用或清除，短期内仍可能残留）；',
      '可用于复原攻击者执行时间伪造（Timestomping）之前的原始时间戳。',
    ],
    cannotProve: [
      '循环覆盖极快（繁忙机器仅数十分钟至数小时），无法追溯数天前的事件。',
    ],
    timestampsAndAntiForensics: '直接由 NTFS 驱动维护，攻击者极难在不破坏卷的前提下定点擦除。',
    collectionTip: '必须 Raw Disk Read；务必与 $MFT、$J 同时采集。',
    parsers: [
      { tool: 'MFTECmd', command: 'MFTECmd.exe -f "C:\\out\\$LogFile" --csv "C:\\parsed"' },
      { tool: 'NTFSLogTracker', command: 'NTFS_Log_Tracker_CMD.exe -l "$LogFile" -m "$MFT" -o "C:\\parsed"' },
    ],
    correlateWith: [
      { label: '$MFT 主文件表', view: 'disk', diskPath: 'C:\\' },
      { label: '$UsnJrnl:$J', view: 'disk', diskPath: 'C:\\$Extend' },
    ],
    references: [
      { label: 'KAPE FileSystem Target', url: 'https://github.com/EricZimmerman/KapeFiles/blob/master/Targets/Compound/FileSystem.tkape' },
    ],
  },
  {
    id: 'ntfs-sds',
    title: '$Secure:$SDS · NTFS 安全描述符流',
    subtitle: '全局去重的文件属主 (Owner SID) 与 ACL 权限表',
    domain: 'NTFS 文件系统',
    matchTargets: ['$SDS'],
    matchKeywords: ['$sds', '$secure', 'acl', 'owner', 'sid'],
    summary: '位于 C:\\$Secure 的 :$SDS 备用数据流，集中存放卷上所有唯一的安全描述符（Owner SID、Group SID、DACL、SACL），由 $MFT 中的 SecurityId 字段引用。',
    proves: [
      '通过 $MFT.SecurityId 关联 $SDS.Id，可确认任意落地恶意文件的实际创建者/属主 SID（判断是哪个失陷账号或 SYSTEM 写入）；',
      '发现被异常修改 DACL（如 icacls 授予 Everyone 权限或拒绝管理员读取）的隐藏文件。',
    ],
    cannotProve: [
      '若文件通过复制/备份工具写入且显式重写了属主，Owner SID 反映的是最终设置值。',
    ],
    timestampsAndAntiForensics: '常被忽略但极具归因价值：当日志被清空时，$MFT + $SDS 仍能直接指认写入 Webshell/载荷的用户 SID。',
    collectionTip: 'ADS 文件，必须 Raw Disk Read 并 SaveAsFileName: $Secure_$SDS。',
    parsers: [
      { tool: 'MFTECmd', command: 'MFTECmd.exe -f "C:\\out\\$Secure_$SDS" --csv "C:\\parsed"' },
    ],
    correlateWith: [
      { label: '$MFT 主文件表', view: 'disk', diskPath: 'C:\\' },
      { label: 'ProfileList (SID→用户名)', view: 'registry', hive: 'SOFTWARE', query: 'ProfileList' },
    ],
    references: [],
  },
  {
    id: 'ntfs-i30',
    title: '$I30 · 目录 B-Tree 索引与 Slack 恢复',
    subtitle: '文件已删且 MFT 记录被覆写后的“最后一道防线”',
    domain: 'NTFS 文件系统',
    matchTargets: ['NTFS_I30'],
    matchKeywords: ['$i30', 'i30', 'index_allocation', 'slack', '删除恢复'],
    summary: '每个非空 NTFS 目录的 $INDEX_ALLOCATION ($I30) 属性维护子文件名的 B-Tree 索引；删除文件时树节点重组会在 4096 字节索引块的末尾 Slack 空间残留旧条目。',
    proves: [
      '即使文件被删除且其 $MFT 记录已被新文件重用，父目录的 $I30 Slack 中仍可能保留已删文件的文件名、物理/逻辑大小与 $FN 四时间戳。',
    ],
    cannotProve: [
      '$I30 不存储文件内容本体，也不包含 $SI 时间戳；若目录发生大量文件增删导致 B-Tree 重排，Slack 会被覆盖。',
    ],
    timestampsAndAntiForensics: '专门针对攻击者“用完即删 + 覆盖 MFT”场景，重点提取 C:\\Windows\\Temp、C:\\Users\\Public、Downloads、ProgramData 等高危落地目录的 $I30。',
    collectionTip: '不是普通文件路径，需在镜像上使用原始 NTFS 解析器提取指定目录的 $I30 属性（如 Velociraptor / SleuthKit icat / FTK Imager 导出）。',
    parsers: [
      { tool: 'MFTECmd', command: 'MFTECmd.exe -f "Temp_$I30" -m "$MFT" --csv "C:\\parsed"', note: '2026.11 新增 ParentPath 列与 --json 支持' },
    ],
    correlateWith: [
      { label: '$MFT 主文件表', view: 'disk', diskPath: 'C:\\' },
      { label: '$UsnJrnl:$J', view: 'disk', diskPath: 'C:\\$Extend' },
    ],
    references: [],
  },
  {
    id: 'ntfs-motw',
    title: ':Zone.Identifier · Mark of the Web (MOTW)',
    subtitle: '浏览器/邮件/IM 下载文件的来源 URL 铁证',
    domain: 'NTFS 文件系统',
    matchTargets: ['MOTW_ZoneIdentifier'],
    matchKeywords: ['zone.identifier', 'motw', 'mark of the web', 'referrerurl', 'hosturl', '下载来源'],
    summary: 'Windows 浏览器（Chrome/Edge/Firefox）、Outlook、Teams 等在下载互联网文件时，自动为该文件附加名为 :Zone.Identifier 的 NTFS 备用数据流（ADS）。',
    proves: [
      'ZoneId=3 证明文件来源于 Internet 区域（4=受限站点，1=内网）；',
      'Chromium/Firefox 现代版本会直接写入 ReferrerUrl（钓鱼页面/网盘来源页）与 HostUrl（真实下载直链），是初始入侵（Initial Access）溯源第一手证据。',
    ],
    cannotProve: [
      '若文件经由 FAT32/exFAT U 盘中转、由不写 MOTW 的工具（如 curl.exe / 7z 解压未传播 MOTW / 命令行工具）下载，或被攻击者用 Unblock-File 删除流，则可能缺失。',
    ],
    timestampsAndAntiForensics: '传统 ZIP 压缩包不保存 NTFS ADS！采集下载文件时应保留原始 NTFS 容器（VHDX 镜像或直接解析 $MFT 驻留流），避免裸压 Zip 导致 :Zone.Identifier 丢失。',
    collectionTip: '在挂载镜像或 VHDX 上使用 dir /r 或 MFTECmd 解析 $MFT（自动标记 HasAds=True 与 ADS 名称）及 Get-Content -Stream Zone.Identifier。',
    parsers: [
      { tool: 'PowerShell', command: 'Get-ChildItem -Recurse C:\\Users\\*\\Downloads | ForEach-Object { Get-Content $_.FullName -Stream Zone.Identifier -ErrorAction SilentlyContinue }' },
      { tool: 'MFTECmd', command: 'MFTECmd.exe -f "$MFT" --csv "C:\\parsed" --ir', note: '驻留的 Zone.Identifier 文本可直接出现在 ResidentDataASCII 列' },
    ],
    correlateWith: [
      { label: '浏览器下载历史 (Chrome/Edge)', view: 'databases', query: 'Downloads' },
      { label: 'Attachment Manager 策略', view: 'registry', hive: 'NTUSER.DAT', query: 'Attachments' },
    ],
    references: [],
  },
  {
    id: 'recycle-bin',
    title: '$Recycle.Bin · Windows 回收站 ($I / $R / INFO2)',
    subtitle: '用户交互删除文件的原路径与精确删除时间',
    domain: 'NTFS 文件系统',
    matchTargets: ['RecycleBin_InfoFiles', 'RecycleBin_DataFiles'],
    matchKeywords: ['recycle', '$i', '$r', 'info2', '回收站', 'rbcmd'],
    summary: 'Vista+ 通过资源管理器删除文件时，在 C:\\$Recycle.Bin\\<用户SID>\\ 下生成成对的 $Ixxxxxx（元数据：原完整路径、原大小、精确删除 UTC 时间）与 $Rxxxxxx（原文件本体）。',
    proves: [
      '精准证明“哪个 SID 用户”在“什么时间（精确到毫秒）”通过 Shell 删除了“原路径为何处”的文件；',
      '若尚未清空，可直接从同名 $R 文件完整恢复原始载荷或被删文档。',
    ],
    cannotProve: [
      'Shift+Delete、cmd del、PowerShell Remove-Item 或远程 SMB 删除绕过回收站，不会产生 $I/$R（需查 $UsnJrnl:$J 与 $MFT）。',
    ],
    timestampsAndAntiForensics: '即使回收站已被清空，$I 文件通常小于 600 字节常驻 $MFT 内部——MFTECmd 2026.11 会自动在 ResidentDataDecoded 列直接解码已删 $I 记录的原路径与删除时间！',
    collectionTip: '常规 Triage 默认只采 $I（RecycleBin_InfoFiles，体积极小），如需取回原文件再单采 RecycleBin_DataFiles。',
    parsers: [
      { tool: 'RBCmd', command: 'RBCmd.exe -d "C:\\out\\$Recycle.Bin" --csv "C:\\parsed"' },
    ],
    correlateWith: [
      { label: '$MFT (驻留 $I 恢复)', view: 'disk', diskPath: 'C:\\' },
      { label: 'ProfileList (SID 映射)', view: 'registry', hive: 'SOFTWARE', query: 'ProfileList' },
    ],
    references: [],
  },
  {
    id: 'vsc-store',
    title: 'Volume Shadow Copies (VSC) · 卷影副本快照',
    subtitle: '回到攻击者清理痕迹之前的时间机器',
    domain: 'NTFS 文件系统',
    matchTargets: ['VSC_RawStore', 'XPRestorePoints'],
    matchKeywords: ['vss', 'vsc', 'shadow', '卷影副本', 'vscmount', 'vssadmin'],
    summary: 'Windows 卷影复制服务在 C:\\System Volume Information 下维护的历史卷块级快照，保留过去多个时间点的注册表 Hive、事件日志、Prefetch 与已删恶意软件本体。',
    proves: [
      '对比不同 VSC 快照可发现被清空前的 Security.evtx、被移除前的恶意服务注册表项、被勒索加密前的原始文档或被自删的木马本体。',
    ],
    cannotProve: [
      '勒索软件常在加密前执行 vssadmin delete shadows /all /quiet 或 wmic shadowcopy delete 清空 VSC（若全无 VSC，应立即排查对应命令行痕迹）。',
    ],
    timestampsAndAntiForensics: '挂载 E01 镜像时必须用 Arsenal Image Mounter (AIM) 暴露为物理磁盘，才能识别 VSC；FTK Imager 无法暴露 VSC。',
    collectionTip: '使用 VSCMount.exe 可将本卷所有影卷以 UTC 时间戳符号链接一次性挂载；若使用 KAPE，可通过 --vss --tdd 自动跨影卷采集并按 SHA-1 去重。',
    parsers: [
      { tool: 'VSCMount (开源挂载)', command: 'VSCMount.exe --dl C --mp C:\\VssRoot', note: '将卷上全部 VSC 以 UTC 时间戳目录符号链接挂载到 C:\\VssRoot_C' },
      { tool: 'Velociraptor (VSS 分析)', command: "velociraptor.exe artifacts collect Windows.KapeFiles.Targets --args 'KapeTriage=Y' --args 'VSSAnalysis=Y' --output vss_out.zip" },
    ],
    correlateWith: [
      { label: 'EVTX 4688 (vssadmin 执行)', view: 'evtx', channel: 'Security' },
      { label: 'Prefetch (VSSADMIN.EXE-*.pf)', view: 'disk', diskPath: 'C:\\Windows\\Prefetch' },
    ],
    references: [],
  },
  {
    id: 'prefetch',
    title: 'Windows Prefetch (.pf) · 预读取执行证据',
    subtitle: '程序执行的黄金证据：精确最近 8 次运行时间 + 次数 + 加载文件',
    domain: '程序执行证据',
    matchTargets: ['Prefetch'],
    matchKeywords: ['prefetch', '.pf', 'pecmd', '执行', '运行次数'],
    summary: 'Windows SysMain 服务为加速程序启动在 C:\\Windows\\Prefetch\\ 生成 <程序名>-<路径哈希>.pf（Win10/11 采用 MAM/LZXPRESS 压缩，最多保留 1024 个文件）。',
    proves: [
      '强证明程序确实被执行过（不是仅仅存在于磁盘）；',
      '精确记录运行总次数（RunCount）、首次执行时间（.pf 创建时间约延迟 10 秒）以及最近 8 次执行时间戳（Win8+）；',
      '内嵌该程序启动前 10 秒内加载的 DLL 与打开的文件路径及卷序列号（常直接暴露 cmd/powershell/rar/7z/mimikatz 操纵过的敏感文件！）。',
    ],
    cannotProve: [
      'Windows Server 默认禁用 Prefetch（注册表 EnablePrefetcher=0）；',
      '不记录命令行参数，也不直接记录执行用户（需与 Security 4688 / UserAssist / BAM / 事件日志关联）；',
      '同名程序从不同目录运行会产生不同 8 位路径哈希，但同一目录覆盖同名 exe 会复用 .pf。',
    ],
    timestampsAndAntiForensics: '检查注册表 SYSTEM\\ControlSet001\\Control\\Session Manager\\Memory Management\\PrefetchParameters\\EnablePrefetcher 确认是否开启（3=全开）。攻击者删除 .pf 会留在 $UsnJrnl:$J。',
    collectionTip: '常规可读（部分场景支持 --vss 回溯被删 .pf）。',
    parsers: [
      { tool: 'PECmd', command: 'PECmd.exe -d "C:\\out\\Windows\\Prefetch" --csv "C:\\parsed" --mp', note: '生成主汇总 CSV + *_Timeline.csv（含全部 8 次运行时间展开）' },
    ],
    correlateWith: [
      { label: 'Amcache (文件 SHA-1)', view: 'disk', diskPath: 'C:\\Windows\\AppCompat\\Programs' },
      { label: 'ShimCache (AppCompatCache)', view: 'registry', hive: 'SYSTEM', query: 'AppCompatCache' },
      { label: 'BAM/DAM (按用户 SID 执行)', view: 'registry', hive: 'SYSTEM', query: 'bam' },
      { label: 'Security 4688 (命令行)', view: 'evtx', channel: 'Security' },
    ],
    references: [
      { label: 'Eric Zimmerman PECmd', url: 'https://github.com/EricZimmerman/PECmd' },
    ],
  },
  {
    id: 'amcache',
    title: 'Amcache.hve & Win11 26H1+ Inventory*.db',
    subtitle: '可执行文件 SHA-1、PE 元数据、安装软件与驱动资产库',
    domain: '程序执行证据',
    matchTargets: ['Amcache'],
    matchKeywords: ['amcache', 'inventory', 'sha1', '26h1', '26h2', 'amcacheparser'],
    summary: '位于 C:\\Windows\\AppCompat\\Programs\\Amcache.hve 的专用注册表 Hive（Win11 26H1/26H2 起其 Root 键已迁移为同目录 Inventory*.db SQLite 数据库群），记录系统中出现过的应用、未关联 PE 文件、驱动与设备信息。',
    proves: [
      '记录可执行文件/DLL/驱动的完整路径、SHA-1 哈希（可直接送 VirusTotal / 威胁情报碰撞）、文件大小、编译时间戳、厂商与签名状态；',
      '即使攻击者在事后删除了恶意 exe，Amcache 仍可能留存其原始 SHA-1 与路径。',
    ],
    cannotProve: [
      '极关键边界：Amcache 是“程序存在/兼容性收集证据”而非严格意义上的“执行铁证”！系统定时任务（Microsoft Compatibility Appraiser）扫描磁盘也会写入未运行过的文件，必须与 Prefetch / BAM / SRUM / 4688 交叉验证。',
    ],
    timestampsAndAntiForensics: 'Hive 键的 LastWrite 时间代表条目写入/更新时间，不等于文件执行时间；务必连同 Amcache.hve.LOG1/LOG2 一起采集并在解析时重放事务日志。',
    collectionTip: '含 .LOG1/.LOG2 与 *.db（Win11 26H1+ Inventory*.db），在线系统受锁需 Raw Disk Read。',
    parsers: [
      { tool: 'AmcacheParser (.NET 10)', command: 'AmcacheParser.exe -f "C:\\out\\Windows\\AppCompat\\Programs\\Amcache.hve" --csv "C:\\parsed" -i', note: '2026.10+ 同时支持解析 Win11 26H1/26H2 的 Inventory*.db 目录' },
    ],
    correlateWith: [
      { label: 'Amcache 注册表键列表', view: 'registry', hive: 'Amcache.hve' },
      { label: 'Prefetch (.pf)', view: 'disk', diskPath: 'C:\\Windows\\Prefetch' },
      { label: 'ShimCache (SYSTEM)', view: 'registry', hive: 'SYSTEM', query: 'AppCompatCache' },
    ],
    references: [
      { label: 'AmcacheParser (含 Win11 26H1 SQLite 支持)', url: 'https://github.com/EricZimmerman/AmcacheParser' },
    ],
  },
  {
    id: 'pca',
    title: 'AppCompat PCA · Win11 程序兼容性助手日志',
    subtitle: 'Win11 22H2+ 实时落盘的明文 GUI 程序执行记录',
    domain: '程序执行证据',
    matchTargets: ['AppCompatPCA'],
    matchKeywords: ['pca', 'pcaapplaunchdic', 'pcageneraldb', 'win11'],
    summary: 'Windows 11 22H2 引入的 C:\\Windows\\AppCompat\\pca\\PcaAppLaunchDic.txt 与 PcaGeneralDb0/1.txt，纯文本记录程序路径与运行时间戳。',
    proves: [
      'PcaAppLaunchDic.txt 以 "FILE PATH|TIMESTAMP" 格式实时写入最近执行时间（无需等待关机刷盘，优于 ShimCache）；',
      'PcaGeneralDb0/1.txt 额外记录运行时的产品名、版本、描述与退出码。',
    ],
    cannotProve: [
      '仅存在于 Windows 11 22H2+，且主要覆盖交互式/GUI 启动的可执行文件，不覆盖纯无窗口后台服务或无文件脚本。',
    ],
    timestampsAndAntiForensics: '实机验证显示程序启动即实时更新，即使系统异常断电或未关机也不会丢失。',
    collectionTip: '普通文本文件，直接采集整个 C:\\Windows\\AppCompat\\pca 目录。',
    parsers: [
      { tool: 'Timeline Explorer / 文本工具', command: 'type "C:\\out\\Windows\\AppCompat\\pca\\PcaAppLaunchDic.txt"' },
    ],
    correlateWith: [
      { label: 'Prefetch (.pf)', view: 'disk', diskPath: 'C:\\Windows\\Prefetch' },
      { label: 'BAM/DAM (SYSTEM)', view: 'registry', hive: 'SYSTEM', query: 'bam' },
    ],
    references: [
      { label: 'AboutDFIR: Win11 PCA Artifact', url: 'https://aboutdfir.com/new-windows-11-pro-22h2-evidence-of-execution-artifact/' },
    ],
  },
  {
    id: 'srum',
    title: 'SRUM (SRUDB.dat) · 系统资源使用监控库',
    subtitle: '定量证明“哪个进程、哪个用户外传了多少 MB 流量”的取证神器',
    domain: '程序执行与网络流量',
    matchTargets: ['SRUM'],
    matchKeywords: ['srum', 'srudb', 'srumecmd', '外传', '流量', 'bytes'],
    summary: '位于 C:\\Windows\\System32\\sru\\SRUDB.dat 的 Windows ESE 数据库，由 DPS 服务每小时将进程资源使用、网络收发字节数、网卡连接时长、能耗与推送通知持久化落盘（通常保留 30–60 天）。',
    proves: [
      '在无流量抓包、无防火墙日志的场景下，直接量化每个进程（如 rclone.exe、filezilla.exe、powershell.exe、AnyDesk.exe）按小时统计的 BytesSent / BytesReceived（外传数据量铁证）；',
      '同时关联用户 SID 与网卡 Profile（结合 SOFTWARE Hive 解析具体 Wi-Fi SSID / 网络名称）；',
      '可证明程序运行事实（即使 Prefetch 关闭的 Windows Server 上，SRUM 往往依然存在）。',
    ],
    cannotProve: [
      '不记录目标外联 IP/域名或具体上传文件名（需结合防火墙/代理/浏览器/云盘日志/Sysmon 3 补齐目标地址）；',
      '数据每小时刷盘一次，关机前不足 1 小时的记录在内存中（需靠干净关机刷盘）。',
    ],
    timestampsAndAntiForensics: 'ESE 数据库在实时系统通常处于 Dirty 状态且被系统锁定；SrumECmd 会自动处理事务日志（但受限于 Microsoft ManagedEsent，SrumECmd 仅能在 Windows 上运行）。',
    collectionTip: '必须同时采集 SRUDB.dat + 同目录 *.log/*.jrs + SOFTWARE 注册表 Hive。',
    parsers: [
      { tool: 'SrumECmd (仅 Windows)', command: 'SrumECmd.exe -d "C:\\out\\Windows\\System32\\sru" -r "C:\\out\\Windows\\System32\\config\\SOFTWARE" --csv "C:\\parsed"' },
    ],
    correlateWith: [
      { label: 'ESE 数据库总览', view: 'databases', query: 'SRUM' },
      { label: 'NetworkList (SOFTWARE)', view: 'registry', hive: 'SOFTWARE', query: 'NetworkList' },
      { label: '云盘/Rclone 外传产物', view: 'disk', diskPath: 'C:\\Users\\%user%\\AppData' },
    ],
    references: [
      { label: 'Eric Zimmerman SrumECmd', url: 'https://github.com/EricZimmerman/Srum' },
    ],
  },
  {
    id: 'lnk-jumplists',
    title: 'LNK 快捷方式 & JumpLists (跳转列表)',
    subtitle: '精准追踪用户打开过的本地、U 盘与内网共享文件',
    domain: '文件与目录访问',
    matchTargets: ['LNKFilesAndJumpLists', 'JumpLists', 'RecentFolders'],
    matchKeywords: ['lnk', 'jumplist', 'automaticdestinations', 'recent', 'lecmd', 'jlecmd', 'mac'],
    summary: '用户双击或通过应用打开文件时，Windows 自动在 Recent\\ 生成 .lnk，并在 AutomaticDestinations\\ / CustomDestinations\\ 按应用 AppID 写入 OLE 复合文档格式的 JumpList（内嵌多个 LNK 流与 DestList）。',
    proves: [
      '目标文件完整路径（包括已拔出的 U 盘盘符或内网 \\\\server\\share\\ 共享路径）、目标文件大小及目标文件的原三时间戳；',
      'LNK 内嵌的 Distributed Link Tracking (Tracker) 块保存创建该 LNK 时的主机 NetBIOS 名称与网卡 MAC 地址（跨主机追踪利器）；',
      'JumpList 的 DestList 记录精确的访问次数（AccessCount）、固定状态与最近交互时间。',
    ],
    cannotProve: [
      '仅通过命令行（cmd/PowerShell/Python）读取文件通常不会生成 Recent LNK 或 JumpList；',
      'LNK 创建时间 = 首次打开时间，修改时间 = 最后一次打开时间（与目标文件自身时间戳独立）。',
    ],
    timestampsAndAntiForensics: '即使目标文件位于已拔出的移动硬盘或已被彻底删除，LNK 与 JumpList 仍完整保留其路径、卷序列号与卷标。',
    collectionTip: '位于每个用户配置 AppData\\Roaming\\Microsoft\\Windows\\Recent\\ 下，常规可读。',
    parsers: [
      { tool: 'LECmd', command: 'LECmd.exe -d "C:\\out\\Users" --csv "C:\\parsed" --mp' },
      { tool: 'JLECmd', command: 'JLECmd.exe -d "C:\\out\\Users" --csv "C:\\parsed" --mp' },
    ],
    correlateWith: [
      { label: 'ShellBags (UsrClass/NTUSER)', view: 'registry', hive: 'UsrClass.dat', query: 'BagMRU' },
      { label: 'RecentDocs (NTUSER)', view: 'registry', hive: 'NTUSER.DAT', query: 'RecentDocs' },
      { label: 'OpenSavePidlMRU', view: 'registry', hive: 'NTUSER.DAT', query: 'OpenSavePidlMRU' },
    ],
    references: [
      { label: 'LECmd / JLECmd', url: 'https://github.com/EricZimmerman/LECmd' },
    ],
  },
  {
    id: 'registry-hives',
    title: 'Windows 注册表离线 Hive 文件群 & 脏 Hive 事务日志',
    subtitle: '系统配置、持久化、执行、USB 与用户行为的总枢纽',
    domain: '注册表取证',
    matchTargets: ['RegistryHivesSystem', 'RegistryHivesUser', 'RegistryHivesMSIXApps', 'RegistryHivesOther'],
    matchKeywords: ['registry', 'hive', 'system', 'software', 'sam', 'security', 'ntuser', 'usrclass', 'recmd', 'rla'],
    summary: 'Windows 注册表落地在 System32\\config\\（SYSTEM/SOFTWARE/SAM/SECURITY/DEFAULT）及各用户目录（NTUSER.DAT / UsrClass.dat）的二进制 Hive 文件，连同 .LOG1/.LOG2 事务日志一起构成完整状态。',
    proves: [
      '持久化（Run/Services/IFEO/Winlogon/TaskCache/COM）、程序执行（ShimCache/BAM/UserAssist）、文件访问（ShellBags/RecentDocs/ComDlg32）、USB 历史（USBSTOR/MountedDevices）、本地账户（SAM）与安全策略（SECURITY）。',
    ],
    cannotProve: [
      '注册表仅保留键级（Key）LastWrite 时间戳，不记录单个值（Value）的独立修改时间，也不记录修改该键的进程或用户；',
      '实时采集的 Hive 若未同时拉取并重放 .LOG1/.LOG2，极易丢失最近数小时甚至数天内写入的恶意键！',
    ],
    timestampsAndAntiForensics: 'Eric Zimmerman 的 Registry 库与 rla.exe 支持按 Windows 原生机制重放 .LOG1/.LOG2（与 yarp 逐字节一致），并可扫描未分配 Cell 恢复已删除的键与值（RecoverDeleted）。',
    collectionTip: '在线 Hive 被内核独占锁定，必须走 Raw Disk Read，且务必连带采集 *.LOG1 / *.LOG2！',
    parsers: [
      { tool: 'RECmd (Kroll 批处理)', command: 'RECmd.exe -d "C:\\out" --bn "BatchExamples\\Kroll_Batch.reb" --nl false --csv "C:\\parsed"', note: '--nl false 自动重放事务日志' },
      { tool: 'rla (修复脏 Hive)', command: 'rla.exe -d "C:\\out\\hives" --out "C:\\clean_hives"', note: '供不支持事务日志的第三方工具读取' },
      { tool: 'SBECmd (ShellBags)', command: 'SBECmd.exe -d "C:\\out\\Users" --csv "C:\\parsed"' },
    ],
    correlateWith: [
      { label: '浏览全部 1,482 个注册表取证键', view: 'registry', hive: 'SYSTEM' },
      { label: '查看 69 个 RegistryPlugins', view: 'registry', hive: 'SOFTWARE' },
    ],
    references: [
      { label: 'Eric Zimmerman Registry & RECmd', url: 'https://github.com/EricZimmerman/RECmd' },
    ],
  },
  {
    id: 'event-logs',
    title: 'Windows Event Logs (.evtx) · 事件日志与清空残留恢复',
    subtitle: '认证、横向移动、进程命令行、持久化与防御对抗的主时间线',
    domain: '事件日志',
    matchTargets: ['EventLogs', 'EventLogs-RDP', 'ApplicationEvents'],
    matchKeywords: ['evtx', 'eventlog', 'security', 'sysmon', '4624', '4688', '1102', 'evtxecmd'],
    summary: '位于 C:\\Windows\\System32\\winevt\\Logs\\*.evtx 的二进制 XML（BinXML）事件日志群，涵盖 Security、System、Application、PowerShell、Sysmon、TerminalServices(RDP)、TaskScheduler、WMI、Defender、SMB、WinRM 等数百个通道。',
    proves: [
      '跨主机认证与横向移动完整链路（源 IP、认证方式 NTLM/Kerberos、LogonType、目标账号与会话 ID）；',
      '精确的进程创建命令行（Security 4688 / Sysmon 1）、PowerShell 解混淆后脚本全文（4104）与服务/计划任务安装行为。',
    ],
    cannotProve: [
      '日志受体积上限循环覆盖（默认 Security 仅 20 MB，繁忙域控可能仅存数小时），且部分关键审计（如 4688 命令行、PowerShell 4104）依赖组策略配置；',
      '攻击者执行 wevtutil cl Security 会触发 1102/104 并清空活跃记录。',
    ],
    timestampsAndAntiForensics: 'EvtxECmd 2026.11 新增 --rr 参数：即使日志被 wevtutil 清空或存在损坏记录，仍可从 Chunk Slack 与清空后未覆写的残留 Chunk 中恢复大量历史事件（在 Recovered 列标记 Slack / ClearedChunk）！',
    collectionTip: '常规可直接读取（部分正在写入的日志走 Raw Disk Read 更稳），配合 --vss 常能从卷影副本找回被清空前的整份 .evtx。',
    parsers: [
      { tool: 'EvtxECmd (.NET 10)', command: 'EvtxECmd.exe -d "C:\\out\\Windows\\System32\\winevt\\Logs" --rr --csv "C:\\parsed"', note: '自动应用 474 份 Maps 标准化列；--rr 恢复 Slack/清空残留' },
      { tool: 'Hayabusa (Sigma 快速狩猎)', command: 'hayabusa.exe csv-timeline -d "C:\\out\\Windows\\System32\\winevt\\Logs" -o hayabusa.csv -p standard' },
    ],
    correlateWith: [
      { label: '浏览全部 474 条 EventID 映射', view: 'evtx', channel: 'Security' },
      { label: 'RDP 完整关联剧本', view: 'playbooks' },
    ],
    references: [
      { label: 'Eric Zimmerman EvtxECmd', url: 'https://github.com/EricZimmerman/evtx' },
    ],
  },
  {
    id: 'scheduled-tasks',
    title: 'Scheduled Tasks · 计划任务 XML 与 .job 持久化',
    subtitle: '最常见的 Windows 定时/触发型持久化落点',
    domain: '持久化与系统配置',
    matchTargets: ['ScheduledTasks'],
    matchKeywords: ['scheduledtasks', 'tasks', 'taskcache', '计划任务', 'schtasks', '.job'],
    summary: '现代 Windows 计划任务以明文 XML 存放在 C:\\Windows\\System32\\Tasks\\，并在注册表 SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Schedule\\TaskCache 记录 GUID、SD 安全描述符与动态状态（老式 at.exe 存放在 Windows\\Tasks\\*.job）。',
    proves: [
      '精确记录触发条件（登录/开机/空闲/定时）、执行程序路径与完整参数（<Command> & <Arguments>）、运行权限上下文（RunLevel=HighestAvailable / SYSTEM）与作者字段。',
    ],
    cannotProve: [
      '高级攻击者会使用“幽灵计划任务（Ghost Task）”技术删除注册表 TaskCache 中的 SD 值，使 schtasks / 任务计划程序 GUI 无法看到该任务，但离线分析 System32\\Tasks XML 与注册表仍可一眼识破！',
    ],
    timestampsAndAntiForensics: '务必将磁盘 Tasks\\ XML、注册表 TaskCache（RECmd）以及 Security 4698–4702 / TaskScheduler 106/140/200 三方比对。',
    collectionTip: '递归采集 C:\\Windows\\System32\\Tasks\\ 与 C:\\Windows\\Tasks\\。',
    parsers: [
      { tool: 'RECmd (TaskCache 插件)', command: 'RECmd.exe -f "SOFTWARE" --kn "Microsoft\\Windows NT\\CurrentVersion\\Schedule\\TaskCache" --csv "C:\\parsed"' },
    ],
    correlateWith: [
      { label: 'TaskCache (精校注册表树)', view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Schedule\\TaskCache' },
      { label: '对照：TaskCache 只是索引', view: 'registry', regMode: 'articles', articleId: 'taskcache-vs-xml' },
      { label: 'HKCU\\Run & RunOnce 自启动', view: 'registry', regMode: 'curated', regPath: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\RunOnce' },
      { label: '对照：服务、计划任务和 Run', view: 'registry', regMode: 'articles', articleId: 'service-task-run' },
      { label: 'TaskScheduler EVTX (106/200)', view: 'evtx', channel: 'Microsoft-Windows-TaskScheduler/Operational' },
    ],
    references: [],
  },
  {
    id: 'wmi-wbem',
    title: 'WMI Repository (OBJECTS.DATA) · 无文件永久事件订阅',
    subtitle: '隐蔽性极高的无文件持久化与横向执行载体',
    domain: '持久化与系统配置',
    matchTargets: ['WBEM', 'MOF'],
    matchKeywords: ['wmi', 'wbem', 'objects.data', 'mof', 'eventconsumer', '5861'],
    summary: '位于 C:\\Windows\\System32\\wbem\\Repository\\OBJECTS.DATA 的 CIM 数据库存储了所有 WMI 类、命名空间与永久事件订阅（__EventFilter + CommandLineEventConsumer / ActiveScriptEventConsumer + __FilterToConsumerBinding）。',
    proves: [
      '捕获驻留在 WMI 数据库内部、磁盘无独立脚本文件的持久化命令或 VBScript/JScript 载荷；',
      '同时保留系统安装软件、硬件与策略的 WMI 定义。',
    ],
    cannotProve: [
      'OBJECTS.DATA 体积可达数十至数百 MB 且内部含大量正常系统对象，需要专门解析器过滤三元组（Filter/Consumer/Binding）。',
    ],
    timestampsAndAntiForensics: '每次新注册 WMI 永久订阅都会在 Microsoft-Windows-WMI-Activity/Operational 生成 EventID 5861；结合 PyWMIPersistenceFinder / Flare WMI 解析器可快速定位恶意订阅。',
    collectionTip: '采集整个 C:\\Windows\\System32\\wbem\\Repository\\（含 INDEX.BTR / MAPPING*.MAP / OBJECTS.DATA）。',
    parsers: [
      { tool: 'WMI_Persistence_Finder', command: 'python3 PyWMIPersistenceFinder.py "C:\\out\\Windows\\System32\\wbem\\Repository\\OBJECTS.DATA"' },
    ],
    correlateWith: [
      { label: 'WMI-Activity EVTX (5861)', view: 'evtx', channel: 'Microsoft-Windows-WMI-Activity/Operational' },
    ],
    references: [],
  },
  {
    id: 'powershell-artifacts',
    title: 'PowerShell PSReadLine 历史与 Transcripts 转录',
    subtitle: '直接还原交互式攻击命令原文（常比 4104 更直观）',
    domain: '脚本与命令执行',
    matchTargets: ['PowerShellConsole', 'PowerShellTranscripts', 'PowerShell7Config'],
    matchKeywords: ['powershell', 'psreadline', 'consolehost_history', 'transcript', '4104'],
    summary: 'Windows 10/11 及 Server 2016+ 默认启用 PSReadLine，将用户在交互式 PowerShell 控制台键入的所有命令以明文逐行保存到 AppData\\Roaming\\Microsoft\\Windows\\PowerShell\\PSReadLine\\ConsoleHost_history.txt（最多 4096 条）。',
    proves: [
      '哪怕未开启 PowerShell 脚本块日志（4104），只要攻击者在交互式终端（如 RDP 登录后）敲过 PowerShell 命令，ConsoleHost_history.txt 就会一字不差留存！',
    ],
    cannotProve: [
      'ConsoleHost_history.txt 不带时间戳！且非交互式执行（如 powershell.exe -enc ... 从 cmd/计划任务调用）不会写入 PSReadLine 历史，必须查 PowerShell/Operational 4104 与 Security 4688。',
    ],
    timestampsAndAntiForensics: '攻击者可能删除 ConsoleHost_history.txt 或执行 Set-PSReadlineOption -HistorySaveStyle SaveNothing；检查 $UsnJrnl:$J 与文件修改时间定界。',
    collectionTip: '普通用户文本文件，直接采集各用户目录下的 AppData\\Roaming\\Microsoft\\Windows\\PowerShell\\PSReadLine\\ConsoleHost_history.txt。',
    parsers: [
      { tool: '直接查看 / bstrings', command: 'bstrings.exe -d "C:\\out\\Users" --ls "ConsoleHost_history"' },
    ],
    correlateWith: [
      { label: 'PowerShell/Operational EVTX (4103/4104)', view: 'evtx', channel: 'Microsoft-Windows-PowerShell/Operational' },
      { label: 'Windows PowerShell EVTX (400/800)', view: 'evtx', channel: 'Windows PowerShell' },
    ],
    references: [],
  },
  {
    id: 'rdp-cache',
    title: 'RDP 位图缓存 (RDPCache) & RDP 日志群',
    subtitle: '把攻击者远程桌面操作过的画面“拼图还原”出来',
    domain: '横向移动与远程访问',
    matchTargets: ['RDPCache', 'RDPLogs', 'RDPJumplist'],
    matchKeywords: ['rdp', 'bmc', 'cache0000', 'bitmap', 'terminalservices', 'mstsc'],
    summary: '当本机作为 RDP 客户端（mstsc.exe）连接其他远程主机时，在 AppData\\Local\\Microsoft\\Terminal Server Client\\Cache\\ 生成 Cache*.bin 与 bcache*.bmc 持久化位图块缓存（64x64 像素块）。',
    proves: [
      '证明本机作为“跳板机”通过 RDP 连接过其他目标，且使用 bmc-tools 可直接导出远程屏幕上的命令行窗口、密码管理工具、文件夹名称甚至桌面壁纸碎片！',
    ],
    cannotProve: [
      '位图缓存仅在“RDP 客户端（发起方）”产生，不在被控端产生；且不自带单个图块的精确时间戳（仅靠缓存文件 MACB 定界）。',
    ],
    timestampsAndAntiForensics: '需与被控端四类 RDP EVTX（RCM 1149、LSM 21-25、RdpCoreTS 131、Security 4624 Type 10）及客户端 RDPClient 1024/1102 + NTUSER Terminal Server Client 注册表联动。',
    collectionTip: '采集客户端 Cache\\*.bmc/*.bin 与服务端全部 TerminalServices*.evtx。',
    parsers: [
      { tool: 'BMC-Tools', command: 'python3 bmc-tools.py -s "C:\\out\\Cache" -d "C:\\rdp_tiles" -b', note: '-b 同时生成拼合总览大图' },
    ],
    correlateWith: [
      { label: 'RDP 完整 5 日志 EVTX', view: 'evtx', channel: 'Microsoft-Windows-TerminalServices-LocalSessionManager/Operational' },
      { label: 'Terminal Server Client 注册表', view: 'registry', hive: 'NTUSER.DAT', query: 'Terminal Server Client' },
    ],
    references: [],
  },
  {
    id: 'dpapi-creds',
    title: 'DPAPI MasterKeys · 凭据管理器与 Windows Vault',
    subtitle: '离线解密浏览器密码、RDP/SMB 凭据与排查凭证窃取的核心资产',
    domain: '凭据与加密取证',
    matchTargets: ['DPAPI_MasterKeys'],
    matchKeywords: ['dpapi', 'masterkey', 'protect', 'credentials', 'vault', 'mimikatz'],
    summary: 'Windows 使用 DPAPI 加密用户浏览器密码、凭据管理器（Credentials）、Windows Vault 及计划任务凭据；主密钥存放在 Protect\\<SID>\\，机器主密钥存放在 System32\\Microsoft\\Protect\\。',
    proves: [
      '结合用户密码/NTLM 哈希或域 DPAPI 备份密钥（pvk），取证分析员可离线解密失陷主机保存的第三方凭据与浏览器 Login Data；',
      '监控对 Protect\\ 目录的异常读取可佐证 SharpDPAPI / Mimikatz 凭据窃取行为。',
    ],
    cannotProve: [
      '仅持有 MasterKey 或凭据 Blob 无法直接明文读取，还需配合目标用户密码/NTLM 哈希、LSASS 内存缓存或域控 DPAPI 备份密钥 (pvk) 解密；常规自动化采集通常默认跳过凭据目录以防越权，需按案件授权显式纳入。',
    ],
    timestampsAndAntiForensics: 'MasterKey 文件每 90 天自动轮换一次，其文件名 GUID 与创建时间能侧面反映账户活跃周期。',
    collectionTip: '需手动或通过自定义 Target 采集用户 Protect/Credentials/Vault + System32\\Microsoft\\Protect + SYSTEM/SECURITY Hive。',
    parsers: [
      { tool: 'Impacket dpapi.py', command: 'impacket-dpapi masterkey -file <masterkey_guid> -sid <USER_SID> -password <pwd>' },
    ],
    correlateWith: [
      { label: 'SAM / SECURITY Hive', view: 'registry', hive: 'SECURITY' },
      { label: 'Chrome Login Data', view: 'disk', diskPath: 'C:\\Users\\%user%\\AppData\\Local\\Google\\Chrome\\User Data' },
    ],
    references: [],
  },
  {
    id: 'defender-av',
    title: 'Windows Defender · MPLog / 隔离区 / mpenginedb.db',
    subtitle: '记录攻击者载荷落地、查杀拦截与恶意添加排除项的黑匣子',
    domain: '杀软与 EDR 产物',
    matchTargets: ['WindowsDefender'],
    matchKeywords: ['defender', 'mplog', 'quarantine', 'mpenginedb', 'detectionhistory', '杀软', '隔离'],
    summary: 'Windows Defender 在 ProgramData\\Microsoft\\Windows Defender\\ 下维护四类极高价值产物：Support\\MPLog-*.log（详细运行/扫描/排除/更新日志）、Scans\\History\\Service\\DetectionHistory\\（结构化检测详情）、Quarantine\\（加密保存的恶意样本本体）与 Scans\\mpenginedb.db（引擎历史数据库）。',
    proves: [
      '即使攻击者成功删除了落地工具，只要曾被 Defender 扫描或隔离，DetectionHistory 与 Quarantine 仍保存原始路径、样本本体、用户与精确时间；',
      'MPLog 与 Defender EVTX 5007 直接揭露攻击者为免杀添加的路径/后缀排除项（Add-MpPreference -ExclusionPath）。',
    ],
    cannotProve: [
      'Quarantine\\ResourceData 中样本采用 RC4（固定公开密钥）封装加密，不可直接当作原始 PE 哈希比对，需先用工具解封装提取原样本。',
    ],
    timestampsAndAntiForensics: 'Defender 实时防护开启时会阻止直接读取 Quarantine 文件，离线镜像或隔离环境提取最稳妥；mpenginedb.db 是新版 Defender 的核心引擎历史 SQLite 库，常留存已清历史检测。',
    collectionTip: '建议同步采集 Support\\MPLog-*.log、Scans\\mpenginedb.db*、DetectionHistory 与 Quarantine 四个目录。',
    parsers: [
      { tool: 'defender-dump / Quarantine Extractor', command: 'python3 defender-dump.py "C:\\out\\ProgramData\\Microsoft\\Windows Defender\\Quarantine"' },
      { tool: 'EvtxECmd (Defender EVTX)', command: 'EvtxECmd.exe -f "Microsoft-Windows-Windows Defender%4Operational.evtx" --csv "C:\\parsed"' },
    ],
    correlateWith: [
      { label: 'Defender Operational EVTX (1116/5001/5007)', view: 'evtx', channel: 'Microsoft-Windows-Windows Defender/Operational' },
      { label: 'Defender 排除项注册表', view: 'registry', hive: 'SOFTWARE', query: 'Windows Defender' },
    ],
    references: [
      { label: 'Defender mpenginedb Flight Recorder', url: 'https://protokol-7.github.io/dfir/2026/11/10/defenders-hidden-flight-recorder-mpenginedb.html' },
    ],
  },
  {
    id: 'win-timeline',
    title: 'ActivitiesCache.db · Windows 10/11 活动时间线',
    subtitle: '精确到秒的应用焦点停留时长、文档打开与跨设备同步库',
    domain: '用户活动与数据库',
    matchTargets: ['WindowsTimeline'],
    matchKeywords: ['activitiescache', 'timeline', 'wxtcmd', '活动时间线'],
    summary: '位于 AppData\\Local\\ConnectedDevicesPlatform\\<L.<User>|AAD_ID>\\ActivitiesCache.db 的 SQLite 数据库，记录用户交互焦点的应用、文档路径、起始/结束时间及剪贴板同步内容。',
    proves: [
      '精确记录用户在某个应用或文档窗口上的实际停留时长（Duration），可用于判断是否真人为交互操作；',
      '保存已打开文件的路径、浏览器页面标题与 URL。',
    ],
    cannotProve: [
      '仅保留约 30 天（默认策略）；纯无界面命令行后台执行不计入用户活动焦点。',
    ],
    timestampsAndAntiForensics: 'SQLite WAL 模式，务必连同 ActivitiesCache.db-wal 与 -shm 一同采集（WxTCmd 自动合并）。',
    collectionTip: '位于各用户 AppData\\Local\\ConnectedDevicesPlatform\\ 下，务必连同 .db-wal 与 .db-shm 一并采集。',
    parsers: [
      { tool: 'WxTCmd', command: 'WxTCmd.exe -f "C:\\out\\...\\ActivitiesCache.db" --csv "C:\\parsed"' },
    ],
    correlateWith: [
      { label: 'LNK & JumpLists', view: 'disk', diskPath: 'C:\\Users\\%user%\\AppData\\Roaming\\Microsoft\\Windows\\Recent' },
      { label: 'SQLite & ESE 数据库总览', view: 'databases', query: 'ActivitiesCache' },
    ],
    references: [],
  },
  {
    id: 'win11-modern',
    title: 'Win11 现代取证产物：Notepad / Recall / SnippingTool / Search SQLite',
    subtitle: '2024–2026 新一代 Windows 11 高价值用户证据面',
    domain: '现代 Windows 11 产物',
    matchTargets: ['Notepad', 'WindowsCopilotRecall', 'SnippingTool', 'SnipAndSketch', 'WindowsIndexSearch'],
    matchKeywords: ['notepad', 'recall', 'ukg.db', 'snipping', 'windows-gather', 'tabstate'],
    summary: 'Windows 11 将大量传统临时状态持久化到了用户目录的 SQLite 与二进制状态文件中：新版 Notepad 自动保存未存盘的标签页正文（TabState\\*.bin）、Snipping Tool 留存截图缓存、Windows Search 迁移为 Windows.db/Windows-gather.db、Copilot+ Recall 留存周期截屏与 OCR 索引 ukg.db。',
    proves: [
      'Notepad TabState\\*.bin 即使从未按 Ctrl+S 保存文件，也会以明文/UTF-16 留存攻击者临时粘贴的命令、凭据、内网 IP 清单或勒索信草稿！',
      'Windows 11 Search SQLite（Windows.db + Windows-gather.db）保留全盘文件与已删文档的部分文本摘要。',
    ],
    cannotProve: [
      'Recall 仅在配备 NPU 的 Copilot+ PC 且用户显式启用时存在；Notepad 关闭标签且选择“不保存”后文件会被删除（仍可在 $UsnJrnl/$MFT 追查）。',
    ],
    timestampsAndAntiForensics: '极易被传统排查清单遗漏；Win11 新版记事本（Store UWP 版）会将未保存标签页自动持久化至 LocalState\\TabState，常直接留存攻击者随手粘贴的命令、内网 IP 与凭据。',
    collectionTip: '重点关注用户 AppData\\Local\\Packages\\Microsoft.WindowsNotepad_*\\LocalState\\TabState 与 ProgramData\\Microsoft\\Search\\Data\\Applications\\Windows\\Windows.db。',
    parsers: [
      { tool: 'Windows Notepad Parser / strings', command: 'bstrings.exe -d "C:\\out\\...\\Microsoft.WindowsNotepad_8wekyb3d8bbwe\\LocalState\\TabState"' },
    ],
    correlateWith: [
      { label: 'Windows 推送通知 wpndatabase.db', view: 'databases', query: 'wpndatabase' },
      { label: 'Windows Search 数据库', view: 'databases', query: 'Windows.edb' },
    ],
    references: [],
  },
  {
    id: 'bits-persistence',
    title: 'BITS (qmgr.db / qmgr0.dat) · 后台传输持久化与隐蔽下载',
    subtitle: 'LOLBin 常用下载与自恢复持久化通道',
    domain: '持久化与网络下载',
    matchTargets: ['BITS'],
    matchKeywords: ['bits', 'qmgr', 'bitsadmin', 'downloader', 't1197'],
    summary: 'Microsoft BITS 服务将下载/上传任务队列持久化在 C:\\ProgramData\\Microsoft\\Network\\Downloader\\（Win10+ 为 SQLite qmgr.db，旧版为 ESE qmgr0.dat/qmgr1.dat）。',
    proves: [
      '记录通过 bitsadmin / Start-BitsTransfer 下载的远程恶意 URL、本地落地路径、任务名、创建者 SID 与回调执行命令（SetNotifyCmdLine 持久化）。',
    ],
    cannotProve: [
      '已完成的 BITS 任务在一段时间后会被清理出活跃表，但 SQLite 空闲页（Freelist / Unallocated）中常仍可用字符串/carving 提取旧 URL。',
    ],
    timestampsAndAntiForensics: '务必同时检查 Microsoft-Windows-Bits-Client/Operational EVTX（EventID 3/4/59/60/61）以获取完整历史记录。',
    collectionTip: '采集整个 Downloader 目录（含 qmgr.db-wal / -shm）。',
    parsers: [
      { tool: 'BitsParser / bstrings', command: 'bstrings.exe -f "C:\\out\\ProgramData\\Microsoft\\Network\\Downloader\\qmgr.db" --lr url' },
    ],
    correlateWith: [
      { label: 'Bits-Client EVTX (3/59/60)', view: 'evtx', channel: 'Microsoft-Windows-Bits-Client/Operational' },
    ],
    references: [],
  },
  {
    id: 'rmm-exfil',
    title: '合法远控 (RMM) 与云盘外传取证',
    subtitle: '现代勒索软件与 APT 最常用的“白利用”远程控制与数据窃取通道',
    domain: '第三方应用与外传',
    matchTargets: ['AnyDesk', 'TeamViewerLogs', 'ScreenConnect', 'Splashtop', 'RustDesk', 'AteraAgent', 'MeshAgent', 'RcloneConf', 'OneDrive_Metadata', 'Dropbox_Metadata', 'GoogleDrive_Metadata', 'FileZillaClient', 'WinSCP'],
    matchKeywords: ['anydesk', 'teamviewer', 'screenconnect', 'rustdesk', 'rmm', 'rclone', 'onedrive', 'dropbox', 'exfil', '远控'],
    summary: '现代勒索与高级入侵普遍滥用合法远程管理工具（RMM）与云同步工具进行持久化及数据外传。本库收录了 66+ 款主流 RMM（AnyDesk / TeamViewer / ScreenConnect / RustDesk 等）与云盘/Rclone 元数据路径，常直接留存接入 ID、源 IP、会话时长与传输文件清单。',
    proves: [
      'AnyDesk（ad.trace / connection_trace.txt）、ScreenConnect、TeamViewer（Connections_incoming.txt）常以明文记录入站远控端 ID、公网 IP 与文件传输动作；',
      'Rclone（rclone.conf）直接暴露攻击者配置的外传对象存储桶/MEGA/SFTP 地址；OneDrive SyncDiagnostics 与 UserCid.dat 记录同步文件清单。',
    ],
    cannotProve: [
      '便携版绿色远控（如未安装直接双击运行的 AnyDesk.exe）日志可能写在用户 AppData\\Roaming 甚至当前运行目录而非 ProgramData，需结合 Prefetch / $MFT / SRUM 定位运行目录。',
    ],
    timestampsAndAntiForensics: '勒索排查黄金组合：SRUM（定位大流量外传进程）→ RemoteAdmin / CloudStorage 日志 → Prefetch / Amcache（确认工具路径与哈希）。',
    collectionTip: '勒索与外传排查中，建议同时覆盖 ProgramData 与各用户 AppData\\Roaming 下的 RMM 日志、rclone.conf 与云盘同步库。',
    parsers: [
      { tool: 'bstrings (批量提取 IP/ID)', command: 'bstrings.exe -d "C:\\out\\RMM" --lr ipv4 -o "C:\\parsed\\rmm_ips.txt"' },
      { tool: 'SQLECmd (云盘同步库)', command: 'SQLECmd.exe -d "C:\\out\\Cloud" --hunt --csv "C:\\parsed\\Cloud"' },
    ],
    correlateWith: [
      { label: 'SRUM 进程流量定量分析', view: 'disk', diskPath: 'C:\\Windows\\System32\\sru' },
      { label: '查看全部 66+ RMM Targets', view: 'playbooks' },
    ],
    references: [],
  },
  {
    id: 'memory-wsl-ad',
    title: '内存转储 / WSL2 / Active Directory NTDS.dit',
    subtitle: '高价值专项取证对象（按需采集）',
    domain: '专项与服务器取证',
    matchTargets: ['MemoryFiles', 'ActiveDirectoryNTDS', 'ActiveDirectorySysvol', 'Ubuntu', 'Debian', 'Kali', 'UserCrashDumps', 'EFI_BootPartition'],
    matchKeywords: ['hiberfil', 'pagefile', 'memory', 'ntds', 'wsl', 'ext4.vhdx', 'crashdumps', 'efi', 'bcd'],
    summary: '常规 Triage 为控制体积通常排除内存文件、WSL2 虚拟盘（ext4.vhdx）与域控 NTDS.dit，但在高级攻击、无文件驻留、域控失陷或 Linux 子系统绕过 EDR 场景中具有决定性价值。',
    proves: [
      'hiberfil.sys（休眠完整内存镜像）与 pagefile.sys/swapfile.sys 常残留未加密内存载荷、明文密码、SSH/C2 配置与无文件注入代码；',
      'WSL2 的 ext4.vhdx 是完整独立 Linux 磁盘，攻击者可在其中运行绕过 Windows EDR 的扫描与利用工具，需单独挂载分析 bash_history / /var/log；',
      '域控 NTDS.dit + SYSTEM 可验证黄金票据/DCSync/异常域管与 krbtgt 变更历史。',
    ],
    cannotProve: [
      'pagefile.sys 仅包含换出内存页，不保证包含当前活跃进程全部上下文；休眠文件仅在系统开启休眠/快速启动时更新。',
    ],
    timestampsAndAntiForensics: '快速启动（Fast Startup，Win10/11 默认开启）使每次关机都会写入内核会话至 hiberfil.sys，往往比预期更有价值！',
    collectionTip: 'hiberfil/pagefile/ntds.dit 均被内核独占锁定，必须 Raw Disk Read 或通过 VSC 提取。',
    parsers: [
      { tool: 'bstrings (页面/休眠快速搜 IOC)', command: 'bstrings.exe -f "C:\\out\\pagefile.sys" --lr ipv4 -o ips.txt' },
      { tool: 'Volatility 3 (内存深度分析)', command: 'vol -f "C:\\out\\hiberfil.sys" windows.pslist' },
    ],
    correlateWith: [
      { label: 'ServerTriage 组合方案', view: 'playbooks' },
      { label: 'EFI / BCD 注册表', view: 'registry', hive: 'BCD' },
    ],
    references: [],
  },
]

export function matchDeepGuideForEntry(entry: TargetEntry): DeepGuide | undefined {
  const tn = entry.targetName.toLowerCase()
  for (const g of DEEP_GUIDES) {
    if (g.matchTargets?.some((t) => t.toLowerCase() === tn)) {
      return g
    }
  }
  const combined = `${entry.path} ${entry.fileMask} ${entry.name} ${entry.targetDesc}`.toLowerCase()
  for (const g of DEEP_GUIDES) {
    if (g.matchKeywords?.some((kw) => combined.includes(kw))) {
      return g
    }
  }
  return undefined
}

export function matchDeepGuideForPath(diskPath: string): DeepGuide | undefined {
  const lp = diskPath.toLowerCase()
  if (lp === 'c:\\') return DEEP_GUIDES.find((g) => g.id === 'ntfs-mft')
  if (lp.includes('$extend')) return DEEP_GUIDES.find((g) => g.id === 'ntfs-usnjrnl')
  if (lp.includes('$recycle.bin')) return DEEP_GUIDES.find((g) => g.id === 'recycle-bin')
  if (lp.includes('system volume information')) return DEEP_GUIDES.find((g) => g.id === 'vsc-store')
  if (lp.includes('\\prefetch')) return DEEP_GUIDES.find((g) => g.id === 'prefetch')
  if (lp.includes('\\appcompat\\programs')) return DEEP_GUIDES.find((g) => g.id === 'amcache')
  if (lp.includes('\\appcompat\\pca')) return DEEP_GUIDES.find((g) => g.id === 'pca')
  if (lp.includes('\\system32\\sru')) return DEEP_GUIDES.find((g) => g.id === 'srum')
  if (lp.includes('\\recent')) return DEEP_GUIDES.find((g) => g.id === 'lnk-jumplists')
  if (lp.includes('\\system32\\config')) return DEEP_GUIDES.find((g) => g.id === 'registry-hives')
  if (lp.includes('\\winevt\\logs')) return DEEP_GUIDES.find((g) => g.id === 'event-logs')
  if (lp.includes('\\tasks')) return DEEP_GUIDES.find((g) => g.id === 'scheduled-tasks')
  if (lp.includes('\\wbem')) return DEEP_GUIDES.find((g) => g.id === 'wmi-wbem')
  if (lp.includes('psreadline') || lp.includes('powershell')) return DEEP_GUIDES.find((g) => g.id === 'powershell-artifacts')
  if (lp.includes('terminal server client')) return DEEP_GUIDES.find((g) => g.id === 'rdp-cache')
  if (lp.includes('\\protect') || lp.includes('\\credentials') || lp.includes('\\vault')) return DEEP_GUIDES.find((g) => g.id === 'dpapi-creds')
  if (lp.includes('windows defender')) return DEEP_GUIDES.find((g) => g.id === 'defender-av')
  if (lp.includes('connecteddevicesplatform')) return DEEP_GUIDES.find((g) => g.id === 'win-timeline')
  if (lp.includes('notepad') || lp.includes('coreaiplatform') || lp.includes('\\search\\data')) return DEEP_GUIDES.find((g) => g.id === 'win11-modern')
  if (lp.includes('\\network\\downloader')) return DEEP_GUIDES.find((g) => g.id === 'bits-persistence')
  if (lp.includes('\\efi')) return DEEP_GUIDES.find((g) => g.id === 'memory-wsl-ad')
  return undefined
}
