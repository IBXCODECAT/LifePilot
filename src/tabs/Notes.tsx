import { useState, useEffect, useRef } from 'react'

const STORAGE_KEY = 'lifepilot-notes'

// ── Shared escape ─────────────────────────────────────────────────────────────

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

// ── Editor syntax highlighter ─────────────────────────────────────────────────

function processInline(line: string): string {
  const slots: string[] = []
  let out = line.replace(/`[^`\n]+`/g, m => {
    slots.push(`<span style="color:#86efac">${m}</span>`)
    return `\x00${slots.length - 1}\x00`
  })
  out = out.replace(/\*\*([^*\n]+)\*\*/g,
    '<span style="color:#f1f5f9;font-weight:700">**$1**</span>')
  out = out.replace(/(?<!\*)\*(?!\*)([^*\n]+?)(?<!\*)\*(?!\*)/g,
    '<span style="color:#cbd5e1;font-style:italic">*$1*</span>')
  out = out.replace(/__([^_\n]+)__/g,
    '<span style="color:#e2e8f0;text-decoration:underline">__$1__</span>')
  out = out.replace(/(\[[^\]\n]*\])(\([^)\n]*\))/g,
    '<span style="color:#60a5fa">$1</span><span style="color:#6b7280">$2</span>')
  out = out.replace(/^(\s*)([-*+])( )/, '$1<span style="color:#60a5fa">$2</span>$3')
  out = out.replace(/^(\s*)(\d+\.)( )/, '$1<span style="color:#60a5fa">$2</span>$3')
  out = out.replace(/\x00(\d+)\x00/g, (_, i) => slots[+i])
  return out
}

function highlight(raw: string): string {
  const lines = escapeHtml(raw).split('\n')
  let inFence = false
  return lines.map(line => {
    if (/^```/.test(line)) {
      inFence = !inFence
      return `<span style="color:#4ade80;opacity:0.7">${line}</span>`
    }
    if (inFence) return `<span style="color:#86efac">${line}</span>`
    const hm = line.match(/^(#{1,6})(\s.*)?$/)
    if (hm) return `<span style="color:#a78bfa">${hm[1]}</span><span style="color:#e2e8f0;font-weight:700">${hm[2] ?? ''}</span>`
    if (/^&gt;/.test(line)) return `<span style="color:#6b7280;font-style:italic">${line}</span>`
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) return `<span style="color:#4b5563">${line}</span>`
    return processInline(line)
  }).join('\n')
}

// ── Markdown renderer (preview) ───────────────────────────────────────────────

