import { useState } from 'react'
import { Check, Copy } from 'lucide-react'

interface CopyButtonProps {
  text: string
  label?: string
  compact?: boolean
}

export function CopyButton({ text, label = '复制', compact = false }: CopyButtonProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    }
  }

  return (
    <button
      type="button"
      className={`copy-btn ${compact ? 'copy-btn--compact' : ''} ${copied ? 'is-copied' : ''}`}
      onClick={handleCopy}
      title={`复制: ${text}`}
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
      {!compact && <span>{copied ? '已复制' : label}</span>}
    </button>
  )
}
