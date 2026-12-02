<div align="center">

<img src="./public/favicon.svg" width="64" height="64" alt="DFIR Wiki Logo" />

# DFIR Wiki · Windows 磁盘取证资源管理器

**把一整块 Windows 磁盘的取证知识，装进浏览器里的「只读取证资源管理器」。**

*点开 `C:\`，从 `$MFT` 到 Win11 26H2 `Inventory*.db`，一站式速查 **4,900+** 条经实战核验的磁盘路径、注册表键、EVTX EventID、SQLite/ESE 数据库与一键解析命令。*

<p>
  <a href="https://watanabe-hsad.github.io/dfir-wiki/">
    <img src="https://img.shields.io/badge/Live%20Demo-在线立即体验-0969da?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Live Demo" />
  </a>
  <img src="https://img.shields.io/badge/Disk%20Rules-2,406-059669?style=for-the-badge" alt="Disk Rules" />
  <img src="https://img.shields.io/badge/Registry%20Keys-1,482-d97706?style=for-the-badge" alt="Registry Keys" />
  <img src="https://img.shields.io/badge/EVTX%20Maps-474-7c3aed?style=for-the-badge" alt="EVTX Maps" />
  <img src="https://img.shields.io/badge/KAPE%20Modules-465-0284c7?style=for-the-badge" alt="KAPE Modules" />
  <img src="https://img.shields.io/badge/License-MIT-111827?style=for-the-badge" alt="MIT License" />
</p>

<p>
  <a href="https://watanabe-hsad.github.io/dfir-wiki/">🌐 在线打开</a> ·
  <a href="#-为什么做-dfir-wiki">⚡ 核心痛点</a> ·
  <a href="#-五大取证工作区全景">🧭 功能全景</a> ·
  <a href="#-kape-2026-授权变局与开源平替">🔓 2026 开源平替</a> ·
  <a href="#-本地运行与二次开发">🚀 本地运行</a>
</p>

</div>

---

### 🖥️ 像打开一块挂载好的取证镜像一样查阅 DFIR 知识

> 站点为**纯前端只读知识库**，绝不读取本机磁盘、不执行任何命令。支持**浅色资源管理器**与**深色取证终端**双主题一键切换，支持 `Ctrl+K` / `/` 毫秒级全局搜索与 URL 深链分享。

![DFIR Wiki 虚拟 C 盘取证资源管理器](./assets/preview-disk.png)

<details open>
<summary><b>🌙 深色取证终端（EVTX 474 条 EventID 映射 &amp; 清空日志残留恢复）与 🧰 KAPE / 开源 EZ Tools 命令工作台</b></summary>

<br/>

![DFIR Wiki 深色模式 EVTX 工作区](./assets/preview-evtx-dark.png)

<br/>

![DFIR Wiki KAPE 与开源 EZ Tools 命令生成器](./assets/preview-builder.png)

</details>

---

## ⚡ 为什么做 DFIR Wiki？

做过 Windows 应急响应（IR）与电子数据取证的同学，一定踩过这四个坑：

1. **资料太散**：KAPE Targets 在一个仓库，RECmd Batch 在第二个仓库，EvtxECmd Maps 在第三个仓库，SQLECmd Maps 在第四个仓库，SANS 海报是静态 PDF，排查时要在十几个网页和文档里反复切屏。
2. **只列路径，不讲「证据边界」**：很多清单只告诉你“去查 Amcache / ShimCache / RCM 1149”，却没写**它不能单独证明什么**——于是新手把 `Amcache` 当成“程序一定运行过”、把 `RCM 1149` 当成“攻击者登录成功”、忘了重放脏 Hive `.LOG1/.LOG2`、甚至漏掉了 **Win11 26H1/26H2 已把 Amcache Root 迁到 `Inventory*.db` SQLite**。
3. **KapeFiles 也有现代盲区**：原生 `KapeFiles` 出于合规等原因并未内置 **DPAPI MasterKeys / Credential Manager / Vault**、**NTFS `:Zone.Identifier` (MOTW)**、**目录 `$I30` Slack**、**User CrashDumps**、**UEFI `\EFI\Microsoft\Boot`** 等关键路径。
4. **2026 年 KAPE 商业授权变局**：自 **2026 年 1 月 1 日**起，Kroll 正式停止 KAPE 商业第三方 IR 授权（仅政府/执法、教育科研与企业内部自用免费）。第三方应急响应团队急需一份**复用 KapeFiles 采集路径知识 + 无缝对接开源 `.NET 10` EZ Tools CLI** 的现代工作台。

**DFIR Wiki** 延续姐妹项目 [regedit-wiki](https://github.com/watanabe-hsad/regedit-wiki)「**看起来像原生工具，用起来是严谨知识站**」的设计理念，将 Windows 磁盘取证全生态彻底重构为一站式交互工作台：

> **不仅告诉你证据藏在磁盘哪一层，还告诉你：它能证明什么、不能单独证明什么、需要怎么绕锁采集、怎么恢复被清除的残留、以及该和哪几份证据交叉印证。**

---

## 🧭 五大取证工作区全景

| 工作区 | 覆盖规模 | 核心能力 |
| :--- | :--- | :--- |
| **1. `C:\` 磁盘取证资源管理器** | **431** 份 `KapeFiles` Targets + **12** 项现代 Windows 补齐 = **2,406 条规则** | 将全部采集路径合成为真实可展开的 `C:\` 与 `\EFI\` 虚拟磁盘树；15 个高频落点一键直达；标记 `🔒 Raw` 绕锁、`KapeTriage`、`!SANS_Triage`、`✨ 补齐`；右侧内置深度中文取证精讲与「证据边界」警告 |
| **2. 离线注册表 Hives 浏览器** | **11** 类 Hive · **1,482** 个去重取证键 · **69** 个 `RegistryPlugins` | 合并去重全部 20 份 `RECmd` 批处理（`Kroll_Batch` / `DFIRBatch` / `RegistryASEPs` 等）+ 139 项 `RegistryExplorerBookmarks` + 69 个二进制解析插件；一键生成 `RECmd --nl false` 与 `rla` 脏 Hive 重放命令 |
| **3. 事件日志 EVTX 映射中心** | **74** 个日志通道 · **474** 条 `EvtxECmd` EventID 映射 | 8 大攻击阶段一键筛选（登录横向 / RDP 链路 / 账号提权 / 进程脚本 / 持久化 / SMB 与 WinRM / 防御对抗与清日志 / 开关机与外设）；展示全部 BinXML 标准化提取列与 `EvtxECmd --rr` Chunk Slack / 清空残留恢复命令 |
| **4. SQLite & ESE 数据库视图** | **5** 大 ESE 库 · **8** 类 Win10/11 原生 SQLite · **88** 份 `.smap` · **106** 条磁盘路径 | 覆盖 `SRUDB.dat`、`SUM`、`Windows.edb`、`WebCacheV01.dat`、`ntds.dit`、Win11 26H1+ `Inventory*.db`、`ActivitiesCache.db`、`ukg.db` (Recall)、`wpndatabase.db`、`qmgr.db`、`mpenginedb.db` 及全部 `SQLECmd` 指纹 SQL |
| **5. 调查剧本 & KAPE 工作台** | **8** 大实战剧本 · **9** 维执行对比矩阵 · **36** 套 Compound · **465** 个 Modules | 涵盖执行溯源、Timestomping、持久化、RDP 横向、USB 6 步溯源、文件访问、RMM/云盘外传、反取证恢复；内置交互式 **KAPE & 开源 EZ Tools 命令生成器**（实时计算递归展开叶节点数与规则数） |

### ✨ 贴合实战的细节体验
- **⚡ `Ctrl+K` / `/` 全局毫秒搜索**：跨磁盘路径、注册表键、EVTX EventID、SQLite 数据库、KAPE Modules 与深度精讲同步检索（例如直接搜 `4624`、`UserAssist`、`AnyDesk`、`Timestomping`、`外传`、`DPAPI`）。
- **📌 本地案件取证清单（Pinboard）**：排查时随时钉选任意磁盘路径/注册表键/EventID，自动聚合并导出 **Markdown 排查清单** 或对应的 **`kape.exe` 采集命令**（纯 `localStorage` 本地存储，零后端）。
- **🔗 交叉印证深链跳转**：右侧知识面板与 8 大剧本中的每一条关联证据都可点击直达对应工作区，URL 自动同步状态，刷新或发给同事直接定位到同一处。

---

## 🔬 硬核补齐：比原生 `KapeFiles` 更全

我们对官方闭源 `kape.exe`（v1.3.0.2）做了二进制级 `.NET` 元数据与字符串核验，证实其本身**不含任何硬编码取证路径**（采集规则 100% 来自外部 `KapeFiles` YAML，底层通过 Costura 封装 `RawCopy_ERZ` + `RawDiskLib` + `DiscUtils` 实现 Raw Disk Read 绕锁与 VHDX 打包）。

同时，针对 `KapeFiles`（2026-11 最新版）的覆盖盲区，**DFIR Wiki** 额外显式补齐了 **12 项现代 Windows 磁盘取证关键规则**（界面标注 `✨ 补齐`）：

- **DPAPI 主密钥与凭证保险库**：用户/机器 `Protect\`、`Credentials\`、`Vault\`
- **Mark of the Web (MOTW)**：下载文件 NTFS ADS `:Zone.Identifier`（`ZoneId` / `ReferrerUrl` / `HostUrl`）
- **NTFS `$I30` 目录索引 Slack**：文件已删且 `$MFT` 被覆写后的最后一道恢复防线
- **Volume Shadow Copies (VSC)**：`System Volume Information` 原始影卷与 `VSCMount` / `--vss` 挂载策略
- **User CrashDumps (`LocalDumps`)** 与 **UEFI `\EFI\Microsoft\Boot\BCD` / `bootmgfw.efi`**

---

## 🔓 KAPE 2026 授权变局与开源平替

```mermaid
flowchart LR
    Src["挂载取证镜像 (Arsenal Image Mounter)<br/>或实时 Windows 终端"] --> Col{"采集引擎选型"}
    Col -->|"企业内部 / 政府 / 科研 (免费)"| KAPE["KAPE (kape.exe)<br/>KapeTriage / !SANS_Triage<br/>--vss --tdd --vhdx"]
    Col -->|"第三方商业 IR (规避 2026 限制)"| OSS["Velociraptor / 自研 Raw NTFS 采集器<br/>直接消费 KapeFiles 431 份开源 YAML 规则"]
    KAPE --> Parse["Eric Zimmerman .NET 10 开源 CLI<br/>MFTECmd · EvtxECmd --rr · RECmd --nl false<br/>PECmd · AmcacheParser · LECmd · JLECmd · SQLECmd"]
    OSS --> Parse
    Parse --> View["Timeline Explorer / SIEM / SQLite 关联分析"]
