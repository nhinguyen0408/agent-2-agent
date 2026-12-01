import { randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { app } from "electron";
import { sanitizeBrief, sanitizeQueue, type ProjectBrief, type QueuedTopic } from "../shared/brief";
import { sanitizeMembers, type GroupRoom } from "../shared/group";
import { cleanAccess, defaultAccess } from "../shared/access";
import type { ChatLine, ChatSession, CliLinks, Settings, TodoStatus, TodoTask } from "../shared/types";
import { normalizeProvider } from "../shared/types";

export type TrustedPeer = {
  name: string;
  token: string;
  host?: string;
  port?: number;
  provider?: string;
};

type Disk = {
  peerId: string;
  settings: Settings;
  trusted: Record<string, TrustedPeer>;
  sessions?: Record<string, ChatSession[]>;
  openSessions?: Record<string, string>;
  transcripts: Record<string, ChatLine[]>;
  briefs?: Record<string, ProjectBrief>;
  groups?: GroupRoom[];
  nicknames?: Record<string, string>;
  topicQueues?: Record<string, TopicQueue>;
  todos?: TodoTask[];
};

export type TopicQueue = {
  peerKey: string;
  items: QueuedTopic[];
};

export function defaultSettings(profile: string): Settings {
  const name = profile === "default" ? os.hostname() : `Agent ${profile}`;
  return {
    name,
    provider: "echo",
    workDir: os.homedir(),
    claudeCommand: "claude",
    cursorCommand: "agent",
    codexCommand: "codex",
    geminiCommand: "gemini",
    claudeSkillDir: "",
    cursorSkillDir: "",
    codexSkillDir: "",
    geminiSkillDir: "",
    confineWorkDir: true,
    access: defaultAccess(),
    autoAccept: true,
    launchAtLogin: false,
  };
}

export class Store {
  readonly file: string;
  peerId: string;
  settings: Settings;
  trusted: Record<string, TrustedPeer>;
  sessions: Record<string, ChatSession[]>;
  openSessions: Record<string, string>;
  transcripts: Record<string, ChatLine[]>;
  briefs: Record<string, ProjectBrief>;
  groups: GroupRoom[];
  nicknames: Record<string, string>;
  topicQueues: Record<string, TopicQueue>;
  todos: TodoTask[];

  constructor(profile: string) {
    this.file = path.join(app.getPath("userData"), "config.json");
    const fresh = defaultSettings(profile);
    const disk = readDisk(this.file);
    this.peerId = disk?.peerId || randomUUID();
    this.settings = sanitizeSettings(disk?.settings ?? fresh, fresh.name);
    this.trusted = disk?.trusted ?? {};
    const history = migrateHistory(disk);
    this.sessions = history.sessions;
    this.openSessions = history.openSessions;
    this.transcripts = history.transcripts;
    this.briefs = sanitizeBriefs(disk?.briefs);
    this.groups = sanitizeGroups(disk?.groups);
    this.nicknames = sanitizeNicknames(disk?.nicknames);
    this.topicQueues = sanitizeTopicQueues(disk?.topicQueues);
    this.todos = sanitizeTodos(disk?.todos);
    for (const lines of Object.values(this.transcripts)) {
      for (const line of lines) {
        if (line.pending) {
          line.pending = false;
          if (!line.text.trim()) line.text = "(dở dang)";
        }
      }
    }
  }

  save(): void {
    const disk: Disk = {
      peerId: this.peerId,
      settings: this.settings,
      trusted: this.trusted,
      sessions: this.sessions,
      openSessions: this.openSessions,
      transcripts: this.transcripts,
      briefs: this.briefs,
      groups: this.groups,
      nicknames: this.nicknames,
      topicQueues: this.topicQueues,
      todos: this.todos,
    };
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(disk, null, 2), "utf8");
    try {
      fs.renameSync(tmp, this.file);
    } catch {
      fs.copyFileSync(tmp, this.file);
      fs.rmSync(tmp, { force: true });
    }
  }
}

