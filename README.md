<div align="center">

<img src="./public/favicon.svg" width="64" height="64" alt="DFIR Wiki Logo" />

# DFIR Wiki

**Windows 磁盘取证资源管理器与实战应急知识工作台**

*把一整块 Windows 磁盘与注册表的取证知识，放进浏览器里可展开、可检索、可交叉印证的「只读取证资源管理器」。*

<p>
  <a href="https://hsad.xyz/dfir-wiki/">
    <img src="https://img.shields.io/badge/Live%20Demo-在线打开-0969da?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Live Demo" />
  </a>
  <img src="https://img.shields.io/badge/Disk%20Artifacts-2,406-059669?style=for-the-badge" alt="Disk Artifacts" />
  <img src="https://img.shields.io/badge/Registry-294%20Tree%20%2B%201,482%20Keys-d97706?style=for-the-badge" alt="Registry" />
  <img src="https://img.shields.io/badge/EVTX%20Maps-474-7c3aed?style=for-the-badge" alt="EVTX Maps" />
  <img src="https://img.shields.io/badge/Playbooks%20%26%20Engines-8%20%C3%97%204-0284c7?style=for-the-badge" alt="Playbooks and Engines" />
  <img src="https://img.shields.io/badge/License-MIT-111827?style=for-the-badge" alt="MIT License" />
</p>

<p>
  <a href="https://hsad.xyz/dfir-wiki/">🌐 在线体验</a> ·
  <a href="#-设计理念">⚡ 设计理念</a> ·
  <a href="#-五大取证工作区">🧭 五大工作区</a> ·
  <a href="#-多引擎采集工作台与现场解码器">🧰 采集工作台</a> ·
  <a href="#-本地开发与构建">🚀 本地运行</a>
</p>

</div>

---

### 🖥️ 像挂载了一块只存取证镜像一样查阅 Windows DFIR

> **100% 纯前端只读知识站**——零后端、不接触本机磁盘、不连接真实注册表、不执行任何外部命令。内置 **43 个高频取证落点速达**、`Ctrl+K` / `/` 毫秒级全局搜索、**浅色资源管理器 / 深色取证终端**双主题与 URL 深链共享。

![DFIR Wiki 虚拟 C 盘取证资源管理器与 43 个分类高频落点](./assets/preview-disk.png)

<details open>
<summary><b>🔑 交互式注册表取证树与离线 Hive 联动 · 🧰 四引擎应急采集工作台 · 🌙 深色 EVTX 终端</b></summary>

<br/>

![DFIR Wiki 交互式注册表树与离线取证键联动](./assets/preview-registry.png)

<br/>

![DFIR Wiki 多引擎应急采集与解析工作台](./assets/preview-builder.png)

<br/>

![DFIR Wiki 深色模式 EVTX 映射与清空日志残留恢复](./assets/preview-evtx-dark.png)

</details>

---

## ⚡ 设计理念

一线 Windows 应急响应（IR）与数字取证分析中，真正拖慢研判的往往不是“工具不会敲”，而是三个结构性问题：

1. **证据面高度碎片化**：磁盘路径、注册表启动机制、离线 Hive 批处理、EVTX EventID、SQLite/ESE 数据库结构与调查剧本分散在数十份仓库、博客和静态 PDF 中，实战切屏成本极高。
2. **只给路径，不给「证据边界」**：很多速查表把 `Amcache`、`ShimCache`、`RunOnce` 或 `RCM 1149` 一笔带过，却不说明**它不能单独证明什么**——导致把存在性误判为执行铁证、把预认证误判为登录成功、漏掉重放脏 Hive `.LOG1/.LOG2`、或忽略 **Win11 26H1/26H2 将 Amcache 迁入 `Inventory*.db` SQLite** 等最新变化。
3. **逻辑机制与离线取证脱节**：排查注册表时既需要理解 `HKCR`、`CurrentControlSet`、`Wow6432Node` 与 `Run / RunOnce` 的系统触发逻辑，也需要立刻拿到离线 Hive（`SYSTEM / SOFTWARE / NTUSER.DAT / UsrClass.dat`）与可执行的解析命令；同时采集方案必须保持**工具中立**，不绑定任何单一闭源工具。

**DFIR Wiki** 以「**像原生取证工具一样浏览，像权威手册一样严谨**」为核心标准构建：

> **不只告诉你证据藏在磁盘或注册表的哪一层，更明确回答五个问题：系统何时写入它、它能证明什么、它不能单独证明什么、如何绕锁采集与恢复反取证残留、以及应该与哪几类证据交叉印证。**

---

## 🧭 五大取证工作区

