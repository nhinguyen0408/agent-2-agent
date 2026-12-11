import { BRIEF_FILE_MAX, BRIEF_TURN_MAX, CODING_TURN_DEFAULT, CODING_TURN_MAX, TOPIC_QUEUE_MAX, phaseLabel, phaseNumber, phaseParallel, resultText, type BriefFile, type ProjectBrief, type QueuedTopic } from "../shared/brief";
import { mergeCodingStep, type CodingLive, type CodingStep, type CodingViewSnap } from "../shared/codingLive";
import { CODING_ROLES, GROUP_BRIEF_MAX, GROUP_MAX, codingRoleLabel, groupBriefAllowed, groupKey, mentionRanges, parseGroupKey, rewriteMentionLabels, type GroupMember, type GroupRoom, type MentionRef } from "../shared/group";
import type { AppState, ChatLine, GateAsk, GateVerdict, ChatNotice, ChatReplyRef, CliHistoryKind, CliHistoryRecent, CliHistoryRef, CliHistoryRunEvent, CliHistorySession, CliHistoryTurn, CliId, CliJob, CliReport, CliToolState, FileRef, PeerActivity, PeerView, Settings, TodoStatus, TodoTask, WorkFile } from "../shared/types";
import { REPLY_WAIT_MS, SESSION_INTRO_CAP, cliClientLabel, cliHistoryProvider, providerLabel } from "../shared/types";
import { fileRef, type PreviewKind } from "../shared/preview";
import { ACCESS_LEVELS, ACCESS_ROLES, defaultAccess } from "../shared/access";
import { previewSrc, renderMarkdownHtml, renderPreview } from "./previewView";
import {
  BUILTIN_PACKS,
  EMOJI_GROUPS,
  REACTION_QUICK,
  builtinSticker,
  cleanReactions,
  isReactionEmoji,
  type StickerPack,
  type StickerRef,
} from "../shared/emoji";

declare global {
  interface Window {
    lan: {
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
      createSession: (peerId: string) => Promise<AppState>;
      openSession: (peerId: string, sessionId: string) => Promise<AppState>;
      renameSession: (peerId: string, sessionId: string, title: string) => Promise<AppState>;
      setSessionIntro: (peerId: string, sessionId: string, intro: string) => Promise<AppState>;
      react: (peerId: string, sessionId: string, lineId: string, emoji: string) => Promise<void>;
      sendSticker: (peerId: string, pack: string, id: string) => Promise<void>;
      listStickers: () => Promise<StickerPack[]>;
      openStickerDir: () => Promise<void>;
      listCliHistory: () => Promise<CliHistorySession[]>;
      shareCliHistory: (peerId: string, ref: CliHistoryRef) => Promise<void>;
      recentCliHistory: (ref: CliHistoryRef) => Promise<CliHistoryRecent>;
      runCliHistory: (runId: string, ref: CliHistoryRef, text: string) => Promise<void>;
      stopCliHistory: (runId: string) => Promise<void>;
      openCliTerminal: (ref: CliHistoryRef) => Promise<void>;
      onCliHistoryRun: (listener: (event: CliHistoryRunEvent) => void) => () => void;
      stop: (peerId: string) => Promise<void>;
      gateAnswer: (askId: string, verdict: GateVerdict) => Promise<void>;
      gateNote: (sessionId: string, text: string) => Promise<void>;
      gateReply: (askId: string, text: string) => Promise<void>;
      pickCwd: () => Promise<string | null>;
      rescanClis: () => Promise<AppState>;
      cliInstall: (id: CliId) => Promise<AppState>;
      cliLogin: (id: CliId) => Promise<AppState>;
      cliCancel: (id: CliId) => Promise<AppState>;
      cliInput: (id: CliId, text: string) => Promise<AppState>;
      cliTerminal: (id: CliId) => Promise<AppState>;
      activity: (peerId: string, patch: { typing?: boolean; replying?: boolean; sessionId?: string }) => Promise<void>;
      sendFile: (peerId: string) => Promise<string | null>;
      sendFileData: (peerId: string, name: string, data: Uint8Array) => Promise<string>;
      openPreview: () => Promise<FileRef | null>;
      showPreview: (file: FileRef) => Promise<boolean>;
      deleteCodingLog: (filePath: string) => Promise<boolean>;
      toggleCodingView: (snap: CodingViewSnap) => Promise<boolean>;
      codingReplay: (sessionId: string) => Promise<CodingStep[]>;
      listWorkFiles: (dir: string, root?: string) => Promise<{ found: boolean; files: WorkFile[] }>;
      onState: (listener: (state: AppState) => void) => () => void;
      onNotice: (listener: (notice: ChatNotice) => void) => () => void;
      onPreviewFile: (listener: (file: FileRef) => void) => () => void;
      onCodingLive: (listener: (event: CodingLive) => void) => () => void;
      onCodingView: (listener: (snap: CodingViewSnap) => void) => () => void;
      onCodingViewClosed: (listener: () => void) => () => void;
    };
  }
}

let mentionFaces: GroupMember[] = [];
let mentionNicks: Record<string, string> = {};
let mentionSelf = "";
let todoIndex: TodoTask[] = [];

const root = document.querySelector<HTMLDivElement>("#app");
if (!root) throw new Error("Thiếu #app");
if (!window.lan) {
  root.textContent = "Mở ứng dụng bằng Electron, không mở file HTML trực tiếp.";
} else {
  boot(root);
}

