import { useMemo, useState } from 'react'
import { ArrowRightLeft, Clock, Code2, Sparkles } from 'lucide-react'
import { CopyButton } from './CopyButton'

const FILETIME_EPOCH_DIFF_MS = 11644473600000n

function formatDualTime(ms: number): { utc: string; cst: string; iso: string } | null {
  if (!Number.isFinite(ms) || ms < 631152000000 || ms > 2398291200000) return null
  const d = new Date(ms)
  if (Number.isNaN(d.getTime())) return null
  const pad = (n: number, len = 2) => String(n).padStart(len, '0')
  const fmt = (dt: Date) =>
    `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())} ${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())}:${pad(dt.getUTCSeconds())}.${pad(dt.getUTCMilliseconds(), 3)}`
  const cstDate = new Date(ms + 8 * 3600 * 1000)
  return {
    utc: `${fmt(d)} UTC`,
    cst: `${fmt(cstDate)} UTC+8 (北京)`,
    iso: d.toISOString(),
  }
}

function decodeHexLeToBigInt(hexInput: string): bigint | null {
  const clean = hexInput.replace(/[^0-9a-fA-F]/g, '')
  if (clean.length !== 16) return null
  const bytes: string[] = []
  for (let i = 0; i < 16; i += 2) {
    bytes.push(clean.slice(i, i + 2))
  }
  const beHex = bytes.reverse().join('')
  try {
    return BigInt('0x' + beHex)
  } catch {
    return null
  }
}

function rot13(input: string): string {
  return input.replace(/[A-Za-z]/g, (ch) => {
    const code = ch.charCodeAt(0)
    const base = code >= 97 ? 97 : 65
    return String.fromCharCode(((code - base + 13) % 26) + base)
  })
}

function decodeBase64(input: string, utf16le: boolean): string {
  const clean = input.trim().replace(/\s+/g, '')
  if (!clean) return ''
  try {
    const bin = atob(clean)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return new TextDecoder(utf16le ? 'utf-16le' : 'utf-8', { fatal: false }).decode(bytes)
  } catch {
    return '⚠️ Base64 格式无效（请检查是否缺少填充或包含非法字符）'
  }
}

