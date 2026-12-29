import { App, MarkdownView, Modal, Notice } from "obsidian";
import { CODE_BLOCK, IndentRepair, planIndentRepair } from "./asset-block";
import { BACKUP_ROOT, NotePlan, backupFolder, noteFingerprint, repairNote } from "./repair-notes";

const PAGE_SIZE = 20;

export class RepairModal extends Modal {
  private closed = false;
  private applying = false;
  private plans: NotePlan[] = [];
  private skipped: string[] = [];

  constructor(
    app: App,
    private t: (key: string) => string,
    private validAsset: (path: string) => Promise<boolean>,
    private finished: () => void
  ) {
    super(app);
  }

  async onOpen(): Promise<void> {
    this.modalEl.addClass("excel-repair-modal");
    this.titleEl.setText(this.t("repairCommand"));
    const status = this.contentEl.createEl("p");
    const files = this.app.vault.getMarkdownFiles();
    for (const [index, file] of files.entries()) {
      if (this.closed) return;
      const path = file.path;
      if (path.startsWith(BACKUP_ROOT + "/") || /(?:^|\/)excel-paste\/[^/]+\/table\.search\.md$/.test(path)) continue;
      if (index % 20 === 0) status.setText(`${this.t("scanning")} ${index + 1} / ${files.length}`);
      try {
        const content = await this.app.vault.cachedRead(file);
        if (!content.includes("```" + CODE_BLOCK)) continue;
        const sections = this.app.metadataCache.getFileCache(file)?.sections;
        if (!sections || file.path !== path) {
          this.skipped.push(`${path} — ${this.t("indexUnavailable")}`);
          continue;
        }
        const lines = content.split("\n");
        const changes: IndentRepair[] = [];
        let lastEnd = -1;
        for (const section of sections) {
          if (section.type !== "code") continue;
          const { start, end } = section.position;
          if (start.line <= lastEnd || end.line < start.line || end.line >= lines.length) {
            this.skipped.push(`${path} — ${this.t("indexUnavailable")}`);
            changes.length = 0;
            break;
          }
          lastEnd = end.line;
          if (lines[start.line]?.trimEnd() !== "```" + CODE_BLOCK) continue;
          const change = planIndentRepair(lines, start.line, end.line);
          if (!change) {
            if (!/^\s*indent:/.test(lines[start.line + 2] ?? "")) {
              this.skipped.push(`${path}:${start.line + 1} — ${this.t("excluded")}`);
            }
          } else if (await this.validAsset(change.metaPath)) {
            changes.push(change);
          } else {
            this.skipped.push(`${path}:${change.start + 1} — ${this.t("invalidAsset")}`);
          }
        }
        if (changes.length) this.plans.push({ file, path, changes, fingerprint: noteFingerprint(content) });
      } catch {
        this.skipped.push(`${path} — ${this.t("readFailed")}`);
      }
    }
    if (!this.closed) this.preview();
  }

