export const CODE_BLOCK = "excel-html-asset";

const listMarker = /^([-+*]|\d{1,9}[.)])([ \t]+)/;

function columns(whitespace: string): number {
  let width = 0;
  for (const ch of whitespace) {
    width += ch === "\t" ? 4 - width % 4 : 1;
  }
  return width;
}

function inList(indent: number, line: number, getLine: (line: number) => string): boolean {
  while (line > 0) {
    const previous = getLine(--line);
    const text = previous.trimStart();
    if (!text) continue;
    const width = columns(previous.slice(0, previous.length - text.length));
    if (width >= indent) continue;
    const marker = listMarker.exec(text);
    return !!marker && width + columns(marker[0]) <= indent;
  }
  return false;
}

// The editor retains everything before the selection. Only a standalone deep
// indent must move into the block: Markdown would parse it as literal code.
export function assetInsertion(
  metaPath: string,
  before: string,
  line: number,
  getLine: (line: number) => string
): { text: string; remove: number } {
  const indent = /^[ \t]*/.exec(before)![0];
  const content = before.slice(indent.length);
  const marker = listMarker.exec(content)?.[0] ?? "";
  const width = columns(indent);
  const standalone = !marker && width > 0 && !inList(width, line, getLine);
  const continuation = indent + " ".repeat(columns(marker));
  const prefix = standalone && width >= 4 ? "" : continuation;
  const lines = ["```" + CODE_BLOCK, `path: ${metaPath}`];
  if (standalone) lines.push(`indent: ${width}`);
  lines.push("```");

  const inline = content === marker;
  return {
    text: (inline ? "" : "\n" + prefix) + lines.join("\n" + prefix) + "\n" + continuation,
    remove: inline && standalone && width >= 4 ? indent.length : 0
  };
}

export interface IndentRepair {
  kind: "repairable" | "uncertain";
  reason: "emptyMarker" | "matchingMarkers" | "weakContext";
  start: number;
  end: number;
  metaPath: string;
  preceding: string;
  before: string;
  after: string;
  following: string;
}

// Only consider complete, top-level code sections identified by Obsidian.
// Requiring the legacy layout also excludes explicit indent metadata.
export function planIndentRepair(lines: string[], start: number, end: number): IndentRepair | null {
  const line = (i: number) => (lines[i] ?? "").replace(/\r$/, "");
  if (start < 1 || (end - start !== 2 && end - start !== 3) ||
      line(start) !== "```" + CODE_BLOCK || line(end) !== "```") return null;
  const path = /^path: (.+\/meta\.json)$/.exec(line(start + 1))?.[1];
  if (!path || (end - start === 3 && !/^updatedAt: \S+$/.test(line(start + 2)))) return null;

  const previous = line(start - 1);
  const indent = /^[ \t]*/.exec(previous)![0];
  const content = previous.slice(indent.length);
  const marker = listMarker.exec(content)?.[0];
  const whitespaceOnly = !content && !!indent;
  if ((!marker && !whitespaceOnly) || /^([*-])(?:[ \t]*\1){2,}[ \t]*$/.test(content)) return null;
  const width = columns(indent);
  if ((whitespaceOnly || width >= 4) && !inList(width, start - 1, line)) return null;

  // A dropped fence must be bracketed by compatible list structure. Do not
  // infer ownership from an isolated preceding bullet, even at end of file.
  const adjacent = !!line(end + 1).trim();
  const next = line(end + (adjacent ? 1 : 2));
  const nextIndent = /^[ \t]*/.exec(next)![0];
  const nextText = next.slice(nextIndent.length);
  const nextMarker = listMarker.exec(nextText)?.[0];
  const continuation = marker ? indent + " ".repeat(columns(indent + marker) - width) : indent;
  if (!nextText || /^(?:[>#`~]|%%|<!--)/.test(nextText)) return null;
  if (nextMarker) {
    if (nextIndent !== indent || (marker && marker.trim().slice(-1) !== nextMarker.trim().slice(-1))) return null;
  } else if (nextIndent !== continuation) {
    return null;
  }

  // Sibling markers bracket independent tables too. Only a stranded marker
  // followed immediately after the fence by its continuation qualifies for bulk.
  const repairable = content === marker && adjacent && !nextMarker;
  const inline = whitespaceOnly || content === marker;
  const block = lines.slice(start, end + 1);
  const after = (inline ? previous : lines[start - 1] + "\n" + continuation) +
    block.join("\n" + continuation);
  return {
    kind: repairable ? "repairable" : "uncertain",
    reason: repairable ? "emptyMarker" : marker && nextMarker ? "matchingMarkers" : "weakContext",
    start,
    end,
    metaPath: path,
    preceding: start > 1 ? line(start - 2) + "\n" : "",
    before: lines.slice(start - 1, end + 1).join("\n"),
    after,
    following: adjacent ? next : line(end + 1) + "\n" + next
  };
}

export function assetIndent(source: string): number {
  const match = /^[ \t]*indent:[ \t]*(\d{1,4})[ \t]*\r?$/m.exec(source);
  return match ? Number(match[1]) : 0;
}

// Obsidian may report the whole list as the processor section. Never replace
// unrelated siblings, and don't flatten the opening list marker on refresh.
export function editAssetBlock(
  content: string,
  section: { lineStart: number; lineEnd: number },
  metaPath: string,
  updatedAt?: string
): string | null {
  const newline = content.includes("\r\n") ? "\r\n" : "\n";
  const lines = content.split(/\r?\n/);
  let target: { start: number; end: number; path: number } | undefined;
  const last = Math.min(section.lineEnd, lines.length - 1);
  for (let start = section.lineStart; start <= last; start++) {
    const opening = lines[start].trim();
    if (opening.replace(listMarker, "") !== "```" + CODE_BLOCK) continue;
    let path = -1;
    let end = start + 1;
    for (; end <= last && lines[end].trim() !== "```"; end++) {
      if (/^\s*path:\s*(.+?)\s*$/.exec(lines[end])?.[1] === metaPath) path = end;
    }
    if (end > last) return null;
    if (path !== -1) {
      if (target) return null;
      target = { start, end, path };
    }
    start = end;
  }
  if (!target) return null;
  const { start, end, path } = target;
  if (updatedAt === undefined) {
    lines.splice(start, end - start + 1);
  } else {
    const prefix = /^[ \t]*/.exec(lines[path])![0];
    const stamp = `${prefix}updatedAt: ${updatedAt}`;
    const existing = lines.findIndex((text, i) => i > start && i < end && /^\s*updatedAt:/.test(text));
    if (existing === -1) lines.splice(end, 0, stamp);
    else lines[existing] = stamp;
  }
  return lines.join(newline);
}
