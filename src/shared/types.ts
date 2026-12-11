import type { CodingLive, CodingStep, CodingViewSnap } from "./codingLive";
import type { ProjectBrief, QueuedTopic } from "./brief";
import type { DiscussFile } from "./discuss";
import type { ReactionMark, StickerPack, StickerRef } from "./emoji";
import type { GroupRoom, MentionRef, TurnTicket } from "./group";
import type { FileRef, WorkFile } from "./preview";

export type { BriefFile, ProjectBrief, QueuedTopic } from "./brief";
export type { DiscussFile, DiscussKind } from "./discuss";
export type { ReactionBy, ReactionMark, StickerItem, StickerPack, StickerRef } from "./emoji";
export type { GroupMember, GroupRoom, MentionRef, TurnTicket } from "./group";
export type { FileRef, WorkFile } from "./preview";

/** Chat 1-1: khóa composer ngắn khi agent đang trả lời (ms). Nhóm không khóa. */
export const REPLY_WAIT_MS = 15_000;
/** Số lượt agent xếp hàng tối đa trên một máy (1 đang chạy + chờ). */
export const REPLY_QUEUE_MAX = 5;
/** Chống @ trùng cùng một tin gọi trong khoảng này khi đã có lượt chờ. */
export const REPLY_DEBOUNCE_MS = 3_000;
/** Nhóm lớn: số tin gần nhất giữ trong prompt (kèm tin @ mình). */
export const GROUP_FOCUS_RECENT = 40;
export const DEFAULT_PORT = 3940;
export const PORT_SPAN = 30;
export const DISCOVERY_PORT = 41234;
export const MULTICAST_ADDR = "239.255.77.77";

export const IPC = {
  state: "lan:state",
  notice: "lan:notice",
  getState: "lan:get-state",
  watch: "lan:watch",
  saveSettings: "lan:save-settings",
  connect: "lan:connect",
  connectAddress: "lan:connect-address",
  disconnect: "lan:disconnect",
  accept: "lan:accept",
  reject: "lan:reject",
  send: "lan:send",
  pickDiscuss: "lan:pick-discuss",
  dialogue: "lan:dialogue",
  stop: "lan:stop",
  gateAnswer: "lan:gate-answer",
  gateNote: "lan:gate-note",
  gateReply: "lan:gate-reply",
  pickCwd: "lan:pick-cwd",
  rescanClis: "lan:rescan-clis",
  cliInstall: "lan:cli-install",
  cliLogin: "lan:cli-login",
  cliCancel: "lan:cli-cancel",
  cliInput: "lan:cli-input",
  cliTerminal: "lan:cli-terminal",
  activity: "lan:activity",
  sendFile: "lan:send-file",
  sendFileData: "lan:send-file-data",
  openPreview: "lan:open-preview",
  showPreview: "lan:show-preview",
  previewFile: "lan:preview-file",
  listWorkFiles: "lan:list-work-files",
  createSession: "lan:create-session",
  openSession: "lan:open-session",
  renameSession: "lan:rename-session",
  setSessionIntro: "lan:set-session-intro",
  saveBrief: "lan:save-brief",
  pickBriefFiles: "lan:pick-brief-files",
  addBriefFiles: "lan:add-brief-files",
  removeBriefFile: "lan:remove-brief-file",
  openBriefFile: "lan:open-brief-file",
  startBrief: "lan:start-brief",
  extendBrief: "lan:extend-brief",
  queueTopic: "lan:queue-topic",
  dropTopic: "lan:drop-topic",
  createGroup: "lan:create-group",
  inviteGroup: "lan:invite-group",
  leaveGroup: "lan:leave-group",
  renameGroup: "lan:rename-group",
  setMemberRole: "lan:set-member-role",
  setNickname: "lan:set-nickname",
  deleteSession: "lan:delete-session",
  summarizeSession: "lan:summarize-session",
  summarizeSelection: "lan:summarize-selection",
  createTodo: "lan:create-todo",
  updateTodo: "lan:update-todo",
  deleteTodo: "lan:delete-todo",
  endAgentSession: "lan:end-agent-session",
  codingLive: "lan:coding-live",
  codingView: "lan:coding-view",
  codingViewClosed: "lan:coding-view-closed",
  toggleCodingView: "lan:toggle-coding-view",
  codingReplay: "lan:coding-replay",
  deleteCodingLog: "lan:delete-coding-log",
  react: "lan:react",
  sendSticker: "lan:send-sticker",
  listStickers: "lan:list-stickers",
  openStickerDir: "lan:open-sticker-dir",
  listCliHistory: "lan:list-cli-history",
  shareCliHistory: "lan:share-cli-history",
  recentCliHistory: "lan:recent-cli-history",
  runCliHistory: "lan:run-cli-history",
  stopCliHistory: "lan:stop-cli-history",
  openCliTerminal: "lan:open-cli-terminal",
  cliHistoryRun: "lan:cli-history-run",
} as const;

