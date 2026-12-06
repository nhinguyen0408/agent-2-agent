import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import {
  BUILTIN_PACKS,
  STICKER_MAX_BYTES,
  builtinSticker,
  stickerExt,
  type StickerItem,
  type StickerPack,
  type StickerRef,
} from "../shared/emoji";
import { allowPreviewRoot } from "./preview";

const PACK_MAX = 40;
const ITEM_MAX = 300;
const README = `Thư mục sticker của LAN Agents

- Mỗi thư mục con là một gói sticker (tên thư mục = tên gói).
- File ảnh để thẳng ở đây sẽ vào gói "Của tôi".
- Định dạng: png, webp, gif (động được), jpg, svg. Mỗi file tối đa ${Math.round(STICKER_MAX_BYTES / 1024)} KB.
- Ảnh được gửi kèm khi bạn thả sticker, máy kia không cần cài gói.
- Sticker chỉ để xem, không bao giờ đưa vào context của agent.
`;

/** Gói sticker: dựng sẵn (emoji/chữ) + gói ảnh trong dist/stickers và userData/stickers. */
export class StickerShelf {
  readonly userDir: string;
  private readonly appDir: string;
  private readonly cacheDir: string;

  constructor(userData: string, appDir: string) {
    this.userDir = path.join(userData, "stickers");
    this.cacheDir = path.join(userData, "sticker-cache");
    this.appDir = appDir;
    try {
      fs.mkdirSync(this.userDir, { recursive: true });
      fs.mkdirSync(this.cacheDir, { recursive: true });
      const readme = path.join(this.userDir, "README.txt");
      if (!fs.existsSync(readme)) fs.writeFileSync(readme, README, "utf8");
    } catch {
      /* thư mục không ghi được: vẫn chạy với gói dựng sẵn */
    }
    allowPreviewRoot(this.userDir);
    allowPreviewRoot(this.cacheDir);
    allowPreviewRoot(this.appDir);
  }

  list(): StickerPack[] {
    const packs: StickerPack[] = BUILTIN_PACKS.map((pack) => ({ ...pack, items: pack.items.slice() }));
    packs.push(...this.scanRoot(this.appDir, "app", ""));
    packs.push(...this.scanRoot(this.userDir, "me", "Của tôi"));
    return packs.slice(0, PACK_MAX + BUILTIN_PACKS.length);
  }

  /** Sticker để gửi: dựng sẵn thì không có byte, gói ảnh thì kèm base64 + hash. */
  prepare(pack: string, id: string): { ref: StickerRef; data?: string } {
    const builtin = builtinSticker(pack, id);
    if (builtin) return { ref: { pack, id, label: builtin.label } };
    const file = this.resolve(pack, id);
    if (!file) throw new Error("Không tìm thấy sticker này nữa. Bấm tải lại danh sách sticker.");
    const bytes = fs.readFileSync(file);
    if (bytes.length > STICKER_MAX_BYTES) throw new Error(`Sticker quá lớn (tối đa ${Math.round(STICKER_MAX_BYTES / 1024)} KB).`);
    const ext = stickerExt(file);
    const hash = createHash("sha1").update(bytes).digest("hex");
    return {
      ref: { pack, id, label: labelOf(id), hash, ext, path: file },
      data: bytes.toString("base64"),
    };
  }

  /** Lưu ảnh sticker nhận được vào cache theo hash. Trả đường dẫn local hoặc "" nếu không có ảnh. */
  receive(ref: StickerRef, data: unknown): string {
    if (!ref.hash || !ref.ext) return "";
    const target = path.join(this.cacheDir, `${ref.hash}.${ref.ext}`);
    if (fs.existsSync(target)) return target;
    if (typeof data !== "string" || !data) return "";
    if (data.length > Math.ceil((STICKER_MAX_BYTES * 4) / 3) + 8) return "";
    const bytes = Buffer.from(data, "base64");
    if (!bytes.length || bytes.length > STICKER_MAX_BYTES) return "";
    if (createHash("sha1").update(bytes).digest("hex") !== ref.hash) return "";
    try {
      fs.writeFileSync(target, bytes);
      return target;
    } catch {
      return "";
    }
  }

  /** Tìm lại đường dẫn ảnh khi dòng chat đọc từ đĩa (cache hoặc gói gốc). */
  localPath(ref: StickerRef): string {
    if (ref.hash && ref.ext) {
      const cached = path.join(this.cacheDir, `${ref.hash}.${ref.ext}`);
      if (fs.existsSync(cached)) return cached;
    }
    return this.resolve(ref.pack, ref.id) ?? "";
  }

  private resolve(pack: string, id: string): string | null {
    const match = /^(app|me)(?:\/(.+))?$/.exec(pack);
    if (!match) return null;
    const root = match[1] === "app" ? this.appDir : this.userDir;
    const folder = match[2] ?? "";
    if (folder && !safeName(folder)) return null;
    if (!safeName(id) || !stickerExt(id)) return null;
    const file = path.join(root, folder, id);
    try {
      return fs.statSync(file).isFile() ? file : null;
    } catch {
      return null;
    }
  }

  private scanRoot(root: string, prefix: "app" | "me", looseTitle: string): StickerPack[] {
    let entries: fs.Dirent[] = [];
    try {
      entries = fs.readdirSync(root, { withFileTypes: true });
    } catch {
      return [];
    }
    const packs: StickerPack[] = [];
    if (looseTitle) {
      const items = this.scanItems(root);
      if (items.length) packs.push({ id: prefix, title: looseTitle, kind: "image", items });
    }
    const dirs = entries.filter((entry) => entry.isDirectory() && safeName(entry.name)).sort((a, b) => a.name.localeCompare(b.name));
    for (const dir of dirs) {
      if (packs.length >= PACK_MAX) break;
      const items = this.scanItems(path.join(root, dir.name));
      if (items.length) packs.push({ id: `${prefix}/${dir.name}`, title: dir.name, kind: "image", items });
    }
    return packs;
  }

  private scanItems(dir: string): StickerItem[] {
    let names: string[] = [];
    try {
      names = fs.readdirSync(dir);
    } catch {
      return [];
    }
    const items: StickerItem[] = [];
    for (const name of names.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))) {
      if (!stickerExt(name) || !safeName(name)) continue;
      const full = path.join(dir, name);
      try {
        const stat = fs.statSync(full);
        if (!stat.isFile() || stat.size > STICKER_MAX_BYTES) continue;
      } catch {
        continue;
      }
      items.push({ id: name, label: labelOf(name), path: full });
      if (items.length >= ITEM_MAX) break;
    }
    return items;
  }
}

function safeName(name: string): boolean {
  return Boolean(name) && name.length <= 120 && !/[\\/:*?"<>|]/.test(name) && name !== "." && name !== ".." && !name.startsWith(".");
}

function labelOf(file: string): string {
  return file.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 60) || "Sticker";
}