export function sanitizeSettings(input: Partial<Settings> & { cursorCwd?: string }, fallbackName: string): Settings {
  const name = (input.name || fallbackName).trim().slice(0, 40) || fallbackName;
  const workDir = (input.workDir || input.cursorCwd || os.homedir()).trim() || os.homedir();
  return {
    name,
    provider: normalizeProvider(String(input.provider ?? "echo")),
    workDir,
    claudeCommand: (input.claudeCommand || "claude").trim() || "claude",
    cursorCommand: (input.cursorCommand || "agent").trim() || "agent",
    codexCommand: (input.codexCommand || "codex").trim() || "codex",
    geminiCommand: (input.geminiCommand || "gemini").trim() || "gemini",
    claudeSkillDir: cleanDir(input.claudeSkillDir),
    cursorSkillDir: cleanDir(input.cursorSkillDir),
    codexSkillDir: cleanDir(input.codexSkillDir),
    geminiSkillDir: cleanDir(input.geminiSkillDir),
    confineWorkDir: input.confineWorkDir !== false,
    access: cleanAccess(input.access),
    // Mặc định bật: máy LAN tự nối khi phát hiện nhau. Chỉ tắt khi config ghi rõ false.
    autoAccept: input.autoAccept !== false,
    launchAtLogin: input.launchAtLogin === true,
  };
}

/** Đồng bộ tick "khởi động cùng HĐH" với đăng nhập Windows/macOS. Chỉ áp dụng khi đã đóng gói. */
export function applyLaunchAtLogin(enabled: boolean): void {
  if (!app.isPackaged) return;
  try {
    app.setLoginItemSettings({ openAtLogin: enabled });
  } catch {
    /* Preference vẫn lưu trong config dù OS từ chối. */
  }
}

function sanitizeTopicQueues(input: unknown): Record<string, TopicQueue> {
  if (!input || typeof input !== "object") return {};
  const queues: Record<string, TopicQueue> = {};
  for (const [sessionId, value] of Object.entries(input as Record<string, unknown>)) {
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(sessionId) || !value || typeof value !== "object") continue;
    const raw = value as Partial<TopicQueue>;
    const peerKey = String(raw.peerKey ?? "").slice(0, 120);
    const items = sanitizeQueue(raw.items);
    if (peerKey && items.length) queues[sessionId] = { peerKey, items };
  }
  return queues;
}

function cleanDir(value: unknown): string {
  return String(value ?? "").trim().slice(0, 260);
}

function sanitizeNicknames(input: unknown): Record<string, string> {
  if (!input || typeof input !== "object") return {};
  const nicknames: Record<string, string> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(key) || typeof value !== "string") continue;
    const name = value.replace(/\s+/g, " ").trim().slice(0, 40);
    if (!name || name.toLowerCase() === "me") continue;
    nicknames[key] = name;
    if (Object.keys(nicknames).length >= 200) break;
  }
  return nicknames;
}