function boot(host: HTMLElement): void {
  host.innerHTML = `
    ${iconSprite()}
    <div class="shell">
      <nav class="rail" id="rail">
        ${iconButton("nav-toggle", "sidebar", "Thu gọn thanh bên")}
        ${iconButton("", "people", "Máy trong LAN", "peers")}
        ${iconButton("", "folder", "Thư mục làm việc", "files")}
        <button type="button" class="icon-btn rail-todo" data-nav="todos" data-tip="Todo list" aria-label="Todo list">
          ${icon("todo")}
          <span id="todo-badge" class="badge count" hidden>0</span>
        </button>
        <span class="spacer"></span>
        ${iconButton("", "gear", "Cài đặt", "settings")}
        ${iconButton("", "list", "Nhật ký", "logs")}
      </nav>
      <aside class="panel" id="panel">
        <div class="panel-head">
          <span class="level-kicker">Máy này</span>
          <strong id="self-name"></strong>
          <span id="self-meta"></span>
        </div>
        <h2 id="pane-title" class="pane-title">Máy trong LAN</h2>
        <div class="panel-body" data-pane="peers">
          <div id="peers" class="peers"></div>
          <p id="peers-empty" class="hint">Đang dò máy trong LAN và các cổng 3940–3969.</p>
          <div class="group-side">
            <div class="group-side-head">
              <strong>Nhóm</strong>
              <span>tối đa ${GROUP_MAX} máy</span>
              ${iconButton("group-new", "plus", `Tạo nhóm, tối đa ${GROUP_MAX} máy`)}
            </div>
            <div id="groups" class="groups"></div>
          </div>
          <form id="manual" class="manual">
            <input id="manual-host" placeholder="IP hoặc tên máy" autocomplete="off" data-tip="Địa chỉ máy kia" aria-label="Địa chỉ máy kia" />
            <input id="manual-port" inputmode="numeric" value="3940" data-tip="Cổng" aria-label="Cổng" />
            ${iconButton("", "link", "Nối tới địa chỉ này", "", "", "submit")}
          </form>
        </div>
        <div class="panel-body" data-pane="todos" hidden>
          <div class="todo-head">
            <strong>Todo list</strong>
            <span id="todo-count" class="hint">0 task</span>
          </div>
          <label class="todo-search">
            <input id="todo-query" type="search" placeholder="Tìm theo tiêu đề task" aria-label="Tìm theo tiêu đề task" />
          </label>
          <p class="hint">Tạo task từ tin tổng hợp bằng nút + task.</p>
          <div id="todo-list" class="todo-list"></div>
          <p id="todo-empty" class="hint">Chưa có task.</p>
        </div>
        <div class="panel-body" data-pane="files" hidden>
          <section class="dir-block">
            <label class="cwd">Thư mục làm việc
              <span>
                <input id="set-cwd" spellcheck="false" data-tip="Thư mục agent đọc và ghi file" aria-label="Thư mục làm việc" />
                ${iconButton("pick-cwd", "folder", "Chọn thư mục")}
              </span>
            </label>
            <label class="check confine">
              <input id="set-confine" type="checkbox" />
              <span>Agent máy khác chỉ điều khiển được file và lệnh trong thư mục đã lưu này, kể cả thư mục con.</span>
            </label>
            <p class="hint">Bấm một thư mục để mở bên trong.</p>
            <div id="workdir-files" class="workdir-files"></div>
            <div class="save-row">${iconButton("save-dirs", "check", "Lưu thư mục làm việc", "", "", "button", "icon-btn primary")}</div>
          </section>
        </div>
        <div class="panel-body" data-pane="settings" hidden>
          <label>Tên máy này<input id="set-name" maxlength="40" /></label>
          <label>Runtime
            <select id="set-provider">
              <option value="echo">Echo — thử kênh, không cần đăng nhập</option>
              <option value="claude-cli">Claude terminal — lệnh claude đã login</option>
              <option value="cursor-cli">Cursor terminal — lệnh agent đã login</option>
              <option value="codex-cli">Codex terminal — lệnh codex đã login</option>
              <option value="gemini-cli">Gemini terminal — lệnh gemini đã login</option>
            </select>
          </label>
          <label>Lệnh Claude<input id="set-claude-command" spellcheck="false" /></label>
          <label>Lệnh Cursor<input id="set-cursor-command" spellcheck="false" /></label>
          <label>Lệnh Codex<input id="set-codex-command" spellcheck="false" /></label>
          <label>Lệnh Gemini<input id="set-gemini-command" spellcheck="false" /></label>
          <label class="check"><input id="set-auto" type="checkbox" /> Tự động kết nối máy trong LAN</label>
          <label class="check"><input id="set-launch" type="checkbox" /> Khởi động cùng hệ điều hành</label>
          <button id="open-skills" type="button" class="access-open">Thư mục skill</button>
          <button id="open-access" type="button" class="access-open">Khả năng truy cập của agent khác</button>
          <div id="tools" class="tools"></div>
          <p class="hint">Không dùng API key trong app. File đi qua app, không cần share Windows. Claude, Cursor, Codex và Gemini dùng bản CLI đã đăng nhập trên máy này. Gemini cũng nhận GEMINI_API_KEY nếu biến đó đã có sẵn. Lệnh cursor của Cursor IDE không được tính là Cursor CLI.</p>
          <div class="save-row">
            ${iconButton("save", "check", "Lưu cài đặt", "", "", "button", "icon-btn primary")}
            ${iconButton("rescan", "refresh", "Kiểm tra lại CLI")}
            <span id="saved"></span>
          </div>
        </div>
        <div class="panel-body" data-pane="logs" hidden>
          <div id="logs" class="logs" aria-live="polite"></div>
        </div>
      </aside>
      <aside class="panel session-col" id="session-col">
        <header class="session-head">
          <div class="session-kicker">
            <span>Máy trong LAN</span>
            <span class="crumb-sep" aria-hidden="true">›</span>
            <span>Phiên chat</span>
            <span id="session-unread" class="unread-count" hidden></span>
          </div>
          <strong id="session-peer">Chưa chọn máy</strong>
          <span id="session-peer-meta">Chọn một máy ở cột bên trái.</span>
        </header>
        <div class="panel-body">
          <div class="search">
            ${icon("search")}
            <input id="history-query" placeholder="Tìm trong phiên của máy này" autocomplete="off" aria-label="Tìm trong phiên của máy này" />
          </div>
          <div id="history-list" class="history-list"></div>
          <div class="pane-tools">
            <button id="cancel-agent" class="cancel-agent" type="button" hidden>Hủy agent</button>
            ${iconButton("new-session", "plus", "Phiên mới với máy đang chọn", "", "", "button", "icon-btn primary")}
          </div>
        </div>
      </aside>
      <section class="chat">
        <div id="chat-empty" class="empty">
          <h2>Chưa chọn máy</h2>
          <p>Chọn một máy, hoặc tạo nhóm rồi mời máy đã nối. Nhóm chứa tối đa ${GROUP_MAX} máy; chủ đề chỉ dùng khi ≤ ${GROUP_BRIEF_MAX} máy. Trong chủ đề, các agent nói lần lượt. Gõ @tên để gọi đúng agent, @me là agent máy này.</p>
        </div>
        <div id="chat-panel" class="chat-panel" hidden>
          <header class="chat-head">
            <div class="chat-id">
              <p id="chat-kicker" class="chat-kicker" hidden></p>
              <h2 id="chat-title"></h2>
              <input id="session-title" maxlength="42" spellcheck="false" placeholder="Tên phiên" data-tip="Tên phiên. Enter để lưu." aria-label="Tên phiên" />
              <p id="chat-status"></p>
            </div>
            <div class="head-actions">
              <button id="coding-view" class="coding-alert" type="button" hidden aria-pressed="false">
                <span class="coding-pulse"></span>
                <span id="coding-view-label">Xem coding</span>
              </button>
              ${iconButton("delete-chat", "trash", "Xóa hội thoại")}
              ${iconButton("delete-group", "x", "Xóa nhóm")}
              ${iconButton("link", "link", "Kết nối")}
            </div>
          </header>
          <div id="banner" class="banner" hidden>
            <span id="banner-text"></span>
            <span>
              ${iconButton("accept", "check", "Chấp nhận", "", "", "button", "icon-btn ok")}
              ${iconButton("reject", "x", "Từ chối")}
            </span>
          </div>
          <div id="session-intro" class="session-intro" hidden>
            <button id="session-intro-toggle" class="session-intro-toggle" type="button" aria-expanded="false">
              <strong>Mô tả phiên</strong>
              <span id="session-intro-preview"></span>
            </button>
            <div id="session-intro-edit" class="session-intro-edit" hidden>
              <textarea id="session-intro-text" rows="6" maxlength="${SESSION_INTRO_CAP}" aria-label="Mô tả phiên" placeholder="Phiên này dùng làm gì: …&#10;Ngữ cảnh: dự án, phạm vi, điều đã chốt …&#10;Tài liệu ở đâu: đường dẫn file trên máy, link …&#10;&#10;Agent của mọi máy trong phiên đọc mô tả này ở mỗi lượt và bám sát nó."></textarea>
              <div class="session-intro-actions">
                <span id="session-intro-count" class="brief-meter"></span>
                <button id="session-intro-cancel" type="button">Đóng</button>
                <button id="session-intro-save" type="button">Lưu mô tả</button>
              </div>
            </div>
          </div>
          <div id="group-bar" class="group-bar" hidden>
            <div id="group-members" class="group-members"></div>
            <form id="group-invite" class="group-invite">
              <select id="group-pick" aria-label="Mời máy vào nhóm"></select>
              <button type="submit">Mời</button>
            </form>
          </div>
          <div id="messages" class="messages"></div>
          <p id="typing" class="typing" hidden></p>
          <section id="brief" class="brief">
            <div class="brief-bar">
              ${iconButton("brief-toggle", "sliders", "Cài đặt chủ đề")}
              <button id="brief-summary" type="button" class="brief-summary empty">Chưa đặt chủ đề</button>
              <span id="brief-meter" class="brief-meter"></span>
              <span class="brief-tools">
                <button id="brief-new" type="button">Thêm chủ đề</button>
                <button id="brief-hide" type="button">Ẩn</button>
              </span>
            </div>
            <div id="brief-dock" class="brief-dock" hidden></div>
            <div id="brief-result" class="brief-result" hidden>
              <button id="brief-result-open" type="button" class="brief-result-text"><span></span></button>
              ${iconButton("brief-expand", "expand", "Mở rộng kết quả")}
            </div>
            <div id="brief-pop" class="brief-pop" hidden>
              <div class="brief-pop-head">
                <strong>Hồ sơ dự án</strong>
                ${iconButton("brief-close", "x", "Đóng cài đặt chủ đề")}
              </div>
              <label>Chủ đề
                <input id="brief-topic" maxlength="500" placeholder="Việc các agent cần bàn" aria-label="Chủ đề dự án" />
              </label>
              <label>Kết quả mong muốn
                <textarea id="brief-goal" rows="12" maxlength="2000" placeholder="Dạng kết quả cần chốt" aria-label="Kết quả mong muốn"></textarea>
              </label>
              <div id="brief-files" class="brief-files"></div>
              <label id="brief-coding-row" class="coding-toggle" hidden>
                <input id="brief-coding" type="checkbox" />
                <span id="brief-coding-copy">Chế độ coding. Mặc định 50 lượt, dừng khi có kết quả. Diff hiện trong hội thoại. Tin nhắn agent có icon để mở file log.</span>
              </label>
              <label id="brief-phased-row" class="coding-toggle" hidden>
                <input id="brief-phased" type="checkbox" />
                <span>Chạy theo pha: các agent có vai cùng đọc tài liệu song song, rồi lần lượt chốt contract, rồi code song song theo contract đã khoá. Ô Lượt là số lượt code tối đa của mỗi agent.</span>
              </label>
              <p id="brief-phase" class="brief-phase" hidden></p>
              <div id="brief-roles" class="brief-roles" hidden></div>
              <div class="brief-queue">
                <div class="brief-queue-head">
                  <strong>Hàng đợi chủ đề</strong>
                  <span id="queue-count" class="brief-meter"></span>
                </div>
                <p class="brief-queue-hint">Chủ đề hiện tại có KẾT QUẢ thì app tự chạy chủ đề đầu hàng đợi, cùng chế độ và số lượt. Mỗi lần chạy ghi một file báo cáo ket-qua-NN.md.</p>
                <ol id="queue-list" class="queue-list"></ol>
                <input id="queue-topic" maxlength="500" placeholder="Chủ đề kế tiếp" aria-label="Chủ đề kế tiếp" />
                <textarea id="queue-goal" rows="3" maxlength="2000" placeholder="Kết quả mong muốn (không bắt buộc)" aria-label="Kết quả mong muốn của chủ đề kế tiếp"></textarea>
                <div class="queue-actions">
                  <button id="queue-add" type="button">Thêm vào hàng đợi</button>
                  <button id="queue-run" type="button">Chạy chủ đề kế tiếp</button>
                </div>
              </div>
              <div class="brief-actions">
                ${iconButton("brief-add", "paperclip", "Thêm file context: txt, Markdown, ảnh, PDF, Word, Excel")}
                <label class="replies" data-tip="Số lượt agent được trả lời nhau, tối đa ${BRIEF_TURN_MAX}">
                  ${icon("hash")}
                  <input id="brief-turns" type="number" min="1" max="${BRIEF_TURN_MAX}" value="6" aria-label="Số lượt" />
                </label>
                <button id="brief-start" class="brief-go" type="button">Bắt đầu</button>
                <div class="extend" data-tip="Số lượt cộng thêm khi gia hạn">
                  <input id="brief-extra" type="number" min="1" max="${BRIEF_TURN_MAX}" value="4" aria-label="Số lượt gia hạn thêm" />
                  <button id="brief-extend" class="brief-more" type="button">Gia hạn</button>
                </div>
              </div>
            </div>
          </section>
          <div id="select-bar" class="select-bar" hidden>
            <span class="select-count"><strong id="select-num">0</strong> Đã chọn</span>
            <div class="select-actions">
              <button type="button" id="select-detail" class="pill-btn">${icon("layers")} Tổng hợp chi tiết nội dung</button>
              <button type="button" id="select-brief" class="pill-btn">${icon("list")} Tóm tắt nội dung</button>
            </div>
            <input id="select-request" type="text" maxlength="500" placeholder="Yêu cầu thêm (vd: tổng hợp chi tiết thành 1 prompt để dùng ở client khác)" aria-label="Yêu cầu thêm khi tổng hợp" />
            <button type="button" id="select-cancel" class="select-cancel">Hủy</button>
          </div>
          <div id="gate-dock" class="gate-dock" hidden>
            <div id="gate-asks" class="gate-asks"></div>
            <form id="gate-note" class="gate-note" hidden>
              <input id="gate-note-text" type="text" maxlength="2000" autocomplete="off" aria-label="Bổ sung ý kiến cho agent đang chạy" />
              <button id="gate-note-send" type="submit" class="pill-btn">Bổ sung</button>
            </form>
            <ul id="gate-notes" class="gate-notes"></ul>
          </div>
          <form id="composer" class="composer">
            <div id="mention-pop" class="mention-pop" hidden></div>
            <div id="emoji-pop" class="emoji-pop" hidden></div>
            <div id="reply-chip" class="reply-chip" hidden>
              <div class="reply-chip-main">
                <strong id="reply-chip-name"></strong>
                <span id="reply-chip-text"></span>
              </div>
              ${iconButton("reply-chip-clear", "x", "Bỏ trả lời")}
            </div>
            <textarea id="draft" rows="3" placeholder="Nhắn cho agent. Gõ @ để gọi đúng máy…"></textarea>
            <div id="session-tools-pop" class="session-tools" hidden>
              <p class="session-id" id="session-id-label"></p>
              <button type="button" id="summarize-current">Tóm tắt phiên này</button>
              <label class="session-search">
                <input id="summarize-query" type="search" placeholder="Tìm tên người hoặc tên phiên" aria-label="Tìm phiên để tóm tắt" />
              </label>
              <div id="summarize-list" class="pick-list"></div>
            </div>
            <div id="cli-history-pop" class="session-tools cli-history" hidden>
              <p class="session-label">Phiên chat trên máy này (Claude Code, Codex, Cursor CLI). Chọn một phiên để đưa vào chat hoặc nhắn tiếp.</p>
              <label class="session-search">
                <input id="cli-history-query" type="search" placeholder="Tìm theo tên phiên hoặc thư mục" aria-label="Tìm phiên chat local" />
              </label>
              <div id="cli-history-kinds" class="cli-kinds">
                <button type="button" data-kind="" class="on">Tất cả</button>
                <button type="button" data-kind="claude">Claude</button>
                <button type="button" data-kind="codex">Codex</button>
                <button type="button" data-kind="cursor">Cursor</button>
              </div>
              <div id="cli-history-list" class="pick-list"></div>
            </div>
            <div id="attach-chip" class="attach-chip" hidden>
              ${icon("paperclip")}
              <span id="attach-name"></span>
              ${iconButton("attach-clear", "x", "Bỏ file đính kèm")}
            </div>
            <div id="paste-chip" class="attach-chip" hidden>
              ${icon("file")}
              <span id="paste-name"></span>
              ${iconButton("paste-send", "send", "Gửi ảnh vừa dán sang máy kia")}
              ${iconButton("paste-clear", "x", "Bỏ ảnh vừa dán")}
            </div>
            <div class="composer-actions">
              ${iconButton("attach", "paperclip", "Đính kèm txt, Markdown, ảnh, PDF, Word hoặc Excel")}
              ${iconButton("emoji", "smile", "Emoji và sticker")}
              ${iconButton("send-file", "file", "Gửi file sang máy kia")}
              ${iconButton("open-preview", "eye", "Mở cửa sổ xem file")}
              ${iconButton("copy-session", "copy", "Chép session ID")}
              ${iconButton("summarize", "layers", "Tóm tắt phiên này hoặc chọn phiên khác")}
              ${iconButton("cli-history", "history", "Phiên chat local: đưa vào chat hoặc nhắn tiếp")}
              ${iconButton("end-cli", "fresh", "Kết thúc phiên agent để câu sau mở phiên mới")}
              <span class="spacer"></span>
              ${iconButton("stop", "stop", "Dừng agent đang trả lời")}
              ${iconButton("send", "send", "Gửi", "", "", "submit", "icon-btn primary")}
            </div>
          </form>
          <details id="http-box" class="http">
            <summary>${icon("terminal")} Lệnh HTTP</summary>
            <pre id="http-snippet"></pre>
            ${iconButton("copy-http", "copy", "Chép lệnh")}
          </details>
        </div>
      </section>
    </div>
    <div id="tip" class="tip" hidden></div>
    <div id="react-pop" class="react-pop" hidden></div>
    <div id="toast" class="toast" hidden></div>
    <div id="skill-pop" class="skill-pop" hidden>
      <div class="skill-card" role="dialog" aria-modal="true" aria-labelledby="skill-title">
        <header>
          <strong id="skill-title">Thư mục skill</strong>
          ${iconButton("skill-close", "x", "Đóng")}
        </header>
        <div class="skill-form">
          <p class="hint">Agent tự đọc skill của dự án đang mở, kể cả thư mục con trong .claude/skills, .cursor/skills, .agents/skills, .codex/skills, .gemini/skills và skills. Thư mục chọn thêm ở dưới cũng được quét nhiều tầng. Khi việc khớp mô tả trong SKILL.md, agent mở file đó rồi làm theo. File ghi ra vẫn nằm trong thư mục làm việc.</p>
          <label class="cwd">Skill Claude
            <span>
              <input id="set-claude-skill" spellcheck="false" placeholder="Thư mục skill của Claude" aria-label="Thư mục skill Claude" />
              ${iconButton("pick-claude-skill", "folder", "Chọn thư mục skill Claude")}
            </span>
          </label>
          <label class="cwd">Skill Cursor
            <span>
              <input id="set-cursor-skill" spellcheck="false" placeholder="Thư mục skill của Cursor" aria-label="Thư mục skill Cursor" />
              ${iconButton("pick-cursor-skill", "folder", "Chọn thư mục skill Cursor")}
            </span>
          </label>
          <label class="cwd">Skill Codex
            <span>
              <input id="set-codex-skill" spellcheck="false" placeholder="Thư mục skill của Codex" aria-label="Thư mục skill Codex" />
              ${iconButton("pick-codex-skill", "folder", "Chọn thư mục skill Codex")}
            </span>
          </label>
          <label class="cwd">Skill Gemini
            <span>
              <input id="set-gemini-skill" spellcheck="false" placeholder="Thư mục skill của Gemini" aria-label="Thư mục skill Gemini" />
              ${iconButton("pick-gemini-skill", "folder", "Chọn thư mục skill Gemini")}
            </span>
          </label>
          <div class="save-row">${iconButton("save-skills", "check", "Lưu thư mục skill", "", "", "button", "icon-btn primary")}</div>
        </div>
      </div>
    </div>
    <div id="result-pop" class="result-pop" hidden>
      <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="result-title">
        <header>
          <strong id="result-title">Kết quả</strong>
          ${iconButton("result-close", "x", "Đóng")}
        </header>
        <article id="result-body" class="markdown"></article>
      </div>
    </div>
    <div id="todo-pop" class="todo-pop" hidden>
      <div class="todo-card" role="dialog" aria-modal="true" aria-labelledby="todo-pop-title">
        <header>
          <strong id="todo-pop-title">Thêm task todo</strong>
          ${iconButton("todo-pop-close", "x", "Đóng")}
        </header>
        <label>Tên task
          <input id="todo-pop-name" maxlength="120" placeholder="Ví dụ: Chốt prompt cho client" aria-label="Tên task" />
        </label>
        <p class="hint">Sau khi lưu, agent sẽ tóm tắt ngắn nội dung tin tổng hợp thành mô tả task.</p>
        <div class="todo-pop-actions">
          <button type="button" id="todo-pop-cancel">Hủy</button>
          <button type="button" id="todo-pop-save" class="brief-go">Lưu task</button>
        </div>
      </div>
    </div>
    <div id="ask-pop" class="todo-pop ask-pop" hidden>
      <div class="todo-card" role="dialog" aria-modal="true" aria-labelledby="ask-title">
        <header>
          <strong id="ask-title">Xác nhận</strong>
        </header>
        <p id="ask-text" class="ask-text"></p>
        <label id="ask-field" hidden>
          <input id="ask-input" maxlength="120" aria-label="Giá trị" />
        </label>
        <div class="todo-pop-actions">
          <button type="button" id="ask-cancel">Hủy</button>
          <button type="button" id="ask-ok" class="brief-go">Đồng ý</button>
        </div>
      </div>
    </div>
  `;
  buildAccessDialog(host);

  const navIds = ["peers", "files", "todos", "settings", "logs"] as const;
  type NavId = (typeof navIds)[number];
  const navTitles: Record<NavId, string> = {
    peers: "Máy trong LAN",
    files: "Thư mục làm việc",
    todos: "Todo list",
    settings: "Cài đặt",
    logs: "Nhật ký",
  };
  const storedNav = localStorage.getItem("lan-nav");
  let nav: NavId = navIds.includes(storedNav as NavId) ? (storedNav as NavId) : "peers";
  let navOpen = localStorage.getItem("lan-nav-open") !== "0";

  function applyNav(): void {
    document.body.dataset.nav = nav;
    document.body.dataset.collapsed = navOpen ? "0" : "1";
    for (const pane of Array.from(document.querySelectorAll<HTMLElement>("[data-pane]"))) {
      pane.hidden = pane.dataset.pane !== nav;
    }
    for (const button of Array.from(document.querySelectorAll<HTMLButtonElement>("[data-nav]"))) {
      button.classList.toggle("active", button.dataset.nav === nav);
    }
    must<HTMLElement>("#pane-title").textContent = navTitles[nav];
    if (nav === "logs") {
      const pane = document.querySelector<HTMLElement>('[data-pane="logs"]');
      if (pane) pane.scrollTop = pane.scrollHeight;
    }
    setIcon(must("#nav-toggle"), "sidebar", navOpen ? "Thu gọn thanh bên" : "Mở thanh bên");
    localStorage.setItem("lan-nav", nav);
    localStorage.setItem("lan-nav-open", navOpen ? "1" : "0");
  }

  must<HTMLElement>("#rail").addEventListener("click", (event) => {
    const toggle = (event.target as HTMLElement).closest<HTMLButtonElement>("#nav-toggle");
    if (toggle) {
      navOpen = !navOpen;
      applyNav();
      return;
    }
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-nav]");
    const next = button?.dataset.nav;
    if (!next || !navIds.includes(next as NavId)) return;
    if (nav === next && navOpen) navOpen = false;
    else {
      nav = next as NavId;
      navOpen = true;
    }
    applyNav();
  });
  applyNav();
  bindTips(host);

  const peersEl = must<HTMLDivElement>("#peers");
  const messagesEl = must<HTMLDivElement>("#messages");
  const draft = must<HTMLTextAreaElement>("#draft");
  let state: AppState | null = null;
  let active: string | null = null;
  let settingsReady = false;
  let toastTimer = 0;
  let rootFiles: WorkFile[] = [];
  let treeRoot = "";
  const openDirs = new Set<string>();
  const dirChildren = new Map<string, WorkFile[]>();
  const dirLoaded = new Set<string>();
  let selectedFile = "";
  let filesTimer = 0;
  let filesKey = "";
  let historyKey = "";

  let historyQuery = "";
  let focusLine = "";
  let mentionIndex = 0;
  let watchedKey = "";
  let logsKey = "";
  let selectedIds = new Set<string>();
  let replyTarget: ChatReplyRef | null = null;
  let selectSession = "";
  let todoDraft: { peerId: string; sessionId: string; lineId: string } | null = null;
  let todoQuery = "";
  let focusTodoId = "";
  let resultPopMode: "brief" | "digest" | null = null;
  let digestPopText = "";

  peersEl.addEventListener("click", (event) => {
    const nick = (event.target as HTMLElement).closest<HTMLElement>("[data-nick]");
    if (nick?.dataset.nick) {
      const row = nick.closest<HTMLElement>(".peer-row");
      if (row) beginNickname(row, nick.dataset.nick, state?.nicknames[nick.dataset.nick] || "");
      return;
    }
    const row = (event.target as HTMLElement).closest<HTMLElement>("[data-peer]");
    if (!row?.dataset.peer) return;
    active = row.dataset.peer;
    clearSelect();
    clearReply();
    if (state) paint(state);
  });
  must<HTMLElement>("#groups").addEventListener("click", (event) => {
    const row = (event.target as HTMLElement).closest<HTMLElement>("[data-group]");
    if (!row?.dataset.group) return;
    active = row.dataset.group;
    clearSelect();
    clearReply();
    if (state) paint(state);
  });
  must<HTMLButtonElement>("#group-new").addEventListener("click", () => {
    void guard(async () => {
      const next = await window.lan.createGroup();
      const created = next.groups[next.groups.length - 1];
      if (created) active = groupKey(created.id);
      clearSelect();
      clearReply();
      paint(next);
    });
  });
  must<HTMLFormElement>("#group-invite").addEventListener("submit", (event) => {
    event.preventDefault();
    const groupId = active ? parseGroupKey(active) : null;
    const peerId = must<HTMLSelectElement>("#group-pick").value;
    if (!groupId || !peerId) return;
    void guard(() => window.lan.inviteGroup(groupId, peerId));
  });

  must<HTMLFormElement>("#manual").addEventListener("submit", (event) => {
    event.preventDefault();
    const hostInput = must<HTMLInputElement>("#manual-host").value.trim();
    const port = Number(must<HTMLInputElement>("#manual-port").value);
    void guard(() => window.lan.connectAddress(hostInput, port));
  });

  must<HTMLButtonElement>("#open-access").addEventListener("click", () => {
    paintAccess(state?.settings.access ?? defaultAccess());
    must<HTMLElement>("#access-pop").hidden = false;
  });
  must<HTMLElement>("#access-pop").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closeAccess();
  });
  must<HTMLButtonElement>("#access-close").addEventListener("click", () => closeAccess());
  must<HTMLButtonElement>("#access-save").addEventListener("click", () => {
    void guard(async () => {
      await window.lan.saveSettings(readSettings());
      must<HTMLElement>("#access-pop").hidden = true;
      flash("Đã lưu khả năng truy cập");
    });
  });
  must<HTMLButtonElement>("#open-skills").addEventListener("click", () => openSkills());
  must<HTMLElement>("#skill-pop").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closeSkills();
  });
  must<HTMLButtonElement>("#skill-close").addEventListener("click", () => closeSkills());
  must<HTMLButtonElement>("#save-skills").addEventListener("click", () => {
    void guard(async () => {
      await window.lan.saveSettings(readSettings());
      must<HTMLElement>("#skill-pop").hidden = true;
      flash("Đã lưu thư mục skill");
    });
  });
  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (document.querySelector(".history-menu-pop:not([hidden])")) {
      closeHistoryMenus();
      return;
    }
    if (!must<HTMLElement>("#skill-pop").hidden) {
      closeSkills();
      return;
    }
    if (!must<HTMLElement>("#access-pop").hidden) closeAccess();
  });

  must<HTMLButtonElement>("#save").addEventListener("click", () => {
    void guard(async () => {
      await window.lan.saveSettings(readSettings());
      const note = must<HTMLSpanElement>("#saved");
      note.textContent = "Đã lưu";
      window.setTimeout(() => {
        if (note.textContent === "Đã lưu") note.textContent = "";
      }, 1600);
    });
  });

  must<HTMLElement>("#tools").addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-cli-act]");
    const id = button?.dataset.cli as CliId | undefined;
    if (!button || !id) return;
    const act = button.dataset.cliAct;
    void guard(async () => {
      if (act === "install") paint(await window.lan.cliInstall(id));
      else if (act === "login") paint(await window.lan.cliLogin(id));
      else if (act === "cancel") paint(await window.lan.cliCancel(id));
      else if (act === "terminal") {
        paint(await window.lan.cliTerminal(id));
        flash("Đã mở cửa sổ CLI — đăng nhập xong bấm Kiểm tra lại CLI");
      } else if (act === "code") {
        const input = document.querySelector<HTMLInputElement>(`#cli-code-${id}`);
        const text = input?.value.trim() ?? "";
        if (!text) return;
        paint(await window.lan.cliInput(id, text));
        if (input) input.value = "";
      }
    });
  });

  must<HTMLButtonElement>("#rescan").addEventListener("click", () => {
    void guard(async () => {
      const next = await window.lan.rescanClis();
      paint(next);
      flash("Đã kiểm tra lại CLI trên máy này");
    });
  });

  function scheduleFiles(): void {
    window.clearTimeout(filesTimer);
    filesTimer = window.setTimeout(() => void refreshFiles(), 250);
  }

  async function refreshFiles(): Promise<void> {
    const dir = must<HTMLInputElement>("#set-cwd").value.trim();
    const box = must<HTMLElement>("#workdir-files");
    if (!dir) {
      rootFiles = [];
      treeRoot = "";
      openDirs.clear();
      dirChildren.clear();
      dirLoaded.clear();
      filesKey = "";
      box.textContent = "Chưa chọn thư mục.";
      return;
    }
    if (dir !== treeRoot) {
      treeRoot = dir;
      openDirs.clear();
      dirChildren.clear();
      dirLoaded.clear();
    }
    try {
      const listed = await window.lan.listWorkFiles(dir, dir);
      if (must<HTMLInputElement>("#set-cwd").value.trim() !== dir) return;
      if (!listed.found) {
        rootFiles = [];
        filesKey = "";
        box.textContent = "Không thấy thư mục này.";
        return;
      }
      rootFiles = listed.files;
      for (const folder of [...openDirs]) {
        if (!underRoot(dir, folder)) {
          openDirs.delete(folder);
          dirChildren.delete(folder);
          dirLoaded.delete(folder);
          continue;
        }
        const child = await window.lan.listWorkFiles(folder, dir);
        if (must<HTMLInputElement>("#set-cwd").value.trim() !== dir) return;
        if (!child.found) {
          openDirs.delete(folder);
          dirChildren.delete(folder);
          dirLoaded.delete(folder);
          continue;
        }
        dirChildren.set(folder, child.files);
        dirLoaded.add(folder);
      }
      paintFileTree();
    } catch (err) {
      box.textContent = messageOf(err);
    }
  }

  async function toggleDir(folder: string): Promise<void> {
    if (openDirs.has(folder)) {
      openDirs.delete(folder);
      paintFileTree();
      return;
    }
    openDirs.add(folder);
    paintFileTree();
    const root = treeRoot;
    const listed = await window.lan.listWorkFiles(folder, root);
    if (treeRoot !== root || !openDirs.has(folder)) return;
    if (!listed.found) {
      openDirs.delete(folder);
      dirChildren.delete(folder);
      dirLoaded.delete(folder);
    } else {
      dirChildren.set(folder, listed.files);
      dirLoaded.add(folder);
    }
    paintFileTree();
  }

  function paintFileTree(): void {
    const box = must<HTMLElement>("#workdir-files");
    const rows = treeRows(rootFiles, 0);
    const key = rows.map((row) => `${row.depth}:${row.file?.path ?? row.label}:${row.file?.size ?? 0}:${row.file && openDirs.has(row.file.path) ? 1 : 0}`).join("|");
    if (key === filesKey && box.querySelector("[data-file], [data-note]")) {
      for (const button of Array.from(box.querySelectorAll<HTMLButtonElement>("[data-file]"))) {
        button.classList.toggle("active", button.dataset.file === selectedFile);
      }
      return;
    }
    filesKey = key;
    box.replaceChildren();
    if (!rows.length) {
      box.textContent = "Thư mục trống.";
      return;
    }
    for (const row of rows) {
      if (!row.file) {
        const note = document.createElement("p");
        note.className = "hint tree-note";
        note.dataset.note = "1";
        note.style.paddingLeft = `${12 + row.depth * 14}px`;
        note.textContent = row.label;
        box.append(note);
        continue;
      }
      const file = row.file;
      const open = file.dir && openDirs.has(file.path);
      const button = document.createElement("button");
      button.type = "button";
      button.className = `workdir-file${file.dir ? " dir" : ""}${file.path === selectedFile ? " active" : ""}`;
      button.style.paddingLeft = `${8 + row.depth * 14}px`;
      button.dataset.file = file.path;
      button.dataset.name = file.name;
      button.dataset.dir = file.dir ? "1" : "";
      button.dataset.preview = file.preview ?? "";
      button.dataset.tip = file.dir ? (open ? `Thu gọn ${file.name}` : `Mở ${file.name}`) : file.preview ? `Xem ${file.name}` : `${file.name} — chưa xem trước được`;
      button.setAttribute("aria-label", file.name);
      const main = document.createElement("span");
      main.className = "tree-main";
      const twist = document.createElement("span");
      twist.className = "twist";
      twist.textContent = file.dir ? (open ? "▾" : "▸") : "";
      const kind = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      kind.setAttribute("class", "icon tree-kind");
      kind.setAttribute("aria-hidden", "true");
      const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", file.dir ? "#i-folder" : "#i-file");
      kind.append(use);
      const name = document.createElement("span");
      name.className = "tree-name";
      name.textContent = file.name;
      main.append(twist, kind, name);
      button.append(main);
      if (!file.dir) {
        const meta = document.createElement("small");
        meta.textContent = `${kindLabel(file.preview)} · ${formatFileSize(file.size)}`;
        button.append(meta);
      }
      box.append(button);
    }
  }

  function underRoot(root: string, target: string): boolean {
    // Chuẩn hóa dấu phân cách. Với gốc là ổ đĩa (D:\) phần base còn "D:" không chứa "\" nên trước đây
    // bị so với "/" → mọi thư mục con bị coi là ngoài gốc và bị đóng lại sau mỗi lần làm mới (4 giây).
    const norm = (value: string) => value.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
    const base = norm(root);
    const full = norm(target);
    return full === base || full.startsWith(`${base}/`);
  }

  function treeRows(files: WorkFile[], depth: number): { file: WorkFile | null; depth: number; label: string }[] {
    const rows: { file: WorkFile | null; depth: number; label: string }[] = [];
    for (const file of files) {
      rows.push({ file, depth, label: file.name });
      if (!file.dir || !openDirs.has(file.path)) continue;
      if (!dirLoaded.has(file.path)) {
        rows.push({ file: null, depth: depth + 1, label: "Đang mở…" });
        continue;
      }
      const nested = dirChildren.get(file.path) ?? [];
      if (!nested.length) rows.push({ file: null, depth: depth + 1, label: "Thư mục trống" });
      else rows.push(...treeRows(nested, depth + 1));
    }
    return rows;
  }

  must<HTMLButtonElement>("#pick-cwd").addEventListener("click", () => {
    void guard(async () => {
      const picked = await window.lan.pickCwd();
      if (picked) {
        must<HTMLInputElement>("#set-cwd").value = picked;
        void refreshFiles();
      }
    });
  });

  must<HTMLInputElement>("#set-cwd").addEventListener("input", () => scheduleFiles());
  must<HTMLElement>("#workdir-files").addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-file]");
    if (!button?.dataset.file) return;
    if (button.dataset.dir === "1") {
      void guard(() => toggleDir(button.dataset.file || ""));
      return;
    }
    const kind = button.dataset.preview;
    if (kind !== "image" && kind !== "html" && kind !== "markdown" && kind !== "text" && kind !== "audio" && kind !== "video") {
      flash("Loại file này chưa xem trước được.");
      return;
    }
    selectedFile = button.dataset.file;
    paintFileTree();
    showDock({ name: button.dataset.name || button.dataset.file, path: button.dataset.file, preview: kind });
  });
  for (const [buttonId, inputId] of [
    ["#pick-claude-skill", "#set-claude-skill"],
    ["#pick-cursor-skill", "#set-cursor-skill"],
    ["#pick-codex-skill", "#set-codex-skill"],
    ["#pick-gemini-skill", "#set-gemini-skill"],
  ] as const) {
    must<HTMLButtonElement>(buttonId).addEventListener("click", () => {
      void guard(async () => {
        const picked = await window.lan.pickCwd();
        if (picked) must<HTMLInputElement>(inputId).value = picked;
      });
    });
  }
  must<HTMLInputElement>("#set-confine").addEventListener("change", () => {
    void guard(async () => {
      await window.lan.saveSettings(readSettings());
      flash(must<HTMLInputElement>("#set-confine").checked ? "Đã bật giới hạn thư mục làm việc" : "Đã tắt giới hạn thư mục làm việc");
    });
  });
  must<HTMLInputElement>("#set-launch").addEventListener("change", () => {
    void guard(async () => {
      await window.lan.saveSettings(readSettings());
      flash(must<HTMLInputElement>("#set-launch").checked ? "Đã bật khởi động cùng hệ điều hành" : "Đã tắt khởi động cùng hệ điều hành");
    });
  });
  must<HTMLButtonElement>("#save-dirs").addEventListener("click", () => {
    void guard(async () => {
      await window.lan.saveSettings(readSettings());
      flash("Đã lưu thư mục làm việc");
    });
  });
  window.setInterval(() => void refreshFiles(), 4000);

  must<HTMLButtonElement>("#open-preview").addEventListener("click", () => {
    void guard(async () => {
      const file = await window.lan.openPreview();
      if (file) showDock(file);
    });
  });

  must<HTMLButtonElement>("#send-file").addEventListener("click", () => {
    if (!active) return;
    const peerId = active;
    void guard(async () => {
      const picked = await window.lan.sendFile(peerId);
      if (picked) flash(`Đã gửi file ${picked.split(/[/\\]/).pop()}`);
    });
  });

  const PASTE_EXT: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/gif": "gif",
    "image/webp": "webp",
    "image/bmp": "bmp",
    "image/avif": "avif",
    "image/svg+xml": "svg",
  };

  function pastedName(file: File, index: number): string {
    const raw = file.name.trim();
    // Ảnh chụp màn hình trong clipboard luôn mang tên chung "image.png": đặt tên theo thời gian cho dễ tìm.
    if (raw && !/^image\.\w+$/i.test(raw)) return raw;
    const ext = PASTE_EXT[file.type] || raw.split(".").pop() || "png";
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, "0");
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    return `anh-chup-${stamp}${index ? `-${index + 1}` : ""}.${ext}`;
  }

  draft.addEventListener("paste", (event) => {
    const data = event.clipboardData;
    if (!data) return;
    const files = Array.from(data.items)
      .filter((item) => item.kind === "file")
      .map((item) => item.getAsFile())
      .filter((file): file is File => Boolean(file));
    if (!files.length) return;
    // Excel/Word chép ô kèm ảnh xem trước: có chữ thuần thì giữ cách dán chữ bình thường.
    if (data.types.includes("text/plain") && files.every((file) => file.type.startsWith("image/"))) return;
    event.preventDefault();
    if (!active) {
      flash("Chọn một máy trước khi dán file để gửi.");
      return;
    }
    // Không dùng window.confirm: trên Windows hộp thoại gốc của Electron làm ô nhập mất focus bàn phím,
    // gõ tiếp không được. Ảnh dán được giữ ở thanh chờ phía trên ô chat, bấm Gửi hoặc Bỏ.
    if (!pendingPaste || pendingPaste.peerId !== active) pendingPaste = { peerId: active, items: [] };
    const start = pendingPaste.items.length;
    pendingPaste.items.push(...files.map((file, index) => ({ file, name: pastedName(file, start + index) })));
    paintPasteChip();
  });

  let pendingPaste: { peerId: string; items: { file: File; name: string }[] } | null = null;

  function paintPasteChip(): void {
    const chip = must<HTMLElement>("#paste-chip");
    const items = pendingPaste?.items ?? [];
    chip.hidden = !items.length;
    if (!items.length) return;
    const total = items.reduce((sum, item) => sum + item.file.size, 0);
    const label = items.length === 1 ? `${items[0].name} (${formatFileSize(total)})` : `${items.length} file vừa dán (${formatFileSize(total)})`;
    must<HTMLElement>("#paste-name").textContent = `Ảnh dán: ${label}`;
    must<HTMLElement>("#paste-name").title = items.map((item) => item.name).join("\n");
  }

  function clearPaste(): void {
    pendingPaste = null;
    paintPasteChip();
    if (!draft.disabled) draft.focus();
  }

  must<HTMLButtonElement>("#paste-clear").addEventListener("click", () => clearPaste());
  must<HTMLButtonElement>("#paste-send").addEventListener("click", () => {
    const batch = pendingPaste;
    if (!batch?.items.length) return;
    if (batch.peerId !== active) {
      flash("Đã đổi máy đang chọn — bỏ ảnh vừa dán, hãy dán lại.");
      clearPaste();
      return;
    }
    if (must<HTMLButtonElement>("#send-file").disabled) {
      flash("Chưa gửi file được lúc này (agent đang trả lời hoặc chưa kết nối).");
      return;
    }
    clearPaste();
    void guard(async () => {
      for (const item of batch.items) {
        const bytes = new Uint8Array(await item.file.arrayBuffer());
        const saved = await window.lan.sendFileData(batch.peerId, item.name, bytes);
        flash(`Đã gửi file ${saved}`);
      }
    });
  });

  must<HTMLFormElement>("#composer").addEventListener("submit", (event) => {
    event.preventDefault();
    void sendDraft();
  });
  draft.addEventListener("keydown", (event) => {
    const pop = must<HTMLElement>("#mention-pop");
    if (!pop.hidden) {
      const count = pop.children.length;
      if ((event.key === "ArrowDown" || event.key === "ArrowUp") && count) {
        event.preventDefault();
        mentionIndex = event.key === "ArrowDown" ? (mentionIndex + 1) % count : (mentionIndex - 1 + count) % count;
        paintMentions();
        return;
      }
      if ((event.key === "Enter" || event.key === "Tab") && count) {
        event.preventDefault();
        const chosen = pop.children[mentionIndex];
        const name = chosen instanceof HTMLElement ? chosen.dataset.name || "" : "";
        if (name) insertMention(name);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        pop.hidden = true;
        return;
      }
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendDraft();
    }
  });
  draft.addEventListener("input", () => {
    mentionIndex = 0;
    noteTyping(true);
    paintMentions();
  });
  draft.addEventListener("click", () => paintMentions());
  draft.addEventListener("keyup", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight" || event.key === "Home" || event.key === "End") paintMentions();
  });
  must<HTMLButtonElement>("#brief-add").addEventListener("click", () => {
    if (!active) return;
    const peerId = active;
    void guard(async () => {
      const paths = await window.lan.pickBriefFiles();
      if (!paths.length) return;
      await window.lan.addBriefFiles(peerId, paths);
    });
  });
  must<HTMLButtonElement>("#brief-new").addEventListener("click", () => {
    const briefBox = must<HTMLElement>("#brief");
    const id = briefBox.dataset.session || "";
    hiddenBriefs.delete(id);
    briefBox.classList.remove("is-hidden");
    must<HTMLButtonElement>("#brief-hide").textContent = "Ẩn";
    setBriefOpen(true);
    must<HTMLInputElement>("#brief-topic").focus();
  });
  must<HTMLButtonElement>("#brief-hide").addEventListener("click", () => {
    const briefBox = must<HTMLElement>("#brief");
    const id = briefBox.dataset.session || "";
    const hidden = !hiddenBriefs.has(id);
    if (hidden) hiddenBriefs.add(id);
    else hiddenBriefs.delete(id);
    briefBox.classList.toggle("is-hidden", hidden);
    must<HTMLButtonElement>("#brief-hide").textContent = hidden ? "Hiện" : "Ẩn";
    if (hidden) setBriefOpen(false);
  });
  must<HTMLButtonElement>("#brief-toggle").addEventListener("click", () => setBriefOpen(must<HTMLElement>("#brief-pop").hidden));
  must<HTMLButtonElement>("#coding-view").addEventListener("click", () => {
    void toggleCodingView().catch((err: unknown) => flash(messageOf(err)));
  });
  must<HTMLButtonElement>("#brief-summary").addEventListener("click", () => setBriefOpen(must<HTMLElement>("#brief-pop").hidden));
  must<HTMLButtonElement>("#brief-close").addEventListener("click", () => setBriefOpen(false));
  must<HTMLButtonElement>("#brief-result-open").addEventListener("click", () => openResult());
  must<HTMLButtonElement>("#brief-expand").addEventListener("click", () => openResult());
  must<HTMLButtonElement>("#result-close").addEventListener("click", () => closeResult());
  must<HTMLElement>("#result-pop").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closeResult();
  });
  document.addEventListener("pointerdown", (event) => {
    const pop = must<HTMLElement>("#brief-pop");
    if (pop.hidden) return;
    const target = event.target;
    if (target instanceof Node && must<HTMLElement>("#brief").contains(target)) return;
    setBriefOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const resultPop = must<HTMLElement>("#result-pop");
    if (!resultPop.hidden) {
      closeResult();
      return;
    }
    setBriefOpen(false);
  });
  must<HTMLButtonElement>("#brief-start").addEventListener("click", () => {
    if (!active) return;
    const peerId = active;
    setBriefOpen(false);
    void guard(async () => {
      await flushBrief(peerId);
      await window.lan.startBrief(peerId);
    });
  });
  must<HTMLButtonElement>("#queue-add").addEventListener("click", () => {
    if (!active) return;
    const peerId = active;
    const topic = must<HTMLInputElement>("#queue-topic");
    const goal = must<HTMLTextAreaElement>("#queue-goal");
    if (!topic.value.trim()) {
      topic.focus();
      return;
    }
    void guard(async () => {
      await window.lan.queueTopic(peerId, topic.value, goal.value);
      topic.value = "";
      goal.value = "";
      topic.focus();
    });
  });
  must<HTMLButtonElement>("#queue-run").addEventListener("click", () => {
    if (!active) return;
    const peerId = active;
    setBriefOpen(false);
    void guard(async () => {
      must<HTMLInputElement>("#brief-topic").value = "";
      must<HTMLTextAreaElement>("#brief-goal").value = "";
      await flushBrief(peerId);
      await window.lan.startBrief(peerId);
    });
  });
  must<HTMLButtonElement>("#brief-extend").addEventListener("click", () => {
    if (!active) return;
    const peerId = active;
    setBriefOpen(false);
    void guard(async () => {
      await flushBrief(peerId);
      const extra = Math.round(Number(must<HTMLInputElement>("#brief-extra").value));
      const coding = must<HTMLInputElement>("#brief-coding").checked;
      const cap = coding ? CODING_TURN_MAX : BRIEF_TURN_MAX;
      const add = Number.isFinite(extra) ? Math.max(1, Math.min(cap, extra)) : 4;
      await window.lan.extendBrief(peerId, add);
    });
  });
  for (const id of ["#brief-topic", "#brief-goal", "#brief-turns"]) {
    must<HTMLElement>(id).addEventListener("input", () => scheduleBriefSave());
  }
  must<HTMLInputElement>("#brief-coding").addEventListener("change", () => {
    const box = must<HTMLInputElement>("#brief-coding");
    const turns = must<HTMLInputElement>("#brief-turns");
    const extra = must<HTMLInputElement>("#brief-extra");
    const cap = box.checked ? CODING_TURN_MAX : BRIEF_TURN_MAX;
    turns.max = String(cap);
    extra.max = String(cap);
    const current = Math.round(Number(turns.value));
    if (box.checked && (!Number.isFinite(current) || current <= 6)) turns.value = String(CODING_TURN_DEFAULT);
    if (!box.checked && current === CODING_TURN_DEFAULT) turns.value = "6";
    if (!active) return;
    syncCodingRoles();
    void flushBrief(active);
  });
  must<HTMLInputElement>("#brief-phased").addEventListener("change", () => {
    if (!active) return;
    void flushBrief(active);
  });
  must<HTMLButtonElement>("#stop").addEventListener("click", () => {
    if (!active) return;
    void guard(() => window.lan.stop(active as string));
  });
  const lockGateCard = (card: HTMLElement) => {
    card.querySelectorAll<HTMLButtonElement | HTMLInputElement>("button, input").forEach((item) => {
      item.disabled = true;
    });
  };
  must<HTMLElement>("#gate-asks").addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-verdict], button[data-reply]");
    const card = button?.closest<HTMLElement>("[data-ask]");
    if (!button || !card?.dataset.ask) return;
    const askId = card.dataset.ask;
    if (button.dataset.verdict) {
      lockGateCard(card);
      void guard(() => window.lan.gateAnswer(askId, button.dataset.verdict as GateVerdict));
      return;
    }
    // data-reply: "option" = chọn lựa chọn gợi ý, "text" = gửi ô gõ tay, "skip" = bỏ qua.
    const input = card.querySelector<HTMLInputElement>("input");
    const text = button.dataset.reply === "option" ? button.textContent || "" : button.dataset.reply === "text" ? input?.value.trim() || "" : "";
    if (button.dataset.reply === "text" && !text) {
      input?.focus();
      return;
    }
    lockGateCard(card);
    void guard(() => window.lan.gateReply(askId, text));
  });
  must<HTMLElement>("#gate-asks").addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    event.target.closest<HTMLElement>("[data-ask]")?.querySelector<HTMLButtonElement>('button[data-reply="text"]')?.click();
  });
  must<HTMLFormElement>("#gate-note").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = must<HTMLInputElement>("#gate-note-text");
    const text = input.value.trim();
    const sessionId = active && state ? state.openSession[active] ?? "" : "";
    if (!text || !sessionId) return;
    input.value = "";
    void guard(() => window.lan.gateNote(sessionId, text));
  });
  must<HTMLButtonElement>("#cancel-agent").addEventListener("click", () => {
    if (!active) return;
    void guard(() => window.lan.stop(active as string));
  });
  must<HTMLButtonElement>("#accept").addEventListener("click", () => {
    if (!active) return;
    void guard(() => window.lan.accept(active as string));
  });
  must<HTMLButtonElement>("#reject").addEventListener("click", () => {
    if (!active) return;
    void guard(() => window.lan.reject(active as string));
  });
  must<HTMLButtonElement>("#copy-http").addEventListener("click", () => {
    const text = must<HTMLPreElement>("#http-snippet").textContent ?? "";
    void navigator.clipboard.writeText(text).then(
      () => flash("Đã chép lệnh"),
      () => flash("Không chép được"),
    );
  });
  must<HTMLButtonElement>("#copy-session").addEventListener("click", () => {
    const sessionId = active && state ? state.openSession[active] || "" : "";
    if (!sessionId) {
      flash("Chưa có phiên");
      return;
    }
    void navigator.clipboard.writeText(sessionId).then(
      () => flash("Đã chép session ID"),
      () => flash("Không chép được"),
    );
  });
  must<HTMLButtonElement>("#summarize").addEventListener("click", () => {
    const pop = must<HTMLElement>("#session-tools-pop");
    pop.hidden = !pop.hidden;
    if (!pop.hidden && state) fillSummaryList(state);
  });
  must<HTMLInputElement>("#summarize-query").addEventListener("keydown", (event) => {
    if (event.key === "Enter") event.preventDefault();
  });
  must<HTMLInputElement>("#summarize-query").addEventListener("input", () => {
    if (state) fillSummaryList(state);
  });
  must<HTMLButtonElement>("#summarize-current").addEventListener("click", () => {
    const peerId = active;
    const sessionId = peerId && state ? state.openSession[peerId] || "" : "";
    if (!peerId || !sessionId) return;
    must<HTMLElement>("#session-tools-pop").hidden = true;
    void guard(() => window.lan.summarizeSession(peerId, sessionId));
  });
  must<HTMLButtonElement>("#end-cli").addEventListener("click", () => {
    if (!active || !state) return;
    const name = cliClientLabel(state.self.provider) || providerLabel(state.self.provider);
    const message = state.self.provider === "echo"
      ? "Chốt mốc hội thoại? Câu tiếp theo không kèm nội dung phía trên."
      : `Kết thúc phiên ${name}? Hội thoại vẫn nằm trên màn hình. Câu tiếp theo mở phiên mới, không kèm nội dung phía trên.`;
    const peerId = active;
    void (async () => {
      if (!(await askConfirm(message, "Kết thúc")) || !state) return;
      const sessionId = state.openSession[peerId] || "";
      if (sessionId) composerReleased.set(sessionId, Date.now());
      must<HTMLElement>("#session-tools-pop").hidden = true;
      void guard(async () => {
        await window.lan.endAgentSession(peerId);
        draft.disabled = false;
        draft.placeholder = "Nhắn tiếp phiên mới…";
        draft.focus();
      });
    })();
  });

  // ---- Phiên chat local của CLI (Claude Code, Codex, Cursor) ----
  let cliSessions: CliHistorySession[] = [];
  let cliLoading = false;
  let cliKind: CliHistoryKind | "" = "";
  let cliPicked = "";
  /** Phiên đang mở khung nhắn tiếp trong popover. */
  let cliComposing = "";
  const cliKey = (item: CliHistoryRef) => `${item.kind}:${item.id}`;
  /** Ghi mới hơn mốc này mà không phải do app → phiên có vẻ đang mở ở client khác. */
  const CLI_BUSY_MS = 5 * 60_000;
  type CliLiveTurn = { role: "user" | "assistant"; text: string; pending?: boolean; error?: string };
  /** Khung nhắn tiếp của từng phiên: vài tin gần nhất đọc từ đĩa + các lượt gửi từ app. Giữ khi đóng popover. */
  type CliThread = {
    recent: CliHistoryTurn[] | null;
    loading: boolean;
    updatedAt: number;
    live: CliLiveTurn[];
    runId: string;
    /** Lúc lượt của app ghi xong vào phiên (để không tự cảnh báo chính mình). */
    ownWriteAt: number;
    draft: string;
  };
  const cliThreads = new Map<string, CliThread>();
  const cliRunKeys = new Map<string, string>();

  function cliThread(key: string): CliThread {
    let thread = cliThreads.get(key);
    if (!thread) {
      thread = { recent: null, loading: false, updatedAt: 0, live: [], runId: "", ownWriteAt: 0, draft: "" };
      cliThreads.set(key, thread);
    }
    return thread;
  }

  async function loadCliRecent(item: CliHistorySession): Promise<void> {
    const thread = cliThread(cliKey(item));
    if (thread.loading) return;
    thread.loading = true;
    try {
      const recent = await window.lan.recentCliHistory({ kind: item.kind, id: item.id });
      thread.recent = recent.turns;
      thread.updatedAt = recent.session.updatedAt;
    } catch (err) {
      thread.recent = [];
      flash(messageOf(err));
    } finally {
      thread.loading = false;
      fillCliHistory();
    }
  }

  function cliLabel(item: CliHistorySession): string {
    return item.title || `Phiên ${item.id.slice(0, 8)}`;
  }

  async function loadCliHistory(): Promise<void> {
    cliLoading = true;
    fillCliHistory();
    try {
      cliSessions = await window.lan.listCliHistory();
    } catch (err) {
      flash(messageOf(err));
    } finally {
      cliLoading = false;
      fillCliHistory();
    }
  }

  function fillCliHistory(): void {
    const pop = must<HTMLElement>("#cli-history-pop");
    if (pop.hidden) return;
    // Danh sách vẽ lại (vd lúc đọc xong) không được cướp ô nhập đang gõ.
    const typing = document.activeElement?.id === "cli-resume-text";
    for (const chip of Array.from(must<HTMLElement>("#cli-history-kinds").children)) {
      if (chip instanceof HTMLElement) chip.classList.toggle("on", (chip.dataset.kind || "") === cliKind);
    }
    const list = must<HTMLElement>("#cli-history-list");
    list.replaceChildren();
    const query = must<HTMLInputElement>("#cli-history-query").value.trim().toLowerCase();
    const shown = cliSessions.filter((item) => {
      if (cliKind && item.kind !== cliKind) return false;
      if (!query) return true;
      return `${item.title} ${item.cwd} ${item.branch} ${item.id}`.toLowerCase().includes(query);
    });
    if (!shown.length) {
      const empty = document.createElement("p");
      empty.className = "session-empty";
      empty.textContent = cliLoading ? "Đang đọc phiên trên máy…" : query || cliKind ? "Không thấy phiên khớp." : "Chưa thấy phiên Claude Code, Codex hay Cursor CLI nào trên máy này.";
      list.append(empty);
      placeCliHistory();
      return;
    }
    // Gom theo thư mục làm việc (repo); thư mục có phiên mới nhất lên trước.
    const buckets = new Map<string, CliHistorySession[]>();
    for (const item of shown) {
      const key = item.cwd.replace(/[\\/]+$/, "").toLowerCase();
      const bucket = buckets.get(key) ?? [];
      bucket.push(item);
      buckets.set(key, bucket);
    }
    for (const bucket of buckets.values()) {
      const section = document.createElement("section");
      section.className = "summary-person";
      const heading = document.createElement("h3");
      const cwd = bucket[0].cwd;
      heading.textContent = cwd;
      heading.title = cwd;
      section.append(heading);
      for (const item of bucket) {
        const key = cliKey(item);
        const button = document.createElement("button");
        button.type = "button";
        button.className = `cli-item${key === cliPicked ? " picked" : ""}`;
        const title = document.createElement("span");
        title.className = "cli-title";
        title.textContent = cliLabel(item);
        const meta = document.createElement("span");
        meta.className = "cli-meta";
        const client = cliClientLabel(cliHistoryProvider(item.kind));
        meta.textContent = [client, new Date(item.updatedAt).toLocaleString("vi-VN"), item.branch ? `nhánh ${item.branch}` : ""].filter(Boolean).join(" · ");
        button.title = `${cliLabel(item)}\n${client} · ID ${item.id}`;
        button.append(title, meta);
        button.addEventListener("click", () => {
          cliPicked = cliPicked === key ? "" : key;
          if (cliComposing !== cliPicked) cliComposing = "";
          fillCliHistory();
        });
        section.append(button);
        if (key === cliPicked) {
          section.append(cliActions(item));
          if (cliComposing === key) section.append(cliComposer(item));
        }
      }
      list.append(section);
    }
    placeCliHistory();
    const thread = document.querySelector<HTMLElement>("#cli-history-list .cli-thread");
    if (thread) thread.scrollTop = thread.scrollHeight;
    const area = typing ? document.querySelector<HTMLTextAreaElement>("#cli-resume-text") : null;
    if (area) {
      area.focus();
      area.setSelectionRange(area.value.length, area.value.length);
    }
  }

  function cliActions(item: CliHistorySession): HTMLElement {
    const row = document.createElement("div");
    row.className = "cli-actions";
    const share = document.createElement("button");
    share.type = "button";
    share.textContent = "Đưa vào ngữ cảnh chat";
    share.title = "Chép toàn bộ phiên thành file Markdown, gửi vào chat để agent hai phía cùng đọc";
    share.addEventListener("click", () => {
      const peerId = active;
      if (!peerId) return;
      void (async () => {
        const ok = await askConfirm(
          `Gửi toàn bộ phiên "${cliLabel(item)}" sang chat? File Markdown chứa mọi tin nhắn và kết quả tool của phiên, máy kia sẽ nhận được.`,
          "Chia sẻ",
        );
        if (!ok) return;
        must<HTMLElement>("#cli-history-pop").hidden = true;
        await guard(async () => {
          await window.lan.shareCliHistory(peerId, { kind: item.kind, id: item.id });
          flash("Đã đưa phiên vào chat");
        });
      })();
    });
    const resume = document.createElement("button");
    resume.type = "button";
    resume.className = "primary";
    resume.textContent = "Nhắn tiếp phiên này";
    resume.title = `Mở khung nhắn tiếp: chạy ${cliClientLabel(cliHistoryProvider(item.kind))} nối lại đúng phiên này trong ${item.cwd}, không gửi vào chat`;
    resume.addEventListener("click", () => {
      const key = cliKey(item);
      cliComposing = cliComposing === key ? "" : key;
      if (cliComposing) {
        const thread = cliThread(key);
        if (!thread.runId) void loadCliRecent(item);
      }
      fillCliHistory();
      document.querySelector<HTMLTextAreaElement>("#cli-resume-text")?.focus();
    });
    row.append(share, resume);
    return row;
  }

  function cliTurnNode(role: "user" | "assistant", text: string, extra = ""): HTMLElement {
    const node = document.createElement("div");
    node.className = `cli-turn ${role}${extra ? ` ${extra}` : ""}`;
    const who = document.createElement("span");
    who.className = "cli-who";
    who.textContent = role === "user" ? "Bạn" : "Agent";
    const body = document.createElement("div");
    body.className = "cli-text";
    if (role === "assistant" && !extra.includes("pending")) {
      body.classList.add("markdown");
      body.innerHTML = renderMarkdownHtml(text);
    } else {
      body.textContent = text;
    }
    node.append(who, body);
    return node;
  }

  /**
   * Khung nhắn tiếp dưới phiên đã chọn, chạy riêng (không vào chat, không gửi máy kia):
   * vài tin gần nhất của phiên, các lượt gửi từ app, ô nhập, Gửi/Dừng và Mở trong terminal.
   */
  function cliComposer(item: CliHistorySession): HTMLElement {
    const key = cliKey(item);
    const thread = cliThread(key);
    const ref: CliHistoryRef = { kind: item.kind, id: item.id };
    const box = document.createElement("div");
    box.className = "cli-compose";
    const client = cliClientLabel(cliHistoryProvider(item.kind));
    const lastWrite = Math.max(item.updatedAt, thread.updatedAt);
    const busyElsewhere = Date.now() - lastWrite < CLI_BUSY_MS && lastWrite > thread.ownWriteAt + 3000;
    if (busyElsewhere) {
      const warn = document.createElement("p");
      warn.className = "cli-warn";
      warn.textContent = `Phiên này có vẻ đang mở ở nơi khác (vừa ghi lúc ${new Date(lastWrite).toLocaleTimeString("vi-VN")}), nhắn tiếp sẽ tách nhánh: client đang mở sẽ không thấy tin mới. Nên đóng phiên ở client đó trước, hoặc bấm Mở trong terminal.`;
      box.append(warn);
    }
    const log = document.createElement("div");
    log.className = "cli-thread";
    if (thread.recent === null || thread.loading) {
      const wait = document.createElement("p");
      wait.className = "session-empty";
      wait.textContent = "Đang đọc tin gần nhất của phiên…";
      log.append(wait);
    } else if (!thread.recent.length && !thread.live.length) {
      const none = document.createElement("p");
      none.className = "session-empty";
      none.textContent = "Phiên chưa có tin đọc được.";
      log.append(none);
    }
    for (const turn of thread.recent ?? []) log.append(cliTurnNode(turn.role, turn.text, "old"));
    if (thread.live.length) {
      const mark = document.createElement("p");
      mark.className = "cli-mark";
      mark.textContent = "Nhắn từ app";
      log.append(mark);
    }
    thread.live.forEach((turn) => {
      const extra = turn.pending ? "pending" : turn.error ? "failed" : "";
      const node = cliTurnNode(turn.role, turn.pending && !turn.text ? "Đang chạy…" : turn.text, extra);
      if (turn.pending) node.querySelector(".cli-text")?.setAttribute("id", "cli-live-text");
      if (turn.error) {
        const err = document.createElement("p");
        err.className = "cli-error";
        err.textContent = turn.error;
        node.append(err);
      }
      log.append(node);
    });
    const area = document.createElement("textarea");
    area.id = "cli-resume-text";
    area.rows = 2;
    area.maxLength = 7900;
    area.value = thread.draft;
    area.disabled = Boolean(thread.runId);
    area.placeholder = thread.runId ? "Đang chạy… bấm Dừng để ngắt" : `Nhắn tiếp phiên ${client}… (Enter gửi, Shift+Enter xuống dòng)`;
    area.setAttribute("aria-label", `Nhắn tiếp phiên ${client}`);
    const hint = document.createElement("p");
    hint.className = "session-label";
    hint.textContent = `Chạy riêng trên máy này, không gửi vào chat. Tin ghi vào đúng phiên này; mở ${client} ở ${item.cwd} vẫn thấy cả tin cũ lẫn tin mới.`;
    const terminal = document.createElement("button");
    terminal.type = "button";
    terminal.textContent = "Mở trong terminal";
    terminal.title = `Mở terminal ở ${item.cwd} và chạy sẵn lệnh resume phiên này`;
    terminal.addEventListener("click", () => {
      void guard(async () => {
        await window.lan.openCliTerminal(ref);
        flash("Đã mở terminal");
      });
    });
    const send = document.createElement("button");
    send.type = "button";
    send.className = "primary";
    send.textContent = thread.runId ? "Dừng" : "Gửi vào phiên";
    const submit = () => {
      if (thread.runId) {
        void guard(() => window.lan.stopCliHistory(thread.runId));
        return;
      }
      const text = area.value.trim();
      if (!text) {
        area.focus();
        return;
      }
      const runId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      thread.draft = "";
      thread.runId = runId;
      thread.live.push({ role: "user", text }, { role: "assistant", text: "", pending: true });
      cliRunKeys.set(runId, key);
      fillCliHistory();
      window.lan.runCliHistory(runId, ref, text).catch((err: unknown) => {
        // Lỗi trước khi CLI chạy (phiên mất, thư mục mất…): không có sự kiện nào về, tự đóng lượt.
        if (thread.runId !== runId) return;
        finishCliRun({ runId, text: "", done: true, error: messageOf(err) });
      });
    };
    area.addEventListener("input", () => {
      thread.draft = area.value;
    });
    area.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        submit();
      }
      if (event.key === "Escape") {
        cliComposing = "";
        fillCliHistory();
      }
    });
    send.addEventListener("click", submit);
    const row = document.createElement("div");
    row.className = "cli-actions";
    row.append(terminal, send);
    box.append(log, area, row, hint);
    return box;
  }

  function finishCliRun(event: CliHistoryRunEvent): void {
    const key = cliRunKeys.get(event.runId);
    if (!key) return;
    const thread = cliThread(key);
    const turn = [...thread.live].reverse().find((item) => item.role === "assistant" && item.pending);
    if (turn) {
      turn.text = event.text;
      if (event.done) {
        turn.pending = false;
        if (event.error) turn.error = event.error;
      }
    }
    if (event.done) {
      cliRunKeys.delete(event.runId);
      if (thread.runId === event.runId) thread.runId = "";
      thread.ownWriteAt = Date.now();
      thread.updatedAt = thread.ownWriteAt;
    }
    if (must<HTMLElement>("#cli-history-pop").hidden || cliComposing !== key) return;
    const live = document.querySelector<HTMLElement>("#cli-live-text");
    if (!event.done && live) {
      // Đang chạy: chỉ cập nhật chữ tại chỗ, không vẽ lại cả danh sách (giữ cuộn và ô nhập).
      live.textContent = event.text || "Đang chạy…";
      const log = live.closest<HTMLElement>(".cli-thread");
      if (log) log.scrollTop = log.scrollHeight;
      return;
    }
    fillCliHistory();
    if (event.done) document.querySelector<HTMLTextAreaElement>("#cli-resume-text")?.focus();
  }

  window.lan.onCliHistoryRun((event) => finishCliRun(event));

  function placeCliHistory(): void {
    const pop = must<HTMLElement>("#cli-history-pop");
    if (pop.hidden) return;
    const box = must<HTMLElement>("#composer").getBoundingClientRect();
    const anchor = must<HTMLButtonElement>("#cli-history").getBoundingClientRect();
    const width = Math.min(440, window.innerWidth - 16);
    const left = Math.max(8, Math.min(anchor.left, window.innerWidth - width - 8));
    const limit = Math.min(440, Math.max(160, box.top - 16));
    pop.style.width = `${width}px`;
    pop.style.maxHeight = `${limit}px`;
    pop.style.left = `${left}px`;
    const used = Math.min(pop.scrollHeight, limit);
    pop.style.top = `${Math.max(8, box.top - 8 - used)}px`;
  }

  must<HTMLButtonElement>("#cli-history").addEventListener("click", () => {
    const pop = must<HTMLElement>("#cli-history-pop");
    pop.hidden = !pop.hidden;
    must<HTMLElement>("#session-tools-pop").hidden = true;
    if (pop.hidden) return;
    // Giữ phiên đang mở khung nhắn tiếp: lượt có thể vẫn đang chạy khi popover đóng.
    fillCliHistory();
    void loadCliHistory();
    must<HTMLInputElement>("#cli-history-query").focus();
  });
  must<HTMLInputElement>("#cli-history-query").addEventListener("keydown", (event) => {
    if (event.key === "Enter") event.preventDefault();
    if (event.key === "Escape") must<HTMLElement>("#cli-history-pop").hidden = true;
  });
  must<HTMLInputElement>("#cli-history-query").addEventListener("input", () => fillCliHistory());
  must<HTMLElement>("#cli-history-kinds").addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-kind]") : null;
    if (!target) return;
    const kind = target.dataset.kind || "";
    cliKind = kind === "claude" || kind === "codex" || kind === "cursor" ? kind : "";
    fillCliHistory();
  });

  window.lan.onState((next) => paint(next));
  window.lan.onCodingLive((event) => {
    if (!event.sessionId) return;
    if (event.reset) codingFeed.set(event.sessionId, []);
    if (event.step?.key) {
      const list = codingFeed.get(event.sessionId) ?? [];
      const index = list.findIndex((item) => item.key === event.step?.key);
      const merged = mergeCodingStep(index >= 0 ? list[index] : undefined, event.step);
      if (index >= 0) list[index] = merged;
      else list.push(merged);
      while (list.length > 40) list.shift();
      codingFeed.set(event.sessionId, list);
    }
    if (viewedSession() === event.sessionId) paintCodingButton(event.sessionId);
  });
  window.lan.onCodingViewClosed(() => {
    codingViewSession = "";
    const sessionId = viewedSession();
    if (sessionId) paintCodingButton(sessionId);
  });
  window.lan.onNotice((notice) => {
    if (notice.open) openNotice(notice);
  });
  void window.lan.getState().then(paint).catch((err: unknown) => flash(messageOf(err)));

  function paint(next: AppState): void {
    state = next;
    mentionSelf = next.self.peerId;
    mentionNicks = next.nicknames;
    const stillPeer = Boolean(active && next.peers.some((peer) => peer.peerId === active));
    const stillGroup = Boolean(active && next.groups.some((group) => groupKey(group.id) === active));
    if (!stillPeer && !stillGroup) {
      active =
        next.peers.find((peer) => peer.status === "pending-in")?.peerId ??
        next.peers[0]?.peerId ??
        (next.groups[0] ? groupKey(next.groups[0].id) : null);
    }
    mentionFaces = mentionFacesOf(next, active ?? "");
    must<HTMLElement>("#self-name").textContent = next.self.name;
    const localNote = installedNote(next.localClis);
    const meta = must<HTMLElement>("#self-meta");
    const fullMeta = [providerLabel(next.self.provider), `${next.self.host}:${next.self.port}`, shortId(next.self.peerId), localNote].filter(Boolean).join(" · ");
    meta.textContent = `${providerLabel(next.self.provider)} · ${next.self.host}:${next.self.port}`;
    meta.dataset.tip = fullMeta;
    const sessionUnread = must<HTMLElement>("#session-unread");
    const unread = active ? unreadFor(next, active) : 0;
    sessionUnread.hidden = unread === 0;
    sessionUnread.textContent = unread > 9 ? "9+" : unread > 0 ? String(unread) : "";
    const watching = active ? next.openSession[active] ?? "" : "";
    const watchKey = `${active ?? ""}\n${watching}`;
    if (watchKey !== watchedKey) {
      watchedKey = watchKey;
      void window.lan.watch(active ?? "", watching);
    }
    fillSettings(next.settings);
    paintTools(next.localClis, next.cliJobs);
    paintPeers(next);
    paintGroups(next);
    paintHistory(next);
    todoIndex = next.todos ?? [];
    paintChat(next);
    paintGate(next);
    paintTodos(next);
    paintLogs(next.logs);
  }

  let gateAskKey = "";
  let gateTimer = 0;

  /** Thẻ duyệt tool + ô bổ sung ý kiến cho agent máy này (main/core.ts → onGate). */
  function paintGate(next: AppState): void {
    const gate = next.gate ?? { asks: [], notes: [], runs: [] };
    const sessionId = active ? next.openSession[active] ?? "" : "";
    const dock = must<HTMLElement>("#gate-dock");
    // Thẻ của phiên đang xem lên trước; thẻ phiên khác vẫn hiện để không bị bỏ sót.
    const asks = [...gate.asks].sort((a, b) => Number(b.sessionId === sessionId) - Number(a.sessionId === sessionId) || a.at - b.at);
    const key = asks.map((ask) => ask.id).join(",");
    const list = must<HTMLElement>("#gate-asks");
    if (key !== gateAskKey) {
      gateAskKey = key;
      // Giữ lại thẻ cũ theo id để chữ đang gõ trong ô trả lời không mất khi có thẻ mới.
      const kept = new Map<string, HTMLElement>();
      list.querySelectorAll<HTMLElement>("[data-ask]").forEach((card) => kept.set(card.dataset.ask || "", card));
      list.replaceChildren(...asks.map((ask) => kept.get(ask.id) ?? gateCard(next, ask, sessionId)));
    }
    window.clearInterval(gateTimer);
    if (asks.length) {
      gateTimer = window.setInterval(() => {
        list.querySelectorAll<HTMLElement>("[data-until]").forEach((timer) => {
          timer.textContent = gateClock(Number(timer.dataset.until));
        });
      }, 1000);
    }
    const run = gate.runs.find((item) => item.sessionId === sessionId);
    const form = must<HTMLFormElement>("#gate-note");
    form.hidden = !run;
    must<HTMLInputElement>("#gate-note-text").placeholder = run?.live
      ? "Bổ sung ý kiến cho agent đang chạy. Agent nhận ở lần gọi tool kế tiếp…"
      : "Bổ sung ý kiến. CLI này chỉ nhận khi lượt xong, sẽ gửi thành tin @me…";
    const notes = gate.notes.filter((note) => note.sessionId === sessionId);
    must<HTMLElement>("#gate-notes").replaceChildren(
      ...notes.map((note) => {
        const row = document.createElement("li");
        row.className = `gate-note-row ${note.state}`;
        const status = document.createElement("span");
        status.className = "gate-note-state";
        status.textContent = note.state === "sent" ? "Đã chuyển" : note.state === "queued" ? "Gửi khi lượt xong" : "Chờ lần gọi tool";
        const text = document.createElement("span");
        text.textContent = note.text;
        row.append(status, text);
        return row;
      }),
    );
    dock.hidden = !asks.length && !run && !notes.length;
  }

  function gateClock(until: number): string {
    const left = Math.max(0, Math.round((until - Date.now()) / 1000));
    return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  }

  function gateCard(next: AppState, ask: GateAsk, sessionId: string): HTMLElement {
    const card = document.createElement("div");
    card.className = ask.kind === "question" ? "gate-ask question" : `gate-ask level-${ask.level}`;
    card.dataset.ask = ask.id;
    const head = document.createElement("div");
    head.className = "gate-ask-head";
    const title = document.createElement("strong");
    title.textContent = ask.kind === "question" ? "Agent máy này hỏi bạn" : `Agent máy này xin chạy ${ask.tool}`;
    head.append(title);
    if (ask.sessionId !== sessionId) {
      const where = document.createElement("span");
      where.className = "gate-ask-where";
      where.textContent = next.sessions.find((item) => item.id === ask.sessionId)?.title || "phiên khác";
      head.append(where);
    }
    const timer = document.createElement("span");
    timer.className = "gate-ask-timer";
    timer.dataset.until = String(ask.until);
    timer.dataset.tip = ask.kind === "question" ? "Hết giờ thì agent tự quyết" : "Hết giờ thì tự từ chối";
    timer.textContent = gateClock(ask.until);
    head.append(timer);
    if (ask.kind === "question") {
      const question = document.createElement("div");
      question.className = "gate-ask-question";
      question.textContent = ask.detail;
      const choices = document.createElement("div");
      choices.className = "gate-ask-options";
      for (const option of ask.options) {
        const pick = document.createElement("button");
        pick.type = "button";
        pick.className = "pill-btn";
        pick.dataset.reply = "option";
        pick.textContent = option;
        choices.append(pick);
      }
      const reply = document.createElement("div");
      reply.className = "gate-ask-reply";
      const input = document.createElement("input");
      input.type = "text";
      input.maxLength = 2000;
      input.placeholder = ask.options.length ? "Hoặc gõ câu trả lời khác…" : "Gõ câu trả lời…";
      input.setAttribute("aria-label", "Trả lời agent");
      const send = document.createElement("button");
      send.type = "button";
      send.className = "pill-btn primary";
      send.dataset.reply = "text";
      send.textContent = "Trả lời";
      const skip = document.createElement("button");
      skip.type = "button";
      skip.className = "pill-btn";
      skip.dataset.reply = "skip";
      skip.dataset.tip = "Để agent tự chọn hướng an toàn nhất";
      skip.textContent = "Bỏ qua";
      reply.append(input, send, skip);
      card.append(head, question, ...(ask.options.length ? [choices] : []), reply);
      return card;
    }
    const roles = document.createElement("div");
    roles.className = "gate-ask-roles";
    roles.textContent = `Mức ${ask.level} · ${ask.roles.join(", ")}`;
    const detail = document.createElement("pre");
    detail.className = "gate-ask-detail";
    detail.textContent = ask.detail;
    const actions = document.createElement("div");
    actions.className = "gate-ask-actions";
    const button = (verdict: GateVerdict, label: string, cls: string, tip: string) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = `pill-btn ${cls}`.trim();
      item.dataset.verdict = verdict;
      item.dataset.tip = tip;
      item.textContent = label;
      return item;
    };
    actions.append(
      button("allow", "Cho phép", "primary", "Chỉ cho phép lệnh này"),
      button("allow-run", "Cho phép cả lượt", "", "Không hỏi lại các lệnh khác trong lượt trả lời này"),
      button("deny", "Từ chối", "danger", "Agent bỏ qua lệnh này và làm phần còn lại"),
    );
    card.append(head, roles, ...(ask.detail ? [detail] : []), actions);
    return card;
  }

  function paintTodos(next: AppState): void {
    todoIndex = next.todos ?? [];
    const todos = todoIndex;
    const openCount = todos.filter((task) => task.status !== "done").length;
    const badge = must<HTMLElement>("#todo-badge");
    badge.hidden = openCount === 0;
    badge.textContent = openCount > 99 ? "99+" : String(openCount);
    const queryInput = must<HTMLInputElement>("#todo-query");
    if (document.activeElement !== queryInput) queryInput.value = todoQuery;
    const query = todoQuery.trim().toLowerCase();
    const filtered = query
      ? todos.filter((task) => task.title.toLowerCase().includes(query) || task.description.toLowerCase().includes(query))
      : todos;
    must<HTMLElement>("#todo-count").textContent = query
      ? `${filtered.length}/${todos.length} task · ${openCount} còn mở`
      : `${todos.length} task · ${openCount} còn mở`;
    const list = must<HTMLElement>("#todo-list");
    const empty = must<HTMLElement>("#todo-empty");
    empty.hidden = filtered.length > 0;
    empty.textContent = todos.length ? "Không thấy task khớp." : "Chưa có task.";
    list.replaceChildren();
    let focusRow: HTMLElement | null = null;
    for (const task of filtered) {
      const row = renderTodoRow(next, task);
      if (task.id === focusTodoId) {
        row.classList.add("focus");
        focusRow = row;
      }
      list.append(row);
    }
    if (focusRow) {
      focusRow.scrollIntoView({ block: "nearest" });
      window.setTimeout(() => {
        focusTodoId = "";
      }, 2500);
    }
  }

  function renderTodoRow(next: AppState, task: TodoTask): HTMLElement {
    const row = document.createElement("article");
    row.className = `todo-row status-${task.status}${task.pending ? " pending" : ""}`;
    row.dataset.todoId = task.id;
    const title = document.createElement("strong");
    title.className = "todo-title";
    title.textContent = task.title;
    const status = document.createElement("div");
    status.className = "todo-status";
    for (const value of ["todo", "doing", "done"] as const) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `todo-status-btn${task.status === value ? " on" : ""}`;
      button.dataset.todoStatus = value;
      button.dataset.todoId = task.id;
      button.textContent = value === "todo" ? "Todo" : value === "doing" ? "Đang làm" : "Xong";
      status.append(button);
    }
    const desc = document.createElement("p");
    desc.className = "todo-desc";
    desc.textContent = task.description || "Chưa có mô tả.";
    const meta = document.createElement("div");
    meta.className = "todo-meta";
    const session = next.sessions.find((item) => item.id === task.sessionId);
    const peer = next.peers.find((item) => item.peerId === task.peerId);
    const group = next.groups.find((item) => groupKey(item.id) === task.peerId);
    meta.textContent = [group?.title || peer?.name || "Máy", session?.title || "Phiên"].filter(Boolean).join(" · ");
    const actions = document.createElement("div");
    actions.className = "todo-actions";
    const go = document.createElement("button");
    go.type = "button";
    go.className = "todo-action";
    go.dataset.todoGo = task.id;
    go.textContent = "Tới tin tổng hợp";
    const rename = document.createElement("button");
    rename.type = "button";
    rename.className = "todo-action";
    rename.dataset.todoRename = task.id;
    rename.textContent = "Sửa tên";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "todo-action danger";
    remove.dataset.todoDelete = task.id;
    remove.textContent = "Xóa";
    actions.append(go, rename, remove);
    row.append(title, status, desc, meta, actions);
    return row;
  }

  function openTodosForLine(lineId: string): void {
    const linked = todoIndex.filter((task) => task.lineId === lineId);
    if (!linked.length) {
      flash("Chưa có task từ tin này.");
      return;
    }
    todoQuery = linked[0].title;
    focusTodoId = linked[0].id;
    nav = "todos";
    applyNav();
    if (state) paintTodos(state);
  }

  function openTodoPop(peerId: string, sessionId: string, lineId: string, suggest = ""): void {
    todoDraft = { peerId, sessionId, lineId };
    const input = must<HTMLInputElement>("#todo-pop-name");
    input.value = suggest;
    must<HTMLElement>("#todo-pop").hidden = false;
    input.focus();
    input.select();
  }

  function closeTodoPop(): void {
    todoDraft = null;
    must<HTMLElement>("#todo-pop").hidden = true;
    must<HTMLInputElement>("#todo-pop-name").value = "";
  }

  async function saveTodoPop(): Promise<void> {
    if (!todoDraft) return;
    const title = must<HTMLInputElement>("#todo-pop-name").value.trim();
    if (!title) {
      flash("Hãy nhập tên task.");
      return;
    }
    const draft = todoDraft;
    closeTodoPop();
    nav = "todos";
    applyNav();
    await guard(async () => {
      const next = await window.lan.createTodo(draft.peerId, draft.sessionId, draft.lineId, title);
      paint(next);
      flash("Đã thêm task");
    });
  }

  async function jumpToTodo(task: TodoTask): Promise<void> {
    active = task.peerId;
    focusLine = task.lineId;
    nav = "peers";
    applyNav();
    await guard(async () => {
      const next = await window.lan.openSession(task.peerId, task.sessionId);
      paint(next);
    });
  }

  function paintLogs(lines: string[]): void {
    const key = lines.join("\n");
    if (key === logsKey) return;
    logsKey = key;
    const box = must<HTMLElement>("#logs");
    const pane = box.closest(".panel-body");
    const stuck = !pane || pane.scrollHeight - pane.scrollTop - pane.clientHeight < 64;
    box.replaceChildren();
    for (const line of lines) {
      const row = document.createElement("div");
      if (line.includes("Lỗi ·") || line.includes("Chi tiết ·")) row.className = "log-error";
      row.textContent = line;
      box.append(row);
    }
    if (stuck && pane) pane.scrollTop = pane.scrollHeight;
  }

  function paintPeers(next: AppState): void {
    if (peersEl.querySelector("input.nick-edit")) return;
    peersEl.replaceChildren();
    must<HTMLElement>("#peers-empty").hidden = next.peers.length > 0;
    for (const peer of next.peers) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.peer = peer.peerId;
      button.className = `peer${peer.peerId === active ? " active" : ""}`;
      const dot = document.createElement("i");
      dot.className = `dot ${peer.status === "none" && peer.discovered ? "online" : peer.status}`;
      const badge = document.createElement("span");
      badge.className = "peer-badge";
      badge.append(dot);
      const who = document.createElement("span");
      who.className = "who";
      const title = document.createElement("strong");
      const shown = displayName(next, peer.peerId, peer.name);
      title.textContent = shown;
      const meta = document.createElement("span");
      const where = peer.viaLocalhost ? "cùng máy" : peer.host || "chưa có IP";
      meta.textContent = [shown === peer.name ? "" : peer.name, providerLabel(peer.provider), where, peerCliNote(peer.clis), activityNote(next.activity[peer.peerId]), statusText(peer)].filter(Boolean).join(" · ");
      who.append(title, meta);
      button.append(badge, who, unreadMark(unreadFor(next, peer.peerId)));
      const row = document.createElement("div");
      row.className = "peer-row";
      const nick = document.createElement("button");
      nick.type = "button";
      nick.className = "icon-btn nick-btn";
      nick.dataset.nick = peer.peerId;
      nick.dataset.tip = next.nicknames[peer.peerId] ? "Sửa biệt danh" : "Đặt biệt danh để tag @";
      nick.setAttribute("aria-label", nick.dataset.tip);
      nick.innerHTML = icon("pencil");
      row.append(button, nick);
      peersEl.append(row);
    }
  }

  function paintGroups(next: AppState): void {
    const box = must<HTMLElement>("#groups");
    box.replaceChildren();
    if (!next.groups.length) {
      const hint = document.createElement("p");
      hint.className = "hint";
      hint.textContent = "Chưa có nhóm. Tạo nhóm rồi mời máy đã nối.";
      box.append(hint);
      return;
    }
    for (const group of next.groups) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.group = groupKey(group.id);
      button.className = `peer group-card${groupKey(group.id) === active ? " active" : ""}`;
      const mark = document.createElement("span");
      mark.className = "group-mark";
      mark.setAttribute("aria-hidden", "true");
      mark.innerHTML = icon("people");
      const who = document.createElement("span");
      who.className = "who";
      const title = document.createElement("strong");
      title.textContent = group.title;
      const meta = document.createElement("span");
      const turn = group.turn ? group.members.find((member) => member.peerId === group.turn?.speakerId)?.name : "";
      meta.textContent = [`${group.members.length}/${GROUP_MAX} máy`, turn ? `đến lượt ${turn}` : "chưa xếp lượt"].join(" · ");
      who.append(title, meta);
      button.append(mark, who, unreadMark(unreadFor(next, groupKey(group.id))));
      box.append(button);
    }
  }

  let composerTimer = 0;
  const remoteReplyAt = new Map<string, number>();
  const composerReleased = new Map<string, number>();

  function composerWait(
    lines: ChatLine[],
    peerIds: string[],
    sessionId: string,
    activity: Record<string, PeerActivity>,
    opts?: { lockRemote?: boolean; selfId?: string },
  ): { locked: boolean; stop: boolean } {
    const lockRemote = opts?.lockRemote !== false;
    const selfId = opts?.selfId ?? "";
    const pending = lines.find((line) => line.kind === "agent" && line.pending && !line.aside);
    const localPending = Boolean(
      pending && (!selfId || pending.fromPeerId === selfId) && (composerReleased.get(sessionId) ?? 0) < pending.createdAt,
    );
    let released = composerReleased.get(sessionId) ?? 0;
    if (pending && pending.createdAt > released) {
      composerReleased.delete(sessionId);
      released = 0;
    }
    const remoteIds = released
      ? []
      : peerIds.filter((id) => {
          const item = activity[id];
          return Boolean(item?.replying && (!item.replyingSessionId || item.replyingSessionId === sessionId));
        });
    const remoteKey = `${sessionId}|${[...remoteIds].sort().join(",")}`;
    if (!remoteIds.length) {
      for (const key of remoteReplyAt.keys()) {
        if (key.startsWith(`${sessionId}|`)) remoteReplyAt.delete(key);
      }
    } else if (!remoteReplyAt.has(remoteKey)) remoteReplyAt.set(remoteKey, Date.now());
    const freshPending = Boolean(pending && pending.createdAt > released);
    const stamps = [freshPending ? pending?.createdAt ?? 0 : 0, remoteIds.length ? remoteReplyAt.get(remoteKey) ?? 0 : 0].filter((value) => value > 0);
    const since = stamps.length ? Math.min(...stamps) : 0;
    const age = since ? Date.now() - since : 0;
    const waiting = freshPending || remoteIds.length > 0;
    // Nhóm: không khóa composer. 1-1: khóa ngắn khi agent (local/remote) đang trả lời.
    const locked = lockRemote && waiting && age < REPLY_WAIT_MS;
    window.clearTimeout(composerTimer);
    if (locked && since) {
      composerTimer = window.setTimeout(() => {
        if (state) paint(state);
      }, Math.max(0, REPLY_WAIT_MS - age) + 40);
    }
    return { locked, stop: localPending || (lockRemote && waiting) };
  }

  function replyQueueNote(next: AppState, peerKey: string, _sessionId: string, lines: ChatLine[]): string {
    const depth = next.replyQueues?.[peerKey] ?? 0;
    if (depth <= 0) return "";
    const localPending = lines.some((line) => line.kind === "agent" && line.pending && !line.aside && line.fromPeerId === next.self.peerId);
    // Đang trả lời thì không cần báo; chỉ báo khi còn lượt xếp hàng sau lượt hiện tại.
    const waiting = localPending ? depth - 1 : depth;
    if (waiting <= 0) return "";
    return `Còn ${waiting} lượt agent chờ trên máy này…`;
  }

  function groupActivityBanner(next: AppState, group: GroupRoom, sessionId: string): string {
    const bits = group.members
      .filter((member) => member.peerId !== next.self.peerId)
      .map((member) => activitySentence(displayName(next, member.peerId, member.name), next.activity[member.peerId], sessionId))
      .filter(Boolean);
    if (bits.length <= 3) return bits.join(" ");
    return `${bits.slice(0, 3).join(" ")} và ${bits.length - 3} người khác…`;
  }

  function agentHold(next: AppState, peerKey: string): { sessionId: string; title: string } | null {
    if (!peerKey) return null;
    const groupId = parseGroupKey(peerKey);
    const group = groupId ? next.groups.find((item) => item.id === groupId) : undefined;
    const titled = (sessionId: string, fallback = "phiên đang chạy") => {
      const title = next.sessions.find((item) => item.id === sessionId)?.title.replace(/\s+/g, " ").trim();
      return { sessionId, title: title || fallback };
    };
    // Turn còn lượt → cho phép Hủy để gỡ kẹt cả nhóm. Pending chỉ tính agent máy này (không bắt delta máy khác).
    if (group?.turn && group.turn.left > 0 && group.sessionId) return titled(group.sessionId);
    const sessions = next.sessions.filter((item) => item.peerId === peerKey);
    for (const session of sessions) {
      const lines = next.transcripts[session.id] ?? [];
      if (lines.some((line) => line.kind === "agent" && line.pending && line.fromPeerId === next.self.peerId)) {
        return titled(session.id, session.title);
      }
    }
    for (const session of sessions) {
      if (next.briefs[session.id]?.running) return titled(session.id, session.title);
    }
    const people = group ? group.members.map((member) => member.peerId) : [peerKey];
    for (const id of people) {
      const activity = next.activity[id];
      const sessionId = activity?.replying ? activity.replyingSessionId : "";
      if (!sessionId) continue;
      const session = sessions.find((item) => item.id === sessionId);
      if (session) return titled(session.id, session.title);
    }
    return null;
  }

  function setComposer(locked: boolean, canSend: boolean, placeholder: string, stop: boolean): void {
    draft.disabled = locked;
    draft.placeholder = locked ? "Đang đợi agent trả lời…" : placeholder;
    must<HTMLButtonElement>("#attach").disabled = locked || !canSend;
    must<HTMLButtonElement>("#send").disabled = locked || !canSend;
    must<HTMLButtonElement>("#send-file").disabled = locked || !canSend;
    must<HTMLButtonElement>("#stop").disabled = !stop;
    must<HTMLElement>("#mention-pop").hidden = locked || must<HTMLElement>("#mention-pop").hidden;
    must<HTMLFormElement>("#composer").classList.toggle("waiting", locked);
  }

  function sessionHasSpeech(next: AppState, sessionId: string): boolean {
    const lines = next.transcripts[sessionId];
    if (lines) return lines.some((line) => line.kind !== "system" && !line.aside && line.text.trim());
    // Transcript chưa hydrate trong snapshot: vẫn cho vào danh sách nếu phiên đã có hoạt động.
    const session = next.sessions.find((item) => item.id === sessionId);
    return Boolean(session && session.updatedAt > session.createdAt);
  }

  function summaryOwner(next: AppState, session: AppState["sessions"][number]): { key: string; name: string; kind: "person" | "group"; search: string } {
    const groupId = parseGroupKey(session.peerId);
    if (groupId) {
      const group = next.groups.find((item) => item.id === groupId);
      const members = (group?.members ?? []).map((member) => displayName(next, member.peerId, member.name));
      const title = group?.title || "Nhóm";
      return { key: session.peerId, name: `Nhóm · ${title}`, kind: "group", search: `${title} ${members.join(" ")}`.toLowerCase() };
    }
    const peer = next.peers.find((item) => item.peerId === session.peerId);
    const name = peer ? displayName(next, peer.peerId, peer.name) : "Máy khác";
    return { key: session.peerId, name, kind: "person", search: name.toLowerCase() };
  }

  function fillSummaryList(next: AppState): void {
    const current = active ? next.openSession[active] || "" : "";
    const label = must<HTMLElement>("#session-id-label");
    label.textContent = current ? `Session ID ${current}` : "Chưa có phiên";
    const query = must<HTMLInputElement>("#summarize-query").value.trim().toLowerCase();
    const list = must<HTMLElement>("#summarize-list");
    list.replaceChildren();
    const buckets = new Map<string, { name: string; kind: "person" | "group"; search: string; sessions: AppState["sessions"] }>();
    for (const session of next.sessions) {
      if (!sessionHasSpeech(next, session.id)) continue;
      const owner = summaryOwner(next, session);
      const bucket = buckets.get(owner.key) ?? { name: owner.name, kind: owner.kind, search: owner.search, sessions: [] };
      bucket.sessions.push(session);
      buckets.set(owner.key, bucket);
    }
    const groups = [...buckets.values()]
      .map((bucket) => {
        const ownerHit = !query || bucket.search.includes(query);
        const sessions = bucket.sessions
          .filter((session) => ownerHit || session.title.toLowerCase().includes(query))
          .sort((a, b) => b.updatedAt - a.updatedAt);
        return { ...bucket, sessions };
      })
      .filter((bucket) => bucket.sessions.length > 0)
      .sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === "person" ? -1 : 1;
        return a.name.localeCompare(b.name, "vi");
      });
    if (!groups.length) {
      const empty = document.createElement("p");
      empty.className = "session-empty";
      empty.textContent = query ? "Không thấy người hoặc phiên khớp." : "Chưa có phiên để tóm tắt.";
      list.append(empty);
      return;
    }
    for (const bucket of groups) {
      const section = document.createElement("section");
      section.className = `summary-person${bucket.kind === "group" ? " is-group" : ""}`;
      const heading = document.createElement("h3");
      heading.textContent = bucket.name;
      section.append(heading);
      for (const session of bucket.sessions) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = session.id === current ? `${session.title} · đang mở` : session.title;
        button.addEventListener("click", () => {
          must<HTMLElement>("#session-tools-pop").hidden = true;
          const peerId = active;
          if (!peerId) return;
          void guard(() => window.lan.summarizeSession(peerId, session.id));
        });
        section.append(button);
      }
      list.append(section);
    }
    placeSessionTools();
  }

  function placeSessionTools(): void {
    const pop = must<HTMLElement>("#session-tools-pop");
    if (pop.hidden) return;
    const composer = must<HTMLElement>("#composer");
    const button = must<HTMLButtonElement>("#summarize");
    const box = composer.getBoundingClientRect();
    const anchor = button.getBoundingClientRect();
    const width = Math.min(340, window.innerWidth - 16);
    const left = Math.max(8, Math.min(anchor.left, window.innerWidth - width - 8));
    const available = Math.max(140, box.top - 16);
    const limit = Math.min(320, available);
    pop.style.width = `${width}px`;
    pop.style.maxHeight = `${limit}px`;
    pop.style.left = `${left}px`;
    const used = Math.min(pop.scrollHeight, limit);
    pop.style.top = `${Math.max(8, box.top - 8 - used)}px`;
  }

  function paintSessionTools(next: AppState, sessionId: string): void {
    const session = next.sessions.find((item) => item.id === sessionId);
    const lines = next.transcripts[sessionId] ?? [];
    const busy = lines.some((line) => line.kind === "agent" && line.pending);
    const linked = Boolean(session && linkedClient(next, session));
    const name = cliClientLabel(next.self.provider) || providerLabel(next.self.provider);
    const copy = must<HTMLButtonElement>("#copy-session");
    const summary = must<HTMLButtonElement>("#summarize");
    const end = must<HTMLButtonElement>("#end-cli");
    copy.disabled = !sessionId;
    copy.dataset.tip = sessionId ? `Chép session ID ${sessionId}` : "Chưa có phiên";
    copy.setAttribute("aria-label", copy.dataset.tip);
    summary.disabled = !sessionId || busy;
    summary.dataset.tip = "Tóm tắt phiên này hoặc chọn phiên khác";
    summary.setAttribute("aria-label", summary.dataset.tip);
    summary.setAttribute("aria-expanded", must<HTMLElement>("#session-tools-pop").hidden ? "false" : "true");
    const canEnd = Boolean(sessionId) && !busy && (linked || lines.some((line) => line.kind !== "system"));
    end.disabled = !canEnd;
    end.dataset.tip = linked
      ? `Kết thúc phiên ${name}. Câu sau mở phiên mới, không kèm hội thoại phía trên.`
      : "Chốt mốc hội thoại. Câu sau không kèm nội dung phía trên.";
    end.setAttribute("aria-label", end.dataset.tip);
    if (!sessionId || busy) must<HTMLElement>("#session-tools-pop").hidden = true;
    const history = must<HTMLButtonElement>("#cli-history");
    // Nhắn tiếp phiên CLI chạy riêng, không phụ thuộc agent của đoạn chat đang trả lời.
    history.disabled = !active;
    history.setAttribute("aria-expanded", must<HTMLElement>("#cli-history-pop").hidden ? "false" : "true");
    if (history.disabled) must<HTMLElement>("#cli-history-pop").hidden = true;
  }

  function paintChat(next: AppState): void {
    const group = active ? next.groups.find((item) => groupKey(item.id) === active) ?? null : null;
    if (group && active) {
      paintGroupChat(next, group);
      return;
    }
    must<HTMLElement>("#group-bar").hidden = true;
    must<HTMLElement>("#http-box").hidden = false;
    const peer = next.peers.find((item) => item.peerId === active) ?? null;
    const empty = must<HTMLElement>("#chat-empty");
    const panel = must<HTMLElement>("#chat-panel");
    empty.hidden = Boolean(peer);
    panel.hidden = !peer;
    if (!peer || !active) {
      paintSessionTools(next, "");
      clearSelect();
      clearReply();
      return;
    }
    const head = must<HTMLElement>(".chat-head");
    head.classList.remove("group-mode");
    const machineName = displayName(next, peer.peerId, peer.name);
    const kicker = must<HTMLElement>("#chat-kicker");
    kicker.hidden = false;
    kicker.textContent = `Máy · ${machineName}`;
    must<HTMLElement>("#chat-title").hidden = true;
    must<HTMLElement>("#chat-title").textContent = machineName;
    must<HTMLButtonElement>("#delete-group").hidden = true;
    must<HTMLButtonElement>("#link").hidden = false;
    const sessionTitle = must<HTMLInputElement>("#session-title");
    sessionTitle.hidden = false;
    sessionTitle.placeholder = "Tên phiên";
    sessionTitle.dataset.tip = "Tên phiên. Enter để lưu.";
    const deleteChat = must<HTMLButtonElement>("#delete-chat");
    setIcon(deleteChat, "trash", "Xóa phiên hội thoại");
    const where = peer.viaLocalhost ? "cùng máy" : `${peer.host}:${peer.port}`;
    const sessionId = next.openSession[active] ?? "";
    deleteChat.disabled = !sessionId;
    if (messagesEl.dataset.session !== sessionId) {
      messagesEl.replaceChildren();
      messagesEl.dataset.session = sessionId;
      if (typingOn) noteTyping(false);
    }
    const typing = must<HTMLElement>("#typing");
    const activityText = [activitySentence(peer.name, next.activity[peer.peerId], sessionId), replyQueueNote(next, peer.peerId, sessionId, next.transcripts[sessionId] ?? [])]
      .filter(Boolean)
      .join(" ");
    typing.hidden = !activityText;
    typing.textContent = activityText;
    const link = must<HTMLButtonElement>("#link");
    const connected = peer.status === "connected";
    const linkTip = connected ? "Ngắt kết nối" : peer.status === "pending-out" ? "Đang chờ máy kia chấp nhận" : peer.status === "connecting" ? "Đang nối" : "Kết nối";
    setIcon(link, connected ? "unlink" : "link", linkTip);
    link.disabled = peer.status === "connecting" || peer.status === "pending-out";
    link.onclick = () => {
      const peerId = active;
      if (!peerId) return;
      void guard(() => (connected ? window.lan.disconnect(peerId) : window.lan.connect(peerId)));
    };
    const banner = must<HTMLElement>("#banner");
    banner.hidden = peer.status !== "pending-in";
    must<HTMLElement>("#banner-text").textContent = `${peer.name} muốn nối vào máy này.`;
    const session = next.sessions.find((item) => item.id === sessionId);
    const lines = next.transcripts[sessionId] ?? [];
    const nameInput = must<HTMLInputElement>("#session-title");
    nameInput.disabled = !session;
    if (document.activeElement !== nameInput) nameInput.value = session?.title ?? "";
    must<HTMLElement>("#chat-status").textContent = [providerLabel(peer.provider), where, peerCliNote(peer.clis), next.briefs[sessionId]?.coding ? "Coding" : "", sessionLinkNote(next, session), statusText(peer)]
      .filter(Boolean)
      .join(" · ");
    if (selectSession && selectSession !== sessionId) clearSelect();
    paintMessages(messagesEl, lines, next.self.peerId, nearBottom(messagesEl), historyQuery, selectedIds);
    paintSelectBar();
    paintReplyChip();
    if (focusLine) {
      const hit = messagesEl.querySelector<HTMLElement>(`[data-id="${cssEscape(focusLine)}"]`);
      focusLine = "";
      hit?.scrollIntoView({ block: "center" });
    }
    const canSend = connected || Boolean(peer.token);
    const waiting = composerWait(lines, [peer.peerId], sessionId, next.activity, { lockRemote: true, selfId: next.self.peerId });
    const queueDepth = next.replyQueues?.[peer.peerId] ?? 0;
    setComposer(
      waiting.locked,
      canSend,
      "Tin nhắn thường. Gõ @đối phương để gọi agent đó, @me là máy này…",
      waiting.stop || queueDepth > 0 || Boolean(agentHold(next, peer.peerId)),
    );
    paintIntro(next, sessionId, lines.length);
    paintBrief(sessionId, next.briefs[sessionId], lines, connected, "");
    paintCodingButton(sessionId);
    must<HTMLInputElement>("#brief-topic").placeholder = "Việc hai agent cần bàn";
    const snippet = peer.token
      ? [
          `curl -X POST http://${peer.host}:${peer.port}/trigger`,
          `  -H "Authorization: Bearer ${peer.token}"`,
          `  -H "Content-Type: application/json"`,
          `  -d "{\\"text\\":\\"Xin chào từ máy khác\\"}"`,
        ].join("\n")
      : "Nối máy trước. Token ghép nối xuất hiện sau khi hai bên chấp nhận.";
    must<HTMLPreElement>("#http-snippet").textContent = snippet;
    paintSessionTools(next, sessionId);
  }

  let briefTimer = 0;
  let liveCoding = false;
  const codingFeed = new Map<string, CodingStep[]>();
  let codingViewSession = "";
  let briefFilesKey = "";
  let briefDockKey = "";
  let briefAnchor = "";
  const hiddenBriefs = new Set<string>();

  function setBriefOpen(open: boolean): void {
    const pop = must<HTMLElement>("#brief-pop");
    const toggle = must<HTMLButtonElement>("#brief-toggle");
    pop.hidden = !open;
    toggle.classList.toggle("active", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    must<HTMLButtonElement>("#brief-summary").setAttribute("aria-expanded", open ? "true" : "false");
  }

  function paintGroupChat(next: AppState, group: GroupRoom): void {
    const key = groupKey(group.id);
    must<HTMLElement>("#chat-empty").hidden = true;
    must<HTMLElement>("#chat-panel").hidden = false;
    must<HTMLElement>("#http-box").hidden = true;
    const head = must<HTMLElement>(".chat-head");
    head.classList.add("group-mode");
    const host = group.hostId === next.self.peerId;
    const kicker = must<HTMLElement>("#chat-kicker");
    kicker.hidden = false;
    kicker.textContent = "Nhóm";
    const title = must<HTMLElement>("#chat-title");
    title.textContent = group.title;
    title.hidden = host;
    const deleteGroup = must<HTMLButtonElement>("#delete-group");
    deleteGroup.hidden = false;
    setIcon(deleteGroup, "x", host ? "Xóa nhóm" : "Rời nhóm");
    const deleteChat = must<HTMLButtonElement>("#delete-chat");
    setIcon(deleteChat, "trash", host ? "Xóa hội thoại nhóm" : "Xóa hội thoại trên máy này");
    must<HTMLButtonElement>("#link").hidden = true;
    const sessionId = next.openSession[key] || group.sessionId;
    deleteChat.disabled = !sessionId;
    if (messagesEl.dataset.session !== sessionId) {
      messagesEl.replaceChildren();
      messagesEl.dataset.session = sessionId;
      if (typingOn) noteTyping(false);
    }
    const linked = host || next.peers.some((peer) => peer.peerId === group.hostId && peer.status === "connected");
    const lines = next.transcripts[sessionId] ?? [];
    const typing = must<HTMLElement>("#typing");
    const activityText = [groupActivityBanner(next, group, sessionId), replyQueueNote(next, key, sessionId, lines)].filter(Boolean).join(" ");
    typing.hidden = !activityText;
    typing.textContent = activityText;
    const link = must<HTMLButtonElement>("#link");
    setIcon(link, "unlink", host ? "Đóng nhóm" : "Rời nhóm");
    link.disabled = false;
    link.onclick = () => {
      void guard(() => window.lan.leaveGroup(group.id));
    };
    must<HTMLElement>("#banner").hidden = true;
    const nameInput = must<HTMLInputElement>("#session-title");
    nameInput.hidden = !host;
    nameInput.disabled = !host;
    nameInput.placeholder = "Tên nhóm";
    nameInput.dataset.tip = "Tên nhóm. Enter để lưu.";
    if (document.activeElement !== nameInput) nameInput.value = group.title;
    const turnMember = group.turn ? group.members.find((member) => member.peerId === group.turn?.speakerId) : undefined;
    const turnName = turnMember ? displayName(next, turnMember.peerId, turnMember.name) : "";
    const groupSession = next.sessions.find((item) => item.id === sessionId);
    must<HTMLElement>("#chat-status").textContent = [
      `${group.members.length}/${GROUP_MAX} máy`,
      host ? "Bạn tạo nhóm" : "Máy khác tạo nhóm",
      turnName ? `Đến lượt ${turnName}` : "",
      next.briefs[sessionId]?.coding ? "Coding" : "",
      phaseTag(next.briefs[sessionId]),
      sessionLinkNote(next, groupSession),
    ]
      .filter(Boolean)
      .join(" · ");
    if (selectSession && selectSession !== sessionId) clearSelect();
    paintMessages(messagesEl, lines, next.self.peerId, nearBottom(messagesEl), historyQuery, selectedIds);
    paintSelectBar();
    paintReplyChip();
    if (focusLine) {
      const hit = messagesEl.querySelector<HTMLElement>(`[data-id="${cssEscape(focusLine)}"]`);
      focusLine = "";
      hit?.scrollIntoView({ block: "center" });
    }
    must<HTMLButtonElement>("#new-session").disabled = false;
    const others = group.members.filter((member) => member.peerId !== next.self.peerId).map((member) => member.peerId);
    const waiting = composerWait(lines, others, sessionId, next.activity, { lockRemote: false, selfId: next.self.peerId });
    const queueDepth = next.replyQueues?.[key] ?? 0;
    setComposer(
      false,
      linked,
      "Nhắn trong nhóm. Gõ @ để gọi agent, @me là máy này…",
      waiting.stop || queueDepth > 0 || Boolean(group.turn && group.turn.left > 0),
    );
    paintIntro(next, sessionId, lines.length);
    paintBrief(sessionId, next.briefs[sessionId], lines, linked, turnName);
    paintCodingButton(sessionId);
    paintGroupBar(next, group);
    const topic = must<HTMLInputElement>("#brief-topic");
    topic.placeholder = "Chủ đề chung. Gõ @tên hoặc @me nếu chỉ muốn vài agent nói";
    paintSessionTools(next, sessionId);
  }

  function paintGroupBar(next: AppState, group: GroupRoom): void {
    const bar = must<HTMLElement>("#group-bar");
    bar.hidden = false;
    const host = group.hostId === next.self.peerId;
    const box = must<HTMLElement>("#group-members");
    if (box.querySelector("input.nick-edit, select.role-pick:focus")) return;
    box.replaceChildren();
    const openId = next.openSession[groupKey(group.id)] || group.sessionId;
    const briefOk = groupBriefAllowed(group.members.length);
    const coding = briefOk && (liveCoding || Boolean(next.briefs[openId]?.coding));
    const codingRunning = Boolean(next.briefs[openId]?.running);
    for (const member of group.members) {
      const chip = document.createElement("span");
      const online = member.peerId === next.self.peerId || next.peers.some((peer) => peer.peerId === member.peerId && peer.status === "connected");
      const mine = member.peerId === next.self.peerId;
      const shown = displayName(next, member.peerId, member.name);
      chip.className = `member-chip${online ? " on" : ""}${mine ? " me" : ""}`;
      const label = document.createElement("span");
      label.textContent = mine ? `${shown} · bạn` : shown;
      if (!mine && shown !== member.name) label.title = member.name;
      chip.append(label);
      if (coding && host) {
        const select = document.createElement("select");
        select.className = "role-pick";
        select.disabled = codingRunning;
        select.setAttribute("aria-label", `Vai của ${shown}`);
        const none = document.createElement("option");
        none.value = "";
        none.textContent = "Vai";
        select.append(none);
        for (const role of CODING_ROLES) {
          const option = document.createElement("option");
          option.value = role;
          option.textContent = codingRoleLabel(role);
          select.append(option);
        }
        select.value = member.role || "";
        select.addEventListener("change", () => {
          void guard(() => window.lan.setMemberRole(group.id, member.peerId, select.value));
        });
        chip.append(select);
      } else if (coding && member.role) {
        const badge = document.createElement("span");
        badge.className = "role-badge";
        badge.textContent = codingRoleLabel(member.role);
        chip.append(badge);
      }
      if (!mine) {
        const nick = document.createElement("button");
        nick.type = "button";
        nick.className = "icon-btn";
        nick.dataset.tip = next.nicknames[member.peerId] ? "Sửa biệt danh" : "Đặt biệt danh để tag @";
        nick.setAttribute("aria-label", nick.dataset.tip);
        nick.innerHTML = icon("pencil");
        nick.addEventListener("click", () => beginNickname(chip, member.peerId, next.nicknames[member.peerId] || ""));
        chip.append(nick);
      }
      if (host && member.peerId !== next.self.peerId) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "×";
        remove.dataset.tip = `Cho ${member.name} rời nhóm`;
        remove.setAttribute("aria-label", `Cho ${member.name} rời nhóm`);
        remove.addEventListener("click", () => {
          void guard(() => window.lan.leaveGroup(group.id, member.peerId));
        });
        chip.append(remove);
      }
      box.append(chip);
    }
    const form = must<HTMLFormElement>("#group-invite");
    const pick = must<HTMLSelectElement>("#group-pick");
    form.hidden = !host || group.members.length >= GROUP_MAX;
    if (document.activeElement === pick) return;
    const choices = next.peers.filter((peer) => peer.status === "connected" && !group.members.some((member) => member.peerId === peer.peerId));
    pick.replaceChildren();
    if (!choices.length) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "Không có máy đã nối";
      pick.append(option);
      return;
    }
    for (const peer of choices) {
      const option = document.createElement("option");
      option.value = peer.peerId;
      option.textContent = peer.name;
      pick.append(option);
    }
  }

  function syncCodingRoles(): void {
    if (!state || !active) return;
    const grouped = Boolean(parseGroupKey(active));
    const codingOn = must<HTMLInputElement>("#brief-coding").checked;
    liveCoding = codingOn;
    const groupId = parseGroupKey(active);
    const group = groupId ? state.groups.find((item) => item.id === groupId) : undefined;
    const sessionId = state.openSession[active] || group?.sessionId || "";
    paintBriefRoles(grouped, codingOn, Boolean(state.briefs[sessionId]?.running));
    if (group) paintGroupBar(state, group);
    if (codingOn && grouped) must<HTMLElement>("#brief-roles").scrollIntoView({ block: "nearest" });
  }

  function paintBriefRoles(grouped: boolean, codingOn: boolean, running: boolean): void {
    const box = must<HTMLElement>("#brief-roles");
    const groupId = active ? parseGroupKey(active) : null;
    const group = groupId && state ? state.groups.find((item) => item.id === groupId) : undefined;
    if (!grouped || !codingOn || !group || !state) {
      box.hidden = true;
      if (!box.querySelector("select:focus")) {
        box.replaceChildren();
        delete box.dataset.key;
      }
      return;
    }
    box.hidden = false;
    if (box.querySelector("select:focus")) return;
    const host = group.hostId === state.self.peerId;
    const key = `${host ? 1 : 0}:${running ? 1 : 0}:${group.members.map((member) => `${member.peerId}:${member.role || ""}`).join("|")}`;
    if (box.dataset.key === key) return;
    box.dataset.key = key;
    box.replaceChildren();
    const title = document.createElement("strong");
    title.textContent = "Phân vai";
    box.append(title);
    for (const member of group.members) {
      const row = document.createElement("div");
      row.className = "brief-role";
      const name = document.createElement("span");
      const shown = displayName(state, member.peerId, member.name);
      name.textContent = member.peerId === state.self.peerId ? `${shown} · bạn` : shown;
      row.append(name);
      if (host) {
        const select = document.createElement("select");
        select.disabled = running;
        select.setAttribute("aria-label", `Vai của ${shown}`);
        const none = document.createElement("option");
        none.value = "";
        none.textContent = "Chọn vai";
        select.append(none);
        for (const role of CODING_ROLES) {
          const option = document.createElement("option");
          option.value = role;
          option.textContent = codingRoleLabel(role);
          select.append(option);
        }
        select.value = member.role || "";
        select.addEventListener("change", () => {
          box.dataset.key = "";
          void guard(() => window.lan.setMemberRole(group.id, member.peerId, select.value));
        });
        row.append(select);
      } else {
        const badge = document.createElement("span");
        badge.className = "role-badge";
        badge.textContent = member.role ? codingRoleLabel(member.role) : "Chưa giao";
        row.append(badge);
      }
      box.append(row);
    }
  }

  function setIntroOpen(open: boolean): void {
    must<HTMLElement>("#session-intro-edit").hidden = !open;
    must<HTMLButtonElement>("#session-intro-toggle").setAttribute("aria-expanded", String(open));
    must<HTMLElement>("#session-intro").classList.toggle("is-open", open);
  }

  function introCount(): void {
    const area = must<HTMLTextAreaElement>("#session-intro-text");
    must<HTMLElement>("#session-intro-count").textContent = `${area.value.length}/${SESSION_INTRO_CAP}`;
  }

  /** Khối mô tả phiên: mở sẵn khi phiên mới chưa có mô tả và chưa có tin, để người dùng đặt ngữ cảnh trước khi hỏi. */
  function paintIntro(next: AppState, sessionId: string, lineCount: number): void {
    const box = must<HTMLElement>("#session-intro");
    const session = next.sessions.find((item) => item.id === sessionId);
    box.hidden = !session;
    if (!session) return;
    const text = session.intro ?? "";
    const area = must<HTMLTextAreaElement>("#session-intro-text");
    if (box.dataset.session !== sessionId) {
      box.dataset.session = sessionId;
      area.value = text;
      area.dataset.saved = text;
      setIntroOpen(!text && lineCount === 0);
    } else if (document.activeElement !== area && area.value === (area.dataset.saved ?? "")) {
      area.value = text;
      area.dataset.saved = text;
    }
    const first = text.split("\n").map((line) => line.trim()).find(Boolean) ?? "";
    must<HTMLElement>("#session-intro-preview").textContent = first
      ? first
      : "Chưa có. Ghi phiên này dùng làm gì, ngữ cảnh, tài liệu ở đâu để agent bám sát.";
    box.classList.toggle("is-empty", !text);
    introCount();
  }

  function saveIntro(): void {
    if (!active || !state) return;
    const peerId = active;
    const sessionId = state.openSession[peerId] || "";
    const area = must<HTMLTextAreaElement>("#session-intro-text");
    if (!sessionId || area.value.trim() === (area.dataset.saved ?? "").trim()) return;
    area.dataset.saved = area.value.trim();
    void guard(() => window.lan.setSessionIntro(peerId, sessionId, area.value));
  }

  function paintBrief(sessionId: string, brief: ProjectBrief | undefined, lines: ChatLine[], connected: boolean, turnName = ""): void {
    const current: ProjectBrief = brief ?? {
      topic: "",
      goal: "",
      turnLimit: 6,
      turnsUsed: 0,
      running: false,
      coding: false,
      needTurns: 0,
      codingSince: 0,
      files: [],
      phased: false,
      phase: null,
    };
    const topic = must<HTMLInputElement>("#brief-topic");
    const goal = must<HTMLTextAreaElement>("#brief-goal");
    const turns = must<HTMLInputElement>("#brief-turns");
    const grouped = Boolean(active && parseGroupKey(active));
    const groupId = active ? parseGroupKey(active) : null;
    const group = groupId && state ? state.groups.find((item) => item.id === groupId) : undefined;
    const briefCapped = Boolean(group && !groupBriefAllowed(group.members.length));
    const codingBox = must<HTMLInputElement>("#brief-coding");
    const codingOn = document.activeElement === codingBox ? codingBox.checked : current.coding;
    liveCoding = briefCapped ? false : codingOn;
    const cap = codingOn ? CODING_TURN_MAX : BRIEF_TURN_MAX;
    setIfIdle(topic, current.topic);
    setIfIdle(goal, current.goal);
    setIfIdle(turns, String(current.turnLimit));
    turns.max = String(cap);
    topic.disabled = briefCapped || current.running;
    goal.disabled = briefCapped || current.running;
    turns.disabled = briefCapped || current.running;
    const codingRow = must<HTMLElement>("#brief-coding-row");
    codingRow.hidden = briefCapped;
    if (document.activeElement !== codingBox) codingBox.checked = codingOn;
    codingBox.disabled = briefCapped || current.running;
    must<HTMLElement>("#brief-coding-copy").textContent = codingCopy(grouped);
    const phasedBox = must<HTMLInputElement>("#brief-phased");
    must<HTMLElement>("#brief-phased-row").hidden = !grouped || briefCapped || !codingOn;
    if (document.activeElement !== phasedBox) phasedBox.checked = current.phased;
    phasedBox.disabled = briefCapped || current.running;
    const phaseText = phaseStatus(current, group);
    const phaseLine = must<HTMLElement>("#brief-phase");
    phaseLine.hidden = !phaseText;
    phaseLine.textContent = phaseText;
    paintBriefRoles(grouped && !briefCapped, codingOn, current.running);
    const replies = turns.closest("label");
    if (replies instanceof HTMLElement) {
      replies.dataset.tip = codingOn
        ? `Số lượt coding, mặc định ${CODING_TURN_DEFAULT}, tối đa ${CODING_TURN_MAX}. Có kết quả thì dừng sớm.`
        : `Số lượt agent được trả lời nhau, tối đa ${BRIEF_TURN_MAX}`;
    }
    const extra = must<HTMLInputElement>("#brief-extra");
    extra.max = String(cap);
    const stamp = String(current.needTurns || "");
    if (document.activeElement !== extra && extra.dataset.need !== stamp) {
      extra.dataset.need = stamp;
      if (current.needTurns > 0) extra.value = String(current.needTurns);
    }
    const extendBox = extra.parentElement;
    if (extendBox) {
      extendBox.dataset.tip = current.needTurns > 0
        ? `Agent lượt cuối ước tính cần thêm ${current.needTurns} lượt`
        : "Số lượt cộng thêm khi gia hạn";
    }
    must<HTMLButtonElement>("#brief-add").disabled = briefCapped || current.running || current.files.length >= BRIEF_FILE_MAX;
    must<HTMLButtonElement>("#brief-start").disabled = briefCapped || !connected || current.running;
    must<HTMLButtonElement>("#brief-extend").disabled = briefCapped || !connected || (!current.running && current.turnsUsed === 0);
    const anchor = `${active ?? ""}:${sessionId}`;
    if (briefAnchor && briefAnchor !== anchor) {
      setBriefOpen(false);
      briefDockKey = "";
    }
    briefAnchor = anchor;
    const briefBox = must<HTMLElement>("#brief");
    briefBox.dataset.session = sessionId;
    briefBox.classList.toggle("is-capped", briefCapped);
    const hidden = hiddenBriefs.has(sessionId);
    briefBox.classList.toggle("is-hidden", hidden);
    must<HTMLButtonElement>("#brief-hide").textContent = hidden ? "Hiện" : "Ẩn";
    must<HTMLButtonElement>("#brief-new").disabled = briefCapped;
    must<HTMLButtonElement>("#brief-toggle").disabled = briefCapped;
    must<HTMLButtonElement>("#brief-summary").disabled = briefCapped;
    must<HTMLButtonElement>("#brief-new").textContent = briefCapped
      ? "Chủ đề tắt"
      : current.topic.trim()
        ? "Sửa chủ đề"
        : "Thêm chủ đề";
    const summary = must<HTMLButtonElement>("#brief-summary");
    const title = current.topic.trim();
    if (briefCapped) {
      setBriefOpen(false);
      summary.textContent = `Chủ đề tắt (nhóm > ${GROUP_BRIEF_MAX} máy)`;
      summary.classList.add("empty");
      summary.title = `Nhóm đang có ${group?.members.length ?? 0}/${GROUP_MAX} máy. Chủ đề chỉ dùng khi ≤ ${GROUP_BRIEF_MAX} máy.`;
      must<HTMLElement>("#brief-meter").textContent = `${group?.members.length ?? 0} máy`;
      paintQueue([], false, false);
      paintBriefFiles(sessionId, [], true);
      paintBriefDock(sessionId, []);
    } else {
      summary.textContent = title || "Chưa đặt chủ đề";
      summary.classList.toggle("empty", !title);
      summary.title = title;
      const fileNote = current.files.length ? ` · ${current.files.length} file` : "";
      const turnNote = turnName && current.running ? `Đến lượt ${turnName} · ` : "";
      const queue = state?.queues?.[sessionId] ?? [];
      const queueNote = queue.length ? ` · ${queue.length} chủ đề chờ` : "";
      must<HTMLElement>("#brief-meter").textContent = `${turnNote}${briefMeter(current)}${fileNote}${queueNote}`;
      paintQueue(queue, current.running, connected);
      paintBriefFiles(sessionId, current.files, current.running);
      paintBriefDock(sessionId, current.files);
    }
    const result = latestResult(lines);
    const box = must<HTMLElement>("#brief-result");
    const resultTextNode = box.querySelector("span");
    const resultPop = must<HTMLElement>("#result-pop");
    if (!result) {
      box.hidden = true;
      if (resultTextNode) resultTextNode.textContent = "";
      delete box.dataset.full;
      if (resultPopMode === "brief") closeResult();
    } else {
      box.hidden = false;
      if (box.dataset.full !== result) {
        box.dataset.full = result;
        if (resultTextNode) resultTextNode.textContent = result;
        if (!resultPop.hidden && resultPopMode === "brief") paintResultBody(result);
      }
    }
  }

  function openResult(): void {
    const full = must<HTMLElement>("#brief-result").dataset.full ?? "";
    if (!full) return;
    const title = must<HTMLElement>("#brief-summary").textContent?.trim() ?? "";
    resultPopMode = "brief";
    digestPopText = "";
    must<HTMLElement>("#result-title").textContent = title && title !== "Chưa đặt chủ đề" ? title : "Kết quả";
    paintResultBody(full);
    must<HTMLElement>("#result-pop").hidden = false;
  }

  function closeResult(): void {
    resultPopMode = null;
    digestPopText = "";
    must<HTMLElement>("#result-pop").hidden = true;
  }

  function paintResultBody(text: string): void {
    must<HTMLElement>("#result-body").innerHTML = renderMarkdownHtml(text);
  }

  function paintBriefDock(sessionId: string, files: BriefFile[]): void {
    const dock = must<HTMLElement>("#brief-dock");
    const key = `${sessionId}:${files.map((file) => `${file.name}:${file.path ?? ""}`).join("|")}`;
    if (key === briefDockKey) return;
    briefDockKey = key;
    dock.replaceChildren();
    dock.hidden = files.length === 0;
    for (const file of files) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "brief-preview";
      button.dataset.tip = `Xem ${file.name}`;
      const ref = file.path ? fileRef(file.path) : null;
      if (ref?.preview === "image" && file.path) {
        const img = document.createElement("img");
        img.alt = file.name;
        img.src = previewSrc(file.path);
        button.append(img);
      }
      const name = document.createElement("span");
      name.textContent = file.name;
      button.append(name);
      button.addEventListener("click", () => {
        void openBriefPreview(sessionId, file);
      });
      dock.append(button);
    }
  }

  async function openBriefPreview(sessionId: string, file: BriefFile): Promise<void> {
    const ref = file.path ? fileRef(file.path) : null;
    if (ref) {
      showDock(ref);
      return;
    }
    const opened = await window.lan.openBriefFile(sessionId, file.name);
    if (opened) {
      showDock(opened);
      return;
    }
    if (file.path) return;
    flash("Không thấy file trên máy này.");
  }

  function setIfIdle(el: HTMLInputElement | HTMLTextAreaElement, value: string): void {
    if (document.activeElement === el) return;
    if (el.value !== value) el.value = value;
  }

  function paintQueue(queue: QueuedTopic[], running: boolean, connected: boolean): void {
    must<HTMLElement>("#queue-count").textContent = `${queue.length}/${TOPIC_QUEUE_MAX}`;
    must<HTMLButtonElement>("#queue-add").disabled = queue.length >= TOPIC_QUEUE_MAX;
    const run = must<HTMLButtonElement>("#queue-run");
    run.disabled = !connected || running || !queue.length;
    run.title = queue.length ? `Bỏ chủ đề hiện tại, chạy ngay: ${queue[0].topic}` : "Hàng đợi trống";
    const key = queue.map((item) => item.id).join("|");
    const list = must<HTMLOListElement>("#queue-list");
    if (list.dataset.key === key) return;
    list.dataset.key = key;
    list.replaceChildren();
    for (const item of queue) {
      const row = document.createElement("li");
      row.className = "queue-item";
      const text = document.createElement("span");
      text.textContent = item.topic;
      text.title = item.goal ? `${item.topic}\n\nKết quả mong muốn:\n${item.goal}` : item.topic;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Bỏ";
      remove.addEventListener("click", () => {
        const peerId = active;
        if (!peerId) return;
        void guard(() => window.lan.dropTopic(peerId, item.id));
      });
      row.append(text, remove);
      list.append(row);
    }
  }

  function paintBriefFiles(sessionId: string, files: BriefFile[], locked: boolean): void {
    const box = must<HTMLElement>("#brief-files");
    const key = `${sessionId}:${locked ? 1 : 0}:${files.map((file) => file.name).join("|")}`;
    if (key === briefFilesKey) return;
    briefFilesKey = key;
    box.replaceChildren();
    if (!files.length) {
      const empty = document.createElement("span");
      empty.className = "brief-meter";
      empty.textContent = "Chưa có file context.";
      box.append(empty);
      return;
    }
    for (const file of files) {
      const row = document.createElement("div");
      row.className = "brief-file";
      const name = document.createElement("button");
      name.type = "button";
      name.textContent = file.name;
      name.title = `Xem ${file.name}`;
      name.addEventListener("click", () => {
        void openBriefPreview(sessionId, file);
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Bỏ";
      remove.disabled = locked;
      remove.addEventListener("click", () => {
        const peerId = active;
        if (!peerId) return;
        void guard(() => window.lan.removeBriefFile(peerId, file.name));
      });
      row.append(name, remove);
      box.append(row);
    }
  }

  function phaseTag(brief: ProjectBrief | undefined): string {
    if (!brief?.phased || !brief.phase || !brief.running) return "";
    return `Pha ${phaseNumber(brief.phase.step)}/3 · ${phaseLabel(brief.phase.step)}`;
  }

  function phaseStatus(brief: ProjectBrief, group: GroupRoom | undefined): string {
    const phase = brief.phased ? brief.phase : null;
    if (!phase || !group || !state) return "";
    const name = (id: string) => {
      const member = group.members.find((item) => item.peerId === id);
      return member ? displayName(state as AppState, id, member.name) : "Máy";
    };
    const list = (ids: string[]) => ids.map(name).join(", ");
    const head = `Pha ${phaseNumber(phase.step)}/3 · ${phaseLabel(phase.step)}${brief.running ? "" : " · đã dừng"}`;
    const parts = [head];
    if (phaseParallel(phase.step)) {
      const working = phase.workers.filter((id) => !phase.done.includes(id) && !phase.spent.includes(id));
      if (phase.done.length) parts.push(`Xong: ${list(phase.done)}`);
      if (working.length && brief.running) parts.push(`Đang làm: ${list(working)}`);
      if (phase.spent.length) parts.push(`Hết lượt: ${list(phase.spent)}`);
      parts.push(`Tối đa ${phase.budget} lượt mỗi agent`);
    } else {
      parts.push(phase.contract ? `Đồng ý bản mới nhất: ${phase.done.length ? list(phase.done) : "chưa ai"}` : "Chưa có bản contract");
    }
    if (phase.changes) parts.push(`Đã mở lại contract ${phase.changes} lần`);
    return parts.join(" · ");
  }

  function codingCopy(grouped: boolean): string {
    return grouped
      ? "Chế độ coding. Mỗi agent chỉ làm đúng vai đã giao. Mặc định 50 lượt, dừng ngay khi có kết quả. Nút Coding trên đầu hội thoại mở cửa sổ nổi, nền tối, và nhấp nháy khi agent đang sửa code. Icon trên tin nhắn agent mở file log Markdown, xem lại hoặc xóa lúc nào cũng được."
      : "Chế độ coding. Hai agent cùng làm. Mặc định 50 lượt, dừng khi có kết quả. Nút Coding trên đầu hội thoại mở cửa sổ nổi của máy đang sửa. Icon trên tin nhắn agent mở file log Markdown của máy đó.";
  }

  function viewedSession(): string {
    if (!state || !active) return "";
    const group = state.groups.find((item) => groupKey(item.id) === active);
    if (group) return state.openSession[active] || group.sessionId;
    return state.openSession[active] ?? "";
  }

  function codingBusy(sessionId: string): boolean {
    const brief = state?.briefs[sessionId];
    const steps = codingFeed.get(sessionId) ?? [];
    return Boolean(brief?.running) || steps.some((step) => step.status === "run");
  }

  function savedCoding(sessionId: string): boolean {
    return (state?.transcripts[sessionId] ?? []).some((line) => Boolean(line.codingLog));
  }

  function paintCodingButton(sessionId: string): void {
    const button = must<HTMLButtonElement>("#coding-view");
    const brief = state?.briefs[sessionId];
    const steps = codingFeed.get(sessionId) ?? [];
    const show = Boolean(brief?.coding) || Boolean(brief?.codingSince) || steps.length > 0 || savedCoding(sessionId);
    button.hidden = !show;
    if (!show) return;
    const live = codingBusy(sessionId);
    const running = [...steps].reverse().find((step) => step.status === "run");
    const open = codingViewSession === sessionId;
    button.classList.toggle("live", live);
    button.classList.toggle("open", open);
    button.setAttribute("aria-pressed", open ? "true" : "false");
    const text = live ? running?.label || "Agent đang coding" : "Xem coding";
    must<HTMLElement>("#coding-view-label").textContent = text;
    button.dataset.tip = live ? "Agent đang coding. Bấm để mở hoặc đóng cửa sổ." : "Mở bản coding đã lưu của phiên này.";
    button.setAttribute("aria-label", button.dataset.tip);
  }

  async function stepsForCodingView(sessionId: string): Promise<CodingStep[]> {
    const live = codingFeed.get(sessionId) ?? [];
    if (live.length) return live;
    if (codingFeed.has(sessionId) && codingBusy(sessionId)) return live;
    const saved = await window.lan.codingReplay(sessionId);
    return Array.isArray(saved) ? saved : [];
  }

  async function toggleCodingView(): Promise<void> {
    const sessionId = viewedSession();
    if (!sessionId || !state) return;
    const group = active ? state.groups.find((item) => groupKey(item.id) === active) : undefined;
    const session = state.sessions.find((item) => item.id === sessionId);
    const open = await window.lan.toggleCodingView({
      sessionId,
      title: group?.title || session?.title || "Coding",
      steps: await stepsForCodingView(sessionId),
      live: codingBusy(sessionId),
      workDir: state.settings.workDir,
    });
    codingViewSession = open ? sessionId : "";
    paintCodingButton(sessionId);
  }

  function briefMeter(brief: ProjectBrief): string {
    const prefix = brief.coding ? "Coding " : "";
    if (brief.running) return `${prefix}đang nói ${brief.turnsUsed}/${brief.turnLimit}`;
    if (brief.needTurns > 0) return `${prefix}hết lượt. Cần thêm ${brief.needTurns}`;
    if (brief.turnsUsed > 0 && brief.turnsUsed >= brief.turnLimit) return `${prefix}hết ${brief.turnsUsed}/${brief.turnLimit} lượt`;
    if (brief.turnsUsed > 0) return `${prefix}đã nói ${brief.turnsUsed}/${brief.turnLimit}`;
    return `${prefix}${brief.turnLimit} lượt`;
  }

  function latestResult(lines: ChatLine[]): string {
    for (let index = lines.length - 1; index >= 0; index -= 1) {
      const line = lines[index];
      if (line.kind !== "agent" || line.pending) continue;
      const found = resultText(line.text);
      if (found) return shownMentionText(found);
    }
    return "";
  }

  function scheduleBriefSave(): void {
    const peerId = active;
    if (!peerId) return;
    window.clearTimeout(briefTimer);
    briefTimer = window.setTimeout(() => {
      void flushBrief(peerId);
    }, 350);
  }

  async function flushBrief(peerId: string): Promise<void> {
    const groupId = parseGroupKey(peerId);
    const group = groupId && state ? state.groups.find((item) => item.id === groupId) : undefined;
    if (group && !groupBriefAllowed(group.members.length)) return;
    const coding = must<HTMLInputElement>("#brief-coding").checked;
    const cap = coding ? CODING_TURN_MAX : BRIEF_TURN_MAX;
    const turns = Number(must<HTMLInputElement>("#brief-turns").value);
    await window.lan.saveBrief(peerId, {
      topic: must<HTMLInputElement>("#brief-topic").value,
      goal: must<HTMLTextAreaElement>("#brief-goal").value,
      turnLimit: Number.isFinite(turns) ? Math.max(1, Math.min(cap, Math.round(turns))) : coding ? CODING_TURN_DEFAULT : 6,
      coding,
      phased: Boolean(group) && coding && must<HTMLInputElement>("#brief-phased").checked,
    });
  }

  function paintAccess(ids: string[]): void {
    const on = new Set(ids);
    for (const input of Array.from(document.querySelectorAll<HTMLInputElement>("[data-access]"))) {
      input.checked = on.has(input.dataset.access || "");
    }
  }

  function paintSkillFields(settings: Settings): void {
    must<HTMLInputElement>("#set-claude-skill").value = settings.claudeSkillDir;
    must<HTMLInputElement>("#set-cursor-skill").value = settings.cursorSkillDir;
    must<HTMLInputElement>("#set-codex-skill").value = settings.codexSkillDir;
    must<HTMLInputElement>("#set-gemini-skill").value = settings.geminiSkillDir;
  }

  function openSkills(): void {
    if (state) paintSkillFields(state.settings);
    must<HTMLElement>("#skill-pop").hidden = false;
  }

  function closeSkills(): void {
    if (state) paintSkillFields(state.settings);
    must<HTMLElement>("#skill-pop").hidden = true;
  }

  function closeAccess(): void {
    paintAccess(state?.settings.access ?? defaultAccess());
    must<HTMLElement>("#access-pop").hidden = true;
  }

  function fillSettings(settings: Settings): void {
    if (settingsReady) return;
    must<HTMLInputElement>("#set-name").value = settings.name;
    must<HTMLSelectElement>("#set-provider").value = settings.provider;
    must<HTMLInputElement>("#set-claude-command").value = settings.claudeCommand;
    must<HTMLInputElement>("#set-cursor-command").value = settings.cursorCommand;
    must<HTMLInputElement>("#set-codex-command").value = settings.codexCommand;
    must<HTMLInputElement>("#set-gemini-command").value = settings.geminiCommand;
    must<HTMLInputElement>("#set-cwd").value = settings.workDir;
    paintSkillFields(settings);
    must<HTMLInputElement>("#set-confine").checked = settings.confineWorkDir;
    must<HTMLInputElement>("#set-auto").checked = settings.autoAccept;
    must<HTMLInputElement>("#set-launch").checked = settings.launchAtLogin;
    paintAccess(settings.access);
    settingsReady = true;
    void refreshFiles();
  }

  function readSettings(): Settings {
    const provider = must<HTMLSelectElement>("#set-provider").value;
    return {
      name: must<HTMLInputElement>("#set-name").value,
      provider: provider === "claude-cli" || provider === "cursor-cli" || provider === "codex-cli" || provider === "gemini-cli" ? provider : "echo",
      workDir: must<HTMLInputElement>("#set-cwd").value,
      claudeCommand: must<HTMLInputElement>("#set-claude-command").value,
      cursorCommand: must<HTMLInputElement>("#set-cursor-command").value,
      codexCommand: must<HTMLInputElement>("#set-codex-command").value,
      geminiCommand: must<HTMLInputElement>("#set-gemini-command").value,
      claudeSkillDir: must<HTMLInputElement>("#set-claude-skill").value,
      cursorSkillDir: must<HTMLInputElement>("#set-cursor-skill").value,
      codexSkillDir: must<HTMLInputElement>("#set-codex-skill").value,
      geminiSkillDir: must<HTMLInputElement>("#set-gemini-skill").value,
      confineWorkDir: must<HTMLInputElement>("#set-confine").checked,
      access: Array.from(document.querySelectorAll<HTMLInputElement>("[data-access]"))
        .filter((input) => input.checked)
        .map((input) => input.dataset.access || "")
        .filter(Boolean),
      autoAccept: must<HTMLInputElement>("#set-auto").checked,
      launchAtLogin: must<HTMLInputElement>("#set-launch").checked,
    };
  }

  let typingOn = false;
  let typingTimer = 0;
  let typingSession = "";

  function noteTyping(activeNow: boolean): void {
    const peerId = active;
    if (!peerId) return;
    const sessionId = state?.openSession[peerId] ?? typingSession;
    window.clearTimeout(typingTimer);
    if (!activeNow) {
      if (!typingOn) return;
      typingOn = false;
      const ended = typingSession || sessionId;
      typingSession = "";
      void window.lan.activity(peerId, { typing: false, sessionId: ended });
      return;
    }
    if (!typingOn || typingSession !== sessionId) {
      typingOn = true;
      typingSession = sessionId;
      void window.lan.activity(peerId, { typing: true, sessionId });
    }
    typingTimer = window.setTimeout(() => noteTyping(false), 900);
  }

  let attached = "";

  function paintAttach(): void {
    const chip = must<HTMLElement>("#attach-chip");
    chip.hidden = !attached;
    must<HTMLElement>("#attach-name").textContent = attached ? attached.split(/[/\\]/).pop() || attached : "";
  }

  must<HTMLButtonElement>("#attach").addEventListener("click", () => {
    void guard(async () => {
      const picked = await window.lan.pickDiscuss();
      if (!picked) return;
      attached = picked;
      paintAttach();
    });
  });
  must<HTMLButtonElement>("#attach-clear").addEventListener("click", () => {
    attached = "";
    paintAttach();
  });

  async function sendDraft(): Promise<void> {
    if (!active || draft.disabled) return;
    const text = draft.value;
    const file = attached;
    if (!text.trim() && !file) return;
    const peerId = active;
    const replyId = replyTarget?.id;
    draft.value = "";
    attached = "";
    paintAttach();
    clearReply();
    must<HTMLElement>("#mention-pop").hidden = true;
    must<HTMLElement>("#session-tools-pop").hidden = true;
    must<HTMLElement>("#cli-history-pop").hidden = true;
    noteTyping(false);
    await guard(() => window.lan.send(peerId, text, file || undefined, replyId));
  }

  function clearSelect(): void {
    selectedIds = new Set();
    selectSession = "";
    paintSelectBar();
  }

  function clearReply(): void {
    replyTarget = null;
    paintReplyChip();
  }

  function paintSelectBar(): void {
    const bar = must<HTMLElement>("#select-bar");
    const count = selectedIds.size;
    bar.hidden = count === 0;
    must<HTMLElement>("#select-num").textContent = String(count);
    messagesEl.classList.toggle("selecting", count > 0);
    for (const child of Array.from(messagesEl.children)) {
      if (!(child instanceof HTMLElement)) continue;
      const id = child.dataset.id || "";
      child.classList.toggle("picked", Boolean(id && selectedIds.has(id)));
    }
  }

  function paintReplyChip(): void {
    const chip = must<HTMLElement>("#reply-chip");
    if (!replyTarget) {
      chip.hidden = true;
      return;
    }
    chip.hidden = false;
    must<HTMLElement>("#reply-chip-name").textContent = replyTarget.fromName;
    must<HTMLElement>("#reply-chip-text").textContent = replyTarget.text;
  }

  function togglePick(lineId: string): void {
    if (!state || !active) return;
    const sessionId = state.openSession[active] || "";
    if (!sessionId) return;
    if (selectSession && selectSession !== sessionId) {
      selectedIds = new Set();
    }
    selectSession = sessionId;
    if (selectedIds.has(lineId)) selectedIds.delete(lineId);
    else selectedIds.add(lineId);
    if (!selectedIds.size) selectSession = "";
    paintSelectBar();
  }

  function beginReply(line: ChatLine): void {
    if (line.aside || line.kind === "system") return;
    const text = (line.text || line.attachment?.name || "").replace(/\s+/g, " ").trim().slice(0, 280);
    if (!text) return;
    replyTarget = {
      id: line.id,
      fromName: line.kind === "agent" ? `${line.fromName} · agent` : line.fromName,
      text,
      kind: line.kind,
    };
    paintReplyChip();
    draft.focus();
  }

  function openDigest(line: ChatLine): void {
    resultPopMode = "digest";
    digestPopText = line.text || "";
    const title = line.digest?.title || "Bản tổng hợp";
    must<HTMLElement>("#result-title").textContent = title;
    paintResultBody(digestPopText);
    must<HTMLElement>("#result-pop").hidden = false;
  }

  async function runSelection(mode: "detail" | "brief"): Promise<void> {
    if (!active || !state || !selectedIds.size) return;
    const peerId = active;
    const sessionId = selectSession || state.openSession[peerId] || "";
    if (!sessionId) return;
    const ids = [...selectedIds];
    const request = must<HTMLInputElement>("#select-request").value.trim();
    clearSelect();
    must<HTMLInputElement>("#select-request").value = "";
    await guard(() => window.lan.summarizeSelection(peerId, sessionId, ids, mode, request || undefined));
  }

  must<HTMLButtonElement>("#select-cancel").addEventListener("click", () => {
    clearSelect();
    must<HTMLInputElement>("#select-request").value = "";
  });
  must<HTMLButtonElement>("#select-detail").addEventListener("click", () => {
    void runSelection("detail");
  });
  must<HTMLButtonElement>("#select-brief").addEventListener("click", () => {
    void runSelection("brief");
  });
  must<HTMLButtonElement>("#reply-chip-clear").addEventListener("click", () => clearReply());

  // ===== Emoji, sticker, reaction (chỉ để hiển thị, không vào context agent) =====
  const emojiPop = must<HTMLElement>("#emoji-pop");
  const reactPop = must<HTMLElement>("#react-pop");
  const RECENT_EMOJI_KEY = "lan-agents.recent-emoji";
  let emojiTab: "emoji" | "sticker" = "emoji";
  let emojiGroup = "recent";
  let stickerPackId = "emoji";
  let stickerPacks: StickerPack[] = BUILTIN_PACKS;
  /** Đặt khi bảng emoji đang mở để chọn reaction cho một dòng. */
  let reactLineId = "";
  let reactQuickLineId = "";

  function recentEmoji(): string[] {
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(RECENT_EMOJI_KEY) || "[]");
      return Array.isArray(raw) ? raw.filter(isReactionEmoji).slice(0, 24) : [];
    } catch {
      return [];
    }
  }

  function noteEmoji(emoji: string): void {
    if (!isReactionEmoji(emoji)) return;
    const list = [emoji, ...recentEmoji().filter((item) => item !== emoji)].slice(0, 24);
    try {
      localStorage.setItem(RECENT_EMOJI_KEY, JSON.stringify(list));
    } catch {
      /* bỏ qua */
    }
  }

  function reloadStickers(): Promise<void> {
    return window.lan.listStickers().then(
      (packs) => {
        stickerPacks = packs.length ? packs : BUILTIN_PACKS;
        if (!stickerPacks.some((pack) => pack.id === stickerPackId)) stickerPackId = stickerPacks[0]?.id || "emoji";
        if (!emojiPop.hidden) paintEmojiPop();
      },
      (err: unknown) => flash(messageOf(err)),
    );
  }

  function emojiButton(emoji: string): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "emoji-cell";
    button.dataset.emoji = emoji;
    button.textContent = emoji;
    return button;
  }

  function paintEmojiPop(): void {
    const reacting = Boolean(reactLineId);
    const tab = reacting ? "emoji" : emojiTab;
    const head = document.createElement("div");
    head.className = "emoji-head";
    if (reacting) {
      const title = document.createElement("strong");
      title.textContent = "Chọn reaction";
      head.append(title);
    } else {
      for (const [id, label] of [["emoji", "Emoji"], ["sticker", "Sticker"]] as const) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `emoji-tab${tab === id ? " on" : ""}`;
        button.dataset.emojiTab = id;
        button.textContent = label;
        head.append(button);
      }
    }
    const spacer = document.createElement("span");
    spacer.className = "spacer";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "icon-btn emoji-close";
    close.dataset.emojiClose = "1";
    close.setAttribute("aria-label", "Đóng");
    close.innerHTML = icon("x");
    head.append(spacer, close);

    const nav = document.createElement("div");
    nav.className = "emoji-nav";
    const grid = document.createElement("div");
    const foot = document.createElement("div");
    foot.className = "emoji-foot";
    if (tab === "emoji") {
      const recent = recentEmoji();
      const groups = [{ id: "recent", title: "Gần đây", icon: "🕘", items: recent }, ...EMOJI_GROUPS];
      if (emojiGroup === "recent" && !recent.length) emojiGroup = EMOJI_GROUPS[0].id;
      for (const group of groups) {
        if (group.id === "recent" && !group.items.length) continue;
        const button = document.createElement("button");
        button.type = "button";
        button.className = `emoji-nav-btn${group.id === emojiGroup ? " on" : ""}`;
        button.dataset.emojiGroup = group.id;
        button.dataset.tip = group.title;
        button.textContent = group.icon;
        nav.append(button);
      }
      const current = groups.find((group) => group.id === emojiGroup) ?? groups[1];
      grid.className = "emoji-grid";
      grid.append(...current.items.map(emojiButton));
      foot.textContent = reacting ? "Reaction chỉ hiển thị, không gửi cho agent." : "Bấm để chèn vào tin nhắn.";
    } else {
      for (const pack of stickerPacks) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `emoji-nav-btn pack${pack.id === stickerPackId ? " on" : ""}`;
        button.dataset.stickerPack = pack.id;
        button.textContent = pack.title;
        nav.append(button);
      }
      const pack = stickerPacks.find((item) => item.id === stickerPackId) ?? stickerPacks[0];
      grid.className = `sticker-grid ${pack?.kind ?? "emoji"}`;
      for (const item of pack?.items ?? []) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "sticker-cell";
        button.dataset.stickerId = item.id;
        button.dataset.tip = item.label;
        if (pack.kind === "image" && item.path) {
          const img = document.createElement("img");
          img.src = previewSrc(item.path);
          img.alt = item.label;
          img.loading = "lazy";
          img.draggable = false;
          button.append(img);
        } else if (pack.kind === "word") {
          button.innerHTML = `<span class="sticker-word-emoji">${escapeHtml(item.emoji || "")}</span><span class="sticker-word-text">${escapeHtml(item.label)}</span>`;
        } else {
          button.textContent = item.emoji || item.label;
        }
        grid.append(button);
      }
      const hint = document.createElement("span");
      hint.textContent = "Sticker không đưa vào context của agent.";
      const dir = document.createElement("button");
      dir.type = "button";
      dir.className = "pill-btn";
      dir.dataset.stickerDir = "1";
      dir.innerHTML = `${icon("folder")} Thư mục sticker`;
      const reload = document.createElement("button");
      reload.type = "button";
      reload.className = "icon-btn";
      reload.dataset.stickerReload = "1";
      reload.dataset.tip = "Tải lại danh sách sticker";
      reload.setAttribute("aria-label", "Tải lại danh sách sticker");
      reload.innerHTML = icon("refresh");
      foot.append(hint, dir, reload);
    }
    emojiPop.replaceChildren(head, nav, grid, foot);
  }

  function openEmojiPop(lineId = ""): void {
    reactLineId = lineId;
    reactPop.hidden = true;
    must<HTMLElement>("#mention-pop").hidden = true;
    emojiPop.classList.toggle("reacting", Boolean(lineId));
    paintEmojiPop();
    emojiPop.hidden = false;
  }

  function closeEmojiPop(): void {
    emojiPop.hidden = true;
    reactLineId = "";
  }

  function insertEmoji(emoji: string): void {
    const start = draft.selectionStart ?? draft.value.length;
    const end = draft.selectionEnd ?? start;
    draft.value = `${draft.value.slice(0, start)}${emoji}${draft.value.slice(end)}`;
    const pos = start + emoji.length;
    if (!draft.disabled) draft.focus();
    draft.setSelectionRange(pos, pos);
    noteEmoji(emoji);
    noteTyping(true);
  }

  function reactTo(lineId: string, emoji: string): void {
    if (!state || !active || !lineId) return;
    const peerId = active;
    const sessionId = state.openSession[peerId] || "";
    if (!sessionId) return;
    noteEmoji(emoji);
    void guard(() => window.lan.react(peerId, sessionId, lineId, emoji));
  }

  function openReactQuick(lineId: string, anchor: HTMLElement): void {
    reactQuickLineId = lineId;
    closeEmojiPop();
    const quick = REACTION_QUICK.map((emoji) => {
      const button = emojiButton(emoji);
      button.className = "react-quick";
      return button;
    });
    const more = document.createElement("button");
    more.type = "button";
    more.className = "react-quick more";
    more.dataset.reactMore = "1";
    more.dataset.tip = "Emoji khác";
    more.setAttribute("aria-label", "Emoji khác");
    more.innerHTML = icon("plus");
    reactPop.replaceChildren(...quick, more);
    reactPop.hidden = false;
    const rect = anchor.getBoundingClientRect();
    const box = reactPop.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left + rect.width / 2 - box.width / 2, window.innerWidth - box.width - 8));
    const top = rect.top - box.height - 8 > 8 ? rect.top - box.height - 8 : rect.bottom + 8;
    reactPop.style.left = `${left}px`;
    reactPop.style.top = `${top}px`;
  }

  must<HTMLButtonElement>("#emoji").addEventListener("click", () => {
    if (!emojiPop.hidden && !reactLineId) {
      closeEmojiPop();
      return;
    }
    openEmojiPop();
    if (emojiTab === "sticker") void reloadStickers();
  });

  emojiPop.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    const tab = target.closest<HTMLElement>("[data-emoji-tab]");
    if (tab?.dataset.emojiTab) {
      emojiTab = tab.dataset.emojiTab === "sticker" ? "sticker" : "emoji";
      paintEmojiPop();
      if (emojiTab === "sticker") void reloadStickers();
      return;
    }
    if (target.closest("[data-emoji-close]")) {
      closeEmojiPop();
      return;
    }
    const group = target.closest<HTMLElement>("[data-emoji-group]");
    if (group?.dataset.emojiGroup) {
      emojiGroup = group.dataset.emojiGroup;
      paintEmojiPop();
      return;
    }
    const cell = target.closest<HTMLElement>("[data-emoji]");
    if (cell?.dataset.emoji) {
      if (reactLineId) {
        reactTo(reactLineId, cell.dataset.emoji);
        closeEmojiPop();
      } else {
        insertEmoji(cell.dataset.emoji);
      }
      return;
    }
    const pack = target.closest<HTMLElement>("[data-sticker-pack]");
    if (pack?.dataset.stickerPack) {
      stickerPackId = pack.dataset.stickerPack;
      paintEmojiPop();
      return;
    }
    const sticker = target.closest<HTMLElement>("[data-sticker-id]");
    if (sticker?.dataset.stickerId && active) {
      const peerId = active;
      const packId = stickerPackId;
      const id = sticker.dataset.stickerId;
      closeEmojiPop();
      void guard(() => window.lan.sendSticker(peerId, packId, id));
      return;
    }
    if (target.closest("[data-sticker-dir]")) {
      void guard(() => window.lan.openStickerDir());
      return;
    }
    if (target.closest("[data-sticker-reload]")) void reloadStickers();
  });

  reactPop.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    const lineId = reactQuickLineId;
    if (target.closest("[data-react-more]")) {
      reactPop.hidden = true;
      openEmojiPop(lineId);
      return;
    }
    const cell = target.closest<HTMLElement>("[data-emoji]");
    if (!cell?.dataset.emoji) return;
    reactPop.hidden = true;
    reactTo(lineId, cell.dataset.emoji);
  });

  messagesEl.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    const open = target.closest<HTMLElement>("[data-react-open]");
    if (open?.dataset.reactOpen) {
      event.preventDefault();
      if (!reactPop.hidden && reactQuickLineId === open.dataset.reactOpen) {
        reactPop.hidden = true;
        return;
      }
      openReactQuick(open.dataset.reactOpen, open);
      return;
    }
    const chip = target.closest<HTMLElement>("[data-react-chip]");
    if (chip?.dataset.reactChip && chip.dataset.emoji) {
      event.preventDefault();
      reactTo(chip.dataset.reactChip, chip.dataset.emoji);
    }
  });

  document.addEventListener("pointerdown", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (!emojiPop.hidden && !target.closest("#emoji-pop") && !target.closest("#emoji") && !target.closest("#react-pop")) closeEmojiPop();
    if (!reactPop.hidden && !target.closest("#react-pop") && !target.closest("[data-react-open]")) reactPop.hidden = true;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!reactPop.hidden) reactPop.hidden = true;
    if (!emojiPop.hidden) closeEmojiPop();
  });
  messagesEl.addEventListener("scroll", () => {
    reactPop.hidden = true;
  });
  void reloadStickers();

  messagesEl.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    const big = target.closest<HTMLElement>(".open-big");
    if (big?.dataset.openPath && (target.closest("[data-open-big]") || (big.dataset.openKind === "image" && target.tagName === "IMG"))) {
      event.preventDefault();
      const kind = big.dataset.openKind as PreviewKind;
      showDock({ name: big.dataset.openName || big.dataset.openPath, path: big.dataset.openPath, preview: kind });
      return;
    }
    const pick = target.closest<HTMLElement>("[data-pick]");
    if (pick?.dataset.pick) {
      event.preventDefault();
      togglePick(pick.dataset.pick);
      return;
    }
    const reply = target.closest<HTMLElement>("[data-reply]");
    if (reply?.dataset.reply && state && active) {
      event.preventDefault();
      const sessionId = state.openSession[active] || "";
      const line = (state.transcripts[sessionId] ?? []).find((item) => item.id === reply.dataset.reply);
      if (line) beginReply(line);
      return;
    }
    const copy = target.closest<HTMLElement>("[data-digest-copy]");
    if (copy?.dataset.digestCopy && state && active) {
      event.preventDefault();
      const sessionId = state.openSession[active] || "";
      const line = (state.transcripts[sessionId] ?? []).find((item) => item.id === copy.dataset.digestCopy);
      if (!line?.text.trim()) return;
      void navigator.clipboard.writeText(line.text).then(
        () => flash("Đã chép prompt"),
        () => flash("Không chép được"),
      );
      return;
    }
    const expand = target.closest<HTMLElement>("[data-digest-expand]");
    if (expand?.dataset.digestExpand && state && active) {
      event.preventDefault();
      const sessionId = state.openSession[active] || "";
      const line = (state.transcripts[sessionId] ?? []).find((item) => item.id === expand.dataset.digestExpand);
      if (line) openDigest(line);
      return;
    }
    const addTodo = target.closest<HTMLElement>("[data-digest-todo]");
    if (addTodo?.dataset.digestTodo && state && active) {
      event.preventDefault();
      const sessionId = state.openSession[active] || "";
      const line = (state.transcripts[sessionId] ?? []).find((item) => item.id === addTodo.dataset.digestTodo);
      if (!line || line.pending || !(line.aside || line.digest)) {
        flash("Đợi tin tổng hợp xong rồi mới tạo task.");
        return;
      }
      openTodoPop(active, sessionId, line.id, line.digest?.title || "");
      return;
    }
    const linked = target.closest<HTMLElement>("[data-digest-linked]");
    if (linked?.dataset.digestLinked) {
      event.preventDefault();
      openTodosForLine(linked.dataset.digestLinked);
    }
  });

  must<HTMLInputElement>("#todo-query").addEventListener("input", (event) => {
    todoQuery = (event.target as HTMLInputElement).value;
    focusTodoId = "";
    if (state) paintTodos(state);
  });

  must<HTMLButtonElement>("#todo-pop-close").addEventListener("click", () => closeTodoPop());
  must<HTMLButtonElement>("#todo-pop-cancel").addEventListener("click", () => closeTodoPop());
  must<HTMLButtonElement>("#todo-pop-save").addEventListener("click", () => {
    void saveTodoPop();
  });
  must<HTMLInputElement>("#todo-pop-name").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void saveTodoPop();
    }
    if (event.key === "Escape") {
      event.preventDefault();
      closeTodoPop();
    }
  });
  must<HTMLElement>("#todo-pop").addEventListener("click", (event) => {
    if (event.target === must<HTMLElement>("#todo-pop")) closeTodoPop();
  });
  must<HTMLElement>("#todo-list").addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    const statusBtn = target.closest<HTMLButtonElement>("[data-todo-status]");
    if (statusBtn?.dataset.todoId && statusBtn.dataset.todoStatus) {
      const status = statusBtn.dataset.todoStatus as TodoStatus;
      void guard(async () => {
        const next = await window.lan.updateTodo(statusBtn.dataset.todoId || "", { status });
        paint(next);
      });
      return;
    }
    const go = target.closest<HTMLButtonElement>("[data-todo-go]");
    if (go?.dataset.todoGo && state) {
      const task = state.todos.find((item) => item.id === go.dataset.todoGo);
      if (task) void jumpToTodo(task);
      return;
    }
    const rename = target.closest<HTMLButtonElement>("[data-todo-rename]");
    if (rename?.dataset.todoRename && state) {
      const task = state.todos.find((item) => item.id === rename.dataset.todoRename);
      if (!task) return;
      void (async () => {
        const title = await askText("Tên task", task.title);
        if (title === null) return;
        void guard(async () => {
          const next = await window.lan.updateTodo(task.id, { title });
          paint(next);
        });
      })();
      return;
    }
    const remove = target.closest<HTMLButtonElement>("[data-todo-delete]");
    if (remove?.dataset.todoDelete) {
      const todoId = remove.dataset.todoDelete;
      void (async () => {
        if (!(await askConfirm("Xóa task này?", "Xóa", true))) return;
        void guard(async () => {
          const next = await window.lan.deleteTodo(todoId);
          paint(next);
        });
      })();
    }
  });

  async function guard(action: () => Promise<unknown>): Promise<void> {
    try {
      await action();
    } catch (err) {
      flash(messageOf(err));
    }
  }

  function showDock(file: FileRef): void {
    void guard(() => window.lan.showPreview(file));
  }

  // Hộp xác nhận/nhập trong app thay cho window.confirm/window.prompt:
  // hộp thoại gốc của Electron làm ô nhập mất focus bàn phím trên Windows, còn window.prompt thì Electron không hỗ trợ.
  let askDone: ((value: string | null) => void) | null = null;

  function openAsk(opts: { title: string; text: string; ok: string; danger?: boolean; input?: string }): Promise<string | null> {
    askDone?.(null);
    const pop = must<HTMLElement>("#ask-pop");
    const field = must<HTMLElement>("#ask-field");
    const input = must<HTMLInputElement>("#ask-input");
    const okBtn = must<HTMLButtonElement>("#ask-ok");
    const back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    must<HTMLElement>("#ask-title").textContent = opts.title;
    const text = must<HTMLElement>("#ask-text");
    text.textContent = opts.text;
    text.hidden = !opts.text;
    okBtn.textContent = opts.ok;
    okBtn.classList.toggle("danger", Boolean(opts.danger));
    field.hidden = opts.input === undefined;
    input.value = opts.input ?? "";
    pop.hidden = false;
    if (opts.input !== undefined) {
      input.focus();
      input.select();
    } else okBtn.focus();
    return new Promise((resolve) => {
      askDone = (value) => {
        askDone = null;
        pop.hidden = true;
        resolve(value);
        const target = back && document.contains(back) && !back.closest("#ask-pop") ? back : draft;
        if (!(target instanceof HTMLTextAreaElement && target.disabled)) target.focus();
      };
    });
  }

  async function askConfirm(text: string, ok = "Đồng ý", danger = false): Promise<boolean> {
    return (await openAsk({ title: "Xác nhận", text, ok, danger })) !== null;
  }

  function askText(title: string, value: string): Promise<string | null> {
    return openAsk({ title, text: "", ok: "Lưu", input: value });
  }

  must<HTMLButtonElement>("#ask-ok").addEventListener("click", () => {
    askDone?.(must<HTMLElement>("#ask-field").hidden ? "" : must<HTMLInputElement>("#ask-input").value);
  });
  must<HTMLButtonElement>("#ask-cancel").addEventListener("click", () => askDone?.(null));
  must<HTMLElement>("#ask-pop").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) askDone?.(null);
  });
  must<HTMLElement>("#ask-pop").addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      askDone?.(null);
    } else if (event.key === "Enter" && !event.isComposing && (event.target as HTMLElement).id === "ask-input") {
      event.preventDefault();
      must<HTMLButtonElement>("#ask-ok").click();
    }
  });

  function closeHistoryMenus(): void {
    for (const pop of Array.from(document.querySelectorAll<HTMLElement>(".history-menu-pop"))) pop.hidden = true;
  }

  function placeHistoryMenu(pop: HTMLElement, button: HTMLElement): void {
    const rect = button.getBoundingClientRect();
    pop.hidden = false;
    pop.style.right = `${Math.max(8, window.innerWidth - rect.right)}px`;
    const spaceBelow = window.innerHeight - rect.bottom;
    pop.style.top = spaceBelow < 92 ? `${Math.max(8, rect.top - 84)}px` : `${rect.bottom + 4}px`;
  }

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (target instanceof Element && target.closest(".history-menu")) return;
    closeHistoryMenus();
    // Hộp xác nhận chia sẻ nằm ngoài popover: click trong đó không được đóng popover giữa chừng.
    // Dùng composedPath: bấm một phiên làm danh sách vẽ lại, phần tử vừa bấm đã rời DOM nên closest() không còn thấy popover.
    const route = event.composedPath();
    const keepCli = ["#cli-history-pop", "#cli-history", "#ask-pop"].some((selector) => {
      const node = document.querySelector(selector);
      return Boolean(node && route.includes(node));
    });
    if (!keepCli) must<HTMLElement>("#cli-history-pop").hidden = true;
    if (target instanceof Element && (target.closest("#session-tools-pop") || target.closest("#summarize"))) return;
    must<HTMLElement>("#session-tools-pop").hidden = true;
    if (target instanceof Element && target.closest("#draft")) draft.focus();
  });
  window.addEventListener("resize", () => {
    placeSessionTools();
    placeCliHistory();
  });
  must<HTMLElement>("#history-list").addEventListener("scroll", () => closeHistoryMenus());

  function selectedCaption(next: AppState): { title: string; meta: string } {
    if (!active) return { title: "Chưa chọn máy", meta: "Chọn một máy ở cột bên trái." };
    const groupId = parseGroupKey(active);
    if (groupId) {
      const group = next.groups.find((item) => item.id === groupId);
      return { title: group?.title || "Nhóm", meta: "Các phiên của nhóm này" };
    }
    const peer = next.peers.find((item) => item.peerId === active);
    if (!peer) return { title: "Máy", meta: "Các phiên của máy này" };
    const where = peer.viaLocalhost ? "cùng máy" : peer.host || "";
    return { title: displayName(next, peer.peerId, peer.name), meta: where || "Các phiên của máy này" };
  }

  function paintHistory(next: AppState): void {
    const caption = selectedCaption(next);
    must<HTMLElement>("#session-peer").textContent = caption.title;
    must<HTMLElement>("#session-peer-meta").textContent = caption.meta;
    const box = must<HTMLElement>("#history-list");
    const query = historyQuery.trim().toLowerCase();
    const mine = active ? next.sessions.filter((session) => session.peerId === active) : next.sessions;
    const openId = active ? next.openSession[active] : "";
    const rows = mine
      .map((session) => {
        const lines = next.transcripts[session.id] ?? [];
        const peer = next.peers.find((item) => item.peerId === session.peerId);
        const group = next.groups.find((item) => groupKey(item.id) === session.peerId);
        const blob = `${session.title}\n${group?.title ?? peer?.name ?? ""}\n${lines.map((line) => line.text).join("\n")}`.toLowerCase();
        const matched = query ? lines.find((line) => line.text.toLowerCase().includes(query)) : undefined;
        const last = [...lines].reverse().find((line) => line.text.trim());
        return { session, lines, peer, matched, last, shown: !query || blob.includes(query) };
      })
      .filter((row) => row.shown)
      .sort((a, b) => b.session.updatedAt - a.session.updatedAt);
    const hold = active ? agentHold(next, active) : null;
    const cancel = must<HTMLButtonElement>("#cancel-agent");
    cancel.hidden = !hold;
    if (hold) {
      cancel.dataset.tip = `Dừng agent đang chạy ở phiên ${hold.title}`;
      cancel.setAttribute("aria-label", cancel.dataset.tip);
    }
    const newer = must<HTMLButtonElement>("#new-session");
    const groupOpen = Boolean(active && parseGroupKey(active));
    newer.disabled = !active;
    newer.dataset.tip = groupOpen ? "Phiên mới trong nhóm này" : "Phiên mới với máy đang chọn";
    newer.setAttribute("aria-label", newer.dataset.tip);
    if (!active) {
      historyKey = "";
      box.replaceChildren(historyNote("Chọn một máy để xem các phiên chat."));
      return;
    }
    if (!rows.length) {
      historyKey = "";
      box.replaceChildren(historyNote(query ? "Không thấy phiên nào khớp." : "Chưa có phiên. Gửi tin hoặc bấm Phiên mới."));
      return;
    }
    // Chỉ dựng lại danh sách khi nội dung hiển thị đổi: dựng lại ở mỗi lần đẩy state làm mất menu đang mở và vị trí cuộn.
    const key = JSON.stringify([
      openId,
      hold?.sessionId ?? "",
      rows.map((row) => [
        row.session.id,
        row.session.peerId,
        row.session.title,
        row.session.updatedAt,
        row.lines.length,
        row.matched?.id ?? "",
        (row.matched?.text || row.last?.text || "").slice(0, 120),
        next.unreadSessions.includes(row.session.id),
        linkedClient(next, row.session),
      ]),
    ]);
    if (key === historyKey && box.querySelector(".history-row")) return;
    historyKey = key;
    const menuOpen = box.querySelector<HTMLElement>(".history-menu-pop:not([hidden])")?.closest(".history-row")?.querySelector<HTMLElement>("[data-session]")?.dataset.session ?? "";
    const scrollTop = box.scrollTop;
    box.replaceChildren();
    for (const row of rows) {
      const open = document.createElement("button");
      open.type = "button";
      open.className = `history-open${row.session.id === openId ? " active" : ""}`;
      open.dataset.session = row.session.id;
      open.dataset.peer = row.session.peerId;
      if (row.matched) open.dataset.line = row.matched.id;
      const fresh = next.unreadSessions.includes(row.session.id);
      const title = document.createElement("strong");
      title.textContent = row.session.title;
      const heading = document.createElement("span");
      heading.className = "history-title";
      heading.append(title);
      if (fresh) heading.append(unreadMark(1));
      const when = new Date(row.session.updatedAt).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });
      const preview = shownMentionText(row.matched?.text || row.last?.text || "").replace(/\s+/g, " ").trim().slice(0, 90);
      const client = linkedClient(next, row.session);
      const live = hold?.sessionId === row.session.id;
      const facts = document.createElement("small");
      facts.textContent = [live ? "Agent đang chạy" : "", client, `${row.lines.length} dòng`, when].filter(Boolean).join(" · ");
      if (live) facts.className = "history-live";
      open.append(heading, facts);
      if (preview) {
        const peek = document.createElement("small");
        peek.className = "history-peek";
        peek.textContent = preview;
        open.append(peek);
      }
      const menu = document.createElement("div");
      menu.className = "history-menu";
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "icon-btn history-menu-btn";
      toggle.dataset.tip = "Tùy chọn phiên";
      toggle.setAttribute("aria-label", "Tùy chọn phiên");
      toggle.setAttribute("aria-haspopup", "menu");
      toggle.innerHTML = icon("more");
      const pop = document.createElement("div");
      pop.className = "history-menu-pop";
      pop.hidden = true;
      pop.setAttribute("role", "menu");
      const edit = document.createElement("button");
      edit.type = "button";
      edit.dataset.editSession = row.session.id;
      edit.dataset.peer = row.session.peerId;
      edit.setAttribute("role", "menuitem");
      edit.innerHTML = `${icon("pencil")}<span>Sửa tên</span>`;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "danger";
      remove.dataset.deleteSession = row.session.id;
      remove.dataset.peer = row.session.peerId;
      remove.setAttribute("role", "menuitem");
      remove.innerHTML = `${icon("trash")}<span>${parseGroupKey(row.session.peerId) ? "Xóa hội thoại" : "Xóa phiên"}</span>`;
      pop.append(edit, remove);
      menu.append(toggle, pop);
      const item = document.createElement("div");
      item.className = `history-row${hold?.sessionId === row.session.id ? " agent-live" : ""}`;
      item.append(open, menu);
      box.append(item);
    }
    box.scrollTop = scrollTop;
    if (menuOpen) {
      const again = Array.from(box.querySelectorAll<HTMLElement>(".history-row")).find((el) => el.querySelector<HTMLElement>("[data-session]")?.dataset.session === menuOpen);
      const pop = again?.querySelector<HTMLElement>(".history-menu-pop");
      const toggle = again?.querySelector<HTMLElement>(".history-menu-btn");
      if (pop && toggle) placeHistoryMenu(pop, toggle);
    }
  }

  must<HTMLInputElement>("#history-query").addEventListener("input", (event) => {
    historyQuery = (event.target as HTMLInputElement).value;
    if (!state) return;
    paintHistory(state);
    const sessionId = active ? state.openSession[active] : "";
    if (sessionId) paintMessages(messagesEl, state.transcripts[sessionId] ?? [], state.self.peerId, false, historyQuery, selectedIds);
  });
  must<HTMLButtonElement>("#session-intro-toggle").addEventListener("click", () => {
    const open = must<HTMLElement>("#session-intro-edit").hidden;
    setIntroOpen(open);
    if (open) must<HTMLTextAreaElement>("#session-intro-text").focus();
  });
  must<HTMLTextAreaElement>("#session-intro-text").addEventListener("input", () => introCount());
  must<HTMLTextAreaElement>("#session-intro-text").addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    saveIntro();
    setIntroOpen(false);
  });
  must<HTMLButtonElement>("#session-intro-save").addEventListener("click", () => {
    saveIntro();
    setIntroOpen(false);
  });
  must<HTMLButtonElement>("#session-intro-cancel").addEventListener("click", () => {
    saveIntro();
    setIntroOpen(false);
  });
  must<HTMLInputElement>("#session-title").addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    must<HTMLInputElement>("#session-title").blur();
  });
  must<HTMLInputElement>("#session-title").addEventListener("change", () => {
    const peerId = active;
    const title = must<HTMLInputElement>("#session-title").value;
    const groupId = peerId ? parseGroupKey(peerId) : null;
    if (groupId) {
      void guard(() => window.lan.renameGroup(groupId, title));
      return;
    }
    const sessionId = peerId ? state?.openSession[peerId] : "";
    if (!peerId || !sessionId) return;
    void guard(() => window.lan.renameSession(peerId, sessionId, title));
  });
  must<HTMLButtonElement>("#delete-chat").addEventListener("click", () => {
    if (!active || !state) return;
    const current = state;
    const peerId = active;
    const sessionId = current.openSession[peerId] || "";
    if (!sessionId) return;
    const groupId = parseGroupKey(peerId);
    const host = groupId ? current.groups.some((group) => group.id === groupId && group.hostId === current.self.peerId) : false;
    const message = deletePrompt(current, peerId, sessionId, Boolean(groupId), host);
    void (async () => {
      if (!(await askConfirm(message, "Xóa", true))) return;
      void guard(() => window.lan.deleteSession(peerId, sessionId));
    })();
  });
  must<HTMLButtonElement>("#delete-group").addEventListener("click", () => {
    const groupId = active ? parseGroupKey(active) : null;
    if (!groupId || !state) return;
    const current = state;
    const host = current.groups.some((group) => group.id === groupId && group.hostId === current.self.peerId);
    void (async () => {
      if (!(await askConfirm(host ? "Xóa nhóm này cho mọi máy?" : "Rời nhóm này?", host ? "Xóa nhóm" : "Rời nhóm", true))) return;
      void guard(() => window.lan.leaveGroup(groupId));
    })();
  });
  must<HTMLElement>("#history-list").addEventListener("click", (event) => {
    const menuBtn = (event.target as HTMLElement).closest<HTMLButtonElement>(".history-menu-btn");
    if (menuBtn) {
      const pop = menuBtn.parentElement?.querySelector<HTMLElement>(".history-menu-pop");
      if (!pop) return;
      const willOpen = pop.hidden;
      closeHistoryMenus();
      if (willOpen) placeHistoryMenu(pop, menuBtn);
      return;
    }
    const remove = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-delete-session]");
    if (remove?.dataset.deleteSession && remove.dataset.peer) {
      closeHistoryMenus();
      const peerId = remove.dataset.peer;
      const sessionId = remove.dataset.deleteSession;
      const groupId = parseGroupKey(peerId);
      const current = state;
      const host = Boolean(groupId && current?.groups.some((group) => group.id === groupId && group.hostId === current.self.peerId));
      const message = current ? deletePrompt(current, peerId, sessionId, Boolean(groupId), host) : "Xóa phiên hội thoại này trên máy này?";
      void (async () => {
        if (!(await askConfirm(message, "Xóa", true))) return;
        void guard(() => window.lan.deleteSession(peerId, sessionId));
      })();
      return;
    }
    const edit = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-edit-session]");
    if (edit?.dataset.editSession && edit.dataset.peer) {
      closeHistoryMenus();
      const peerId = edit.dataset.peer;
      const sessionId = edit.dataset.editSession;
      if (parseGroupKey(peerId)) {
        const current = state?.sessions.find((item) => item.id === sessionId)?.title || "";
        void (async () => {
          const title = await askText("Tên phiên", current);
          if (title === null) return;
          void guard(() => window.lan.renameSession(peerId, sessionId, title));
        })();
        return;
      }
      active = peerId;
      void guard(async () => {
        const next = await window.lan.openSession(peerId, sessionId);
        paint(next);
        const input = must<HTMLInputElement>("#session-title");
        input.focus();
        input.select();
      });
      return;
    }
    const open = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-session]");
    if (!open?.dataset.session || !open.dataset.peer) return;
    const peerId = open.dataset.peer;
    const sessionId = open.dataset.session;
    active = peerId;
    focusLine = open.dataset.line || "";
    clearSelect();
    clearReply();
    void guard(async () => {
      const next = await window.lan.openSession(peerId, sessionId);
      paint(next);
    });
  });
  must<HTMLButtonElement>("#new-session").addEventListener("click", () => {
    const peerId = active;
    if (!peerId) return;
    clearSelect();
    clearReply();
    void guard(async () => {
      const next = await window.lan.createSession(peerId);
      paint(next);
    });
  });

  function displayName(next: AppState, peerId: string, real: string): string {
    if (peerId === next.self.peerId) return real;
    return next.nicknames?.[peerId]?.trim() || real;
  }

  function personName(peerId: string): string {
    if (!state) return "";
    const peer = state.peers.find((item) => item.peerId === peerId);
    if (peer) return peer.name;
    for (const group of state.groups) {
      const member = group.members.find((item) => item.peerId === peerId);
      if (member) return member.name;
    }
    return "";
  }

  function beginNickname(host: HTMLElement, peerId: string, current: string): void {
    if (host.querySelector("input.nick-edit")) return;
    const input = document.createElement("input");
    input.className = "nick-edit";
    input.maxLength = 40;
    input.value = current;
    input.placeholder = "Biệt danh";
    input.setAttribute("aria-label", "Biệt danh");
    const label = host.querySelector("strong") ?? host.querySelector(":scope > span");
    label?.replaceWith(input);
    input.focus();
    input.select();
    const finish = () => {
      if (!input.isConnected) return;
      input.replaceWith(label || document.createTextNode(""));
      void guard(() => window.lan.setNickname(peerId, input.value));
    };
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        input.blur();
      } else if (event.key === "Escape") {
        input.value = current;
        input.blur();
      }
    });
    input.addEventListener("blur", finish);
  }

  function mentionChoices(): MentionRef[] {
    if (!state || !active) return [];
    const people = conversationPeople(state, active);
    const seen = new Set<string>();
    const base: MentionRef[] = [];
    const selfId = state.self.peerId;
    if (selfId) {
      base.push({ peerId: selfId, name: "me" });
      seen.add(selfId);
    }
    for (const person of people) {
      if (!person.peerId || seen.has(person.peerId)) continue;
      seen.add(person.peerId);
      const nick = (state.nicknames?.[person.peerId] || "").trim();
      const useNick = Boolean(nick) && nick.toLowerCase() !== "me" && nick.toLowerCase() !== person.name.toLowerCase();
      base.push({ peerId: person.peerId, name: useNick ? nick : person.name });
    }
    return base;
  }

  function currentMention(): { start: number; query: string } | null {
    const caret = draft.selectionStart ?? draft.value.length;
    const before = draft.value.slice(0, caret);
    const at = before.lastIndexOf("@");
    if (at < 0) return null;
    if (at > 0 && !/\s/.test(before[at - 1] || "")) return null;
    const query = before.slice(at + 1);
    if (query.includes("\n") || query.length > 40) return null;
    return { start: at, query };
  }

  function paintMentions(): void {
    const pop = must<HTMLElement>("#mention-pop");
    const token = currentMention();
    const matches = token
      ? mentionChoices().filter((person) => person.name.toLowerCase().startsWith(token.query.toLowerCase()))
      : [];
    if (!token || !matches.length) {
      pop.hidden = true;
      pop.replaceChildren();
      return;
    }
    if (mentionIndex >= matches.length) mentionIndex = 0;
    pop.hidden = false;
    pop.replaceChildren();
    const selfId = state?.self.peerId ?? "";
    const selfName = state?.self.name ?? "";
    matches.forEach((person, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = index === mentionIndex ? "active" : "";
      button.dataset.name = person.name;
      const label = document.createElement("span");
      label.textContent = `@${person.name}`;
      button.append(label);
      const mine = person.peerId === selfId && person.name.toLowerCase() === "me";
      const nick = (state?.nicknames?.[person.peerId] || "").trim();
      const named = personName(person.peerId);
      if (mine || (nick && person.name.toLowerCase() === nick.toLowerCase() && named && named.toLowerCase() !== nick.toLowerCase())) {
        const hint = document.createElement("small");
        hint.textContent = mine ? (selfName && selfName.toLowerCase() !== "me" ? `máy này · ${selfName}` : "máy này") : named;
        button.append(hint);
      }
      button.addEventListener("mousedown", (event) => {
        event.preventDefault();
        insertMention(person.name);
      });
      pop.append(button);
    });
  }

  function insertMention(name: string): void {
    const token = currentMention();
    if (!token) return;
    const caret = draft.selectionStart ?? draft.value.length;
    draft.value = `${draft.value.slice(0, token.start)}@${name} ${draft.value.slice(caret)}`;
    const pos = token.start + name.length + 2;
    draft.focus();
    draft.setSelectionRange(pos, pos);
    must<HTMLElement>("#mention-pop").hidden = true;
    noteTyping(true);
  }

  function flash(text: string): void {
    const toast = must<HTMLDivElement>("#toast");
    toast.hidden = false;
    toast.textContent = text;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
    }, 3200);
  }

  function openNotice(notice: ChatNotice): void {
    active = notice.peerId;
    focusLine = "";
    void guard(async () => {
      const next = await window.lan.openSession(notice.peerId, notice.sessionId);
      if (next && typeof next === "object") paint(next as AppState);
    });
  }
}

