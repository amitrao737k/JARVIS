import { useState } from 'react';

// [JARVIS-V2-FINAL-DEPLOY]: ChatGPT / Claude-style Rich Holographic Markdown Renderer
// Renders headings (Space Grotesk), bold highlights, inline code pills, callouts, tables, lists, and syntax-highlighted code blocks with copy feedback

const CODE_TOKEN_REGEX =
  /(\/\/.*$|#[^\n]*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:const|let|var|function|async|await|return|import|from|export|default|class|if|else|for|while|try|catch|throw|new|def|elif|with|as|pass|True|False|None|sudo|npm|git|node|python3?)\b|\b\d+(?:\.\d+)?\b)/gm;

function renderHighlightedCodeLines(code = '') {
  const lines = String(code || '').split('\n');
  return lines.map((line, lineIdx) => {
    const parts = [];
    let lastIndex = 0;
    const regex = new RegExp(CODE_TOKEN_REGEX.source, 'gm');
    let match;

    while ((match = regex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parts.push(line.slice(lastIndex, match.index));
      }
      const token = match[0];
      let cls;
      if (token.startsWith('//') || token.startsWith('#')) {
        cls = 'text-slate-400/80 italic';
      } else if (token.startsWith('"') || token.startsWith("'") || token.startsWith('`')) {
        cls = 'text-emerald-300';
      } else if (/^\d/.test(token)) {
        cls = 'text-amber-300';
      } else {
        cls = 'text-cyan-300 font-medium';
      }
      parts.push(
        <span key={`tok-${lineIdx}-${match.index}`} className={cls}>
          {token}
        </span>
      );
      lastIndex = regex.lastIndex;
    }

    if (lastIndex < line.length) {
      parts.push(line.slice(lastIndex));
    }

    return (
      <div key={`line-${lineIdx}`} className="min-h-[1.25em]">
        {parts.length > 0 ? parts : ' '}
      </div>
    );
  });
}

function renderInlineFormatted(text = '', isLight = false) {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\)|\*[^*]+\*)/g;
  const nodes = [];
  let lastIndex = 0;
  let match;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `inl-${match.index}`;

    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong
          key={key}
          className={isLight ? 'font-semibold text-amber-800' : 'font-semibold text-amber-200'}
        >
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className={
            isLight
              ? 'px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-800 border border-cyan-600/25 font-mono text-[11px]'
              : 'px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-200 border border-cyan-400/25 font-mono text-[11px]'
          }
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
      if (linkMatch) {
        nodes.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-cyan-300 hover:text-amber-200 underline underline-offset-2 transition-colors"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className={isLight ? 'italic text-neutral-700' : 'italic text-sky-200/90'}>
          {token.slice(1, -1)}
        </em>
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function isTableRow(line = '') {
  const trimmed = line.trim();
  return trimmed.startsWith('|') && trimmed.includes('|', 1);
}

function isTableSeparator(line = '') {
  return /^\|?[\s:-]+(?:\|[\s:-]+)+\|?$/.test(line.trim());
}

function splitTableCells(line = '') {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

export default function RichMessageRenderer({
  content = '',
  compact = false,
  theme = 'dark',
}) {
  const [copiedKey, setCopiedKey] = useState(null);
  const isLight = theme === 'light';

  const handleCopyCode = (codeText, key, e) => {
    e?.stopPropagation?.();
    navigator.clipboard?.writeText(codeText).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const segments = String(content || '').split(/(```[\s\S]*?```)/g);

  return (
    <div className={`space-y-2 font-sans ${compact ? 'text-xs' : 'text-[13px]'} leading-relaxed`}>
      {segments.map((segment, segIdx) => {
        if (!segment) return null;

        if (segment.startsWith('```') && segment.endsWith('```')) {
          const rawBody = segment.slice(3, -3);
          const firstNewline = rawBody.indexOf('\n');
          const lang =
            firstNewline !== -1
              ? rawBody.slice(0, firstNewline).trim().toUpperCase() || 'CODE'
              : 'CODE';
          const codeBody = (firstNewline !== -1 ? rawBody.slice(firstNewline + 1) : rawBody).trim();
          const codeKey = `code-${segIdx}`;

          return (
            <div
              key={codeKey}
              onClick={(e) => e.stopPropagation()}
              className="my-2.5 rounded-xl border border-amber-400/25 bg-[#04070e]/90 shadow-[0_6px_24px_rgba(0,0,0,0.4)] overflow-hidden"
            >
              <div className="flex items-center justify-between px-3 py-1.5 border-b border-cyan-400/15 bg-gradient-to-r from-amber-500/10 via-slate-900/90 to-cyan-500/10 text-[10px] font-mono">
                <span className="inline-flex items-center gap-1.5 text-amber-300 uppercase tracking-wider font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                  {lang}
                </span>
                <button
                  type="button"
                  onClick={(e) => handleCopyCode(codeBody, codeKey, e)}
                  className="px-2 py-0.5 rounded-md border border-cyan-400/25 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 hover:text-white transition-colors cursor-pointer"
                >
                  {copiedKey === codeKey ? '✓ Copied!' : 'Copy'}
                </button>
              </div>
              <pre className="p-3 text-[11px] font-mono text-slate-200 overflow-x-auto leading-relaxed jarvis-scroll">
                <code>{renderHighlightedCodeLines(codeBody)}</code>
              </pre>
            </div>
          );
        }

        const lines = segment.split(/\r?\n/);
        const elements = [];
        let i = 0;

        while (i < lines.length) {
          const line = lines[i];
          const trimmed = line.trim();

          if (!trimmed) {
            i += 1;
            continue;
          }

          // Horizontal divider (---, ***, ___)
          if (/^(?:-{3,}|\*{3,}|_{3,})\s*$/.test(trimmed)) {
            elements.push(
              <hr
                key={`hr-${segIdx}-${i}`}
                className="my-2 border-0 h-px bg-gradient-to-r from-amber-400/35 via-cyan-400/35 to-transparent"
              />
            );
            i += 1;
            continue;
          }

          // Headings (#, ##, ###)
          const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
          if (headingMatch) {
            const level = headingMatch[1].length;
            const titleText = headingMatch[2].trim();
            elements.push(
              <div
                key={`h-${segIdx}-${i}`}
                className={`pt-1 pb-1 border-b ${
                  level <= 2 ? 'border-amber-400/20' : 'border-cyan-400/15'
                }`}
              >
                <h4
                  className={`font-display font-semibold tracking-tight ${
                    level === 1
                      ? 'text-base text-amber-300'
                      : level === 2
                      ? 'text-sm text-amber-300'
                      : compact
                      ? 'text-xs text-cyan-300'
                      : 'text-[13px] text-cyan-300'
                  } ${isLight ? '!text-amber-800' : ''}`}
                >
                  {renderInlineFormatted(titleText, isLight)}
                </h4>
              </div>
            );
            i += 1;
            continue;
          }

          // Blockquotes (> callout)
          if (trimmed.startsWith('>')) {
            const quoteLines = [];
            while (i < lines.length && lines[i].trim().startsWith('>')) {
              quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
              i += 1;
            }
            elements.push(
              <blockquote
                key={`q-${segIdx}-${i}`}
                className={`border-l-2 border-amber-400 rounded-r-xl px-3 py-2 text-xs leading-relaxed ${
                  isLight
                    ? 'bg-amber-500/10 text-amber-950'
                    : 'bg-amber-500/10 text-amber-100/95'
                }`}
              >
                {renderInlineFormatted(quoteLines.join(' '), isLight)}
              </blockquote>
            );
            continue;
          }

          // Markdown Tables
          if (isTableRow(trimmed) && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
            const headers = splitTableCells(trimmed);
            i += 2;
            const rows = [];
            while (i < lines.length && isTableRow(lines[i].trim())) {
              rows.push(splitTableCells(lines[i]));
              i += 1;
            }
            elements.push(
              <div
                key={`tbl-${segIdx}-${i}`}
                onClick={(e) => e.stopPropagation()}
                className="overflow-x-auto rounded-xl border border-cyan-400/20 bg-[#050811]/70 jarvis-scroll my-1.5"
              >
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-cyan-500/15 text-cyan-200 border-b border-cyan-400/20">
                      {headers.map((h, hIdx) => (
                        <th key={`th-${hIdx}`} className="px-2.5 py-1.5 font-display font-semibold whitespace-nowrap">
                          {renderInlineFormatted(h, isLight)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, rIdx) => (
                      <tr
                        key={`tr-${rIdx}`}
                        className={`border-b border-white/5 last:border-none ${
                          rIdx % 2 === 1 ? 'bg-white/[0.025]' : ''
                        }`}
                      >
                        {headers.map((_, cIdx) => (
                          <td key={`td-${rIdx}-${cIdx}`} className="px-2.5 py-1.5 text-slate-200/95 align-top">
                            {renderInlineFormatted(row[cIdx] || '', isLight)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
            continue;
          }

          // Unordered bullet lists (-, *, •)
          if (/^[-*•]\s+/.test(trimmed)) {
            const items = [];
            while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
              items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
              i += 1;
            }
            elements.push(
              <ul key={`ul-${segIdx}-${i}`} className="space-y-1.5 my-1">
                {items.map((item, idx) => (
                  <li key={`li-${idx}`} className="flex items-start gap-2 leading-relaxed">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-gradient-to-br from-amber-300 to-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.65)] shrink-0" />
                    <span className="min-w-0 flex-1">{renderInlineFormatted(item, isLight)}</span>
                  </li>
                ))}
              </ul>
            );
            continue;
          }

          // Ordered numbered lists (1., 2., 3.)
          if (/^\d+\.\s+/.test(trimmed)) {
            const items = [];
            while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
              const m = lines[i].trim().match(/^(\d+)\.\s+(.*)$/);
              items.push({ num: m?.[1] || String(items.length + 1), text: m?.[2] || '' });
              i += 1;
            }
            elements.push(
              <ol key={`ol-${segIdx}-${i}`} className="space-y-1.5 my-1">
                {items.map((item, idx) => (
                  <li key={`oli-${idx}`} className="flex items-start gap-2 leading-relaxed">
                    <span className="mt-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-200 font-mono text-[10px] font-semibold shrink-0">
                      {item.num}
                    </span>
                    <span className="min-w-0 flex-1">{renderInlineFormatted(item.text, isLight)}</span>
                  </li>
                ))}
              </ol>
            );
            continue;
          }

          // Standard paragraph block (collect contiguous plain lines)
          const paraLines = [];
          while (
            i < lines.length &&
            lines[i].trim() &&
            !/^(?:-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i].trim()) &&
            !/^(#{1,3})\s+/.test(lines[i].trim()) &&
            !lines[i].trim().startsWith('>') &&
            !/^[-*•]\s+/.test(lines[i].trim()) &&
            !/^\d+\.\s+/.test(lines[i].trim()) &&
            !(isTableRow(lines[i].trim()) && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
          ) {
            paraLines.push(lines[i].trim());
            i += 1;
          }

          elements.push(
            <p key={`p-${segIdx}-${i}`} className="leading-relaxed break-words">
              {renderInlineFormatted(paraLines.join(' '), isLight)}
            </p>
          );
        }

        return (
          <div key={`seg-${segIdx}`} className="space-y-2">
            {elements}
          </div>
        );
      })}
    </div>
  );
}