/** Client có kho phiên chat local mà app đọc được. */
export type CliHistoryKind = "claude" | "codex" | "cursor";

/** Một phiên chat có sẵn trên máy này, đọc từ kho của CLI (~/.claude, ~/.codex, ~/.cursor). */
export type CliHistorySession = {
  kind: CliHistoryKind;
  id: string;
  /** Thư mục làm việc (repo) của phiên. */
  cwd: string;
  branch: string;
  title: string;
  startedAt: number;
  updatedAt: number;
  bytes: number;
};

export type CliHistoryRef = { kind: CliHistoryKind; id: string };

export type CliHistoryTurn = { role: "user" | "assistant"; text: string; at: number };

/** Phiên và vài lượt hỏi/đáp gần nhất của nó (không gồm tool). */
export type CliHistoryRecent = { session: CliHistorySession; turns: CliHistoryTurn[] };

/** Tiến độ một lượt nhắn tiếp phiên CLI chạy riêng (không qua chat): `text` là toàn bộ chữ đã có. */
export type CliHistoryRunEvent = { runId: string; text: string; done: boolean; error?: string };

export function cliHistoryProvider(kind: CliHistoryKind): ProviderId {
  if (kind === "claude") return "claude-cli";
  if (kind === "codex") return "codex-cli";
  return "cursor-cli";
}

export function isCliHistoryKind(value: unknown): value is CliHistoryKind {
  return value === "claude" || value === "codex" || value === "cursor";
}

export type ActivityPatch = {
  typing?: boolean;
  replying?: boolean;
  sessionId?: string;
  fromPeerId?: string;
  fromName?: string;
  groupId?: string;
};

export type GateVerdict = "allow" | "deny" | "allow-run";

/** Thẻ chờ chủ máy: `tool` = agent xin chạy một tool rủi ro; `question` = agent hỏi chủ máy (lệnh curl /agent-ask). */
export type GateAsk = {
  id: string;
  kind: "tool" | "question";
  peerKey: string;
  sessionId: string;
  tool: string;
  detail: string;
  /** Câu hỏi: lựa chọn agent gợi ý (có thể rỗng). */
  options: string[];
  /** Tên quyền khớp, kèm "(đang tắt)" nếu chưa cấp. */
  roles: string[];
  level: number;
  at: number;
  until: number;
};

/** Ý kiến chủ máy gửi thêm cho agent đang chạy. */
export type GateNote = {
  id: string;
  sessionId: string;
  text: string;
  at: number;
  /** waiting: chờ lần gọi tool kế tiếp · sent: đã chèn vào lượt đang chạy · queued: gửi thành tin nhắn cho lượt sau. */
  state: "waiting" | "sent" | "queued";
};

/** Lượt agent đang chạy trên máy này. `live`: CLI nhận ý kiến ngay giữa lượt (hook Claude). */
export type GateRun = { peerKey: string; sessionId: string; live: boolean };

export type GateView = { asks: GateAsk[]; notes: GateNote[]; runs: GateRun[] };