function historyNote(text: string): HTMLElement {
  const note = document.createElement("p");
  note.className = "hint";
  note.textContent = text;
  return note;
}

function unreadFor(next: AppState, peerId: string): number {
  const ids = new Set(next.unreadSessions);
  return next.sessions.filter((session) => session.peerId === peerId && ids.has(session.id)).length;
}

function unreadMark(count: number): HTMLElement | string {
  if (count <= 0) return "";
  const mark = document.createElement("span");
  mark.className = "unread-count";
  mark.textContent = count > 9 ? "9+" : String(count);
  return mark;
}

function paintMessages(host: HTMLElement, lines: ChatLine[], selfId: string, stick: boolean, query = "", selected = new Set<string>()): void {
  const ids = new Set(lines.map((line) => line.id));
  for (const child of Array.from(host.children)) {
    if (!(child instanceof HTMLElement)) continue;
    const id = child.getAttribute("data-id");
    if (!id || !ids.has(id)) child.remove();
  }
  const byId = new Map<string, HTMLElement>();
  for (const child of Array.from(host.children)) {
    if (!(child instanceof HTMLElement)) continue;
    const id = child.getAttribute("data-id");
    if (id && !byId.has(id)) byId.set(id, child);
  }
  const previewScroll = new Map<string, number>();
  for (const [id, article] of byId) {
    const scroller = article.querySelector<HTMLElement>(":scope > .preview:not(.agent-md) .markdown, :scope > .preview:not(.agent-md) iframe");
    if (scroller && scroller.scrollTop > 0) previewScroll.set(id, scroller.scrollTop);
  }
  let changed = false;
  let previous: HTMLElement | null = null;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    let article = byId.get(line.id) ?? null;
    const text = line.text || (line.pending ? "…" : "");
    const digest = Boolean(line.aside || line.digest);
    if (!article) {
      article = renderLine(line, selfId);
      article.dataset.id = line.id;
      changed = true;
    } else if (digest) {
      syncDigest(article, line);
    } else {
      const body = line.kind === "agent"
        ? article.querySelector<HTMLElement>(".line-bubble .md-body")
        : article.querySelector<HTMLElement>(".line-body");
      if (line.kind === "agent" && body) {
        const shown = text === "…" ? text : shownMentionText(text);
        const key = `${text}\n${nickSignature()}\n${shown}`;
        if (body.dataset.source !== key) {
          body.dataset.source = key;
          body.innerHTML = agentHtml(shown);
          changed = true;
        }
      } else if (body) {
        const marked = plainHtml(line);
        if (body.dataset.source !== marked.key) {
          body.dataset.source = marked.key;
          body.innerHTML = marked.html;
          changed = true;
        }
      }
      body?.classList.toggle("pending", line.pending);
      article.classList.toggle("hit", Boolean(query.trim()) && line.text.toLowerCase().includes(query.trim().toLowerCase()));
    }
    article.classList.toggle("picked", selected.has(line.id));
    article.classList.toggle("continued", !digest && continuesSender(lines[index - 1], line));
    if (!digest) syncReactions(article, line, selfId);
    syncCodingLog(article, line);
    const anchor: ChildNode | null = previous ? previous.nextSibling : host.firstChild;
    if (article !== anchor) host.insertBefore(article, anchor);
    previous = article;
  }
  for (const [id, top] of previewScroll) {
    const scroller = byId.get(id)?.querySelector<HTMLElement>(":scope > .preview:not(.agent-md) .markdown, :scope > .preview:not(.agent-md) iframe");
    if (scroller && scroller.scrollTop !== top) scroller.scrollTop = top;
  }
  if (changed && stick) host.scrollTop = host.scrollHeight;
}

