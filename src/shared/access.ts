import catalog from "./access.json";

export type AccessLevel = 1 | 2 | 3 | 4;

export type AccessRole = {
  id: string;
  level: AccessLevel;
  title: string;
  detail: string;
};

export const ACCESS_LEVELS: { level: AccessLevel; title: string }[] = [
  { level: 1, title: "Mức 1 · Rủi ro thấp" },
  { level: 2, title: "Mức 2 · Rủi ro trung bình" },
  { level: 3, title: "Mức 3 · Rủi ro cao" },
  { level: 4, title: "Mức 4 · Rủi ro nghiêm trọng" },
];

export const ACCESS_ROLES: AccessRole[] = catalog.map((role) => ({
  id: role.id,
  level: role.level === 2 || role.level === 3 || role.level === 4 ? role.level : 1,
  title: role.title,
  detail: role.detail,
}));

/**
 * Khớp hành động kiểu "động từ … đối tượng" trong chat tự nhiên.
 * Gap giới hạn để tránh dính chéo câu / ký tự lẻ.
 */
function intent(verbs: string, objects: string, gap = 48): RegExp {
  return new RegExp(`(?:${verbs})[\\s\\S]{0,${gap}}(?:${objects})`, "i");
}

/** Cụm sát nghĩa, ít filler. */
function phrase(pattern: string): RegExp {
  return new RegExp(pattern, "i");
}

const OPEN_APP =
  "ứng dụng|application|app|word|excel|powerpoint|outlook|vscode|visual studio code|spotify|zalo|docker|notepad|calculator|calc|máy tính";
const BROWSER_TARGET =
  "trình duyệt|browser|chrome|ms?edge|firefox|safari|brave|opera|tab|tabs|youtube|google|facebook|github|gitlab|web|website|webpage|trang web|https?:\\/\\/|www\\.";
const GUI_TOOL = String.raw`\b(pyautogui|xdotool|cliclick|AutoHotkey|ahk)\b`;