export type PeerActivity = {
  typing: boolean;
  replying: boolean;
  typingSessionId: string;
  replyingSessionId: string;
};

export type ProviderId = "echo" | "claude-cli" | "cursor-cli" | "codex-cli" | "gemini-cli";

export type Settings = {
  name: string;
  provider: ProviderId;
  workDir: string;
  claudeCommand: string;
  cursorCommand: string;
  codexCommand: string;
  geminiCommand: string;
  claudeSkillDir: string;
  cursorSkillDir: string;
  codexSkillDir: string;
  geminiSkillDir: string;
  confineWorkDir: boolean;
  access: string[];
  autoAccept: boolean;
  /** Khởi động app khi đăng nhập hệ điều hành. */
  launchAtLogin: boolean;
};

export type LinkStatus =
  | "none"
  | "connecting"
  | "pending-in"
  | "pending-out"
  | "connected";

export type CliId = "claude" | "cursor" | "codex" | "gemini";

export type CliToolState = {
  id: CliId;
  label: string;
  installed: boolean;
  path: string | null;
  loggedIn: boolean | null;
};

/** Tác vụ cài/đăng nhập CLI chạy nền. percent ước lượng theo bước, dùng % thật khi bộ cài có in ra. */
export type CliJob = {
  id: CliId;
  kind: "install" | "login";
  status: "running" | "done" | "error";
  percent: number;
  step: string;
  url: string | null;
  askInput: boolean;
  error: string;
  startedAt: number;
};

export type CliReport = {
  claude: CliToolState;
  cursor: CliToolState;
  codex: CliToolState;
  gemini: CliToolState;
};

export type PeerView = {
  peerId: string;
  name: string;
  host: string;
  port: number;
  provider: string;
  clis: string;
  discovered: boolean;
  viaLocalhost: boolean;
  status: LinkStatus;
  token: string | null;
};

export type CliLink = {
  id: string;
  syncedLineId: string;
};

export type CliLinks = Partial<Record<Exclude<ProviderId, "echo">, CliLink>>;

export type ChatSession = {
  id: string;
  peerId: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  pinned?: boolean;
  cli?: CliLinks;
  contextAfter?: string;
  /** Mô tả mở đầu của phiên: dùng làm gì, ngữ cảnh, tài liệu ở đâu. Đưa vào prompt mọi lượt. */
  intro?: string;
};

export const SESSION_INTRO_CAP = 3000;

export function cleanSessionIntro(value: unknown): string {
  return String(value ?? "").replace(/\r\n?/g, "\n").trim().slice(0, SESSION_INTRO_CAP);
}

export type ChatReplyRef = {
  id: string;
  fromName: string;
  text: string;
  kind: "human" | "agent" | "system";
  /** Tin gốc là sticker: chỉ hiện trích dẫn, không đưa vào prompt. */
  sticker?: boolean;
};

export type ChatDigest = {
  mode: "detail" | "brief";
  title: string;
  byName: string;
  byPeerId: string;
  sourceCount: number;
  request?: string;
};

export type TodoStatus = "todo" | "doing" | "done";

export type TodoTask = {
  id: string;
  title: string;
  description: string;
  status: TodoStatus;
  createdAt: number;
  updatedAt: number;
  peerId: string;
  sessionId: string;
  lineId: string;
  pending?: boolean;
};

export type ChatLine = {
  id: string;
  fromPeerId: string;
  fromName: string;
  kind: "human" | "agent" | "system";
  text: string;
  pending: boolean;
  createdAt: number;
  file?: FileRef;
  codingLog?: string;
  attachment?: DiscussFile;
  mentions?: MentionRef[];
  aside?: boolean;
  digest?: ChatDigest;
  replyTo?: ChatReplyRef;
  /** Reaction emoji. Chỉ để hiển thị, không vào context agent. */
  reactions?: ReactionMark[];
  /** Dòng sticker (text rỗng). Không vào context agent. */
  sticker?: StickerRef;
};