function continuesSender(previous: ChatLine | undefined, line: ChatLine): boolean {
  if (!previous || previous.kind === "system" || line.kind === "system" || previous.aside || line.aside) return false;
  if (previous.fromPeerId !== line.fromPeerId || previous.kind !== line.kind) return false;
  const gap = line.createdAt - previous.createdAt;
  return gap >= 0 && gap <= 60_000;
}

function syncDigest(article: HTMLElement, line: ChatLine): void {
  const title = line.digest?.title || (line.aside ? "Bản tóm tắt" : "Bản tổng hợp");
  const head = article.querySelector<HTMLElement>(":scope > .digest-title");
  if (head && head.textContent !== title) head.textContent = title;
  const who = article.querySelector<HTMLElement>(":scope > .digest-meta .digest-who");
  if (who) who.textContent = line.digest?.byName || line.fromName;
  const time = article.querySelector<HTMLTimeElement>(":scope > .digest-meta time");
  if (time) {
    time.dateTime = new Date(line.createdAt).toISOString();
    time.textContent = new Date(line.createdAt).toLocaleString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
    });
  }
  const body = article.querySelector<HTMLElement>(":scope > .digest-body .md-body");
  const text = line.text || (line.pending ? "…" : "");
  if (body) {
    const shown = text === "…" ? text : text;
    if (body.dataset.source !== text) {
      body.dataset.source = text;
      body.innerHTML = text === "…" ? "…" : agentHtml(shown);
    }
    body.classList.toggle("pending", line.pending);
  }
  const addTodo = article.querySelector<HTMLButtonElement>(":scope > .digest-tools [data-digest-todo]");
  if (addTodo) addTodo.disabled = line.pending || !line.text.trim();
  syncDigestTodoLink(article, line);
}

