import { parse, type DefaultTreeAdapterTypes } from "parse5";

type Element = DefaultTreeAdapterTypes.Element;

const namespaces = {
  xmlns: "http://www.w3.org/TR/REC-html40",
  "xmlns:o": "urn:schemas-microsoft-com:office:office",
  "xmlns:x": "urn:schemas-microsoft-com:office:excel",
  "xmlns:v": "urn:schemas-microsoft-com:vml"
};

const excelStyle = `<style><!--
table {mso-displayed-decimal-separator:"\\.";mso-displayed-thousand-separator:"\\,";}
--></style>`;
const fragmentMarker = /<!--\s*(StartFragment|EndFragment)\s*-->/gi;

// Chromium's default read drops Excel's Office stylesheet and cell metadata.
// Read the HTML and PNG together so they belong to the same clipboard snapshot.
export async function readClipboardItems(
  clipboard: { read(options?: { unsanitized: string[] }): Promise<ClipboardItems> },
  windows: boolean
): Promise<ClipboardItems> {
  if (windows) {
    try {
      return await clipboard.read({ unsanitized: ["text/html"] });
    } catch (error) {
      // An older engine can reject the option. Don't retry a permission denial.
      if (!(error instanceof TypeError || (error instanceof DOMException && error.name === "NotSupportedError"))) {
        throw error;
      }
    }
  }
  return clipboard.read();
}

export function browserClipboardHtml(input: string, windows: boolean): string {
  const document = buildExcelClipboardHtml(input);
  // Chromium adds its own CF_HTML header and selection markers on Windows.
  return windows ? document.replace(fragmentMarker, "") : document;
}

// Old vault assets may still contain the entire Windows clipboard envelope.
export function extractClipboardHtml(input: string): string {
  if (!/^\s*Version:/i.test(input)) return input;
  const payload = input.trimStart().replace(/^(?:[\w-]+:[^\r\n]*(?:\r\n|\r|\n))+/i, "")
    .replace(/\0+$/, "");
  const start = payload.search(/<html[\s>]/i);
  if (start < 0) return payload;
  const end = /<\/html\s*>(?=[^<]*$)/i.exec(payload);
  return payload.slice(start, end ? end.index + end[0].length : undefined);
}

function elements(parent: DefaultTreeAdapterTypes.ParentNode): Element[] {
  return parent.childNodes.filter((node): node is Element => "tagName" in node);
}

function openingTag(
  source: string, tag: string, element: Element | undefined, defaults: Record<string, string> = {}
): string {
  const location = element?.sourceCodeLocation;
  const start = location?.startTag;
  let raw = start ? source.slice(start.startOffset, start.endOffset) : `<${tag}>`;
  const missing: string[] = [];
  const replacements: { start: number; end: number; text: string }[] = [];
  for (const [name, value] of Object.entries(defaults)) {
    const attribute = element?.attrs.find(attr => attr.name === name);
    const text = `${name}="${value}"`;
    const span = location?.attrs?.[name];
    if (!attribute) {
      missing.push(` ${text}`);
    } else if (tag === "html" && attribute.value !== value && start && span) {
      replacements.push({ start: span.startOffset - start.startOffset, end: span.endOffset - start.startOffset, text });
    }
  }
  for (const edit of replacements.sort((a, b) => b.start - a.start)) {
    raw = raw.slice(0, edit.start) + edit.text + raw.slice(edit.end);
  }
  return raw.replace(/\/?>$/, `${missing.join("")}>`);
}