| 工作区 | 知识规模 | 核心能力 |
| :--- | :--- | :--- |
| **1. `C:\` 磁盘取证** | **2,406** 条结构化磁盘取证路径（覆盖 NTFS、执行、用户活动、现代 Win11、66+ RMM、DPAPI、MOTW、`$I30`、VSC、UEFI 等） | 实时生成可交互 `C:\` 与 `\EFI\` 虚拟磁盘树；顶部内置 **43 个分类高频落点速达**（持久化 9 / 执行 8 / NTFS 7 / 活动 8 / 横向与 USB 7 / AV 与远控 4，跨工作区直达）；按 `🔒 Raw 绕锁` / `⭐ 核心必采` / `✨ 高危面` 自动排序，右侧提供深度中文精讲与证据边界卡片 |
| **2. 注册表取证** | **294** 个核心树节点 · **139** 条示例值 · **21** 篇机制对照 · **1,482** 个离线 Hive 键 · **69** 个二进制解析插件 | 四视图无缝贯通：① 5 根键可展开逻辑树（含适用范围、读写时机、生效条件、证据边界，并自动关联下方全部离线 Hive 规则与 `RECmd --nl false` 命令）；② 21 篇高频机制深度对照（`Run vs RunOnce`、`HKCU vs HKLM`、`TaskCache vs XML`、`服务/计划任务/Run` 等）；③ 11 类离线 Hive 全量检索；④ 69 个二进制结构体解析插件 |
| **3. 事件日志 EVTX** | **74** 个日志通道 · **474** 条 EventID 映射 | 8 大攻击阶段一键筛选（登录横向 / RDP 链路 / 账号提权 / 进程脚本 / 持久化 / SMB 与远程管理 / 防御对抗与清日志 / 开关机与外设）；完整展示标准化提取字段与 `EvtxECmd --rr` Chunk Slack / 清空残留恢复命令 |
| **4. SQLite & ESE 数据库** | **5** 大 ESE · **8** 类 Win10/11 原生 SQLite · **88** 份指纹解析规则 · **106** 条磁盘路径 | 覆盖 `SRUDB.dat`、`SUM`、`Windows.edb`、`WebCacheV01.dat`、`ntds.dit`、Win11 26H1+ `Inventory*.db`、`ActivitiesCache.db`、`ukg.db` (Recall)、`wpndatabase.db`、`qmgr.db`、`mpenginedb.db` 及全部 `IdentifyQuery` 抗改名指纹 SQL |
| **5. 剧本 & 采集工作台** | **8** 大实战剧本 · **3** 大对比矩阵 · **4** 采集引擎 · 现场解码器 · **465** 工具模块 | 涵盖「9 大执行证据对比」「14 处 Windows 持久化落点」「RDP 入站/出站 6 步链路」三大速查矩阵；按 6 种应急场景 × 12 大证据域生成多引擎采集解析方案；内置纯本地取证解码器 |

### ✨ 面向实战的效率设计
- **⚡ `Ctrl+K` / `/` 全局毫秒检索**：支持中文别名直搜（如 `自启动`、`RunOnce`、`Timestomping`、`外传`、`4624`、`UserAssist`、`AnyDesk`、`DPAPI`），同步检索核心注册表、21 篇机制对照、磁盘路径、EVTX 与数据库。
- **📌 本地案件清单（Pinboard）**：排查过程中随时钉选任意磁盘路径、注册表键、EventID 或数据库，自动聚合导出 **Markdown 排查清单**、**Velociraptor 开源采集命令** 与可选 KAPE 命令（纯 `localStorage` 存储，不上传任何数据）。
- **🔗 交叉印证深链**：每张精讲卡片、机制对照与实战剧本都支持点击跳转至关联工作区的精确节点，URL 状态实时同步，刷新或发给协作者直接定位到同一位置。

---

## 🧰 多引擎采集工作台与现场解码器

采集工作台坚持**工具中立、按证据域驱动**：先选择应急响应场景（5 分钟极速分诊 / 标准全量 / 勒索与外传 / 持久化深查 / 域控与服务器 / USB 涉密溯源），再按 **12 大证据域**精细勾选，右侧实时计算覆盖规则数、预估体积与 Raw 绕锁域数，并自由切换 **4 种输出模式**：

```mermaid
flowchart LR
    Select["按 6 大场景预设 × 12 证据域勾选"] --> E1["① 开源全流程脚本 (推荐)<br/>PowerShell + VSCMount + RawCopy<br/>+ EZ Tools .NET 10 + Hayabusa"]
    Select --> E2["② Velociraptor (开源企业级)<br/>单文件离线采集器 · 原生 NTFS 绕锁<br/>商业第三方 IR 零授权限制"]
    Select --> E3["③ 离线分步解析清单<br/>E01 / VHDX (AIM / ewfmount)<br/>逐域解析命令与取证用途"]
    Select --> E4["④ KAPE (可选推荐)<br/>自动提示 2026 商业授权边界<br/>仅内部应急 / 政府 / 科研免费"]