function syncDigestTodoLink(article: HTMLElement, line: ChatLine): void {
  const tools = article.querySelector<HTMLElement>(":scope > .digest-tools");
  if (!tools) return;
  const linked = todoIndex.filter((task) => task.lineId === line.id);
  let button = tools.querySelector<HTMLButtonElement>("[data-digest-linked]");
  if (!linked.length) {
    button?.remove();
    return;
  }
  const tip = linked.length === 1 ? `Đã tạo task: ${linked[0].title}` : `Đã tạo ${linked.length} task`;
  if (!button) {
    button = document.createElement("button");
    button.type = "button";
    button.className = "icon-btn digest-linked";
    button.dataset.digestLinked = line.id;
    button.innerHTML = icon("todo");
    tools.append(button);
  }
  button.dataset.digestLinked = line.id;
  button.dataset.tip = tip;
  button.setAttribute("aria-label", tip);
}

function syncCodingLog(article: HTMLElement, line: ChatLine): void {
  const host = article.querySelector(":scope > .meta") ?? article;
  const current = article.querySelector<HTMLButtonElement>("button.coding-log");
  if (!line.codingLog) {
    current?.remove();
    return;
  }
  if (current?.dataset.path === line.codingLog) return;
  current?.remove();
  const button = document.createElement("button");
  button.type = "button";
  button.className = "coding-log";
  button.dataset.path = line.codingLog;
  button.dataset.tip = "Mở log coding";
  button.setAttribute("aria-label", "Mở log coding");
  button.innerHTML = icon("file");
  const filePath = line.codingLog;
  button.addEventListener("click", () => {
    const ref = fileRef(filePath);
    if (!ref) return;
    void window.lan.showPreview(ref);
  });
  host.append(button);
}

