"use client";

import React, { useMemo } from "react";
import katex from "katex";

interface LatexRendererProps {
  content?: string | null;
  inline?: boolean;
  className?: string;
}

interface Token {
  type: "text" | "inline-math" | "display-math";
  value: string;
}

function tokenizeMath(input: string): Token[] {
  const tokens: Token[] = [];
  const regex =
    /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$([^$\n]+?)\$/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({
        type: "text",
        value: input.slice(lastIndex, match.index),
      });
    }

    if (match[1] !== undefined) {
      tokens.push({ type: "display-math", value: match[1] });
    } else if (match[2] !== undefined) {
      tokens.push({ type: "display-math", value: match[2] });
    } else if (match[3] !== undefined) {
      tokens.push({ type: "inline-math", value: match[3] });
    } else if (match[4] !== undefined) {
      tokens.push({ type: "inline-math", value: match[4] });
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    tokens.push({ type: "text", value: input.slice(lastIndex) });
  }

  return tokens;
}

/**
 * Renders inline Markdown (**bold**, __underline__, *italic*, `code`)
 * safely on non-math text segments.
 */
function renderFormattedText(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const mdRegex =
    /\*\*(.+?)\*\*|__(.+?)__|`([^`\n]+?)`|(?<!\*)\*(?!\s)([^*\n]+?)(?<!\s)\*(?!\*)/g;

  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let partIdx = 0;

  while ((match = mdRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(
        <React.Fragment key={`${keyPrefix}-t-${partIdx++}`}>
          {text.slice(lastIdx, match.index)}
        </React.Fragment>
      );
    }

    if (match[1] !== undefined) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${partIdx++}`} className="font-extrabold">
          {match[1]}
        </strong>
      );
    } else if (match[2] !== undefined) {
      nodes.push(
        <u
          key={`${keyPrefix}-u-${partIdx++}`}
          className="underline underline-offset-2"
        >
          {match[2]}
        </u>
      );
    } else if (match[3] !== undefined) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${partIdx++}`}
          className="px-1.5 py-0.5 rounded bg-slate-100 text-indigo-700 font-mono text-[0.9em]"
        >
          {match[3]}
        </code>
      );
    } else if (match[4] !== undefined) {
      nodes.push(
        <em key={`${keyPrefix}-i-${partIdx++}`} className="italic">
          {match[4]}
        </em>
      );
    }

    lastIdx = mdRegex.lastIndex;
  }

  if (lastIdx < text.length) {
    nodes.push(
      <React.Fragment key={`${keyPrefix}-e-${partIdx++}`}>
        {text.slice(lastIdx)}
      </React.Fragment>
    );
  }

  return nodes;
}

function renderInlineContent(input: string, keyPrefix: string): React.ReactNode[] {
  const tokens = tokenizeMath(input);
  return tokens.map((tok, i) => {
    if (tok.type === "text") {
      return (
        <React.Fragment key={`${keyPrefix}-txt-${i}`}>
          {renderFormattedText(tok.value, `${keyPrefix}-fmt-${i}`)}
        </React.Fragment>
      );
    }

    const displayMode = tok.type === "display-math";
    try {
      const html = katex.renderToString(tok.value.trim(), {
        displayMode,
        throwOnError: false,
        strict: false,
      });
      return (
        <span
          key={`${keyPrefix}-m-${i}`}
          className={
            displayMode
              ? "block my-2 overflow-x-auto"
              : "inline-block align-middle"
          }
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    } catch {
      return <React.Fragment key={`${keyPrefix}-err-${i}`}>{tok.value}</React.Fragment>;
    }
  });
}

type TableAlign = "left" | "center" | "right";

interface BlockSegment {
  type: "text" | "table";
  text?: string;
  headers?: string[];
  alignments?: TableAlign[];
  rows?: string[][];
}

const TABLE_SEP_REGEX = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/;

function splitTableCells(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
  return trimmed.split("|").map((c) => c.trim());
}

function parseAlignments(sepLine: string): TableAlign[] {
  return splitTableCells(sepLine).map((cell) => {
    const starts = cell.startsWith(":");
    const ends = cell.endsWith(":");
    if (starts && ends) return "center";
    if (ends) return "right";
    return "left";
  });
}

function splitMarkdownBlocks(input: string): BlockSegment[] {
  const lines = input.split(/\r?\n/);
  const blocks: BlockSegment[] = [];
  let textBuffer: string[] = [];

  const flushText = () => {
    if (textBuffer.length > 0) {
      blocks.push({ type: "text", text: textBuffer.join("\n") });
      textBuffer = [];
    }
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const nextLine = lines[i + 1];

    if (
      nextLine !== undefined &&
      line.includes("|") &&
      TABLE_SEP_REGEX.test(nextLine)
    ) {
      flushText();
      const headers = splitTableCells(line);
      const alignments = parseAlignments(nextLine);
      const rows: string[][] = [];
      i += 2;

      while (i < lines.length && lines[i].trim() !== "" && lines[i].includes("|")) {
        rows.push(splitTableCells(lines[i]));
        i += 1;
      }

      blocks.push({ type: "table", headers, alignments, rows });
    } else {
      textBuffer.push(line);
      i += 1;
    }
  }

  flushText();
  return blocks;
}

export const LatexRenderer = React.memo(function LatexRenderer({
  content,
  inline = false,
  className,
}: LatexRendererProps) {
  const rendered = useMemo(() => {
    if (!content) return null;

    if (inline || !content.includes("|")) {
      return renderInlineContent(content, "in");
    }

    const blocks = splitMarkdownBlocks(content);
    if (blocks.length === 1 && blocks[0].type === "text") {
      return renderInlineContent(content, "tx");
    }

    return blocks.map((blk, bIdx) => {
      if (blk.type === "table" && blk.headers && blk.rows) {
        return (
          <div
            key={`tbl-${bIdx}`}
            className="my-3 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs"
          >
            <table className="w-full border-collapse text-sm font-medium">
              <thead>
                <tr className="bg-slate-100/90 border-b border-slate-200">
                  {blk.headers.map((h, hIdx) => {
                    const align = blk.alignments?.[hIdx] || "center";
                    return (
                      <th
                        key={hIdx}
                        className={
                          "px-3.5 py-2.5 font-extrabold text-slate-800 border-r last:border-r-0 border-slate-200 whitespace-nowrap " +
                          (align === "right"
                            ? "text-right"
                            : align === "left"
                            ? "text-left"
                            : "text-center")
                        }
                      >
                        {renderInlineContent(h, `th-${bIdx}-${hIdx}`)}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {blk.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50/70">
                    {blk.headers!.map((_, cIdx) => {
                      const cell = row[cIdx] ?? "";
                      const align = blk.alignments?.[cIdx] || "center";
                      return (
                        <td
                          key={cIdx}
                          className={
                            "px-3.5 py-2.5 text-slate-700 border-r last:border-r-0 border-slate-200 whitespace-nowrap " +
                            (align === "right"
                              ? "text-right"
                              : align === "left"
                              ? "text-left"
                              : "text-center")
                          }
                        >
                          {renderInlineContent(cell, `td-${bIdx}-${rIdx}-${cIdx}`)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }

      const txt = blk.text || "";
      if (!txt.trim()) return null;
      return (
        <div key={`p-${bIdx}`} className="whitespace-pre-line">
          {renderInlineContent(txt, `p-${bIdx}`)}
        </div>
      );
    });
  }, [content, inline]);

  if (!content) return null;

  if (inline) {
    return <span className={className}>{rendered}</span>;
  }
  return <div className={className}>{rendered}</div>;
});