```

### 🔬 零依赖「现场解码器」（纯浏览器离线计算）
- **多格式时间戳自动识别**：粘贴 10 进制 **Windows FILETIME**、注册表 8 字节 **Hex Little-Endian**（如 `ShutdownTime`）、**Chrome/Edge WebKit 微秒**、**Firefox Unix 微秒**、**Unix 秒/毫秒** 或 **OLE Automation Date**，自动消除跨世纪误判，同步输出 **UTC** 与 **UTC+8（北京）**。
- **UserAssist ROT-13 解码**：粘贴 `UserAssist\Count` 混淆值名即时还原程序路径与 KnownFolder GUID。
- **PowerShell `-EncodedCommand` 解码**：支持 UTF-16LE（`powershell -enc`）与 UTF-8 Base64 纯文本只读安全还原。

---

## 🔬 现代 Windows 与高危面全覆盖

在常规系统日志与文件之外，DFIR Wiki 将近年来应急响应中最容易漏查的关键高危面纳入统一索引与精讲：

- **Windows 11 新一代产物**：26H1/26H2 `Inventory*.db`（新一代 Amcache SQLite）、Win11 PCA（`PcaAppLaunchDic.txt`）、UWP Notepad 未保存草稿（`TabState`）、Windows Search SQLite（`Windows.db`）、Copilot+ Recall（`ukg.db`）、Defender `mpenginedb.db`
- **凭据与隔离绕过面**：DPAPI 用户/机器主密钥（`Protect\`）、Credential Manager、Windows Vault、NTFS `:Zone.Identifier`（MOTW 下载来源流）
- **深度反取证恢复面**：NTFS `$I30` 目录索引 Slack、Volume Shadow Copies（`System Volume Information`）、`EvtxECmd --rr` 清空日志 Chunk 恢复、脏 Hive `.LOG1/.LOG2` 重放、User CrashDumps 与 UEFI `\EFI\Microsoft\Boot\BCD`

---

## 🚀 本地开发与构建

环境要求：Node.js `>= 20`（推荐 Node 22+）。

```bash
git clone https://github.com/watanabe-hsad/dfir-wiki.git
cd dfir-wiki
npm install
npm run dev
```

浏览器访问 `http://localhost:5173/dfir-wiki/`。

类型检查与生产构建：

```bash
npm run typecheck
npm run build
npm run preview
```

### 目录结构

```text
dfir-wiki/
├── public/data/
│   ├── targets.json         # 2,406 磁盘取证规则 & 36 套组合规则集
│   ├── registry-tree.json   # 5 根键核心注册表树（294 节点 · 139 示例值 · 21 篇机制对照）
│   ├── registry.json        # 11 类离线 Hive · 1,482 取证键 & 69 个二进制解析插件
│   ├── evtx.json            # 74 日志通道 · 474 条 EventID 映射（含 8 大攻击阶段标签）
│   ├── databases.json       # 5 大 ESE · 8 类原生 SQLite · 88 指纹规则 · 106 磁盘路径
│   └── modules.json         # 465 解析器模块与 704 命令行模板
├── src/
│   ├── data/
│   │   ├── diskTree.ts      # 虚拟 Windows C:\ & \EFI\ 磁盘树实时构建引擎
│   │   ├── hotspots.ts      # 43 个分类高频取证落点（跨磁盘 / 注册表 / EVTX）
│   │   ├── deepGuides.ts    # 核心磁盘取证产物深度中文精讲与「证据边界」
│   │   └── playbooks.ts     # 8 大实战剧本 + 执行 / 持久化 / RDP 三大对比矩阵
│   └── components/          # 5 大工作区 + 现场解码器 + 全局 Omnibox + 本地案件清单
└── .github/workflows/
    └── pages.yml            # 推送 main 自动构建并部署 GitHub Pages
```

---

## 🙏 致谢与社区生态

本项目为独立整理与构建的开源知识工作台，部分结构化规则索引与命令行参考致敬以下 DFIR 开源社区项目：

- [Eric Zimmerman](https://github.com/EricZimmerman) 开源取证工具链（`MFTECmd`、`EvtxECmd`、`RECmd`、`RegistryPlugins`、`SQLECmd`、`PECmd`、`AmcacheParser`、`LECmd`、`JLECmd`、`KapeFiles` 等）
- [Velociraptor](https://github.com/Velocidex/velociraptor)、[Hayabusa](https://github.com/Yamato-Security/hayabusa) 与 SANS DFIR 全球取证社区

---

## 📄 License

本项目采用 [MIT License](./LICENSE) 开源。界面仅参考经典资源管理器与取证工作台的信息结构，为独立安全教育与研究项目，与 Microsoft、Kroll 及任何商业厂商无隶属关系。