function inlineRender(rawText: string): string {
  const slots: string[] = []
  let out = escapeHtml(rawText)
  out = out.replace(/`([^`]+)`/g, (_, code) => {
    slots.push(`<code style="color:#86efac;background:#1e2733;padding:1px 5px;border-radius:4px;font-size:0.875em">${code}</code>`)
    return `\x00${slots.length - 1}\x00`
  })
  out = out.replace(/\*\*([^*\n]+)\*\*/g, '<strong style="color:#f1f5f9">$1</strong>')
  out = out.replace(/(?<!\*)\*(?!\*)([^*\n]+?)(?<!\*)\*(?!\*)/g, '<em style="color:#cbd5e1">$1</em>')
  out = out.replace(/__([^_\n]+)__/g, '<u>$1</u>')
  out = out.replace(/\[([^\]\n]*)\]\(([^)\n]*)\)/g,
    '<a href="$2" style="color:#60a5fa;text-decoration:underline" target="_blank" rel="noopener">$1</a>')
  out = out.replace(/\x00(\d+)\x00/g, (_, i) => slots[+i])
  return out
}

function renderMarkdown(raw: string): string {
  const lines = raw.split('\n')
  let html = ''
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    // Fenced code block
    if (/^```/.test(line)) {
      i++
      let code = ''
      while (i < lines.length && !/^```/.test(lines[i])) {
        code += escapeHtml(lines[i]) + '\n'
        i++
      }
      i++ // closing ```
      html += `<pre style="background:#1e2733;border:1px solid #374151;border-radius:8px;padding:12px 16px;overflow-x:auto;margin:12px 0"><code style="color:#86efac;font-size:0.875em;font-family:monospace">${code}</code></pre>`
      continue
    }

    // Heading
    const hm = line.match(/^(#{1,6})\s+(.+)$/)
    if (hm) {
      const lvl = hm[1].length
      const sizes = ['1.5em','1.25em','1.1em','1em','0.9em','0.8em']
      const mt = lvl === 1 ? '20px 0 8px' : '16px 0 6px'
      html += `<h${lvl} style="color:#e2e8f0;font-weight:700;font-size:${sizes[lvl-1]};margin:${mt};line-height:1.3">${inlineRender(hm[2])}</h${lvl}>`
      i++; continue
    }

    // Blockquote
    if (/^>\s?/.test(line)) {
      let bq = ''
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        bq += inlineRender(lines[i].replace(/^>\s?/, '')) + '<br>'
        i++
      }
      html += `<blockquote style="border-left:3px solid #4b5563;padding:4px 0 4px 16px;margin:10px 0;color:#9ca3af;font-style:italic">${bq}</blockquote>`
      continue
    }

    // HR
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      html += `<hr style="border:none;border-top:1px solid #374151;margin:16px 0">`
      i++; continue
    }

    // Unordered list
    if (/^\s*[-*+]\s/.test(line)) {
      html += `<ul style="color:#d1d5db;padding-left:20px;margin:8px 0;list-style:disc">`
      while (i < lines.length && /^\s*[-*+]\s/.test(lines[i])) {
        html += `<li style="margin:3px 0">${inlineRender(lines[i].replace(/^\s*[-*+]\s/, ''))}</li>`
        i++
      }
      html += `</ul>`; continue
    }

    // Ordered list
    if (/^\s*\d+\.\s/.test(line)) {
      html += `<ol style="color:#d1d5db;padding-left:20px;margin:8px 0;list-style:decimal">`
      while (i < lines.length && /^\s*\d+\.\s/.test(lines[i])) {
        html += `<li style="margin:3px 0">${inlineRender(lines[i].replace(/^\s*\d+\.\s/, ''))}</li>`
        i++
      }
      html += `</ol>`; continue
    }

    // Blank line
    if (line.trim() === '') { i++; continue }

    // Paragraph — collect consecutive plain lines
    let para = ''
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^#{1,6}\s/.test(lines[i]) &&
      !/^>\s?/.test(lines[i]) &&
      !/^```/.test(lines[i]) &&
      !/^\s*[-*+]\s/.test(lines[i]) &&
      !/^\s*\d+\.\s/.test(lines[i]) &&
      !/^(-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i])
    ) {
      para += (para ? ' ' : '') + inlineRender(lines[i])
      i++
    }
    if (para) html += `<p style="color:#d1d5db;line-height:1.7;margin:8px 0">${para}</p>`
  }

  return html
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function Notes() {
  const [text, setText] = useState(() => localStorage.getItem(STORAGE_KEY) ?? '')
  const [preview, setPreview] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const overlayRef  = useRef<HTMLPreElement>(null)
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, text)
  }, [text])

  function syncScroll() {
    if (textareaRef.current && overlayRef.current) {
      overlayRef.current.scrollTop  = textareaRef.current.scrollTop
      overlayRef.current.scrollLeft = textareaRef.current.scrollLeft
    }
  }

  function handleClear() {
    if (!confirmClear) {
      setConfirmClear(true)
      confirmTimer.current = setTimeout(() => setConfirmClear(false), 3000)
      return
    }
    clearTimeout(confirmTimer.current ?? undefined)
    setConfirmClear(false)
    setText('')
  }

  // Wrap selected text (or insert markers at cursor) with prefix+suffix
  function applyWrap(prefix: string, suffix: string) {
    const ta = textareaRef.current
    if (!ta) return
    const start = ta.selectionStart
    const end   = ta.selectionEnd
    const selected = text.slice(start, end)
    const next = text.slice(0, start) + prefix + selected + suffix + text.slice(end)
    setText(next)
    requestAnimationFrame(() => {
      ta.focus()
      ta.setSelectionRange(start + prefix.length, end + prefix.length)
    })
  }

  // Insert/replace heading prefix on the current line
  function applyHeading(level: number) {
    const ta = textareaRef.current
    if (!ta) return
    const pos = ta.selectionStart
    const lineStart = text.lastIndexOf('\n', pos - 1) + 1
    const lineEnd   = text.indexOf('\n', pos)
    const lineText  = text.slice(lineStart, lineEnd === -1 ? undefined : lineEnd)
    const existing  = lineText.match(/^(#{1,6}) /)
    const prefix    = '#'.repeat(level) + ' '
    const stripped  = existing ? lineText.slice(existing[0].length) : lineText
    const newLine   = prefix + stripped
    const next =
      text.slice(0, lineStart) +
      newLine +
      (lineEnd === -1 ? '' : text.slice(lineEnd))
    const delta = newLine.length - lineText.length
    setText(next)
    requestAnimationFrame(() => {
      ta.focus()
      ta.setSelectionRange(pos + delta, pos + delta)
    })
  }

  const chars = text.length
  const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length
  const lines = text === '' ? 1 : text.split('\n').length

  const fmtBtn = (label: string, title: string, onClick: () => void, style?: string) => (
    <button
      key={label}
      onClick={onClick}
      title={title}
      className={`px-2 py-0.5 rounded text-gray-300 hover:text-white hover:bg-gray-700 transition-colors cursor-pointer font-mono text-xs ${style ?? ''}`}
    >
      {label}
    </button>
  )

  return (
    <div className="h-full flex flex-col bg-gray-900">

      {/* Editor */}
      <div className={`relative flex-1 min-h-0 ${preview ? 'hidden' : ''}`}>
        <pre
          ref={overlayRef}
          aria-hidden
          className="absolute inset-0 p-6 text-sm leading-relaxed font-mono overflow-hidden whitespace-pre-wrap break-words pointer-events-none select-none"
          style={{ color: '#94a3b8' }}
          dangerouslySetInnerHTML={{ __html: highlight(text) + '\n' }}
        />
        {text === '' && (
          <span className="absolute top-6 left-6 text-gray-700 text-sm font-mono pointer-events-none select-none">
            Start typing…
          </span>
        )}
        <textarea
          ref={textareaRef}
          value={text}
          onChange={e => setText(e.target.value)}
          onScroll={syncScroll}
          spellCheck
          className="absolute inset-0 w-full h-full p-6 resize-none outline-none text-sm leading-relaxed font-mono bg-transparent"
          style={{ color: 'transparent', caretColor: '#d1d5db' }}
        />
      </div>

      {/* Preview */}
      {preview && (
        <div className="flex-1 min-h-0 overflow-y-auto px-8 py-6">
          {text.trim() === '' ? (
            <p className="text-gray-700 text-sm italic">Nothing to preview.</p>
          ) : (
            <div dangerouslySetInnerHTML={{ __html: renderMarkdown(text) }} />
          )}
        </div>
      )}

      {/* Toolbar + status bar */}
      <div className="flex items-center justify-between px-4 py-1.5 border-t border-gray-800 text-xs select-none shrink-0 gap-3">

        {/* Formatting buttons — hidden in preview */}
        {!preview ? (
          <div className="flex items-center gap-0.5">
            {fmtBtn('B',  'Bold',      () => applyWrap('**', '**'), 'font-bold')}
            {fmtBtn('I',  'Italic',    () => applyWrap('*', '*'),   'italic')}
            {fmtBtn('U',  'Underline', () => applyWrap('__', '__'), 'underline')}
            <div className="w-px h-3 bg-gray-700 mx-1.5" />
            {fmtBtn('H1', 'Heading 1', () => applyHeading(1))}
            {fmtBtn('H2', 'Heading 2', () => applyHeading(2))}
            {fmtBtn('H3', 'Heading 3', () => applyHeading(3))}
            {fmtBtn('H4', 'Heading 4', () => applyHeading(4))}
          </div>
        ) : <div />}

        {/* Stats + actions */}
        <div className="flex items-center gap-4 text-gray-600 shrink-0">
          <span><span className="text-gray-500 tabular-nums">{words}</span> words</span>
          <span><span className="text-gray-500 tabular-nums">{lines}</span> lines</span>
          <span><span className="text-gray-500 tabular-nums">{chars}</span> chars</span>
          <div className="w-px h-3 bg-gray-700" />
          <button
            onClick={handleClear}
            className={`transition-colors cursor-pointer ${
              confirmClear ? 'text-red-400 hover:text-red-300' : 'text-gray-600 hover:text-red-400'
            }`}
          >
            {confirmClear ? 'Sure?' : 'Clear'}
          </button>
          <div className="w-px h-3 bg-gray-700" />
          <button
            onClick={() => setPreview(v => !v)}
            className={`transition-colors cursor-pointer ${
              preview ? 'text-blue-400 hover:text-blue-300' : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            {preview ? 'Edit' : 'Preview'}
          </button>
        </div>
      </div>
    </div>
  )
}
