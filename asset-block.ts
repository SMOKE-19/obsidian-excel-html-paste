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
