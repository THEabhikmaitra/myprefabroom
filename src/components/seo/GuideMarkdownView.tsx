import React from "react";
import Link from "next/link";

function renderInlineFormatting(text: string, allowStrong = true): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let k = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      const inner = token.slice(2, -2);
      if (allowStrong) {
        parts.push(
          <strong key={`b-${k++}`} className="font-semibold text-slate-900">
            {inner}
          </strong>
        );
      } else {
        parts.push(inner);
      }
    } else if (token.startsWith("[")) {
      const m = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (m) {
        const href = m[2].startsWith("/") || m[2].startsWith("https://") ? m[2] : "/";
        parts.push(
          <Link key={`l-${k++}`} href={href} prefetch={false} title={m[1]} className="text-emerald-800 hover:text-emerald-800 underline underline-offset-4 font-medium">
            {m[1]}
          </Link>
        );
      } else {
        parts.push(token);
      }
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function isTableSeparatorRow(line: string): boolean {
  const t = line.trim();
  if (!t.includes("|") || !t.includes("-")) return false;
  return (
    /^\|\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?$/.test(t) ||
    /^:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+$/.test(t)
  );
}

function parseTableCells(line: string): string[] {
  const inner = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return inner.split("|").map((c) => c.trim());
}

function cleanTableHeaderLabel(cell: string): string {
  return cell
    .replace(/\*\*/g, "")
    .replace(/([A-Za-z0-9)%\]])\.$/, "$1")
    .trim();
}

export const GuideMarkdownView: React.FC<{ markdown: string }> = ({ markdown }) => {
  const lines = String(markdown || "").replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let keyCounter = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();

    if (!line || /^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      i++;
      continue;
    }

    // Markdown Table block (supports | --- |, |---|, |:---|, with or without outer pipes)
    if (line.includes("|") && i + 1 < lines.length && isTableSeparatorRow(lines[i + 1])) {
      const headerCells = parseTableCells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length) {
        const rowLine = lines[i].trim();
        if (!rowLine || !rowLine.includes("|") || rowLine.startsWith("#") || rowLine.startsWith("> ")) break;
        if (isTableSeparatorRow(rowLine)) {
          i++;
          continue;
        }
        rows.push(parseTableCells(rowLine));
        i++;
      }
      blocks.push(
        <div key={`tbl-${keyCounter++}`} className="my-5 rounded-2xl border border-slate-300 bg-white overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead className="bg-slate-100 text-slate-900">
              <tr>
                {headerCells.map((h, hIdx) => (
                  <th key={hIdx} className="px-4 py-3 font-bold border-b border-slate-300 whitespace-nowrap">
                    {cleanTableHeaderLabel(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-100 transition">
                  {headerCells.map((_, cIdx) => (
                    <td key={cIdx} className="px-4 py-2.5 align-top first:font-semibold first:text-slate-900">
                      {renderInlineFormatting(row[cIdx] || "-", false)}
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
    if (line.startsWith("### ")) {
      blocks.push(
        <h3 key={`h3-${keyCounter++}`} className="text-lg font-bold text-cyan-800 mt-6 mb-2.5">
          {renderInlineFormatting(line.slice(4), false)}
        </h3>
      );
      i++;
      continue;
    }

    if (line.startsWith("#### ")) {
      blocks.push(
        <h4 key={`h4-${keyCounter++}`} className="text-base font-bold text-slate-900 mt-4 mb-2">
          {renderInlineFormatting(line.slice(5), false)}
        </h4>
      );
      i++;
      continue;
    }

    // Blockquote
    if (line.startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("> ")) {
        quoteLines.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push(
        <blockquote
          key={`bq-${keyCounter++}`}
          className="my-4 p-4 rounded-2xl border-l-4 border-emerald-500 bg-emerald-50 text-slate-800 text-sm leading-relaxed"
        >
          {renderInlineFormatting(quoteLines.join(" "))}
        </blockquote>
      );
      continue;
    }

    // Bullet / Numbered list
    if (/^([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\d+\./.test(line);
      const listItems: string[] = [];
      while (i < lines.length && /^([-*]|\d+\.)\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^([-*]|\d+\.)\s+/, ""));
        i++;
      }
      const ListTag = ordered ? "ol" : "ul";
      blocks.push(
        <ListTag
          key={`list-${keyCounter++}`}
          className={`my-3 pl-5 space-y-2 text-slate-800 text-sm sm:text-base leading-relaxed ${
            ordered ? "list-decimal" : "list-disc"
          }`}
        >
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInlineFormatting(item)}</li>
          ))}
        </ListTag>
      );
      continue;
    }

    // Standard Paragraph
    const paraLines: string[] = [line];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("###") &&
      !lines[i].trim().startsWith("|") &&
      !lines[i].trim().startsWith("> ") &&
      !/^([-*]|\d+\.)\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push(
      <p key={`p-${keyCounter++}`} className="my-3 text-slate-800 text-sm sm:text-base leading-7">
        {renderInlineFormatting(paraLines.join(" "))}
      </p>
    );
  }

  return <div className="space-y-1">{blocks}</div>;
};