export type AppState = {
  self: {
    peerId: string;
    name: string;
    profile: string;
    provider: ProviderId;
    host: string;
    port: number;
  };
  settings: Settings;
  localClis: CliReport;
  cliJobs: CliJob[];
  activity: Record<string, PeerActivity>;
  peers: PeerView[];
  sessions: ChatSession[];
  openSession: Record<string, string>;
  unreadSessions: string[];
  transcripts: Record<string, ChatLine[]>;
  briefs: Record<string, ProjectBrief>;
  queues: Record<string, QueuedTopic[]>;
  groups: GroupRoom[];
  nicknames: Record<string, string>;
  todos: TodoTask[];
  /** Số lượt agent đang chạy + chờ theo peerKey / group:<id>. */
  replyQueues: Record<string, number>;
  /** Thẻ duyệt tool + ý kiến bổ sung cho agent máy này. */
  gate: GateView;
  logs: string[];
};

export type WireChat = {
  id: string;
  fromPeerId: string;
  fromName: string;
  kind: "human" | "agent";
  text: string;
  createdAt: number;
  dialogue?: { repliesLeft: number };
  sessionId?: string;
  sessionTitle?: string;
  brief?: ProjectBrief;
  attachment?: { name: string; kind: DiscussFile["kind"]; excerpt: string };
  groupId?: string;
  mentions?: MentionRef[];
  defer?: boolean;
  turn?: TurnTicket | null;
  cue?: boolean;
  queue?: "topic" | "ping";
  replyTo?: ChatReplyRef;
};

/** Thả / gỡ reaction (event `react`, nhóm: `group-react`). */
export type WireReact = {
  lineId: string;
  sessionId: string;
  emoji: string;
  on: boolean;
  fromPeerId: string;
  fromName: string;
  groupId?: string;
};

/** Sticker (event `sticker`, nhóm: `group-sticker`). `data` = base64 ảnh khi là gói ảnh. */
export type WireSticker = {
  id: string;
  fromPeerId: string;
  fromName: string;
  createdAt: number;
  sessionId: string;
  sessionTitle?: string;
  groupId?: string;
  sticker: StickerRef;
  data?: string;
};

export type WireGroup = {
  id: string;
  title: string;
  hostId: string;
  members: GroupRoom["members"];
  sessionId: string;
  sessionTitle?: string;
  history?: WireChat[];
  sessions?: { id: string; title: string; createdAt: number; intro?: string; history?: WireChat[] }[];
};

export type WireGroupTurn = {
  groupId: string;
  sessionId?: string;
  turn: TurnTicket | null;
  go?: boolean;
};

export type PhaseReportStatus = "done" | "spent" | "change";

/** Máy có vai báo host: xong pha song song, hết lượt, hoặc xin đổi contract. */
export type WirePhaseReport = {
  groupId: string;
  sessionId: string;
  seq: number;
  status: PhaseReportStatus;
  reason?: string;
};

export type WireBrief = {
  sessionId: string;
  sessionTitle?: string;
  brief: ProjectBrief;
};

export type WireResume = {
  sessionId: string;
  sessionTitle?: string;
};

export type WireDelta = {
  id: string;
  fromPeerId: string;
  fromName: string;
  text: string;
  createdAt: number;
  sessionId?: string;
  groupId?: string;
};

export type HelloPayload = {
  peerId: string;
  name: string;
  provider: string;
  token: string;
  port: number;
  initiatedBy: string;
};

export type ChatNotice = {
  peerId: string;
  sessionId: string;
  title: string;
  body: string;
  open?: boolean;
};

export type HelloAck =
  | { ok: true; token: string; name: string }
  | { ok: false; pending?: boolean; error?: string };