```

在「**剧本 & KAPE 工作台 → 命令生成器**」中，每次勾选采集组合与开关时，界面会**同屏生成**：
1. 对应的 `kape.exe` 命令行（实时递归统计展开的基础 Targets 数与规则数）；
2. 零商业授权限制的 **Velociraptor + `.NET 10` 开源 EZ Tools CLI** 离线批处理脚本（除依赖 Windows ESE 的 `SrumECmd`/`SumECmd` 外，其余 CLI 均可自包含编译运行在 **Linux / macOS / Windows**）。

---

## 🚀 本地运行与二次开发

环境要求：Node.js `>= 20`（推荐 Node 22+）。

```bash
git clone https://github.com/watanabe-hsad/dfir-wiki.git
cd dfir-wiki
npm install
npm run dev
```

浏览器打开 `http://localhost:5173/dfir-wiki/`。

生产构建与类型检查：

```bash
npm run typecheck
npm run build
npm run preview
```

### 项目结构

```text
dfir-wiki/
├── public/data/
│   ├── targets.json        # 431 KapeFiles Targets + 12 Supplements (2,406 规则) & 36 Compounds
│   ├── registry.json       # 11 Hives · 1,482 去重取证键 & 69 RegistryPlugins
│   ├── evtx.json           # 74 Channels · 474 EvtxECmd EventID Maps (含攻击阶段标签)
│   ├── databases.json      # 5 ESE · 8 原生 SQLite · 88 SQLECmd Maps · 106 SQLite 路径
│   └── modules.json        # 465 KAPE Modules & 704 Processors
├── src/
│   ├── data/
│   │   ├── diskTree.ts     # 虚拟 Windows C:\ & \EFI\ 磁盘树实时构建引擎
│   │   ├── deepGuides.ts   # 核心取证产物深度中文精讲与「证据边界」卡片
│   │   └── playbooks.ts    # 8 大实战调查剧本 & 9 维程序执行对比矩阵
│   └── components/         # 5 大工作区 + 全局 Omnibox + 本地案件清单抽屉
└── .github/workflows/
    └── pages.yml           # 推送 main 自动构建部署 GitHub Pages
```