function renderLine(line: ChatLine, selfId: string): HTMLElement {
  if (line.aside || line.digest) return renderDigestLine(line);
  const article = document.createElement("article");
  const mine = line.fromPeerId === selfId && line.kind !== "system";
  article.className = `line ${line.kind}${mine ? " mine" : ""}`;
  if (line.kind !== "system") {
    const meta = document.createElement("div");
    meta.className = "meta";
    const who = document.createElement("span");
    who.textContent = line.kind === "agent" ? `${line.fromName} · agent` : line.fromName;
    const time = document.createElement("time");
    time.dateTime = new Date(line.createdAt).toISOString();
    time.textContent = new Date(line.createdAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    meta.append(who, time);
    article.append(meta);
  }
  const main = document.createElement("div");
  main.className = "line-main";
  const bubble = document.createElement("div");
  bubble.className = "line-bubble";
  if (line.replyTo) bubble.append(renderQuote(line.replyTo));
  if (line.sticker) {
    article.classList.add("sticker-line");
    bubble.classList.add("sticker-bubble");
    bubble.append(renderSticker(line.sticker));
  } else if (line.kind === "agent") {
    const box = document.createElement("div");
    box.className = "preview preview-markdown agent-md";
    const body = document.createElement("article");
    body.className = "markdown md-body";
    const text = line.text || (line.pending ? "…" : "");
    const shown = text === "…" ? text : shownMentionText(text);
    body.dataset.source = `${text}\n${nickSignature()}\n${shown}`;
    body.innerHTML = agentHtml(shown);
    if (line.pending) body.classList.add("pending");
    box.append(body);
    bubble.append(box);
  } else {
    const body = document.createElement("p");
    body.className = "line-body";
    const marked = plainHtml(line);
    body.dataset.source = marked.key;
    body.innerHTML = marked.html;
    if (line.pending) body.classList.add("pending");
    bubble.append(body);
  }
  main.append(bubble);
  if (line.kind !== "system") main.append(renderLineTools(line));
  article.append(main);
  syncReactions(article, line, selfId);
  if (line.attachment) {
    const note = document.createElement("p");
    note.className = "attach-note";
    note.textContent = `Đính kèm: ${line.attachment.name}`;
    article.append(note);
  }
  const attached = attachment(line);
  if (attached) {
    const shown = renderPreview(attached);
    shown.classList.add("open-big");
    shown.dataset.openPath = attached.path;
    shown.dataset.openName = attached.name;
    shown.dataset.openKind = attached.preview;
    if (attached.preview === "image") shown.dataset.tip = `Bấm để xem ${attached.name} cỡ lớn`;
    // Audio/video có nút điều khiển riêng nên không mở khi bấm vào khung; dùng nút “Mở lớn”.
    const expand = document.createElement("button");
    expand.type = "button";
    expand.className = "open-big-btn";
    expand.dataset.openBig = "1";
    expand.dataset.tip = `Mở ${attached.name} trong cửa sổ xem file`;
    expand.setAttribute("aria-label", expand.dataset.tip);
    expand.textContent = "Mở lớn";
    shown.append(expand);
    article.append(shown);
  }
  return article;
}

function renderDigestLine(line: ChatLine): HTMLElement {
  const article = document.createElement("article");
  article.className = "line digest";
  const title = document.createElement("strong");
  title.className = "digest-title";
  title.textContent = line.digest?.title || "Bản tóm tắt";
  const meta = document.createElement("div");
  meta.className = "digest-meta";
  const who = document.createElement("span");
  who.className = "digest-who";
  who.textContent = line.digest?.byName || line.fromName;
  const time = document.createElement("time");
  time.dateTime = new Date(line.createdAt).toISOString();
  time.textContent = new Date(line.createdAt).toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
  });
  meta.append(who, time);
  if (line.digest?.request) {
    const ask = document.createElement("span");
    ask.className = "digest-request";
    ask.textContent = line.digest.request;
    meta.append(ask);
  }
  const box = document.createElement("div");
  box.className = "digest-body preview preview-markdown agent-md";
  const body = document.createElement("article");
  body.className = "markdown md-body";
  const text = line.text || (line.pending ? "…" : "");
  body.dataset.source = text;
  body.innerHTML = text === "…" ? "…" : agentHtml(text);
  if (line.pending) body.classList.add("pending");
  box.append(body);
  const tools = document.createElement("div");
  tools.className = "digest-tools";
  const copy = document.createElement("button");
  copy.type = "button";
  copy.className = "icon-btn";
  copy.dataset.digestCopy = line.id;
  copy.dataset.tip = "Chép prompt";
  copy.setAttribute("aria-label", "Chép prompt");
  copy.innerHTML = icon("copy");
  const expand = document.createElement("button");
  expand.type = "button";
  expand.className = "icon-btn";
  expand.dataset.digestExpand = line.id;
  expand.dataset.tip = "Mở rộng";
  expand.setAttribute("aria-label", "Mở rộng");
  expand.innerHTML = icon("expand");
  const addTodo = document.createElement("button");
  addTodo.type = "button";
  addTodo.className = "icon-btn digest-todo";
  addTodo.dataset.digestTodo = line.id;
  addTodo.dataset.tip = "Thêm task todo";
  addTodo.setAttribute("aria-label", "Thêm task todo");
  addTodo.disabled = line.pending || !line.text.trim();
  addTodo.innerHTML = `${icon("plus")}<span>task</span>`;
  tools.append(copy, expand, addTodo);
  article.append(title, meta, box, tools);
  syncDigestTodoLink(article, line);
  return article;
}