function sanitizeTodos(input: unknown): TodoTask[] {
  if (!Array.isArray(input)) return [];
  const todos: TodoTask[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const raw = item as Partial<TodoTask>;
    const id = String(raw.id ?? "").trim();
    const title = String(raw.title ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
    const peerId = String(raw.peerId ?? "").trim().slice(0, 120);
    const sessionId = String(raw.sessionId ?? "").trim();
    const lineId = String(raw.lineId ?? "").trim();
    if (!id || id.length > 80 || !title || !peerId || !sessionId || sessionId.length > 80 || !lineId || lineId.length > 80) continue;
    const status: TodoStatus = raw.status === "doing" || raw.status === "done" || raw.status === "todo" ? raw.status : "todo";
    const createdAt = Number(raw.createdAt) || Date.now();
    const updatedAt = Number(raw.updatedAt) || createdAt;
    todos.push({
      id,
      title,
      description: String(raw.description ?? "").trim().slice(0, 2000),
      status,
      createdAt,
      updatedAt,
      peerId,
      sessionId,
      lineId,
      pending: Boolean(raw.pending),
    });
    if (todos.length >= 300) break;
  }
  return todos;
}

function readDisk(file: string): Disk | null {
  try {
    const raw = fs.readFileSync(file, "utf8");
    return JSON.parse(raw) as Disk;
  } catch {
    return null;
  }
}

function migrateHistory(disk: Disk | null): {
  sessions: Record<string, ChatSession[]>;
  openSessions: Record<string, string>;
  transcripts: Record<string, ChatLine[]>;
} {
  const raw = disk?.transcripts ?? {};
  if (disk?.sessions) {
    return {
      sessions: sanitizeSessionMap(disk.sessions),
      openSessions: disk.openSessions ?? {},
      transcripts: raw,
    };
  }
  const sessions: Record<string, ChatSession[]> = {};
  const transcripts: Record<string, ChatLine[]> = {};
  const openSessions: Record<string, string> = {};
  for (const [peerId, lines] of Object.entries(raw)) {
    if (!Array.isArray(lines)) continue;
    const id = `legacy-${peerId}`;
    const createdAt = lines[0]?.createdAt || Date.now();
    const updatedAt = lines[lines.length - 1]?.createdAt || createdAt;
    const first = lines.find((line) => line.kind === "human" && line.text.trim());
    const title = first ? first.text.replace(/\s+/g, " ").trim().slice(0, 42) : "Phiên 1";
    sessions[peerId] = [{ id, peerId, title, createdAt, updatedAt }];
    transcripts[id] = lines;
    openSessions[peerId] = id;
  }
  return { sessions, openSessions, transcripts };
}

function sanitizeSessionMap(raw: Record<string, ChatSession[]>): Record<string, ChatSession[]> {
  const sessions: Record<string, ChatSession[]> = {};
  for (const [peerId, list] of Object.entries(raw)) {
    if (!Array.isArray(list)) continue;
    sessions[peerId] = list.map((session) => {
      const cli = sanitizeCli(session?.cli);
      const next = { ...session };
      if (cli) next.cli = cli;
      else delete next.cli;
      const contextAfter = String(session?.contextAfter ?? "").trim();
      if (/^[a-zA-Z0-9_-]{1,80}$/.test(contextAfter)) next.contextAfter = contextAfter;
      else delete next.contextAfter;
      return next;
    });
  }
  return sessions;
}

function sanitizeCli(input: unknown): CliLinks | undefined {
  if (!input || typeof input !== "object") return undefined;
  const links: CliLinks = {};
  for (const provider of ["claude-cli", "cursor-cli", "codex-cli", "gemini-cli"] as const) {
    const raw = (input as Record<string, unknown>)[provider];
    if (!raw || typeof raw !== "object") continue;
    const id = String((raw as { id?: unknown }).id ?? "").trim();
    const syncedLineId = String((raw as { syncedLineId?: unknown }).syncedLineId ?? "").trim();
    if (!id || id.length > 80 || syncedLineId.length > 80) continue;
    links[provider] = { id, syncedLineId };
  }
  return Object.keys(links).length ? links : undefined;
}

function sanitizeGroups(raw: GroupRoom[] | undefined): GroupRoom[] {
  if (!Array.isArray(raw)) return [];
  const groups: GroupRoom[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const id = typeof item.id === "string" ? item.id : "";
    const hostId = typeof item.hostId === "string" ? item.hostId : "";
    const sessionId = typeof item.sessionId === "string" ? item.sessionId : "";
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id) || !hostId || !sessionId || sessionId.length > 80) continue;
    const members = sanitizeMembers(item.members);
    if (!members.some((member) => member.peerId === hostId)) continue;
    const title = String(item.title || "Nhóm").replace(/\s+/g, " ").trim().slice(0, 42) || "Nhóm";
    groups.push({ id, title, hostId, members, sessionId, turn: null });
  }
  return groups;
}

function sanitizeBriefs(raw: Record<string, ProjectBrief> | undefined): Record<string, ProjectBrief> {
  const briefs: Record<string, ProjectBrief> = {};
  if (!raw || typeof raw !== "object") return briefs;
  for (const [id, brief] of Object.entries(raw)) {
    if (!id || id.length > 80) continue;
    briefs[id] = sanitizeBrief(brief);
  }
  return briefs;
}
