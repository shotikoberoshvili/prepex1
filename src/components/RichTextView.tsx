import React from 'react';

interface RichTextViewProps {
  content: string;
  className?: string;
}

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold text-[#214C38]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={key++} className="italic text-[#2F3B31]">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code key={key++} className="px-1.5 py-0.5 rounded bg-[#DDEBDD] text-[#214C38] text-[0.9em]">
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIdx = match.index + token.length;
  }

  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }
  return parts;
}

function isTableDivider(line: string): boolean {
  return /^\s*\|?[\s:-]+\|[\s|:-]+\|?\s*$/.test(line);
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

/**
 * Pure-React safe renderer for formatted educational texts (headings, paragraphs,
 * bold/italic, bullet/numbered lists, blockquotes, and tables). Never uses innerHTML.
 */
export function RichTextView({ content, className = '' }: RichTextViewProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();

    if (!line) {
      i += 1;
      continue;
    }

    // Markdown table
    if (line.includes('|') && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const headers = parseTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|')) {
        rows.push(parseTableRow(lines[i]));
        i += 1;
      }
      blocks.push(
        <div key={blockKey++} className="overflow-x-auto my-5 rounded-xl border border-[#E1E2D7] bg-white">
          <table className="w-full text-left border-collapse text-[15px]">
            <thead>
              <tr className="bg-[#F7F5EC] border-b border-[#E1E2D7]">
                {headers.map((h, idx) => (
                  <th key={idx} className="py-3 px-4 font-semibold text-[#214C38] whitespace-nowrap">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="border-b last:border-b-0 border-[#ECEEE6]">
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="py-3 px-4 text-[#2F3B31] leading-relaxed align-top">
                      {renderInline(row[cIdx] ?? '')}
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

    // Headings
    if (line.startsWith('### ')) {
      blocks.push(
        <h4 key={blockKey++} className="font-editorial text-[19px] font-semibold text-[#214C38] mt-6 mb-2.5 leading-snug">
          {renderInline(line.slice(4))}
        </h4>
      );
      i += 1;
      continue;
    }
    if (line.startsWith('## ')) {
      blocks.push(
        <h3 key={blockKey++} className="font-editorial text-[22px] font-semibold text-[#214C38] mt-7 mb-3 leading-snug">
          {renderInline(line.slice(3))}
        </h3>
      );
      i += 1;
      continue;
    }
    if (line.startsWith('# ')) {
      blocks.push(
        <h2 key={blockKey++} className="font-editorial text-[26px] font-bold text-[#214C38] mt-7 mb-3 leading-snug">
          {renderInline(line.slice(2))}
        </h2>
      );
      i += 1;
      continue;
    }

    // Blockquote (styled cleanly with subtle surface & hairline border, no thick left bar)
    if (line.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={blockKey++}
          className="my-5 rounded-xl bg-[#F7F5EC] border border-[#DCE4D9] px-5 py-4 text-[15px] text-[#214C38] leading-relaxed font-editorial"
        >
          {quoteLines.map((ql, idx) => (
            <p key={idx} className={idx > 0 ? 'mt-2' : ''}>
              {renderInline(ql)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Bullet list
    if (/^[-•*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-•*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-•*]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={blockKey++} className="my-4 space-y-2.5 pl-5 list-disc marker:text-[#347653]">
          {items.map((item, idx) => (
            <li key={idx} className="text-[15.5px] leading-[1.7] text-[#28332A]">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol key={blockKey++} className="my-4 space-y-2.5 pl-5 list-decimal marker:text-[#347653] marker:font-semibold">
          {items.map((item, idx) => (
            <li key={idx} className="text-[15.5px] leading-[1.7] text-[#28332A]">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (combine consecutive plain lines)
    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('>') &&
      !/^[-•*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !(lines[i].trim().includes('|') && i + 1 < lines.length && isTableDivider(lines[i + 1]))
    ) {
      pLines.push(lines[i].trim());
      i += 1;
    }

    blocks.push(
      <p key={blockKey++} className="my-3.5 text-[15.5px] leading-[1.78] text-[#28332A]">
        {renderInline(pLines.join(' '))}
      </p>
    );
  }

  return <div className={`max-w-[74ch] ${className}`}>{blocks}</div>;
}
