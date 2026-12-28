import { createHash, randomBytes } from "crypto";
import type { TFile, Vault } from "obsidian";
import type { IndentRepair } from "./asset-block";

export const BACKUP_ROOT = ".excel-html-paste-backups";

export interface NotePlan {
  file: TFile;
  path: string;
  fingerprint: string;
  changes: IndentRepair[];
}

export function noteFingerprint(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

export function backupFolder(): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  return `${BACKUP_ROOT}/${timestamp}-${randomBytes(6).toString("hex")}`;
}

export type RepairStatus = "saved" | "changed" | "backupFailed" | "writeFailed";

// All selected blocks in one note share a single original and a single atomic edit.
export async function repairNote(
  vault: Vault,
  plan: NotePlan,
  selected: Set<IndentRepair>,
  folder: string,
  canWrite: (original: string) => boolean
): Promise<RepairStatus> {
  const { file, path, fingerprint } = plan;
  const changes = plan.changes.filter(change => selected.has(change));
  if (!changes.length || file.path !== path) return "changed";
  const destination = `${folder}/${path}.bak`;
  const adapter = vault.adapter;
  let original: string;
  let replacement: string;
  try {
    const raw = await vault.readBinary(file);
    original = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(raw);
    if (noteFingerprint(original) !== fingerprint || file.path !== path || !canWrite(original)) {
      return "changed";
    }
    const lines = original.split("\n");
    for (const change of changes.reverse()) {
      const first = change.start - 1;
      if (lines.slice(first, change.end + 1).join("\n") !== change.before) return "changed";
      lines.splice(first, change.end - first + 1, change.after);
    }
    replacement = lines.join("\n");
    if (await adapter.exists(destination)) return "backupFailed";
    const parent = destination.slice(0, destination.lastIndexOf("/"));
    if (!(await adapter.exists(parent))) await adapter.mkdir(parent);
    await adapter.writeBinary(destination, raw);
    const copy = await adapter.readBinary(destination);
    if (!Buffer.from(copy).equals(Buffer.from(raw))) return "backupFailed";
  } catch {
    return "backupFailed";
  }

  const changed = new Error("Stale preview");
  try {
    await vault.process(file, current => {
      if (current !== original || file.path !== path || !canWrite(current)) throw changed;
      return replacement;
    });
    return "saved";
  } catch (error) {
    return error === changed ? "changed" : "writeFailed";
  }
}
