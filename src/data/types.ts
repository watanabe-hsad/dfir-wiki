export type WorkspaceId = 'disk' | 'registry' | 'evtx' | 'databases' | 'playbooks'

export interface TargetEntry {
  id: string
  targetFile: string
  targetName: string
  group: string
  targetDesc: string
  name: string
  category: string
  path: string
  rawPath: string
  fileMask: string
  recursive: boolean
  rawRead: boolean
  saveAs: string
  comment: string
  triage: string[]
  docs: string[]
  source: 'KapeFiles' | 'Supplement'
}

export interface CompoundTarget {
  name: string
  file: string
  description: string
  author: string
  version: string
  directRefs: string[]
  leafTargets: string[]
  leafCount: number
  ruleCount: number
}

export interface TargetsDataset {
  stats: {
    kapeTargetFiles: number
    supplementCount: number
    totalRules: number
    rawReadRules: number
    compoundCount: number
  }
  entries: TargetEntry[]
  compounds: CompoundTarget[]
}

export interface HiveSummary {
  hive: string
  diskPath: string
  summary: string
  count: number
}

export interface RegistryKeyEntry {
  id: string
  hive: string
  category: string
  keyPath: string
  valueName: string
  recursive: boolean
  binaryConvert: string
  description: string
  comment: string
  sources: string[]
}

export interface RegistryPluginEntry {
  id: string
  name: string
  author: string
  shortDesc: string
  longDesc: string
  keyPaths: string[]
}

export interface RegistryDataset {
  hives: HiveSummary[]
  keys: RegistryKeyEntry[]
  plugins: RegistryPluginEntry[]
}

/* Curated Windows Registry logical tree types */
export interface CuratedRegistryValue {
  name: string
  type: string
  data: string
  description: string
  example?: boolean
}

export interface CuratedRegistryReference {
  label: string
  url: string
}

export interface CuratedRegistryForensics {
  value: string
  doesNotProve: string
  correlateWith?: string[]
}

export interface CuratedRegistryNode {
  id: string
  name: string
  path: string
  aliases?: string[]
  summary: string
  description: string
  scope: string
  reader: string
  readWhen: string
  permissions: string
  effect: string
  operationNote: string
  category: string
  version: string
  lastVerified?: string
  values?: CuratedRegistryValue[]
  highlights?: string[]
  cautions?: string[]
  references?: CuratedRegistryReference[]
  relatedPaths?: string[]
  forensics?: CuratedRegistryForensics
  children?: CuratedRegistryNode[]
}

export interface CuratedArticle {
  id: string
  title: string
  aliases: string[]
  summary: string
  lastVerified: string
  sections: { heading: string; body: string }[]
  relatedPaths: string[]
  references?: CuratedRegistryReference[]
}

export interface CuratedRegistryDataset {
  stats: {
    totalNodes: number
    nodesWithValues: number
    nodesWithForensics: number
    totalSampleValues: number
    articleCount: number
  }
  computerNode: CuratedRegistryNode
  roots: CuratedRegistryNode[]
  articles: CuratedArticle[]
}

export interface EvtxChannelSummary {
  channel: string
  count: number
  evtxFile: string
}

export interface EvtxPropertyMap {
  property: string
  template: string
}

export interface EvtxEventEntry {
  id: string
  channel: string
  provider: string
  eventId: string
  eventIdNum: number
  description: string
  properties: EvtxPropertyMap[]
  mapFile: string
  stages: string[]
}

export interface EvtxDataset {
  channels: EvtxChannelSummary[]
  events: EvtxEventEntry[]
}

export interface EseDbEntry {
  id: string
  name: string
  fileName: string
  path: string
  parser: string
  engine: string
  summary: string
}

export interface NativeSqliteEntry {
  id: string
  name: string
  fileName: string
  path: string
  parser: string
  summary: string
}

export interface SqliteMapEntry {
  id: string
  platform: string
  app: string
  mapFile: string
  fileName: string
  description: string
  csvPrefix: string
  identifyQuery: string
  identifyValue: string
  queries: { name: string; baseFile: string }[]
  docs: string[]
}

export interface KapeSqlitePathEntry {
  id: string
  name: string
  path: string
  fileMask: string
  recursive: boolean
}

export interface DatabasesDataset {
  ese: EseDbEntry[]
  nativeSqlite: NativeSqliteEntry[]
  smaps: SqliteMapEntry[]
  kapeSqlitePaths: KapeSqlitePathEntry[]
}

export interface ModuleProcessor {
  executable: string
  commandLine: string
  exportFormat: string
  exportFile: string
  append: boolean
}

export interface KapeModuleEntry {
  id: string
  moduleFile: string
  name: string
  group: string
  isCompound: boolean
  description: string
  category: string
  fileMask: string
  exportFormat: string
  binaryUrl: string
  waitTimeout: number
  processors: ModuleProcessor[]
}

export interface ModulesDataset {
  modules: KapeModuleEntry[]
}

export interface DiskTreeNode {
  path: string
  name: string
  depth: number
  children: DiskTreeNode[]
  directEntries: TargetEntry[]
  totalCount: number
  rawCount: number
  triageCount: number
}

export interface CrossLink {
  label?: string
  view: WorkspaceId
  query?: string
  diskPath?: string
  hive?: string
  regMode?: 'curated' | 'articles' | 'hives' | 'plugins'
  regPath?: string
  articleId?: string
  channel?: string
}

export interface DeepGuide {
  id: string
  title: string
  subtitle: string
  domain: string
  matchTargets?: string[]
  matchPaths?: string[]
  matchKeywords?: string[]
  summary: string
  proves: string[]
  cannotProve: string[]
  timestampsAndAntiForensics: string
  collectionTip: string
  parsers: { tool: string; command: string; note?: string }[]
  correlateWith: CrossLink[]
  references: { label: string; url: string }[]
}

export interface PinItem {
  id: string
  kind: 'disk' | 'registry' | 'evtx' | 'database' | 'module'
  title: string
  pathOrKey: string
  targetName?: string
  note?: string
}