function missingHeadMarkup(head: Element | undefined): string {
  const children = head ? elements(head) : [];
  const has = (tag: string, name: string, value: string) => children.some(child =>
    child.tagName === tag && child.attrs.some(attr => attr.name === name && attr.value.toLowerCase() === value));
  const additions: string[] = [];
  if (!children.some(child => child.tagName === "meta" && child.attrs.some(attr => attr.name === "charset")) &&
      !has("meta", "http-equiv", "content-type")) additions.push('<meta charset="utf-8">');
  if (!has("meta", "name", "progid")) additions.push('<meta name="ProgId" content="Excel.Sheet">');
  if (!has("meta", "name", "generator")) additions.push('<meta name="Generator" content="Microsoft Excel">');
  if (!has("link", "rel", "main-file")) additions.push('<link rel="Main-File" href="../ti6zcm.htm">');
  if (!has("link", "rel", "file-list")) additions.push('<link rel="File-List" href="filelist.xml">');
  if (!children.some(child => child.tagName === "style" &&
    child.childNodes.some(node => "value" in node && /<!--[\s\S]*\bmso-[\w-]+\s*:/i.test(node.value)))) {
    additions.push(excelStyle);
  }
  return additions.join("\n");
}

function markFragment(body: string): string {
  const markers = body.match(fragmentMarker);
  if (markers?.length === 2 && /StartFragment/i.test(markers[0]) && /EndFragment/i.test(markers[1])) {
    return body.replace(fragmentMarker, (_, name: string) =>
      name.toLowerCase() === "startfragment" ? "<!--StartFragment-->" : "<!--EndFragment-->");
  }
  return `<!--StartFragment-->${body.replace(fragmentMarker, "").trim()}<!--EndFragment-->`;
}

export function buildExcelClipboardHtml(input: string): string {
  const source = extractClipboardHtml(input);
  // Use parser locations, not DOM serialization: Excel CSS, conditional comments,
  // VML and cell attributes must survive unchanged inside the clipboard document.
  const doc = parse(source, { sourceCodeLocationInfo: true });
  const root = elements(doc).find(el => el.tagName === "html")!;
  const [head, body] = ["head", "body"].map(tag => elements(root).find(el => el.tagName === tag));
  const rootLoc = root.sourceCodeLocation;
  const headLoc = head?.sourceCodeLocation;
  const bodyLoc = body?.sourceCodeLocation;
  const doctype = doc.childNodes.find(node => node.nodeName === "#documentType");
  const rootStart = rootLoc?.startOffset ?? doctype?.sourceCodeLocation?.endOffset ?? 0;
  const afterRoot = rootLoc?.startTag?.endOffset ?? rootStart;
  const headStart = headLoc?.startOffset ?? afterRoot;
  const headContent = headLoc?.startTag?.endOffset ?? headStart;
  // A fragment can start with <style> or <meta> but have no explicit <head>.
  const headEnd = headLoc?.endTag?.startOffset ?? headLoc?.endOffset ??
    head?.childNodes.reduce((end, node) => node.sourceCodeLocation?.endOffset ?? end, headContent) ?? headContent;
  const afterHead = headLoc?.endTag?.endOffset ?? headEnd;
  const bodyStart = bodyLoc?.startOffset ?? afterHead;
  const bodyContent = bodyLoc?.startTag?.endOffset ?? bodyStart;
  const bodyEnd = bodyLoc?.endTag?.startOffset ?? rootLoc?.endTag?.startOffset ?? source.length;
  const rootEnd = rootLoc?.endTag?.startOffset ?? source.length;

  const prefix = source.slice(0, rootStart) + openingTag(source, "html", root, namespaces) +
    source.slice(afterRoot, headStart) + openingTag(source, "head", head) +
    missingHeadMarkup(head) + source.slice(headContent, headEnd) + "</head>" +
    source.slice(afterHead, bodyStart) + openingTag(source, "body", body, { link: "#0563C1", vlink: "#954F72" });
  const suffix = "</body>" + source.slice(bodyLoc?.endTag?.endOffset ?? bodyEnd, rootEnd) + "</html>" +
    source.slice(rootLoc?.endTag?.endOffset ?? rootEnd);
  return prefix.replace(fragmentMarker, "") + markFragment(source.slice(bodyContent, bodyEnd)) +
    suffix.replace(fragmentMarker, "");
}
