import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { CliHistoryKind, CliHistoryRecent, CliHistoryRef, CliHistorySession, CliHistoryTurn, Settings } from "../shared/types";
import { cliClientLabel, cliHistoryProvider } from "../shared/types";
import { SqliteFile } from "./sqliteLite";

/**
 * Đọc kho phiên chat local của các CLI:
 * - Claude Code: `~/.claude/projects/<cwd-mã-hoá>/<sessionId>.jsonl`
 * - Codex: `~/.codex/sessions/YYYY/MM/DD/rollout-<ts>-<id>.jsonl`
 * - Cursor CLI: `~/.cursor/chats/<md5(cwd)>/<chatId>/{meta.json,store.db}`
 * Định dạng là nội bộ của từng CLI, có thể đổi theo phiên bản: mọi chỗ đọc đều bỏ qua dòng hỏng thay vì ném lỗi.
 */

const LIST_MAX = 200;
const HEAD_BYTES = 192 * 1024;
const CURSOR_DB_MAX = 64 * 1024 * 1024;
const TITLE_MAX = 120;
const TOOL_TEXT_MAX = 1500;
const EXPORT_MAX = 8 * 1024 * 1024;

type Found = { kind: CliHistoryKind; id: string; file: string; mtime: number; birth: number; bytes: number };

/** id → file của lần liệt kê gần nhất, để xuất/nối phiên không phải quét lại. */
const located = new Map<string, Found>();
const refKey = (ref: CliHistoryRef) => `${ref.kind}:${ref.id}`;

export async function listCliHistory(home = os.homedir()): Promise<CliHistorySession[]> {
  const found = [...(await claudeFiles(home)), ...(await codexFiles(home)), ...(await cursorChats(home))];
  found.sort((a, b) => b.mtime - a.mtime);
  const picked = found.slice(0, LIST_MAX);
  located.clear();
  for (const item of found) located.set(refKey(item), item);
  const out = await Promise.all(
    picked.map(async (item) => {
      try {
        return await describe(item);
      } catch {
        return null;
      }
    }),
  );
  return out.filter((item): item is CliHistorySession => Boolean(item && item.cwd));
}

export async function locateCliHistory(ref: CliHistoryRef, home = os.homedir()): Promise<CliHistorySession> {
  let item = located.get(refKey(ref));
  if (!item || !fs.existsSync(item.file)) {
    await listCliHistory(home);
    item = located.get(refKey(ref));
  }
  if (!item) throw new Error("Không còn thấy phiên này trên máy.");
  const info = await describe(item);
  if (!info.cwd) throw new Error("Phiên này không ghi thư mục làm việc.");
  return info;
}

/** Chép toàn bộ phiên thành Markdown để đính kèm vào chat. */
export async function exportCliHistory(ref: CliHistoryRef, home = os.homedir()): Promise<{ session: CliHistorySession; markdown: string }> {
  const session = await locateCliHistory(ref, home);
  const item = located.get(refKey(ref)) as Found;
  const turns = ref.kind === "claude" ? claudeTurns(item.file) : ref.kind === "codex" ? codexTurns(item.file) : cursorTurns(item.file);
  return { session, markdown: renderMarkdown(session, turns) };
}

/** Vài lượt hỏi/đáp gần nhất của phiên (bỏ tool), để hiện trên khung nhắn tiếp. */
export async function recentCliHistory(ref: CliHistoryRef, limit = 8, home = os.homedir()): Promise<CliHistoryRecent> {
  const session = await locateCliHistory(ref, home);
  const item = located.get(refKey(ref)) as Found;
  const all = ref.kind === "claude" ? claudeTurns(item.file) : ref.kind === "codex" ? codexTurns(item.file) : cursorTurns(item.file);
  const turns: CliHistoryTurn[] = all
    .filter((turn): turn is Turn & { role: "user" | "assistant" } => turn.role !== "tool")
    .slice(-limit)
    .map((turn) => ({ role: turn.role, text: clip(turn.text, 1200), at: turn.at && Number.isFinite(turn.at) ? turn.at : 0 }));
  return { session, turns };
}