export function DfirDecoder() {
  const [tsInput, setTsInput] = useState('133776000000000000')
  const [rotInput, setRotInput] = useState('HRZR_PGYFRFFVBA\\P:\\Jvaqbjf\\Flfgrz32\\pzq.rkr')
  const [b64Input, setB64Input] = useState('RwBlAHQALQBQAHIAbwBjAGUAcwBzACAAfAAgAFMAZQBsAGUAYwB0ACAATgBhAG0AZQAsAEkAZAA=')
  const [b64Mode, setB64Mode] = useState<'utf16le' | 'utf8'>('utf16le')

  const tsResults = useMemo(() => {
    const raw = tsInput.trim()
    if (!raw) return []
    const items: { label: string; res: { utc: string; cst: string; iso: string } }[] = []

    // 1. Hex Little-Endian FILETIME (e.g. Registry ShutdownTime 8 bytes)
    const hexVal = decodeHexLeToBigInt(raw)
    if (hexVal !== null && hexVal > 116444736000000000n) {
      const ms = Number(hexVal / 10000n - FILETIME_EPOCH_DIFF_MS)
      const f = formatDualTime(ms)
      if (f) items.push({ label: 'Windows FILETIME (16位 Hex Little-Endian · 注册表二进制)', res: f })
    }

    // 2. Numeric inputs
    if (/^\d+(\.\d+)?$/.test(raw)) {
      const num = Number(raw)
      if (!raw.includes('.')) {
        const bi = BigInt(raw)
        if (raw.length >= 17 && raw.length <= 19) {
          const ms = Number(bi / 10000n - FILETIME_EPOCH_DIFF_MS)
          const f = formatDualTime(ms)
          if (f) items.push({ label: 'Windows FILETIME (100ns since 1601-01-01)', res: f })
        }
        if (raw.length >= 16 && raw.length <= 18) {
          const ms = Number(bi / 1000n - FILETIME_EPOCH_DIFF_MS)
          const f = formatDualTime(ms)
          if (f) items.push({ label: 'Chrome / WebKit / Edge SQLite (μs since 1601-01-01)', res: f })
        }
        if (raw.length === 13) {
          const f = formatDualTime(num)
          if (f) items.push({ label: 'Unix Epoch 毫秒 (ms since 1970-01-01)', res: f })
        }
        if (raw.length === 10) {
          const f = formatDualTime(num * 1000)
          if (f) items.push({ label: 'Unix Epoch 秒 (s since 1970-01-01)', res: f })
        }
        if (raw.length === 16 && num > 1e15) {
          const f = formatDualTime(num / 1000)
          if (f) items.push({ label: 'Firefox places.sqlite (Unix μs since 1970-01-01)', res: f })
        }
      }
      if (num > 30000 && num < 80000) {
        const oleMs = (num - 25569) * 86400 * 1000
        const f = formatDualTime(oleMs)
        if (f) items.push({ label: 'OLE Automation Date (Excel / MS Office)', res: f })
      }
    }

    return items
  }, [tsInput])

  const rotOut = useMemo(() => rot13(rotInput), [rotInput])
  const b64Out = useMemo(() => decodeBase64(b64Input, b64Mode === 'utf16le'), [b64Input, b64Mode])

  return (
    <div className="decoder-grid">
      {/* Timestamp Decoder */}
      <div className="decoder-card decoder-card--wide">
        <div className="decoder-card-head">
          <div className="decoder-title">
            <Clock size={15} />
            <span>多格式取证时间戳自动识别与转换</span>
          </div>
          <div className="decoder-samples">
            <button type="button" className="pill-btn" onClick={() => setTsInput('133776000000000000')}>
              FILETIME (10进制)
            </button>
            <button type="button" className="pill-btn" onClick={() => setTsInput('00 80 3E D5 DE B1 D9 01')}>
              ShutdownTime (Hex LE)
            </button>
            <button type="button" className="pill-btn" onClick={() => setTsInput('13375000000000000')}>
              Chrome WebKit
            </button>
            <button type="button" className="pill-btn" onClick={() => setTsInput('1733150400')}>
              Unix 秒
            </button>
            <button type="button" className="pill-btn" onClick={() => setTsInput('45628.5')}>
              OLE Date
            </button>
          </div>
        </div>
        <p className="small-muted">
          自动识别 Windows FILETIME（10 进制 / 注册表 8 字节 Little-Endian 十六进制）、Chrome/Edge WebKit 微秒、Firefox Unix 微秒、Unix 秒/毫秒与 OLE Date，同步输出 UTC 与 UTC+8。
        </p>
        <input
          className="decoder-input"
          value={tsInput}
          onChange={(e) => setTsInput(e.target.value)}
          placeholder="粘贴 FILETIME / Hex LE (如 00 80 3E D5 DE B1 D9 01) / WebKit / Unix Epoch..."
        />
        <div className="decoder-results">
          {tsResults.length > 0 ? (
            tsResults.map((item, i) => (
              <div key={i} className="ts-result-row">
                <div className="ts-result-lbl">{item.label}</div>
                <div className="ts-result-vals">
                  <code>{item.res.utc}</code>
                  <code>{item.res.cst}</code>
                  <CopyButton compact text={item.res.iso} />
                </div>
              </div>
            ))
          ) : (
            <div className="small-muted">未匹配到常见取证时间戳格式（支持 10/13/16/18 位数字或 16 位 Hex LE）。</div>
          )}
        </div>
      </div>

      {/* ROT-13 UserAssist Decoder */}
      <div className="decoder-card">
        <div className="decoder-card-head">
          <div className="decoder-title">
            <ArrowRightLeft size={15} />
            <span>ROT-13 解码器（UserAssist 专用）</span>
          </div>
          <button
            type="button"
            className="pill-btn"
            onClick={() => setRotInput('{1NP14R77-02R7-4R5Q-B744-2RO1NR5198B7}\\pzq.rkr')}
          >
            <Sparkles size={11} /> 填入示例
          </button>
        </div>
        <p className="small-muted">
          Windows <code>UserAssist\Count</code> 下的值名使用 ROT-13 混淆，粘贴后即时还原真实路径或 KnownFolder GUID。
        </p>
        <textarea
          className="decoder-textarea"
          rows={3}
          value={rotInput}
          onChange={(e) => setRotInput(e.target.value)}
        />
        <div className="cmd-card">
          <div className="cmd-card-top">
            <span className="cmd-tool">解码明文</span>
            <CopyButton text={rotOut} />
          </div>
          <pre className="cmd-pre cmd-pre--wrap">{rotOut || ' '}</pre>
        </div>
      </div>

      {/* PowerShell -EncodedCommand Base64 Decoder */}
      <div className="decoder-card">
        <div className="decoder-card-head">
          <div className="decoder-title">
            <Code2 size={15} />
            <span>PowerShell -EncodedCommand 解码</span>
          </div>
          <div className="decoder-samples">
            <button
              type="button"
              className={`pill-btn ${b64Mode === 'utf16le' ? 'is-active' : ''}`}
              onClick={() => setB64Mode('utf16le')}
            >
              UTF-16LE (PS -enc)
            </button>
            <button
              type="button"
              className={`pill-btn ${b64Mode === 'utf8' ? 'is-active' : ''}`}
              onClick={() => setB64Mode('utf8')}
            >
              UTF-8 Base64
            </button>
          </div>
        </div>
        <p className="small-muted">
          Security 4688 / Sysmon 1 中常见的 <code>powershell.exe -enc ...</code> 使用 UTF-16LE Base64 编码，粘贴后在本地浏览器安全解码（绝不执行）。
        </p>
        <textarea
          className="decoder-textarea"
          rows={3}
          value={b64Input}
          onChange={(e) => setB64Input(e.target.value)}
          placeholder="粘贴 Base64 字符串..."
        />
        <div className="cmd-card">
          <div className="cmd-card-top">
            <span className="cmd-tool">解码结果（纯文本，只读安全）</span>
            <CopyButton text={b64Out} />
          </div>
          <pre className="cmd-pre cmd-pre--wrap">{b64Out || ' '}</pre>
        </div>
      </div>
    </div>
  )
}