export type LanApi = {
  getState: () => Promise<AppState>;
  watch: (peerId: string, sessionId: string) => Promise<void>;
  saveSettings: (settings: Settings) => Promise<AppState>;
  connect: (peerId: string) => Promise<void>;
  connectAddress: (host: string, port: number) => Promise<void>;
  disconnect: (peerId: string) => Promise<void>;
  accept: (peerId: string) => Promise<void>;
  reject: (peerId: string) => Promise<void>;
  send: (peerId: string, text: string, attachmentPath?: string, replyToId?: string) => Promise<void>;
  pickDiscuss: () => Promise<string | null>;
  dialogue: (peerId: string, topic: string, replies: number) => Promise<void>;
  saveBrief: (peerId: string, patch: { topic: string; goal: string; turnLimit: number; coding?: boolean; phased?: boolean }) => Promise<AppState>;
  pickBriefFiles: () => Promise<string[]>;
  addBriefFiles: (peerId: string, paths: string[]) => Promise<AppState>;
  removeBriefFile: (peerId: string, name: string) => Promise<AppState>;
  openBriefFile: (sessionId: string, name: string) => Promise<FileRef | null>;
  startBrief: (peerId: string) => Promise<AppState>;
  extendBrief: (peerId: string, extra?: number) => Promise<AppState>;
  queueTopic: (peerId: string, topic: string, goal: string) => Promise<AppState>;
  dropTopic: (peerId: string, id: string) => Promise<AppState>;
  createGroup: () => Promise<AppState>;
  inviteGroup: (groupId: string, peerId: string) => Promise<AppState>;
  leaveGroup: (groupId: string, peerId?: string) => Promise<AppState>;
  renameGroup: (groupId: string, title: string) => Promise<AppState>;
  setMemberRole: (groupId: string, peerId: string, role: string) => Promise<AppState>;
  setNickname: (peerId: string, nickname: string) => Promise<AppState>;
  deleteSession: (peerId: string, sessionId: string) => Promise<AppState>;
  summarizeSession: (peerId: string, sessionId: string) => Promise<void>;
  summarizeSelection: (
    peerId: string,
    sessionId: string,
    lineIds: string[],
    mode: "detail" | "brief",
    request?: string,
  ) => Promise<void>;
  createTodo: (peerId: string, sessionId: string, lineId: string, title: string) => Promise<AppState>;
  updateTodo: (id: string, patch: { title?: string; status?: TodoStatus; description?: string }) => Promise<AppState>;
  deleteTodo: (id: string) => Promise<AppState>;
  endAgentSession: (peerId: string) => Promise<AppState>;
  stop: (peerId: string) => Promise<void>;
  /** Trả lời thẻ duyệt tool của agent máy này. */
  gateAnswer: (askId: string, verdict: GateVerdict) => Promise<void>;
  /** Chủ máy bổ sung ý kiến cho agent máy này đang chạy trong phiên. */
  gateNote: (sessionId: string, text: string) => Promise<void>;
  /** Trả lời câu hỏi agent máy này đặt ra (rỗng = bỏ qua, để agent tự quyết). */
  gateReply: (askId: string, text: string) => Promise<void>;
  pickCwd: () => Promise<string | null>;
  rescanClis: () => Promise<AppState>;
  cliInstall: (id: CliId) => Promise<AppState>;
  cliLogin: (id: CliId) => Promise<AppState>;
  cliCancel: (id: CliId) => Promise<AppState>;
  cliInput: (id: CliId, text: string) => Promise<AppState>;
  cliTerminal: (id: CliId) => Promise<AppState>;
  activity: (peerId: string, patch: ActivityPatch) => Promise<void>;
  sendFile: (peerId: string) => Promise<string | null>;
  /** Gửi file từ dữ liệu trong bộ nhớ (ảnh dán từ clipboard). Trả về tên file đã lưu ở máy này. */
  sendFileData: (peerId: string, name: string, data: Uint8Array) => Promise<string>;
  openPreview: () => Promise<FileRef | null>;
  showPreview: (file: FileRef) => Promise<boolean>;
  deleteCodingLog: (filePath: string) => Promise<boolean>;
  toggleCodingView: (snap: CodingViewSnap) => Promise<boolean>;
  codingReplay: (sessionId: string) => Promise<CodingStep[]>;
  listWorkFiles: (dir: string, root?: string) => Promise<{ found: boolean; files: WorkFile[] }>;
  createSession: (peerId: string) => Promise<AppState>;
  openSession: (peerId: string, sessionId: string) => Promise<AppState>;
  renameSession: (peerId: string, sessionId: string, title: string) => Promise<AppState>;
  setSessionIntro: (peerId: string, sessionId: string, intro: string) => Promise<AppState>;
  react: (peerId: string, sessionId: string, lineId: string, emoji: string) => Promise<void>;
  sendSticker: (peerId: string, pack: string, id: string) => Promise<void>;
  listStickers: () => Promise<StickerPack[]>;
  openStickerDir: () => Promise<void>;
  /** Phiên chat local của Claude Code, Codex, Cursor CLI trên máy này, mới nhất trước. */
  listCliHistory: () => Promise<CliHistorySession[]>;
  /** Chép toàn bộ phiên thành file Markdown rồi đính kèm vào chat để cả hai phía (và agent) cùng đọc. */
  shareCliHistory: (peerId: string, ref: CliHistoryRef) => Promise<void>;
  /** Vài lượt gần nhất của phiên, kèm thông tin phiên đọc lại từ đĩa (thời điểm ghi mới nhất). */
  recentCliHistory: (ref: CliHistoryRef) => Promise<CliHistoryRecent>;
  /**
   * Nhắn tiếp phiên CLI, chạy riêng: không đăng vào chat, không gửi máy kia. CLI nối lại đúng phiên (--resume)
   * trong thư mục của phiên với nguyên văn `text`. Chữ trả về qua onCliHistoryRun; promise xong khi lượt kết thúc.
   */
  runCliHistory: (runId: string, ref: CliHistoryRef, text: string) => Promise<void>;
  stopCliHistory: (runId: string) => Promise<void>;
  /** Mở terminal ở thư mục của phiên và chạy sẵn lệnh resume của client đó. */
  openCliTerminal: (ref: CliHistoryRef) => Promise<void>;
  onCliHistoryRun: (listener: (event: CliHistoryRunEvent) => void) => () => void;
  onState: (listener: (state: AppState) => void) => () => void;
  onNotice: (listener: (notice: ChatNotice) => void) => () => void;
  onPreviewFile: (listener: (file: FileRef) => void) => () => void;
  onCodingLive: (listener: (event: CodingLive) => void) => () => void;
  onCodingView: (listener: (snap: CodingViewSnap) => void) => () => void;
  onCodingViewClosed: (listener: () => void) => () => void;
};