  private preview(): void {
    const root = this.contentEl;
    root.empty();
    const choices = this.plans.flatMap(plan => plan.changes.map(change => ({ path: plan.path, change })));
    const selected = new Set<IndentRepair>();
    const eligible = choices.filter(({ change }) => change.kind === "repairable");
    root.createEl("p", { text: choices.length ? this.t("repairHint") : this.t("nothingToRepair") });
    if (this.skipped.length) {
      const details = root.createEl("details");
      details.createEl("summary", { text: `${this.t("skipped")} (${this.skipped.length})` });
      details.createEl("pre", { text: this.skipped.join("\n") });
    }
    if (!choices.length) return;

    const actions = root.createDiv({ cls: "excel-repair-actions" });
    const all = actions.createEl("button", { text: this.t("selectAll") });
    all.disabled = !eligible.length;
    const prev = actions.createEl("button", { text: this.t("prevPage") });
    const count = actions.createSpan();
    const next = actions.createEl("button", { text: this.t("nextPage") });
    const list = root.createDiv({ cls: "excel-repair-list" });
    const footer = root.createDiv({ cls: "excel-repair-actions" });
    footer.createEl("button", { text: this.t("cancelRepair") }).onclick = () => this.close();
    const apply = footer.createEl("button", { cls: "mod-cta" });
    let page = 0;
    const allEligibleSelected = () => eligible.length > 0 && eligible.every(({ change }) => selected.has(change));
    const update = () => {
      all.setText(this.t(allEligibleSelected() ? "selectNone" : "selectAll"));
      apply.setText(`${this.t("applyRepair")} (${selected.size}/${choices.length})`);
      apply.disabled = !selected.size;
    };
    const showPage = () => {
      list.empty();
      list.scrollTop = 0;
      const offset = page * PAGE_SIZE;
      prev.disabled = !page;
      next.disabled = offset + PAGE_SIZE >= choices.length;
      count.setText(`${page + 1} / ${Math.ceil(choices.length / PAGE_SIZE)}`);
      for (const { path, change } of choices.slice(offset, offset + PAGE_SIZE)) {
        const card = list.createDiv({ cls: "excel-repair-choice" });
        const label = card.createEl("label");
        const input = label.createEl("input", { type: "checkbox" });
        input.checked = selected.has(change);
        input.onchange = () => {
          if (input.checked) selected.add(change);
          else selected.delete(change);
          update();
        };
        label.createEl("strong", { text: `${this.t(change.kind)} · ${path}:${change.start + 1}` });
        card.createDiv({ text: this.t(change.reason) });
        for (const [key, text] of [["beforeRepair", change.before], ["afterRepair", change.after]]) {
          card.createDiv({ text: this.t(key), cls: "excel-repair-caption" });
          card.createEl("pre", { text: change.preceding + text + "\n" + change.following });
        }
        const diff = card.createEl("details");
        diff.createEl("summary", { text: this.t("indentDiff") });
        const mark = (sign: string, text: string) => text.split(/\r?\n/).map(line =>
          sign + " " + line.replace(/^[ \t]+/, ws => ws.replace(/ /g, "·").replace(/\t/g, "→"))
        ).join("\n");
        diff.createEl("pre", { text: mark("-", change.before) + "\n" + mark("+", change.after) });
      }
      update();
    };
    prev.onclick = () => { page--; showPage(); };
    next.onclick = () => { page++; showPage(); };
    all.onclick = () => {
      const clear = allEligibleSelected();
      for (const { change } of eligible) {
        if (clear) selected.delete(change);
        else selected.add(change);
      }
      showPage();
    };
    apply.onclick = () => { void this.apply(selected); };
    showPage();
  }

  private async apply(selected: Set<IndentRepair>): Promise<void> {
    if (this.applying || !selected.size) return;
    this.applying = true;
    const folder = backupFolder();
    const root = this.contentEl;
    root.empty();
    const status = root.createEl("p");
    const issues: string[] = [];
    let saved = 0;
    let tables = 0;
    const plans = this.plans.filter(plan => plan.changes.some(change => selected.has(change)));
    for (const [index, plan] of plans.entries()) {
      if (this.closed) break;
      status.setText(`${this.t("applying")} ${index + 1} / ${plans.length}`);
      const result = await repairNote(this.app.vault, plan, selected, folder, original => {
        if (this.closed) return false;
        return this.app.workspace.getLeavesOfType("markdown").every(({ view }) =>
          !(view instanceof MarkdownView) || view.file !== plan.file || view.getMode() !== "source" ||
          view.editor.getValue() === original.replace(/\r\n/g, "\n")
        );
      });
      if (result === "saved") {
        saved++;
        tables += plan.changes.filter(change => selected.has(change)).length;
      } else {
        issues.push(`${plan.path} — ${this.t(result)}`);
      }
    }
    const summary = `${this.t("savedNotes")} ${saved}/${plans.length} · ${this.t("savedTables")} ${tables}/${selected.size}`;
    this.applying = false;
    if (this.closed) {
      new Notice(`${summary}\n${folder}`, 10000);
      this.finished();
      return;
    }
    status.setText(summary);
    if (saved || issues.length) root.createEl("p", { text: `${this.t("backupPath")} ${folder}` });
    if (issues.length) root.createEl("pre", { text: issues.join("\n") });
    root.createEl("button", { text: this.t("closeRepair") }).onclick = () => this.close();
  }

  onClose(): void {
    this.closed = true;
    this.contentEl.empty();
    if (!this.applying) this.finished();
  }
}