---

## 🙏 致谢与数据源

本项目结构化知识库提取、核验并重构自以下开源 DFIR 社区项目（特此致敬）：

- [Eric Zimmerman](https://github.com/EricZimmerman) 及其全部开源取证工具链（[KapeFiles](https://github.com/EricZimmerman/KapeFiles)、[KapeDocs](https://github.com/EricZimmerman/KapeDocs)、[RECmd](https://github.com/EricZimmerman/RECmd)、[Registry](https://github.com/EricZimmerman/Registry)、[RegistryPlugins](https://github.com/EricZimmerman/RegistryPlugins)、[RegistryExplorerBookmarks](https://github.com/EricZimmerman/RegistryExplorerBookmarks)、[evtx / EvtxECmd](https://github.com/EricZimmerman/evtx)、[SQLECmd](https://github.com/EricZimmerman/SQLECmd)、[MFTECmd](https://github.com/EricZimmerman/MFTECmd)、[AmcacheParser](https://github.com/EricZimmerman/AmcacheParser) 等）
- SANS DFIR 与 KapeFiles 全球社区贡献者
- 姐妹项目灵感：[watanabe-hsad/regedit-wiki](https://github.com/watanabe-hsad/regedit-wiki)

---

## 📄 License

本项目代码采用 [MIT License](./LICENSE) 开源。界面仅参考文件资源管理器与取证工作台的信息结构，为独立安全教育与研究项目，与 Microsoft 及 Kroll 无任何隶属关系。