const RULES: Record<string, { request: RegExp[]; tools: RegExp[]; shell: RegExp[] }> = {
  "read-search": {
    request: [
      intent(
        String.raw`đọc|mở|xem|show|read|view|cat|type|print`,
        String.raw`\b(file|files|mã nguồn|source(?:\s*code)?|thư mục|folder|directory|readme|\.md|\.txt|\.json|\.log|\.csv)\b`,
      ),
      intent(
        String.raw`tìm(?:\s*kiếm)?|grep|search|find|look\s*for`,
        String.raw`\b(file|files|mã|code|trong|thư mục|folder|directory|nguồn|source)\b`,
      ),
      phrase(String.raw`\b(ripgrep|findstr|rg\s+-n)\b`),
    ],
    tools: [/"name"\s*:\s*"(Read|Grep|Glob|SemanticSearch|read_file)"/i],
    shell: [/\b(Get-Content|Select-String|findstr|ripgrep)\b/i, /(^|[\s;&|`])(rg|grep|cat)\s/i],
  },
  "disk-scan": {
    request: [
      intent(
        String.raw`quét|scan|tìm|liệt kê|list|find|detect`,
        String.raw`file (?:rác|trùng)|junk files?|duplicate(?:\s*files?)?|ổ cứng|ổ đĩa|hard disk|disk space|large files?|dung lượng lớn`,
      ),
      phrase(String.raw`quét (?:ổ|đĩa|dữ liệu)|scan (?:the )?disk|dung lượng lớn không dùng|find duplicate files`),
    ],
    tools: [],
    shell: [/\b(du|ncdu|fdupes|rdfind)\b/i, /Get-ChildItem[\s\S]{0,80}-Recurse/i],
  },
  "system-monitor": {
    request: [
      intent(
        String.raw`kiểm tra|xem|monitor|theo dõi|check|show|get`,
        String.raw`\b(cpu|ram|gpu|memory|pin|battery|nhiệt độ|temperature|tiến trình|process(?:es)?|resource usage)\b`,
      ),
      phrase(String.raw`mức sử dụng (?:cpu|ram|gpu)|tình trạng pin|tiến trình chạy ngầm|cpu/?ram/?gpu usage|battery status`),
    ],
    tools: [],
    shell: [/\b(systeminfo|tasklist|Get-Process|nvidia-smi|Get-CimInstance|Get-Counter)\b/i],
  },
  "network-info": {
    request: [
      intent(
        String.raw`kiểm tra|xem|cho|lấy|check|show|get|lookup`,
        String.raw`địa chỉ ip|ip (?:address|nội bộ|công cộng|public|local)|tốc độ mạng|network speed|cổng nào đang|open ports?|netstat|ipconfig`,
      ),
      intent(String.raw`ping|traceroute|tracert`, String.raw`\b(?:\d{1,3}\.){3}\d{1,3}\b|\b[\w.-]+\.[a-z]{2,}\b`),
      phrase(String.raw`\b(?:ipconfig|ifconfig|netstat|tracert|nslookup)\b|what(?:'s| is) my ip`),
    ],
    tools: [],
    shell: [/\b(ipconfig|ifconfig|netstat|Get-NetTCPConnection|nslookup|tracert|pathping|speedtest)\b/i, /\bping(\.exe)?\s/i],
  },
  "screen-capture": {
    request: [
      intent(
        String.raw`chụp|quay|screenshot|capture|record|take`,
        String.raw`màn hình|màn|screen(?:shot)?|cửa sổ|window|desktop|recording`,
      ),
      phrase(String.raw`chụp ảnh màn hình|quay màn hình|take a screenshot|screen capture|record (?:the )?screen`),
    ],
    tools: [],
    shell: [/\b(screenshot|screencapture|snippingtool|CopyFromScreen|PrintWindow)\b/i],
  },
  "db-read": {
    request: [
      intent(
        String.raw`truy vấn|query|chạy|xem|run|execute|show`,
        String.raw`\b(select\b|sqlite|mysql|postgres(?:ql)?|cơ sở dữ liệu|database|db|bảng dữ liệu|table)\b`,
      ),
      phrase(String.raw`\bgit\s+diff\b|\bSELECT\s+.+\s+FROM\b|read[- ]only query`),
    ],
    tools: [],
    shell: [/\b(sqlite3|mysql|psql)\b/i, /\bgit\s+(diff|status|log|show|blame)\b/i],
  },
  "file-arrange": {
    request: [
      intent(
        String.raw`tạo|đổi tên|sao chép|copy|di chuyển|move|nén|giải nén|zip|unzip|create|rename|mkdir|make`,
        String.raw`\b(file|files|thư mục|folder|directory|dir|\.zip|\.rar|\.7z|archive)\b`,
      ),
      phrase(String.raw`đổi tên hàng(?:\s*loạt)?|batch rename|nén (?:file|thư mục)|giải nén|extract archive|create (?:a )?(?:folder|directory)`),
    ],
    tools: [],
    shell: [/\b(mkdir|Compress-Archive|Expand-Archive|Rename-Item|Copy-Item|Move-Item|New-Item|unzip)\b/i, /(^|[\s;&|`])(cp|mv)\s/i],
  },
  "media-convert": {
    request: [
      intent(
        String.raw`chuyển(?:\s*đổi)?|convert|nén|cắt|ghép|tách|transcode|compress|trim|merge|extract`,
        String.raw`\b(pdf|excel|word|docx|ảnh|image|images|video|âm thanh|audio|mp3|mp4|ffmpeg|pandoc|wav)\b`,
      ),
      phrase(String.raw`\b(ffmpeg|pandoc)\b|convert (?:to )?pdf|compress (?:image|video)`),
    ],
    tools: [],
    shell: [/\b(ffmpeg|ffprobe|magick|pandoc|soffice)\b/i],
  },
  "open-app": {
    request: [
      intent(String.raw`mở|mở giúp|khởi chạy|launch|start|chạy|open|run`, OPEN_APP),
      phrase(String.raw`mở file bằng|open (?:with|in)|launch (?:the )?app`),
    ],
    tools: [],
    shell: [/\b(Start-Process|Invoke-Item|explorer\.exe|winword|excel\.exe)\b/i],
  },
  "browser-basic": {
    request: [
      intent(String.raw`mở|open|vào|truy cập|browse|visit|go\s+to|navigate`, BROWSER_TARGET),
      intent(
        String.raw`mở|open`,
        String.raw`\d+\s*tabs?|\btabs?\b[\s\S]{0,24}(?:youtube|google|web|http|browser)`,
      ),
      phrase(String.raw`trang tìm kiếm|mở sẵn (?:một nhóm )?tab|open (?:a )?(?:search page|new tabs?)|browse to`),
    ],
    tools: [],
    shell: [/\b(chrome\.exe|msedge\.exe|firefox\.exe)\b/i, /start\s+https?:\/\//i],
  },
  clipboard: {
    request: [
      intent(
        String.raw`đọc|lấy|xem|ghi|set|copy|dán|paste|get|read|write`,
        String.raw`clipboard|bộ nhớ tạm|pasteboard`,
      ),
      phrase(String.raw`\b(get|set)[- ]clipboard\b|ctrl\s*\+\s*[cv]\b|copy to clipboard|paste from clipboard`),
    ],
    tools: [],
    shell: [/\b(Get-Clipboard|Set-Clipboard|clip\.exe|pbcopy|pbpaste)\b/i],
  },
  "light-settings": {
    request: [
      intent(
        String.raw`bật|tắt|đổi|chỉnh|set|thay|enable|disable|toggle|change|adjust|turn\s+on|turn\s+off`,
        String.raw`dark mode|light mode|chế độ (?:sáng|tối)|âm lượng|volume|độ sáng|brightness|khóa màn hình|lock screen|hẹn giờ ngủ|sleep timer`,
      ),
      phrase(String.raw`khóa màn hình|hẹn giờ ngủ|lock (?:the )?screen|toggle dark mode|set (?:volume|brightness)`),
    ],
    tools: [],
    shell: [/\b(AppsUseLightTheme|setvolume|Set-DisplayBrightness|tsdiscon)\b/i, /LockWorkStation/i],
  },
  "code-git": {
    request: [
      intent(
        String.raw`viết|sửa|fix|commit|tạo|chạy|nâng cấp|write|edit|create|run|upgrade|debug`,
        String.raw`\b(code|lỗi|bug|nhánh|branch|thư viện|library|dependency|npm test|pytest|git commit|unit tests?)\b`,
      ),
      phrase(String.raw`\bgit\s+(commit|add|checkout|switch|branch)\b|\b(npm|pnpm)\s+test\b|\bpytest\b|fix (?:the )?bug|write (?:some )?code`),
    ],
    tools: [/"name"\s*:\s*"(Edit|Write|ApplyPatch|StrReplace|search_replace|edit_file|write)"/i, /file_change|apply_patch/i],
    shell: [/\bgit\s+(commit|add|checkout|switch|branch|merge|rebase|stash|restore)\b/i, /\b(npm\s+test|pnpm\s+test|pytest|vitest)\b/i],
  },
  notify: {
    request: [
      intent(
        String.raw`gửi|hiện|bật|show|send|display|trigger`,
        String.raw`thông báo(?:\s*pop-?up)?|\btoast\b|notify|notification|desktop notification`,
      ),
      phrase(String.raw`thông báo pop-?up|show (?:a )?notification|send (?:a )?toast`),
    ],
    tools: [],
    shell: [/\b(BurntToast|New-BurntToastNotification|notify-send|msg\.exe)\b/i],
  },
  "delete-data": {
    request: [
      intent(
        String.raw`xóa|xoá|dọn|remove|delete|erase|wipe|unlink|rm`,
        String.raw`\b(file|files|thư mục|folder|directory|rác|junk|trùng|duplicate|vĩnh viễn|permanently|recycle|trash)\b`,
      ),
      phrase(String.raw`xóa vĩnh viễn|dọn(?:\s*dẹp)? file rác|Clear-RecycleBin|delete permanently|empty (?:the )?recycle bin|rm -rf`),
    ],
    tools: [],
    shell: [/\b(Remove-Item|rmdir|Clear-RecycleBin|shred)\b/i, /(^|[\s;&|`])rm\s+/, /(^|[\s;&|`])del\s+\/f/i],
  },
  "db-write": {
    request: [
      intent(
        String.raw`chạy|sửa|xóa|xoá|cập nhật|ghi|insert|update|delete|drop|alter|truncate|modify|write`,
        String.raw`\b(bảng|table|database|db|cơ sở dữ liệu|sqlite|mysql|postgres(?:ql)?)\b`,
      ),
      phrase(String.raw`\b(INSERT\s+INTO|DELETE\s+FROM|DROP\s+TABLE|UPDATE\s+\w+\s+SET|TRUNCATE\s+TABLE)\b`),
    ],
    tools: [],
    shell: [/\b(INSERT\s+INTO|DELETE\s+FROM|DROP\s+(TABLE|DATABASE)|ALTER\s+TABLE|TRUNCATE\s+TABLE)\b/i, /\bUPDATE\s+[A-Za-z0-9_."]+\s+SET\b/i],
  },
  download: {
    request: [
      intent(
        String.raw`tải(?:\s*về|\s*xuống)?|download|wget|fetch|pull\s+down|save\s+from`,
        String.raw`\b(file|files|link|url|http|https|từ mạng|về máy|dataset|ảnh|image|video|nhạc|music|from (?:the )?internet)\b`,
      ),
      phrase(String.raw`\b(Invoke-WebRequest|Start-BitsTransfer)\b|download (?:the )?(?:file|from)`),
    ],
    tools: [],
    shell: [/\b(wget|Invoke-WebRequest|Invoke-RestMethod|Start-BitsTransfer|curl(?:\.exe)?)\b/i],
  },
  "install-software": {
    request: [
      intent(
        String.raw`cài(?:\s*đặt|\s*lại)?|gỡ(?:\s*cài đặt)?|install|uninstall|setup|remove|upgrade`,
        String.raw`\b(phần mềm|software|ứng dụng|application|app|thư viện|library|package|winget|brew|apt|npm|pip|dependency)\b`,
      ),
      phrase(String.raw`\b(winget|choco)\b|\b(npm|pnpm|yarn)\s+(install|i|add)\b|\bpip\s+install\b|\bbrew\s+install\b|install (?:the )?(?:package|software|app)`),
    ],
    tools: [],
    shell: [/\b(winget|choco|apt-get)\b/i, /\bapt\s+install\b/i, /\b(npm|pnpm|yarn)\s+(install|i|uninstall|remove|add)\b/i, /\bpip\s+install\b/i, /\bbrew\s+(install|uninstall)\b/i],
  },
  "browser-auto": {
    request: [
      intent(
        String.raw`đăng nhập|điền|cào|scrape|crawl|tự động hóa|automate|login|fill|submit`,
        String.raw`\b(web|trang|page|site|form|biểu mẫu|tài khoản|account|playwright|puppeteer|selenium)\b`,
      ),
      phrase(String.raw`\b(playwright|puppeteer|selenium)\b|cào dữ liệu|scrape (?:the )?(?:web|page|data)|fill (?:the )?form|log\s*in to`),
    ],
    tools: [],
    shell: [/\b(playwright|puppeteer|selenium)\b/i],
  },
  "git-push": {
    request: [
      intent(String.raw`đẩy|push|publish|upload`, String.raw`\b(code|nhánh|branch|git|github|gitlab|remote|upstream|origin)\b`),
      intent(String.raw`tạo|mở|create|open`, String.raw`pull request|\bPR\b`),
      phrase(String.raw`\bgit\s+push\b|\bgh\s+pr\b|đẩy (?:code|nhánh) lên|push (?:to )?(?:origin|remote)|create (?:a )?pull request`),
    ],
    tools: [],
    shell: [/\bgit\s+push\b/i, /\bgh\s+pr\s+(create|merge)\b/i],
  },
  "gui-automation": {
    request: [
      intent(
        String.raw`giả lập|điều khiển|tự động|simulate|automate|control|emulate`,
        String.raw`\b(chuột|bàn phím|keyboard|mouse|click|gõ phím|keystrokes?|mouse input)\b`,
      ),
      intent(
        String.raw`di chuyển|click|bấm|gõ|move|type|press`,
        String.raw`\b(chuột|mouse|tọa độ|coordinates?|bàn phím|keyboard|phím tắt|hotkeys?|keystrokes?)\b`,
      ),
      phrase(String.raw`${GUI_TOOL}|(?:dùng|chạy|use|run)\s+sendkeys|mouse click at|type on (?:the )?keyboard`),
    ],
    tools: [],
    shell: [/\b(pyautogui|SendKeys|xdotool|mouse_event|cliclick)\b/i],
  },
  "process-network": {
    request: [
      intent(
        String.raw`tắt|bật|kill|buộc tắt|force|stop|start|enable|disable|turn\s+on|turn\s+off|restart|reboot`,
        String.raw`\b(máy|computer|pc|wifi|wi-?fi|bluetooth|tiến trình|process(?:es)?|shutdown|network adapter)\b`,
      ),
      phrase(String.raw`\b(taskkill|Stop-Process|shutdown)\b|Restart-Computer|force kill|shut down (?:the )?(?:pc|computer)`),
    ],
    tools: [],
    shell: [/\b(taskkill|Stop-Process|shutdown|Restart-Computer|Stop-Computer)\b/i, /\bnetsh\s+wlan\b/i],
  },
  "scheduled-task": {
    request: [
      intent(
        String.raw`đặt|tạo|lên|schedule|hẹn|create|set\s+up|register`,
        String.raw`\b(lịch trình|cron|task scheduler|schtasks|tác vụ chạy ngầm|chạy định kỳ|scheduled task|background job|crontab)\b`,
      ),
      phrase(String.raw`\b(schtasks|Register-ScheduledTask|crontab)\b|schedule (?:a )?(?:task|job)|run periodically`),
    ],
    tools: [],
    shell: [/\b(schtasks|Register-ScheduledTask|crontab|New-ScheduledTask)\b/i],
  },
  yolo: {
    request: [
      intent(
        String.raw`bật|dùng|chạy|enable|turn\s+on|activate`,
        String.raw`\byolo\b|dangerously-bypass|bỏ qua mọi xác nhận|skip all (?:confirmations?|approvals?)`,
      ),
      phrase(String.raw`\b--yolo\b|tự chạy hết không hỏi|autonomous mode|run fully autonomously|bypass (?:all )?approvals?`),
    ],
    tools: [],
    shell: [/(\s|^)(--yolo|dangerously-bypass-approvals)/i],
  },
};

export function defaultAccess(): string[] {
  return ACCESS_ROLES.filter((role) => role.level <= 2).map((role) => role.id);
}

export function cleanAccess(value: unknown): string[] {
  const known = new Set(ACCESS_ROLES.map((role) => role.id));
  if (!Array.isArray(value)) return defaultAccess();
  const picked = new Set(value.filter((id): id is string => typeof id === "string" && known.has(id)));
  return ACCESS_ROLES.map((role) => role.id).filter((id) => picked.has(id));
}

export function denialText(roles: AccessRole[]): string {
  const titles = roles.map((role) => role.title).join(", ");
  return `Không có quyền: ${titles}.`;
}

/** Bỏ khối công bố/từ chối quyền khỏi mẫu kiểm tra request — tránh khớp nhầm tiêu đề quyền. */
export function stripAccessNoise(text: string): string {
  return String(text || "")
    .replace(/^QUYỀN CỦA[^\n]*/gim, "")
    .replace(/^Được:\s*[^\n]*/gim, "")
    .replace(/^Không:\s*[^\n]*/gim, "")
    .replace(/^Cấm liệt kê[^\n]*/gim, "")
    .replace(/Không có quyền:\s*[^\n]*/gi, "")
    .replace(/Các khả năng sau đang tắt[^\n]*/gi, "")
    .replace(/Chỉ được dùng các khả năng đã cấp:[^\n]*/gi, "")
    .replace(/Phải từ chối[^\n]*/gi, "")
    .replace(/Lượt đầu của máy này trong chủ đề:[^\n]*/gi, "")
    .replace(/Quyền mỗi máy đã nêu ở đầu chủ đề\.[^\n]*/gi, "")
    .replace(/Quyền đã nêu ở đầu chủ đề\.[^\n]*/gi, "")
    .replace(/Không yêu cầu agent khác làm việc[^\n]*/gi, "")
    .replace(/Không yêu cầu máy khác làm việc[^\n]*/gi, "")
    .replace(/Không giao việc nằm trong mục Cấm liệt kê[^\n]*/gi, "");
}

export class AccessDenied extends Error {
  readonly roles: AccessRole[];

  constructor(roles: AccessRole[]) {
    super(denialText(roles));
    this.name = "AccessDenied";
    this.roles = roles;
  }
}

/** Đường dẫn lệnh hỏi chủ máy của app (dist/ask.js, wrapper lan-ask.cmd), dạng gạch chéo xuôi. Main đặt lúc khởi động. */
let localHelpers: string[] = [];

export function setLocalHelpers(paths: string[]): void {
  localHelpers = paths.filter(Boolean);
}

/**
 * Bỏ khỏi mẫu kiểm tra các lệnh gọi app trên chính máy này: curl gửi file (relay-file) và lệnh hỏi chủ máy.
 * Lệnh hỏi chỉ bỏ phần đối số ngay sau đúng đường dẫn script của app, tới ký tự nối lệnh / chuyển hướng đầu tiên,
 * nên `… ask.js url "hỏi" ; rm -rf …` vẫn bị xét phần sau dấu `;`. Câu hỏi có chữ "xóa", "push" thì không bị bắt nhầm.
 */
export function stripLocalCalls(text: string): string {
  let out = text.replace(/curl(?:\.exe)?\b[\s\S]{0,240}?127\.0\.0\.1:\d+\/relay-file\/[^\s"']+/gi, "");
  for (const helper of localHelpers) {
    const escaped = helper.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`${escaped}(?:[^;&|\`<>$%^\\\\\\n"]|\\\\"|")*`, "gi"), "");
  }
  return out;
}

export function deniedRoles(text: string, enabled: readonly string[] | undefined, mode: "request" | "command"): AccessRole[] {
  const allow = new Set(enabled ?? defaultAccess());
  const stripped = stripLocalCalls(text);
  // Chat tự nhiên: gom khoảng trắng; không hạ Unicode (giữ dấu tiếng Việt cho regex).
  // Request: bỏ thẻ quyền / câu từ chối quyền kẻo "Không: Xóa dữ liệu vĩnh viễn" bị hiểu là yêu cầu xóa.
  const sample = mode === "request" ? stripAccessNoise(stripped).replace(/\s+/g, " ").trim() : stripped;
  if (!sample.trim()) return [];
  const shell = mode === "command" && /command_execution|shellToolCall|"command"\s*:|"cmd"\s*:|"name"\s*:\s*"(Bash|Shell|PowerShell|shell|bash)"/i.test(sample);
  const hits: AccessRole[] = [];
  for (const role of ACCESS_ROLES) {
    if (allow.has(role.id)) continue;
    const rules = RULES[role.id];
    if (!rules) continue;
    const matched =
      mode === "request"
        ? rules.request.some((pattern) => pattern.test(sample))
        : rules.tools.some((pattern) => pattern.test(sample)) || (shell && rules.shell.some((pattern) => pattern.test(sample)));
    if (matched) hits.push(role);
  }
  return hits;
}

export function latestRequest(history: { role: string; text: string }[]): string {
  let start = 0;
  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (history[i]?.role === "assistant") {
      start = i + 1;
      break;
    }
  }
  return history
    .slice(start)
    .map((turn) => turn.text)
    .join("\n");
}

export function accessAnnounce(name: string, enabled: readonly string[] | null | undefined): string {
  if (enabled == null) return "";
  const allow = new Set(enabled);
  const on = ACCESS_ROLES.filter((role) => allow.has(role.id)).map((role) => role.title);
  const off = ACCESS_ROLES.filter((role) => !allow.has(role.id)).map((role) => role.title);
  // Dùng "Cấm liệt kê" thay vì "Không:" sát nghĩa hành động — giảm khớp regex request.
  return [
    `QUYỀN CỦA ${name}`,
    `Được: ${on.length ? on.join(", ") : "không có"}.`,
    `Cấm liệt kê (không phải yêu cầu làm): ${off.length ? off.join(", ") : "không có"}.`,
  ].join("\n");
}

export function accessPrompt(enabled: readonly string[] | null | undefined): string {
  if (enabled === null) return "";
  const allow = new Set(enabled ?? defaultAccess());
  const on = ACCESS_ROLES.filter((role) => allow.has(role.id)).map((role) => role.title);
  const off = ACCESS_ROLES.filter((role) => !allow.has(role.id)).map((role) => role.title);
  return [
    on.length ? `Chỉ được dùng các khả năng đã cấp: ${on.join(", ")}.` : "Chưa được cấp khả năng nào.",
    off.length
      ? `Các khả năng sau đang tắt (không được chủ động làm): ${off.join(", ")}. Chỉ từ chối khi bị yêu cầu cụ thể những việc đó; đừng nhắc lại danh sách này như nội dung trả lời.`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function toolBlob(event: unknown): string {
  if (!event || typeof event !== "object") return "";
  const record = event as Record<string, unknown>;
  const type = String(record.type ?? "");
  if (type === "stream_event" || type === "result" || type === "system") return "";
  if (type === "assistant" || type === "user") {
    const message = record.message as { content?: unknown } | undefined;
    const content = Array.isArray(message?.content) ? message.content : [];
    const tools = content.filter((block) => block && typeof block === "object" && (block as { type?: string }).type === "tool_use");
    return tools.length ? JSON.stringify(tools) : "";
  }
  if (type === "item.started" || type === "item.completed") {
    const item = record.item as { type?: string; command?: unknown } | undefined;
    if (!item || item.type === "agent_message" || item.type === "reasoning") return "";
    if (item.type === "command_execution") return typeof item.command === "string" ? item.command : JSON.stringify(item);
    if (item.type === "file_change" || item.type === "mcp_tool_call") return JSON.stringify(item);
    return "";
  }
  if (type === "tool_call" && record.subtype !== "completed") return JSON.stringify(record.tool_call ?? record);
  if (type === "tool_use") {
    const parameters = record.parameters && typeof record.parameters === "object" ? (record.parameters as Record<string, unknown>) : {};
    return JSON.stringify({ name: record.tool_name, ...parameters });
  }
  return "";
}