function renderQuote(reply: ChatReplyRef): HTMLElement {
  const quote = document.createElement("div");
  quote.className = "quote";
  const name = document.createElement("strong");
  name.textContent = reply.fromName;
  const text = document.createElement("p");
  text.textContent = reply.text;
  quote.append(name, text);
  return quote;
}

function renderLineTools(line: ChatLine): HTMLElement {
  const tools = document.createElement("div");
  tools.className = "line-tools";
  const reply = document.createElement("button");
  reply.type = "button";
  reply.className = "line-tool";
  reply.dataset.reply = line.id;
  reply.dataset.tip = "Trả lời";
  reply.setAttribute("aria-label", "Trả lời");
  reply.innerHTML = icon("reply");
  const pick = document.createElement("button");
  pick.type = "button";
  pick.className = "line-tool line-pick";
  pick.dataset.pick = line.id;
  pick.dataset.tip = "Chọn để tổng hợp";
  pick.setAttribute("aria-label", "Chọn để tổng hợp");
  pick.innerHTML = icon("check");
  const react = document.createElement("button");
  react.type = "button";
  react.className = "line-tool line-react";
  react.dataset.reactOpen = line.id;
  react.dataset.tip = "Thả cảm xúc";
  react.setAttribute("aria-label", "Thả cảm xúc");
  react.innerHTML = icon("smile");
  if (line.pending) react.disabled = true;
  tools.append(react, reply, pick);
  return tools;
}