/** Lệnh mở lại phiên trong chính client đó (chạy trong thư mục của phiên). */
export function cliResumeCommand(kind: CliHistoryKind, id: string, settings: Settings): string {
  const quote = (command: string) => (/\s/.test(command) ? `"${command}"` : command);
  if (kind === "codex") return `${quote(settings.codexCommand || "codex")} resume ${id}`;
  if (kind === "cursor") return `${quote(settings.cursorCommand || "agent")} --resume=${id}`;
  return `${quote(settings.claudeCommand || "claude")} --resume ${id}`;
}

/** Mở cửa sổ terminal mới ở thư mục `cwd` và chạy sẵn `command` (giữ cửa sổ mở sau khi lệnh thoát). */
export function openTerminal(cwd: string, command: string): void {
  if (!fs.existsSync(cwd)) throw new Error(`Không còn thư mục ${cwd}.`);
  if (/["\r\n]/.test(cwd)) throw new Error("Đường dẫn thư mục không hợp lệ.");
  if (process.platform === "win32") {
    // Tự dựng chuỗi lệnh (windowsVerbatimArguments) vì cmd /c start có luật ngoặc kép riêng. "" đầu là tiêu đề cửa sổ.
    const line = `/d /c start "" /D "${cwd}" cmd.exe /k ${command}`;
    spawn("cmd.exe", [line], { detached: true, stdio: "ignore", windowsVerbatimArguments: true, windowsHide: true }).unref();
    return;
  }
  const shellLine = `cd '${cwd.replace(/'/g, "'\\''")}' && ${command}`;
  if (process.platform === "darwin") {
    const script = `tell application "Terminal" to do script ${JSON.stringify(shellLine)}\ntell application "Terminal" to activate`;
    spawn("osascript", ["-e", script], { detached: true, stdio: "ignore" }).unref();
    return;
  }
  spawn("x-terminal-emulator", ["-e", "bash", "-lc", `${shellLine}; exec bash`], { detached: true, stdio: "ignore" }).unref();
}

// ---------- Tìm file ----------

async function dirs(root: string): Promise<string[]> {
  try {
    const items = await fs.promises.readdir(root, { withFileTypes: true });
    return items.filter((item) => item.isDirectory()).map((item) => path.join(root, item.name));
  } catch {
    return [];
  }
}

async function filesIn(root: string, ext: string): Promise<string[]> {
  try {
    const items = await fs.promises.readdir(root, { withFileTypes: true });
    return items.filter((item) => item.isFile() && item.name.endsWith(ext)).map((item) => path.join(root, item.name));
  } catch {
    return [];
  }
}

async function stamp(kind: CliHistoryKind, id: string, file: string, statFile = file): Promise<Found | null> {
  try {
    const stat = await fs.promises.stat(statFile);
    return { kind, id, file, mtime: stat.mtimeMs, birth: stat.birthtimeMs || stat.ctimeMs, bytes: stat.size };
  } catch {
    return null;
  }
}

async function claudeFiles(home: string): Promise<Found[]> {
  const out: (Found | null)[] = [];
  for (const dir of await dirs(path.join(home, ".claude", "projects"))) {
    for (const file of await filesIn(dir, ".jsonl")) {
      out.push(await stamp("claude", path.basename(file, ".jsonl"), file));
    }
  }
  return out.filter((item): item is Found => Boolean(item && item.bytes > 0));
}

async function codexFiles(home: string): Promise<Found[]> {
  const out: (Found | null)[] = [];
  for (const year of await dirs(path.join(home, ".codex", "sessions"))) {
    for (const month of await dirs(year)) {
      for (const day of await dirs(month)) {
        for (const file of await filesIn(day, ".jsonl")) {
          const match = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jsonl$/i.exec(file);
          if (match) out.push(await stamp("codex", match[1].toLowerCase(), file));
        }
      }
    }
  }
  return out.filter((item): item is Found => Boolean(item && item.bytes > 0));
}

async function cursorChats(home: string): Promise<Found[]> {
  const out: (Found | null)[] = [];
  for (const workspace of await dirs(path.join(home, ".cursor", "chats"))) {
    for (const chat of await dirs(workspace)) {
      const db = path.join(chat, "store.db");
      if (!fs.existsSync(db)) continue;
      out.push(await stamp("cursor", path.basename(chat), chat, db));
    }
  }
  return out.filter((item): item is Found => Boolean(item));
}

// ---------- Thông tin phiên ----------

async function readHead(file: string, bytes = HEAD_BYTES): Promise<string> {
  const handle = await fs.promises.open(file, "r");
  try {
    const buf = Buffer.alloc(bytes);
    const { bytesRead } = await handle.read(buf, 0, bytes, 0);
    const text = buf.subarray(0, bytesRead).toString("utf8");
    // Bỏ dòng cuối có thể bị cắt giữa chừng.
    return bytesRead < bytes ? text : text.slice(0, Math.max(0, text.lastIndexOf("\n")));
  } finally {
    await handle.close();
  }
}

function jsonLines(text: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    try {
      const value = JSON.parse(raw) as unknown;
      if (value && typeof value === "object") out.push(value as Record<string, unknown>);
    } catch {
      /* dòng hỏng */
    }
  }
  return out;
}

const str = (value: unknown): string => (typeof value === "string" ? value : "");
const obj = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
const arr = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

async function describe(item: Found): Promise<CliHistorySession> {
  const base: CliHistorySession = {
    kind: item.kind,
    id: item.id,
    cwd: "",
    branch: "",
    title: "",
    startedAt: item.birth,
    updatedAt: item.mtime,
    bytes: item.bytes,
  };
  if (item.kind === "claude") return describeClaude(item, base);
  if (item.kind === "codex") return describeCodex(item, base);
  return describeCursor(item, base);
}

async function describeClaude(item: Found, base: CliHistorySession): Promise<CliHistorySession> {
  let firstUser = "";
  let named = "";
  for (const line of jsonLines(await readHead(item.file))) {
    if (!base.cwd && str(line.cwd)) base.cwd = str(line.cwd);
    if (!base.branch && str(line.gitBranch) && str(line.gitBranch) !== "HEAD") base.branch = str(line.gitBranch);
    if (line.type === "ai-title" && str(line.aiTitle)) named = str(line.aiTitle);
    if (line.type === "summary" && str(line.summary) && !named) named = str(line.summary);
    const stampText = str(line.timestamp);
    if (stampText && base.startedAt === item.birth) {
      const at = Date.parse(stampText);
      if (Number.isFinite(at)) base.startedAt = at;
    }
    if (!firstUser && line.type === "user" && !line.isSidechain && !line.isMeta) {
      const message = obj(line.message);
      firstUser = typeof message.content === "string" ? message.content : textParts(message.content);
    }
  }
  base.title = cleanTitle(named || firstUser);
  return base;
}

async function describeCodex(item: Found, base: CliHistorySession): Promise<CliHistorySession> {
  let firstUser = "";
  for (const line of jsonLines(await readHead(item.file))) {
    const payload = obj(line.payload);
    if (line.type === "session_meta") {
      base.cwd = str(payload.cwd) || str(arr(payload.runtime_workspace_roots)[0]);
      base.branch = str(obj(payload.git).branch);
      const at = Date.parse(str(payload.timestamp));
      if (Number.isFinite(at)) base.startedAt = at;
      continue;
    }
    if (firstUser) continue;
    if (line.type === "response_item" && payload.type === "message" && payload.role === "user") {
      const text = textParts(payload.content);
      if (!isCodexPreamble(text)) firstUser = text;
    } else if (line.type === "event_msg" && payload.type === "user_message") {
      firstUser = str(payload.message);
    }
  }
  base.title = cleanTitle(firstUser);
  return base;
}

async function describeCursor(item: Found, base: CliHistorySession): Promise<CliHistorySession> {
  try {
    const meta = JSON.parse(await fs.promises.readFile(path.join(item.file, "meta.json"), "utf8")) as Record<string, unknown>;
    base.cwd = str(meta.cwd);
    if (typeof meta.createdAtMs === "number") base.startedAt = meta.createdAtMs;
    if (typeof meta.updatedAtMs === "number") base.updatedAt = Math.max(base.updatedAt, meta.updatedAtMs);
  } catch {
    /* chat cũ không có meta.json */
  }
  const store = cursorStore(item.file);
  if (store) {
    const named = store.name && store.name !== "New Agent" ? store.name : "";
    const first = store.messages.find((message) => message.role === "user" && cursorUserText(message.content));
    base.title = cleanTitle(named || (first ? cursorUserText(first.content) : ""));
    if (!base.cwd) base.cwd = store.cwd;
  }
  return base;
}

function cleanTitle(text: string): string {
  let clean = text.replace(/^\uFEFF/, "").trim();
  // Prompt do chính app này gửi mở đầu bằng "Phiên: <tên phiên>".
  const app = /^Phiên:\s*(.+)$/m.exec(clean);
  if (app && clean.startsWith("Phiên:")) clean = app[1];
  clean = clean.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return clean.length > TITLE_MAX ? `${clean.slice(0, TITLE_MAX - 1)}…` : clean;
}

function isCodexPreamble(text: string): boolean {
  const head = text.trimStart();
  return head.startsWith("<environment_context") || head.startsWith("<user_instructions") || head.startsWith("# AGENTS.md") || head.startsWith("<permissions");
}

function textParts(content: unknown): string {
  if (typeof content === "string") return content;
  return arr(content)
    .map((part) => {
      const item = obj(part);
      if (item.type === "text" || item.type === "input_text" || item.type === "output_text") return str(item.text);
      return "";
    })
    .filter(Boolean)
    .join("\n");
}

// ---------- Nội dung đầy đủ ----------

type Turn = { role: "user" | "assistant" | "tool"; text: string; at?: number };

function clip(text: string, max = TOOL_TEXT_MAX): string {
  const clean = text.trim();
  return clean.length > max ? `${clean.slice(0, max)}\n… (đã cắt ${clean.length - max} ký tự)` : clean;
}

function toolCall(name: string, input: unknown): string {
  let body = "";
  if (typeof input === "string") body = input;
  else if (input !== undefined) {
    try {
      body = JSON.stringify(input);
    } catch {
      body = "";
    }
  }
  return `Gọi tool \`${name || "tool"}\`${body ? `: ${clip(body, 600)}` : ""}`;
}

function readLines(file: string): Record<string, unknown>[] {
  const size = fs.statSync(file).size;
  if (size > 256 * 1024 * 1024) throw new Error("File phiên quá lớn để chép.");
  return jsonLines(fs.readFileSync(file, "utf8"));
}

function claudeTurns(file: string): Turn[] {
  const turns: Turn[] = [];
  for (const line of readLines(file)) {
    if (line.isSidechain || line.isMeta) continue;
    if (line.type !== "user" && line.type !== "assistant") continue;
    const at = Date.parse(str(line.timestamp));
    const message = obj(line.message);
    const content = message.content;
    if (typeof content === "string") {
      if (content.trim()) turns.push({ role: line.type === "user" ? "user" : "assistant", text: content, at });
      continue;
    }
    for (const part of arr(content)) {
      const item = obj(part);
      if (item.type === "text" && str(item.text).trim()) {
        turns.push({ role: line.type === "user" ? "user" : "assistant", text: str(item.text), at });
      } else if (item.type === "tool_use") {
        turns.push({ role: "tool", text: toolCall(str(item.name), item.input), at });
      } else if (item.type === "tool_result") {
        const result = typeof item.content === "string" ? item.content : textParts(item.content);
        if (result.trim()) turns.push({ role: "tool", text: `Kết quả tool:\n${clip(result)}`, at });
      }
    }
  }
  return turns;
}

function codexTurns(file: string): Turn[] {
  const turns: Turn[] = [];
  for (const line of readLines(file)) {
    if (line.type !== "response_item") continue;
    const at = Date.parse(str(line.timestamp));
    const payload = obj(line.payload);
    if (payload.type === "message") {
      const text = textParts(payload.content);
      if (!text.trim()) continue;
      if (payload.role === "user" && !isCodexPreamble(text)) turns.push({ role: "user", text, at });
      else if (payload.role === "assistant") turns.push({ role: "assistant", text, at });
    } else if (payload.type === "function_call" || payload.type === "custom_tool_call" || payload.type === "local_shell_call") {
      turns.push({ role: "tool", text: toolCall(str(payload.name) || str(payload.type), payload.arguments ?? payload.input ?? payload.action), at });
    } else if (payload.type === "function_call_output" || payload.type === "custom_tool_call_output") {
      const output = payload.output;
      const text = typeof output === "string" ? output : str(obj(output).content) || textParts(output);
      if (text.trim()) turns.push({ role: "tool", text: `Kết quả tool:\n${clip(text)}`, at });
    }
  }
  return turns;
}

type CursorMessage = { role: string; content: unknown };

function cursorStore(chatDir: string): { name: string; cwd: string; messages: CursorMessage[] } | null {
  try {
    const dbFile = path.join(chatDir, "store.db");
    if (fs.statSync(dbFile).size > CURSOR_DB_MAX) return null;
    const db = new SqliteFile(fs.readFileSync(dbFile));
    const blobs = new Map<string, Buffer>();
    for (const row of db.rows("blobs")) {
      if (typeof row[0] === "string" && Buffer.isBuffer(row[1])) blobs.set(row[0], row[1]);
    }
    let meta: Record<string, unknown> = {};
    for (const row of db.rows("meta")) {
      if (row[0] !== "0" || typeof row[1] !== "string") continue;
      try {
        meta = JSON.parse(Buffer.from(row[1], "hex").toString("utf8")) as Record<string, unknown>;
      } catch {
        meta = {};
      }
    }
    const root = blobs.get(str(meta.latestRootBlobId));
    const ids = root ? rootMessageIds(root) : [];
    const messages: CursorMessage[] = [];
    for (const id of ids) {
      const blob = blobs.get(id);
      if (!blob || blob[0] !== 0x7b) continue;
      try {
        const parsed = JSON.parse(blob.toString("utf8")) as Record<string, unknown>;
        if (typeof parsed.role === "string") messages.push({ role: parsed.role, content: parsed.content });
      } catch {
        /* blob không phải JSON */
      }
    }
    const info = messages.find((message) => message.role === "user" && /<user_info>/.test(textParts(message.content)));
    const cwd = info ? /Workspace Path:\s*(.+)/.exec(textParts(info.content))?.[1]?.trim() ?? "" : "";
    return { name: str(meta.name), cwd, messages };
  } catch {
    return null;
  }
}

/** Blob gốc là protobuf; trường 1 lặp lại = id (32 byte sha256) của từng tin nhắn theo thứ tự hội thoại. */
function rootMessageIds(root: Buffer): string[] {
  const ids: string[] = [];
  let at = 0;
  while (at < root.length) {
    const tag = root[at++];
    const wire = tag & 7;
    let value = 0;
    let shift = 0;
    let byte = 0;
    do {
      byte = root[at++];
      value += (byte & 0x7f) * 2 ** shift;
      shift += 7;
    } while (byte & 0x80 && at < root.length);
    if (wire === 0) continue;
    if (wire === 1) {
      at += 8;
      continue;
    }
    if (wire === 5) {
      at += 4;
      continue;
    }
    if (wire !== 2) break;
    if (tag >> 3 === 1 && value === 32) ids.push(root.subarray(at, at + 32).toString("hex"));
    at += value;
  }
  return ids;
}

function cursorUserText(content: unknown): string {
  const text = textParts(content);
  if (!text.trim() || /^\s*<user_info>/.test(text)) return "";
  const query = /<user_query>\s*([\s\S]*?)\s*<\/user_query>/.exec(text);
  return (query ? query[1] : text.replace(/<timestamp>[\s\S]*?<\/timestamp>/g, "")).trim();
}

function cursorTurns(chatDir: string): Turn[] {
  const store = cursorStore(chatDir);
  if (!store) throw new Error("Không đọc được kho chat Cursor của phiên này.");
  const turns: Turn[] = [];
  for (const message of store.messages) {
    if (message.role === "user") {
      const text = cursorUserText(message.content);
      if (text) turns.push({ role: "user", text });
      continue;
    }
    if (message.role === "assistant") {
      if (typeof message.content === "string") {
        if (message.content.trim()) turns.push({ role: "assistant", text: message.content });
        continue;
      }
      for (const part of arr(message.content)) {
        const item = obj(part);
        if (item.type === "text" && str(item.text).trim()) turns.push({ role: "assistant", text: str(item.text) });
        else if (item.type === "tool-call") turns.push({ role: "tool", text: toolCall(str(item.toolName), item.args ?? item.input) });
      }
      continue;
    }
    if (message.role === "tool") {
      for (const part of arr(message.content)) {
        const item = obj(part);
        if (item.type !== "tool-result") continue;
        const result = item.result ?? item.output;
        const text = typeof result === "string" ? result : result === undefined ? "" : JSON.stringify(result);
        if (text.trim()) turns.push({ role: "tool", text: `Kết quả tool \`${str(item.toolName) || "tool"}\`:\n${clip(text)}` });
      }
    }
  }
  return turns;
}

// ---------- Markdown ----------

function when(at: number): string {
  return Number.isFinite(at) && at > 0 ? new Date(at).toLocaleString("vi-VN") : "";
}

function fence(text: string): string {
  const longest = Math.max(2, ...[...text.matchAll(/`+/g)].map((match) => match[0].length));
  const mark = "`".repeat(longest + 1);
  return `${mark}text\n${text}\n${mark}`;
}

function renderMarkdown(session: CliHistorySession, turns: Turn[]): string {
  const client = cliClientLabel(cliHistoryProvider(session.kind));
  const head = [
    `# Phiên ${client}: ${session.title || session.id}`,
    "",
    `- Client: ${client}`,
    `- ID phiên: ${session.id}`,
    `- Thư mục làm việc (repo): ${session.cwd}${session.branch ? ` · nhánh ${session.branch}` : ""}`,
    `- Bắt đầu: ${when(session.startedAt)} · cập nhật: ${when(session.updatedAt)}`,
    "",
    "> Đây là bản chép toàn bộ một phiên chat có sẵn trên máy gửi, để làm ngữ cảnh. Đọc hết file này trước khi trả lời về phiên đó. Đường dẫn trong phiên là của máy gửi. Kết quả tool dài đã được cắt bớt.",
    "",
  ];
  const parts: string[] = [];
  let size = head.join("\n").length;
  let index = 0;
  let cut = false;
  for (const turn of turns) {
    let block = "";
    if (turn.role === "tool") {
      block = fence(turn.text);
    } else {
      index += 1;
      const stampText = turn.at ? when(turn.at) : "";
      block = `## ${index}. ${turn.role === "user" ? "Người dùng" : "Agent"}${stampText ? ` · ${stampText}` : ""}\n\n${turn.text.trim()}`;
    }
    size += block.length + 2;
    if (size > EXPORT_MAX) {
      cut = true;
      break;
    }
    parts.push(block);
  }
  if (!parts.length) parts.push("_(Phiên này chưa có tin nhắn đọc được.)_");
  if (cut) parts.push("_(Phiên quá dài, phần cuối đã bị cắt.)_");
  return `${head.join("\n")}\n${parts.join("\n\n")}\n`;
}
