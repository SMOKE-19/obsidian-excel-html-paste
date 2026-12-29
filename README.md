# Excel HTML Paste

[한국어](README.ko.md)

Excel HTML Paste is an Obsidian plugin that stores tables copied from Excel as managed assets in your vault. It reads `text/html` and `image/png` from the clipboard, saves them under the vault, and inserts a code block that points to the managed asset.

## Quick Start

- This source builds a standalone plugin without an executable. For published builds, follow the instructions for your version on [GitHub Releases](https://github.com/SMOKE-19/obsidian-excel-html-paste/releases/latest). Versions through v1.2.0 offered two ZIPs.
- Follow [Windows installation](#installation), then try the [Excel → Obsidian → Excel workflow](#usage-flow).

## Features

- Adds an editor context-menu command: `Paste Excel table (HTML)`
- Stores the original Excel HTML as `table.html`
- Stores the clipboard image as `table.png` when available
- Creates a searchable Markdown index file, `table.search.md`
- Renders `excel-html-asset` code blocks as image previews in Reading view
- Provides an `HTML` button on rendered assets to copy the original HTML back to the clipboard
- Provides rendered-asset context-menu actions for history-preserving replacement, full replacement, and deletion
- On Windows, requests HTML with Excel styles intact and copies HTML and plain text together

## Why Not Markdown Tables?

This plugin is not intended to replace Excel-to-Markdown conversion plugins. It is designed for cases where preserving Excel's visual formatting matters more than Markdown editability.

Use this plugin when:

- the table contains merged cells
- colors, borders, widths, or layout carry important meaning
- the table is too wide or visually complex for comfortable Markdown editing
- you want to keep the original Excel HTML representation as a vault asset
- you still want Obsidian search support through a generated `table.search.md` sidecar file

If you want an editable Markdown table, an Excel-to-Markdown plugin is usually a better fit. If you want a faithful visual preview plus preserved HTML source, this plugin is the intended tool.

## Formatting on Windows

The plugin requests unsanitized HTML to retain Excel styles. Older Obsidian installers may only support standard reads, which can strip formatting. In that case, update the desktop installer. Notes display a preview image rather than executing the stored HTML. Review HTML for local paths or external references before sharing it.

HTML is not a workbook backup. Formulas, precision beyond displayed values, custom number formats that show symbols, row heights and column widths may not survive a round trip. Keep the original `.xlsx` when exact values matter. To restore styles already missing from an old asset, copy the range from Excel and replace the asset.

## Usage Flow

![Windows demo showing a formatted Excel table pasted into Obsidian and copied back to Excel](docs/media/excel-round-trip-autofit.gif)

Copy a range in Excel with **Ctrl+C**, right-click in the Obsidian editor, and choose `Paste Excel table (HTML)`. Wait for the asset to appear in the note before switching views.

When Obsidian's **Files and links → Default location for new attachments** is configured, the plugin creates its asset folder under that location and inserts a code block into the current note. If no attachment folder is configured or the path cannot be resolved, it uses the legacy default path.

```text
{attachment folder}/excel-paste/{id}/
  meta.json
  table.html
  table.png
  table.search.md
```

The fallback path is `assets/excel-paste/{id}/`.

The inserted note content looks like this:

````markdown
```excel-html-asset
path: assets/excel-paste/{id}/meta.json
```
````

On a blank line or an empty list item, the table starts on the current line. After text it starts on the next line within the same item. The line after the table keeps the continuation indent. Outside lists, `indent:` records the preview offset so a tab or four spaces do not turn the asset into literal Markdown code.

Switch to **Reading view** to see the table preview. Click **HTML** on the preview, return to Excel, select a destination cell, and paste with **Ctrl+V**. If Excel supplies no clipboard image, Obsidian shows an HTML-only fallback with the same **HTML** copy button.

The Windows demo uses the `with-helper` ZIP. The sample's merged header, fill colors, and borders are visible after pasting back into Excel. The destination column widths can differ. To fit them to the text, select the pasted columns and double-click a column heading boundary.

## Repair indentation in existing notes

Run **Repair Excel table indentation in vault** from the command palette. The preview requires an indexed legacy block and valid managed metadata. Examples inside code fences and end-of-note blocks are excluded.

Nothing is selected initially. **Select all repairable** selects only tables between an empty list marker and its immediate indented continuation across pages. Matching list markers alone are **Uncertain**. Check the reason and before/after context, then select an uncertain table individually only if it belongs in the list. Bulk selection and clearing leave these choices untouched.

Choose **Back up and repair selected**. Changed notes and failed backups are skipped. Closing the dialog stops pending edits without undoing saved notes.

Original notes are retained in the vault under `.excel-html-paste-backups/<run-id>/<original-path>.md.bak`. To undo a repair, close the note, preserve any later edits, then copy the backup over the original without the `.bak` extension. Backups contain full note text and are not removed automatically.

## Asset Management

Right-click a rendered Excel asset to access these actions:

- `Replace Excel table (HTML), keep history`: Archives the current `table.html`, `table.png`, `table.search.md`, and `meta.json` with timestamped filenames, then replaces the active files with the current clipboard content.
- `Replace Excel table (HTML) completely`: Overwrites the active files with the current clipboard content and deletes previous history files.
- `Delete Excel asset`: Removes the code block from the note and deletes the linked asset folder.

Replacement operations include rollback handling where possible, so existing files are restored if replacement fails partway through.

## Project Structure

- `main.ts`: Obsidian plugin entrypoint, clipboard handling, asset creation/rendering/replacement/deletion logic
- `styles.css`: Styles for rendered Excel images, the HTML copy button, fallback states, and error states
- `manifest.json`: Obsidian plugin metadata
- `esbuild.config.mjs`: Bundles `main.ts` into `main.js`
- `.github/workflows/build-plugin.yml`: Builds release artifacts with GitHub Actions and attaches them to tagged Releases
- `excel-clipboard.ts`: Reading Excel styles and preparing clipboard HTML

## Build

Install dependencies.

```bash
npm install
```

Build the Obsidian plugin JavaScript.

```bash
npm run build
```

`main.js` is a generated bundle. It is ignored by Git and produced by GitHub Actions for Release artifacts.

## Installation

1. Download the Windows installer, run it, and open or create a local vault in Obsidian. [Obsidian downloads](https://obsidian.md/download)
2. Download a plugin ZIP and use **Extract All** in File Explorer. [Excel HTML Paste Releases](https://github.com/SMOKE-19/obsidian-excel-html-paste/releases/latest)
3. Copy the extracted `excel-html-paste` folder into your vault's `.obsidian/plugins/` directory. Create `plugins` if needed.
4. In Obsidian, open **Settings → Community plugins**, turn on community plugins if prompted, and enable **Excel HTML Paste** under **Installed plugins**. Refresh the list if the plugin does not appear.

The standalone ZIP produces this layout.

```text
.obsidian/plugins/excel-html-paste/
  manifest.json
  main.js
  styles.css
```

The plugin ignores any clipboard executable left under `bin/` after upgrading. You can remove that executable if you do not plan to roll back.

## Behavior Notes

- The plugin is desktop-only.
- The plugin uses English UI text by default. When Obsidian's language starts with `ko`, menus, notices, confirmations, and plugin-rendered errors are shown in Korean.
- If the clipboard does not contain `text/html`, paste is aborted.
- If the clipboard does not contain an image, only the HTML source and searchable Markdown index are stored.
- Generated assets are stored under `excel-paste/` in the folder resolved from Obsidian's `attachmentFolderPath` setting. `/` means the Vault root, `./` means the current note's folder, and `./attachments` means an `attachments` folder below the current note's folder. The legacy `assets/excel-paste/` path is used only when the setting cannot be read or is unsafe.
- Dot-prefixed hidden folders such as `.assets` support storage, rendering, HTML copy, replacement, and deletion. The plugin accesses files in these paths directly through the Adapter API, but Obsidian may exclude them from its search index.
- `table.search.md` is a sidecar Markdown file that converts HTML table content into Markdown table text so Obsidian search can index it.