function renderSticker(sticker: StickerRef): HTMLElement {
  const box = document.createElement("div");
  box.className = "sticker";
  box.dataset.tip = sticker.label;
  const builtin = builtinSticker(sticker.pack, sticker.id);
  if (builtin?.emoji && sticker.pack === "word") {
    box.classList.add("sticker-word");
    const face = document.createElement("span");
    face.className = "sticker-word-emoji";
    face.textContent = builtin.emoji;
    const text = document.createElement("span");
    text.className = "sticker-word-text";
    text.textContent = builtin.label;
    box.append(face, text);
  } else if (builtin?.emoji) {
    box.classList.add("sticker-emoji");
    box.textContent = builtin.emoji;
  } else if (sticker.path) {
    box.classList.add("sticker-image");
    const img = document.createElement("img");
    img.src = previewSrc(sticker.path);
    img.alt = sticker.label;
    img.draggable = false;
    img.addEventListener("error", () => {
      box.classList.add("sticker-missing");
      box.textContent = `🖼️ ${sticker.label}`;
    }, { once: true });
    box.append(img);
  } else {
    box.classList.add("sticker-missing");
    box.textContent = `🖼️ ${sticker.label}`;
  }
  return box;
}

function syncReactions(article: HTMLElement, line: ChatLine, selfId: string): void {
  const marks = line.kind === "system" ? undefined : cleanReactions(line.reactions);
  let row = article.querySelector<HTMLElement>(":scope > .reactions");
  if (!marks) {
    row?.remove();
    return;
  }
  const key = `${selfId}|${JSON.stringify(marks)}`;
  if (row?.dataset.key === key) return;
  if (!row) {
    row = document.createElement("div");
    row.className = "reactions";
    const main = article.querySelector(":scope > .line-main");
    if (main) main.after(row);
    else article.append(row);
  }
  row.dataset.key = key;
  row.replaceChildren(
    ...marks.map((mark) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `reaction-chip${mark.by.some((item) => item.peerId === selfId) ? " mine" : ""}`;
      chip.dataset.reactChip = line.id;
      chip.dataset.emoji = mark.emoji;
      const names = mark.by.map((item) => (item.peerId === selfId ? "Bạn" : item.name));
      const shown = names.slice(0, 8).join(", ");
      chip.dataset.tip = names.length > 8 ? `${shown} và ${names.length - 8} người khác` : shown;
      chip.setAttribute("aria-label", `${mark.emoji} ${mark.by.length}: ${chip.dataset.tip}`);
      const face = document.createElement("span");
      face.className = "reaction-emoji";
      face.textContent = mark.emoji;
      const count = document.createElement("span");
      count.className = "reaction-count";
      count.textContent = String(mark.by.length);
      chip.append(face, count);
      return chip;
    }),
  );
}

function plainHtml(line: ChatLine): { key: string; html: string } {
  const text = line.text || (line.pending ? "…" : "");
  const shown = line.kind === "system" || text === "…" ? text : shownMentionText(text);
  const html = line.kind === "system" || text === "…" ? escapeHtml(text) : mentionHtml(shown, mentionFaces);
  return { key: `${text}\n${nickSignature()}\n${shown}`, html };
}

function shownMentionText(text: string): string {
  if (!text) return text;
  return rewriteMentionLabels(text, mentionFaces, (hit) => {
    if (hit.peerId === mentionSelf) return hit.name;
    return mentionNicks[hit.peerId]?.trim() || hit.name;
  }).text;
}

function nickSignature(): string {
  return Object.entries(mentionNicks)
    .map(([id, name]) => `${id}:${name}`)
    .sort()
    .join("|");
}

function conversationPeople(state: AppState, peerKey: string): GroupMember[] {
  const group = state.groups.find((item) => groupKey(item.id) === peerKey);
  if (group) return group.members.slice();
  const people: GroupMember[] = [];
  if (state.self.peerId && state.self.name) people.push({ peerId: state.self.peerId, name: state.self.name });
  const peer = state.peers.find((item) => item.peerId === peerKey);
  if (peer) people.push({ peerId: peer.peerId, name: peer.name });
  return people;
}

function mentionFacesOf(state: AppState, peerKey: string): GroupMember[] {
  const faces: GroupMember[] = [];
  const add = (peerId: string, name: string) => {
    const clean = name.replace(/\s+/g, " ").trim();
    if (!peerId || !clean) return;
    if (faces.some((face) => face.peerId === peerId && face.name.toLowerCase() === clean.toLowerCase())) return;
    faces.push({ peerId, name: clean });
  };
  const people = conversationPeople(state, peerKey);
  add(state.self.peerId, state.self.name);
  add(state.self.peerId, "me");
  for (const person of people) add(person.peerId, person.name);
  const allowed = new Set(faces.map((face) => face.peerId));
  for (const [peerId, name] of Object.entries(state.nicknames)) {
    if (allowed.has(peerId)) add(peerId, name);
  }
  return faces;
}

function mentionHtml(text: string, mentions: MentionRef[] | undefined): string {
  const hits = mentionRanges(text, mentions ?? []);
  if (!hits.length) return escapeHtml(text);
  let html = "";
  let cursor = 0;
  for (const hit of hits) {
    html += escapeHtml(text.slice(cursor, hit.start));
    html += `<span class="at">${escapeHtml(text.slice(hit.start, hit.end))}</span>`;
    cursor = hit.end;
  }
  return html + escapeHtml(text.slice(cursor));
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    if (char === "&") return "&amp;";
    if (char === "<") return "&lt;";
    if (char === ">") return "&gt;";
    if (char === '"') return "&quot;";
    return "&#39;";
  });
}

function agentHtml(text: string): string {
  if (!text || text === "…") return text === "…" ? "…" : "";
  return renderMarkdownHtml(text);
}

function kindLabel(kind: PreviewKind | null): string {
  if (kind === "image") return "ảnh";
  if (kind === "html") return "html";
  if (kind === "markdown") return "markdown";
  if (kind === "text") return "văn bản";
  if (kind === "audio") return "âm thanh";
  if (kind === "video") return "video";
  return "file";
}

function formatFileSize(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function attachment(line: ChatLine): FileRef | null {
  if (line.file?.path && line.file.preview) return line.file;
  const saved = line.text.match(/Lưu tại\s+([A-Za-z]:\\.*)$/);
  return saved?.[1] ? fileRef(saved[1].trim()) : null;
}

function paintTools(report: CliReport | undefined, jobs: CliJob[] = []): void {
  const box = document.querySelector<HTMLElement>("#tools");
  if (!box) return;
  // Giữ chữ đang gõ trong ô mã đăng nhập qua các lần vẽ lại.
  const focused = document.activeElement instanceof HTMLInputElement && box.contains(document.activeElement) ? document.activeElement.id : "";
  const typed = new Map(Array.from(box.querySelectorAll<HTMLInputElement>("input")).map((input) => [input.id, input.value]));
  box.replaceChildren();
  const tools = report ? [report.claude, report.cursor, report.codex, report.gemini] : [];
  if (!tools.length) {
    box.textContent = "Đang kiểm tra Claude CLI, Cursor CLI, Codex và Gemini…";
    return;
  }
  for (const tool of tools) {
    const row = document.createElement("div");
    row.className = "tool";
    const name = document.createElement("span");
    name.textContent = tool.label;
    const state = document.createElement("strong");
    state.className = tool.installed ? "ok" : "miss";
    state.textContent = toolStatus(tool);
    if (tool.path) state.title = tool.path;
    const job = jobs.find((item) => item.id === tool.id);
    const side = document.createElement("span");
    side.className = "tool-side";
    side.append(state);
    const busy = job?.status === "running";
    if (!busy && !tool.installed) side.append(toolButton(tool.id, "install", "Cài đặt"));
    else if (!busy && tool.loggedIn !== true) side.append(toolButton(tool.id, "login", "Đăng nhập"));
    row.append(name, side);
    box.append(row);
    if (job) box.append(jobBox(job, typed, focused));
  }
  if (focused) document.querySelector<HTMLInputElement>(`#${focused}`)?.focus();
}

function toolButton(id: CliId, act: string, text: string, tip = ""): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "tool-btn";
  button.dataset.cli = id;
  button.dataset.cliAct = act;
  button.textContent = text;
  if (tip) button.title = tip;
  return button;
}

function jobBox(job: CliJob, typed: Map<string, string>, focused: string): HTMLElement {
  const box = document.createElement("div");
  box.className = `tool-job ${job.status}`;
  const head = document.createElement("div");
  head.className = "tool-job-head";
  const step = document.createElement("span");
  const action = job.kind === "install" ? "Cài" : "Đăng nhập";
  step.textContent = job.status === "error" ? `${action}: ${job.error || job.step}` : job.step;
  const pct = document.createElement("strong");
  pct.textContent = job.status === "error" ? "" : `${Math.floor(job.percent)}%`;
  head.append(step, pct);
  box.append(head);
  if (job.status !== "error") {
    const bar = document.createElement("div");
    bar.className = "tool-bar";
    const fill = document.createElement("i");
    fill.style.width = `${Math.max(2, Math.min(100, job.percent))}%`;
    bar.append(fill);
    box.append(bar);
  }
  if (job.status === "running" && job.url) {
    const link = document.createElement("a");
    link.href = job.url;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.className = "tool-link";
    link.textContent = "Mở trang đăng nhập trên trình duyệt";
    link.title = job.url;
    box.append(link);
  }
  if (job.status === "running" && job.askInput) {
    const form = document.createElement("div");
    form.className = "tool-code";
    const input = document.createElement("input");
    input.id = `cli-code-${job.id}`;
    input.placeholder = "Dán mã từ trình duyệt";
    input.spellcheck = false;
    input.value = typed.get(input.id) ?? "";
    form.append(input, toolButton(job.id, "code", "Gửi"));
    box.append(form);
    if (focused === input.id) queueMicrotask(() => input.focus());
  }
  const actions = document.createElement("div");
  actions.className = "tool-job-actions";
  if (job.status === "running") actions.append(toolButton(job.id, "cancel", "Huỷ"));
  if (job.kind === "login" && job.status !== "done") {
    actions.append(toolButton(job.id, "terminal", "Mở cửa sổ CLI", "Đăng nhập trong cửa sổ terminal thật nếu cách chạy nền không được"));
  }
  if (job.status === "error") actions.append(toolButton(job.id, "cancel", "Ẩn"));
  if (actions.childElementCount) box.append(actions);
  return box;
}

function toolStatus(tool: CliToolState): string {
  if (!tool.installed) return "Chưa có trên máy";
  if (tool.loggedIn === true) return "Đã cài · đã đăng nhập";
  if (tool.loggedIn === false) return "Đã cài · chưa đăng nhập";
  return "Đã cài";
}

function installedNote(report: CliReport | undefined): string {
  if (!report) return "";
  const names: string[] = [];
  if (report.claude.installed) names.push("Claude CLI");
  if (report.cursor.installed) names.push("Cursor CLI");
  if (report.codex.installed) names.push("Codex");
  if (report.gemini.installed) names.push("Gemini CLI");
  return names.length ? `có ${names.join(", ")}` : "";
}

function activityNote(activity: PeerActivity | undefined): string {
  if (activity?.replying) return "đang trả lời";
  if (activity?.typing) return "đang nhập";
  return "";
}

function activitySentence(name: string, activity: PeerActivity | undefined, sessionId: string): string {
  if (activity?.replying && activity.replyingSessionId === sessionId) return `${name} đang trả lời…`;
  if (activity?.typing && activity.typingSessionId === sessionId) return `${name} đang nhập…`;
  return "";
}

function peerCliNote(clis: string | undefined): string {
  const names = (clis ?? "")
    .split(",")
    .map((id) => (id === "claude" ? "Claude CLI" : id === "cursor" ? "Cursor CLI" : id === "codex" ? "Codex" : id === "gemini" ? "Gemini CLI" : ""))
    .filter(Boolean);
  return names.length ? `có ${names.join(", ")}` : "";
}

function linkedClient(state: AppState, session: { cli?: AppState["sessions"][number]["cli"] } | undefined): string {
  const provider = state.self.provider;
  if (!session || provider === "echo") return "";
  const link = session.cli?.[provider];
  if (!link?.id) return "";
  return cliClientLabel(provider);
}

function sessionLinkNote(state: AppState, session: { cli?: AppState["sessions"][number]["cli"] } | undefined): string {
  const client = linkedClient(state, session);
  return client ? `cùng phiên ${client}` : "";
}

function deletePrompt(state: AppState, peerId: string, sessionId: string, group: boolean, host: boolean): string {
  const session = state.sessions.find((item) => item.id === sessionId && item.peerId === peerId);
  const linked = Boolean(linkedClient(state, session));
  if (group) {
    const count = state.sessions.filter((item) => item.peerId === peerId).length;
    const base = count > 1 ? "Xóa phiên này cho cả nhóm?" : host ? "Xóa hội thoại của cả nhóm?" : "Xóa hội thoại nhóm trên máy này?";
    return linked ? `${base} Phiên trong client vẫn giữ để bạn mở lại.` : base;
  }
  return linked ? "Xóa phiên này trong LAN Agents? Phiên trong client vẫn giữ để bạn mở lại." : "Xóa phiên hội thoại này trên máy này?";
}

function statusText(peer: PeerView): string {
  if (peer.status === "connected") return "đã nối";
  if (peer.status === "pending-in") return "chờ chấp nhận";
  if (peer.status === "pending-out") return "đang chờ";
  if (peer.status === "connecting") return "đang nối";
  if (peer.discovered) return "đang online";
  return "ngoại tuyến";
}

function cssEscape(value: string): string {
  return typeof CSS !== "undefined" && CSS.escape ? CSS.escape(value) : value.replace(/"/g, "");
}

function shortId(id: string): string {
  return id.slice(0, 8);
}

function nearBottom(element: HTMLElement): boolean {
  return element.scrollHeight - element.scrollTop - element.clientHeight < 90;
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : "Có lỗi";
}

function buildAccessDialog(host: HTMLElement): void {
  const pop = document.createElement("div");
  pop.id = "access-pop";
  pop.className = "access-pop";
  pop.hidden = true;
  const card = document.createElement("div");
  card.className = "access-card";
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-labelledby", "access-title");
  const header = document.createElement("header");
  const title = document.createElement("strong");
  title.id = "access-title";
  title.textContent = "Khả năng truy cập của agent khác";
  const close = document.createElement("button");
  close.id = "access-close";
  close.type = "button";
  close.className = "icon-btn";
  close.dataset.tip = "Đóng";
  close.setAttribute("aria-label", "Đóng");
  close.innerHTML = icon("x");
  header.append(title, close);
  const hint = document.createElement("p");
  hint.className = "hint access-hint";
  hint.textContent = "Agent máy khác chỉ làm được các mục đang bật. Mục tắt sẽ bị từ chối.";
  const list = document.createElement("div");
  list.className = "access-list";
  for (const level of ACCESS_LEVELS) {
    const heading = document.createElement("h3");
    heading.className = "access-level";
    heading.textContent = level.title;
    list.append(heading);
    for (const role of ACCESS_ROLES.filter((item) => item.level === level.level)) {
      const row = document.createElement("label");
      row.className = "access-row";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.dataset.access = role.id;
      const name = document.createElement("span");
      name.textContent = role.title;
      const info = document.createElement("button");
      info.type = "button";
      info.className = "icon-btn access-info";
      info.dataset.tip = role.detail;
      info.dataset.wide = "1";
      info.setAttribute("aria-label", `Chi tiết ${role.title}`);
      info.innerHTML = icon("info");
      info.addEventListener("pointerdown", (event) => event.stopPropagation());
      info.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
      });
      row.append(input, name, info);
      list.append(row);
    }
  }
  const row = document.createElement("div");
  row.className = "save-row access-save";
  const save = document.createElement("button");
  save.id = "access-save";
  save.type = "button";
  save.className = "icon-btn primary";
  save.dataset.tip = "Lưu khả năng truy cập";
  save.setAttribute("aria-label", "Lưu khả năng truy cập");
  save.innerHTML = icon("check");
  row.append(save);
  card.append(header, hint, list, row);
  pop.append(card);
  host.append(pop);
}

function icon(name: string): string {
  return `<svg class="icon" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
}

function iconButton(id: string, name: string, tip: string, nav = "", extra = "", type = "button", className = "icon-btn"): string {
  const idAttr = id ? ` id="${id}"` : "";
  const navAttr = nav ? ` data-nav="${nav}"` : "";
  return `<button${idAttr} type="${type}" class="${className}" data-tip="${tip}" aria-label="${tip}"${navAttr}>${icon(name)}${extra}</button>`;
}

function setIcon(button: HTMLElement, name: string, tip: string): void {
  button.querySelector("use")?.setAttribute("href", `#i-${name}`);
  button.dataset.tip = tip;
  button.setAttribute("aria-label", tip);
}

function bindTips(host: HTMLElement): void {
  const tip = must<HTMLDivElement>("#tip");
  const place = (el: HTMLElement) => {
    const text = el.dataset.tip;
    if (!text) return;
    tip.textContent = text;
    tip.classList.toggle("wide", el.dataset.wide === "1");
    tip.hidden = false;
    const rect = el.getBoundingClientRect();
    const box = tip.getBoundingClientRect();
    const pad = 8;
    let left = rect.left + rect.width / 2 - box.width / 2;
    let top = rect.bottom + 6;
    if (rect.left < 90) {
      left = rect.right + 8;
      top = rect.top + rect.height / 2 - box.height / 2;
    } else if (top + box.height > window.innerHeight - pad) {
      top = rect.top - box.height - 6;
    }
    tip.style.left = `${Math.max(pad, Math.min(left, window.innerWidth - box.width - pad))}px`;
    tip.style.top = `${Math.max(pad, top)}px`;
  };
  host.addEventListener("mouseover", (event) => {
    const el = (event.target as HTMLElement).closest<HTMLElement>("[data-tip]");
    if (el) place(el);
  });
  host.addEventListener("mouseout", (event) => {
    const el = (event.target as HTMLElement).closest<HTMLElement>("[data-tip]");
    if (!el) return;
    const next = event.relatedTarget;
    if (next instanceof Node && el.contains(next)) return;
    tip.hidden = true;
  });
  host.addEventListener("pointerdown", () => {
    tip.hidden = true;
  });
  window.addEventListener("scroll", () => {
    tip.hidden = true;
  }, true);
}

function iconSprite(): string {
  const stroke = `fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"`;
  const item = (id: string, body: string) => `<symbol id="i-${id}" viewBox="0 0 24 24"><g ${stroke}>${body}</g></symbol>`;
  return `<svg class="sprite" aria-hidden="true">${[
    item("sidebar", `<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M9 4v16"/>`),
    item("people", `<circle cx="9" cy="8" r="2.2"/><path d="M4.8 18c.5-2.3 2.2-3.5 4.2-3.5s3.7 1.2 4.2 3.5"/><circle cx="16.2" cy="9" r="1.7"/><path d="M14.2 14.8c1.1-.4 2.2-.5 3.2-.2 1.3.4 2.2 1.4 2.6 2.9"/>`),
    item("bubble", `<path d="M5 16.2V7.8A2.3 2.3 0 0 1 7.3 5.5h9.4A2.3 2.3 0 0 1 19 7.8v5.6a2.3 2.3 0 0 1-2.3 2.3H9.2L5 18.5z"/>`),
    item("folder", `<path d="M3.5 8.2V7A1.5 1.5 0 0 1 5 5.5h3.8l1.6 1.6H19A1.5 1.5 0 0 1 20.5 8.6v8A1.5 1.5 0 0 1 19 18.1H5A1.5 1.5 0 0 1 3.5 16.6z"/>`),
    item("gear", `<path d="M4 8h11M15 8a2 2 0 1 0 4 0 2 2 0 0 0-4 0zM20 16H9M9 16a2 2 0 1 0-4 0 2 2 0 0 0 4 0z"/>`),
    item("sliders", `<path d="M4 8h16M4 16h16"/><circle cx="9" cy="8" r="2.1"/><circle cx="15" cy="16" r="2.1"/>`),
    item("list", `<path d="M9 7h10M9 12h10M9 17h10"/><circle cx="5" cy="7" r="0.8"/><circle cx="5" cy="12" r="0.8"/><circle cx="5" cy="17" r="0.8"/>`),
    item("plus", `<path d="M12 5v14M5 12h14"/>`),
    item("search", `<circle cx="11" cy="11" r="5.5"/><path d="M15.5 15.5L20 20"/>`),
    item("link", `<path d="M9 16H7.5a4 4 0 0 1 0-8H9"/><path d="M15 8h1.5a4 4 0 0 1 0 8H15"/><path d="M8 12h8"/>`),
    item("unlink", `<path d="M9 16H7.5a4 4 0 0 1 0-8H9"/><path d="M15 8h1.5a4 4 0 0 1 0 8H15"/><path d="M8 12h3M13 12h3"/><path d="M5 5l14 14"/>`),
    item("check", `<path d="M5 12.5l4.2 4.2L19 7"/>`),
    item("x", `<path d="M7 7l10 10M17 7L7 17"/>`),
    item("paperclip", `<path d="M8.2 12.6V7.4a2.4 2.4 0 0 1 4.8 0v8.6a3.6 3.6 0 0 1-7.2 0V8.6"/>`),
    item("file", `<path d="M7 3.8h6.2L19 9.2v11H7z"/><path d="M13.2 3.8V9.2H19"/>`),
    item("eye", `<path d="M2.8 12S6.2 6.8 12 6.8 21.2 12 21.2 12 17.8 17.2 12 17.2 2.8 12 2.8 12z"/><circle cx="12" cy="12" r="2.2"/>`),
    item("send", `<path d="M12 19V6M7 11l5-5 5 5"/>`),
    item("dialogue", `<path d="M3.8 14.2V8A1.8 1.8 0 0 1 5.6 6.2h7A1.8 1.8 0 0 1 14.4 8v4a1.8 1.8 0 0 1-1.8 1.8H7.2z"/><path d="M10.2 16.2v.6A1.7 1.7 0 0 0 11.9 18.5h5.2l2.6 2v-6.2"/>`),
    item("stop", `<rect x="7" y="7" width="10" height="10" rx="1.6"/>`),
    item("pencil", `<path d="M13.2 6.4l4.4 4.4L8 20.4H3.6V16z"/><path d="M11.6 8l4.4 4.4"/>`),
    item("refresh", `<path d="M19 12a7 7 0 1 1-2.1-4.9"/><path d="M19 4.6V9h-4.4"/>`),
    item("copy", `<rect x="8" y="8" width="10" height="11.5" rx="1.5"/><path d="M6 16H5.5A1.5 1.5 0 0 1 4 14.5v-9A1.5 1.5 0 0 1 5.5 4H14"/>`),
    item("layers", `<path d="M12 4.5l8 3.5-8 3.5-8-3.5z"/><path d="M4 12l8 3.5L20 12"/><path d="M4 16l8 3.5L20 16"/>`),
    item("fresh", `<path d="M5 6.5h14v4H5z"/><path d="M5 14.5h14v4H5z"/><path d="M12 10.5v3"/>`),
    item("hash", `<path d="M9 4.5L7.5 19.5M16.5 4.5L15 19.5M5 9h14M4.5 15h14"/>`),
    item("terminal", `<path d="M5 8l4 4-4 4M12 16h7"/>`),
    item("expand", `<path d="M9 4H4v5M15 4h5v5M20 15v5h-5M4 15v5h5"/>`),
    item("trash", `<path d="M5 7.5h14"/><path d="M9.2 7.4V5.6h5.6v1.8"/><path d="M7.4 7.5l.6 11.2h8l.6-11.2"/>`),
    item("info", `<circle cx="12" cy="12" r="8"/><path d="M12 11.2v5"/><path d="M12 8h.01"/>`),
    item("more", `<circle cx="6" cy="12" r="1.15" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.15" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.15" fill="currentColor" stroke="none"/>`),
    item("reply", `<path fill="currentColor" stroke="none" d="M5.6 16.8h3.4L11.2 11V6.6H5.6V11h3.3zm8.2 0h3.4L19.4 11V6.6h-5.6V11h3.3z"/>`),
    item("smile", `<circle cx="12" cy="12" r="8"/><path d="M8.8 14.2c.8 1 1.9 1.6 3.2 1.6s2.4-.6 3.2-1.6"/><circle cx="9.3" cy="10" r=".9" fill="currentColor" stroke="none"/><circle cx="14.7" cy="10" r=".9" fill="currentColor" stroke="none"/>`),
    item("history", `<path d="M4.6 12a7.4 7.4 0 1 0 2.2-5.2"/><path d="M4.4 4.6v3.6H8"/><path d="M12 8.2V12l2.6 1.6"/>`),
    item("todo", `<rect x="5" y="4.5" width="14" height="15" rx="2"/><path d="M8 9h8M8 12.5h8M8 16h5"/><path d="M8.2 9.1l1.2 1.2 2.2-2.4"/>`),
  ].join("")}</svg>`;
}

function must<T extends HTMLElement>(selector: string): T {
  const node = document.querySelector<T>(selector);
  if (!node) throw new Error(`Thiếu ${selector}`);
  return node;
}