export function normalizeProvider(value: string): ProviderId {
  if (value === "claude" || value === "claude-cli") return "claude-cli";
  if (value === "cursor" || value === "cursor-cli") return "cursor-cli";
  if (value === "codex" || value === "codex-cli") return "codex-cli";
  if (value === "gemini" || value === "gemini-cli") return "gemini-cli";
  return "echo";
}

export function isProviderId(value: string): value is ProviderId {
  return value === "echo" || value === "claude-cli" || value === "cursor-cli" || value === "codex-cli" || value === "gemini-cli";
}

export function providerLabel(provider: string): string {
  if (provider === "echo") return "Echo";
  if (provider === "claude" || provider === "claude-cli") return "Claude terminal";
  if (provider === "cursor" || provider === "cursor-cli") return "Cursor terminal";
  if (provider === "codex" || provider === "codex-cli") return "Codex terminal";
  if (provider === "gemini" || provider === "gemini-cli") return "Gemini terminal";
  return provider || "Agent";
}

export function cliClientLabel(provider: string): string {
  if (provider === "claude" || provider === "claude-cli") return "Claude Code";
  if (provider === "cursor" || provider === "cursor-cli") return "Cursor CLI";
  if (provider === "codex" || provider === "codex-cli") return "Codex";
  if (provider === "gemini" || provider === "gemini-cli") return "Gemini CLI";
  return "";
}
