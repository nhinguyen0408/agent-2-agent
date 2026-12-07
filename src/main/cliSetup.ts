import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { CliId, CliJob, CliToolState } from "../shared/types";
import { killChild, launch } from "./agents";

// Cài và đăng nhập CLI agent chạy nền: PowerShell ẩn cho bước cài, lệnh login
// của chính CLI (ẩn cửa sổ) cho bước đăng nhập. CLI tự mở trình duyệt hệ thống.

const INSTALL_TIMEOUT_MS = 20 * 60_000;
const LOGIN_TIMEOUT_MS = 10 * 60_000;
const DONE_KEEP_MS = 8000;

type Running = {
  job: CliJob;
  child: ChildProcess | null;
  floor: number;
  ceiling: number;
  tail: string[];
  ticker: NodeJS.Timeout;
  timeout: NodeJS.Timeout;
  poll: NodeJS.Timeout | null;
  cancelled: boolean;
};

type Hooks = {
  detect: (id: CliId) => CliToolState;
  changed: () => void;
  settled: () => void;
  log: (line: string) => void;
};

const LABEL: Record<CliId, string> = { claude: "Claude CLI", cursor: "Cursor CLI", codex: "Codex CLI", gemini: "Gemini CLI" };

const STEP: Record<string, string> = {
  start: "Đang chuẩn bị",
  node: "Chưa có Node.js — đang cài Node.js LTS bằng winget",
  download: "Đang tải bộ cài chính thức",
  install: "Đang chạy bộ cài",
  npm: "Đang cài gói npm",
  npmfallback: "Bộ cài chính thức lỗi — thử cài bằng npm",
  verify: "Đang kiểm tra lại",
  done: "Xong",
};

export class CliSetup {
  private running = new Map<CliId, Running>();
  private finished = new Map<CliId, CliJob>();

  constructor(private readonly hooks: Hooks) {}

  view(): CliJob[] {
    const out: CliJob[] = [];
    for (const id of ["claude", "cursor", "codex", "gemini"] as const) {
      const job = this.running.get(id)?.job ?? this.finished.get(id);
      if (job) out.push({ ...job });
    }
    return out;
  }

  install(id: CliId): void {
    if (process.platform !== "win32") throw new Error("Cài tự động hiện chỉ hỗ trợ Windows.");
    this.ensureIdle(id);
    const run = this.begin(id, "install", STEP.start);
    const script = installScript(id);
    const child = spawn(
      "powershell.exe",
      ["-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")],
      { cwd: os.homedir(), env: setupEnv(), windowsHide: true, stdio: ["ignore", "pipe", "pipe"] },
    );
    this.attach(run, child, INSTALL_TIMEOUT_MS);
    this.hooks.log(`Bắt đầu cài ${LABEL[id]} (PowerShell chạy nền).`);
  }

  login(id: CliId): void {
    this.ensureIdle(id);
    const tool = this.hooks.detect(id);
    if (!tool.installed || !tool.path) throw new Error(`${LABEL[id]} chưa được cài trên máy này.`);
    if (id === "gemini") preferGeminiOauth();
    const run = this.begin(id, "login", "Đang mở trình duyệt để đăng nhập");
    run.floor = 10;
    run.ceiling = 35;
    const child = launch(tool.path, loginArgs(id), os.homedir(), undefined, true);
    this.attach(run, child, LOGIN_TIMEOUT_MS);
    // Có CLI chỉ ghi file đăng nhập rồi vẫn chạy tiếp (gemini -p): dò file định kỳ.
    run.poll = setInterval(() => {
      if (this.hooks.detect(id).loggedIn === true) this.finish(run, true, "Đã đăng nhập");
    }, 2500);
    this.hooks.log(`Bắt đầu đăng nhập ${LABEL[id]} (chạy nền, mở trình duyệt).`);
  }

  /** Cửa sổ terminal thật, dành cho lúc đăng nhập ẩn không được. */
  openTerminal(id: CliId): void {
    const tool = this.hooks.detect(id);
    if (!tool.installed || !tool.path) throw new Error(`${LABEL[id]} chưa được cài trên máy này.`);
    const args = id === "claude" || id === "gemini" ? [] : loginArgs(id);
    const comspec = process.env.ComSpec || "cmd.exe";
    const line = [tool.path, ...args].map((part) => (/\s/.test(part) ? `"${part}"` : part)).join(" ");
    spawn(comspec, ["/d", "/c", "start", `"${LABEL[id]}"`, comspec, "/k", line], {
      cwd: os.homedir(),
      env: setupEnv(),
      detached: true,
      stdio: "ignore",
      windowsVerbatimArguments: true,
    }).unref();
    this.hooks.log(
      id === "claude"
        ? "Đã mở cửa sổ Claude. Gõ /login trong cửa sổ đó, đăng nhập xong rồi bấm Kiểm tra lại CLI."
        : id === "gemini"
          ? "Đã mở cửa sổ Gemini. Chọn Login with Google, đăng nhập xong rồi bấm Kiểm tra lại CLI."
          : `Đã mở cửa sổ đăng nhập ${LABEL[id]}.`,
    );
  }

  cancel(id: CliId): void {
    const run = this.running.get(id);
    if (run) {
      run.cancelled = true;
      this.finish(run, false, "Đã huỷ");
    } else {
      this.finished.delete(id);
    }
    this.hooks.changed();
  }

  input(id: CliId, text: string): void {
    const run = this.running.get(id);
    const value = text.trim();
    if (!run?.child?.stdin || run.child.stdin.destroyed || !value) return;
    run.child.stdin.write(`${value}\n`, "utf8");
    run.job.askInput = false;
    run.job.step = "Đã gửi mã, đang chờ CLI xác nhận";
    this.hooks.changed();
  }

  dispose(): void {
    for (const run of [...this.running.values()]) {
      run.cancelled = true;
      this.finish(run, false, "Đã huỷ");
    }
  }

  private ensureIdle(id: CliId): void {
    if (this.running.has(id)) throw new Error(`${LABEL[id]} đang có tác vụ chạy.`);
    this.finished.delete(id);
  }

  private begin(id: CliId, kind: CliJob["kind"], step: string): Running {
    const job: CliJob = { id, kind, status: "running", percent: 1, step, url: null, askInput: false, error: "", startedAt: Date.now() };
    const run: Running = {
      job,
      child: null,
      floor: 1,
      ceiling: 8,
      tail: [],
      cancelled: false,
      poll: null,
      ticker: setInterval(() => this.ease(run), 400),
      timeout: setTimeout(() => undefined, 0),
    };
    this.running.set(id, run);
    this.hooks.changed();
    return run;
  }

  private attach(run: Running, child: ChildProcess, limit: number): void {
    run.child = child;
    clearTimeout(run.timeout);
    run.timeout = setTimeout(() => this.finish(run, false, "Quá thời gian chờ"), limit);
    let pending = "";
    const onData = (chunk: Buffer) => {
      pending += chunk.toString("utf8");
      const lines = pending.split(/\r?\n|\r/);
      pending = lines.pop() ?? "";
      for (const line of lines) this.onLine(run, line);
    };
    child.stdout?.on("data", onData);
    child.stderr?.on("data", onData);
    child.stdin?.on("error", () => undefined);
    child.on("error", (err) => this.finish(run, false, err.message));
    child.on("close", (code) => {
      if (pending) this.onLine(run, pending);
      this.closed(run, code ?? -1);
    });
  }

  private onLine(run: Running, raw: string): void {
    const line = stripAnsi(raw).trim();
    if (!line) return;
    const step = /^@@STEP\s+(\d{1,3})\s+(\w+)/.exec(line);
    if (step) {
      const pct = Math.min(99, Number(step[1]));
      run.floor = Math.max(run.floor, pct);
      run.job.percent = Math.max(run.job.percent, pct);
      run.ceiling = nextCeiling(pct);
      run.job.step = STEP[step[2]] ?? step[2];
      this.hooks.changed();
      return;
    }
    const fail = /^@@FAIL\s+(\w+)/.exec(line);
    if (fail) {
      run.job.error =
        fail[1] === "nonode"
          ? "Không có Node.js/npm và không cài được bằng winget. Cài Node.js LTS từ nodejs.org rồi thử lại."
          : fail[1];
      return;
    }
    run.tail.push(line);
    if (run.tail.length > 20) run.tail.shift();
    // Phần trăm thật nếu CLI/bộ cài có in ra: ánh xạ vào khoảng của bước hiện tại.
    const pct = /(\d{1,3}(?:\.\d+)?)\s?%/.exec(line);
    if (pct && run.job.kind === "install") {
      const value = Math.min(100, Number(pct[1]));
      const mapped = run.floor + ((run.ceiling - run.floor) * value) / 100;
      run.job.percent = Math.max(run.job.percent, Math.min(run.ceiling, Math.round(mapped)));
    } else if (run.job.kind === "install") {
      run.job.percent = Math.min(run.ceiling, run.job.percent + 0.3);
    }
    if (run.job.kind === "login") {
      const url = /https?:\/\/[^\s"'<>]+/.exec(line)?.[0]?.replace(/[).,;]+$/, "");
      if (url && !run.job.url) {
        run.job.url = url;
        run.job.step = "Đăng nhập trên trình duyệt vừa mở (hoặc bấm link bên dưới)";
        run.floor = Math.max(run.floor, 40);
        run.ceiling = 92;
        run.job.percent = Math.max(run.job.percent, 40);
      }
      if (/paste|enter (?:the )?(?:authorization )?code|nhập mã/i.test(line)) run.job.askInput = true;
    }
    this.hooks.changed();
  }

  private ease(run: Running): void {
    if (run.job.status !== "running") return;
    const gap = run.ceiling - run.job.percent;
    if (gap <= 0.5) return;
    run.job.percent = Math.min(run.ceiling - 0.5, run.job.percent + Math.max(0.08, gap * 0.015));
    this.hooks.changed();
  }

  private closed(run: Running, code: number): void {
    if (run.job.status !== "running") return;
    const tool = this.hooks.detect(run.job.id);
    if (run.job.kind === "install") {
      if (tool.installed) this.finish(run, true, `Đã cài ${LABEL[run.job.id]}`);
      else this.finish(run, false, run.job.error || lastWords(run.tail) || `Bộ cài thoát với mã ${code}`);
      return;
    }
    if (tool.loggedIn === true || (code === 0 && tool.loggedIn === null)) this.finish(run, true, "Đã đăng nhập");
    else this.finish(run, false, lastWords(run.tail) || `Lệnh đăng nhập thoát với mã ${code}`);
  }

  private finish(run: Running, ok: boolean, message: string): void {
    if (run.job.status !== "running") return;
    clearInterval(run.ticker);
    clearTimeout(run.timeout);
    if (run.poll) clearInterval(run.poll);
    if (run.child) killChild(run.child);
    const id = run.job.id;
    run.job.status = ok ? "done" : "error";
    run.job.askInput = false;
    if (ok) {
      run.job.percent = 100;
      run.job.step = message;
      run.job.error = "";
    } else {
      run.job.error = run.cancelled ? "" : run.job.error || message;
      run.job.step = run.cancelled ? "Đã huỷ" : "Không thành công";
    }
    this.running.delete(id);
    if (run.cancelled) this.finished.delete(id);
    else this.finished.set(id, run.job);
    this.hooks.settled();
    this.hooks.log(`${LABEL[id]} — ${run.job.kind === "install" ? "cài" : "đăng nhập"}: ${ok ? message : run.job.error || run.job.step}`);
    if (ok) {
      setTimeout(() => {
        if (this.finished.get(id) === run.job) {
          this.finished.delete(id);
          this.hooks.changed();
        }
      }, DONE_KEEP_MS);
    }
    this.hooks.changed();
  }
}

function nextCeiling(pct: number): number {
  if (pct < 15) return Math.max(pct + 10, 15);
  if (pct < 50) return 88;
  return 95;
}

function lastWords(tail: string[]): string {
  const useful = tail.filter((line) => !/^npm (?:http|timing|verb|sill)\b/i.test(line));
  return (useful.length ? useful : tail).slice(-2).join(" · ").slice(0, 300);
}

function stripAnsi(text: string): string {
  // eslint-disable-next-line no-control-regex
  return text.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "").replace(/\x1b\][^\x07]*\x07/g, "");
}

function loginArgs(id: CliId): string[] {
  switch (id) {
    case "claude":
      return ["auth", "login"];
    case "cursor":
    case "codex":
      return ["login"];
    case "gemini":
      // Gemini chưa có lệnh login riêng: chạy một lượt không tương tác,
      // CLI sẽ mở trình duyệt đăng nhập Google rồi lưu oauth_creds.json.
      return ["-p", "ok"];
  }
}

function setupEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  delete env.ANTHROPIC_API_KEY;
  delete env.ANTHROPIC_AUTH_TOKEN;
  delete env.CURSOR_API_KEY;
  // Node.js vừa cài bằng winget chưa có trong PATH của tiến trình app đang chạy.
  const node = path.join(process.env.ProgramFiles || "C:\\Program Files", "nodejs");
  const current = env.PATH || env.Path || "";
  if (fs.existsSync(node) && !current.toLowerCase().includes(node.toLowerCase())) {
    env.PATH = [node, current].filter(Boolean).join(path.delimiter);
    env.Path = env.PATH;
  }
  return env;
}

/** Gemini chỉ tự mở trình duyệt khi kiểu đăng nhập là oauth-personal; chỉ ghi khi chưa chọn kiểu nào. */
function preferGeminiOauth(): void {
  const file = path.join(os.homedir(), ".gemini", "settings.json");
  let data: Record<string, unknown> = {};
  try {
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as unknown;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
      data = parsed as Record<string, unknown>;
    }
  } catch {
    return;
  }
  const security = (data.security && typeof data.security === "object" ? data.security : {}) as Record<string, unknown>;
  const auth = (security.auth && typeof security.auth === "object" ? security.auth : {}) as Record<string, unknown>;
  if (auth.selectedType || data.selectedAuthType) return;
  data.security = { ...security, auth: { ...auth, selectedType: "oauth-personal" } };
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  } catch {
    // Không ghi được thì CLI sẽ báo lỗi, người dùng dùng nút mở terminal.
  }
}

const PRELUDE = String.raw`
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch {}
function Sync-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User') + ';' + "$env:APPDATA\npm;$env:USERPROFILE\.local\bin;$env:LOCALAPPDATA\cursor-agent"
}
function Mark($pct, $key) { Write-Output "@@STEP $pct $key" }
function Ensure-Npm {
  if (Get-Command npm.cmd -ErrorAction SilentlyContinue) { return }
  Mark 5 node
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { Write-Output '@@FAIL nonode'; exit 3 }
  winget install --id OpenJS.NodeJS.LTS -e --silent --accept-source-agreements --accept-package-agreements 2>&1 | ForEach-Object { "$_" }
  Sync-Path
  if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) { Write-Output '@@FAIL nonode'; exit 3 }
}
function Npm-Global($pkg, $pct) {
  Ensure-Npm
  Mark $pct npm
  & npm.cmd install -g $pkg --no-fund --no-audit --loglevel http 2>&1 | ForEach-Object { "$_" }
  if ($LASTEXITCODE -ne 0) { Write-Output "npm install loi (ma $LASTEXITCODE)" }
}
function Run-Remote($url, $name) {
  Mark 5 download
  $file = Join-Path $env:TEMP $name
  try { Invoke-WebRequest -Uri $url -OutFile $file -UseBasicParsing } catch { Write-Output "Tai bo cai loi: $($_.Exception.Message)"; return }
  Mark 20 install
  & $file 2>&1 | ForEach-Object { "$_" }
  Remove-Item $file -ErrorAction SilentlyContinue
}
Sync-Path
Mark 2 start
`;

function installScript(id: CliId): string {
  switch (id) {
    case "claude":
      return `${PRELUDE}
Run-Remote 'https://claude.ai/install.ps1' 'lan-agents-claude-install.ps1'
Sync-Path
if (-not (Test-Path "$env:USERPROFILE\\.local\\bin\\claude.exe") -and -not (Get-Command claude -ErrorAction SilentlyContinue)) {
  Mark 50 npmfallback
  Npm-Global '@anthropic-ai/claude-code' 55
}
Mark 97 verify
`;
    case "cursor":
      return `${PRELUDE}
Run-Remote 'https://cursor.com/install?win32=true' 'lan-agents-cursor-install.ps1'
Mark 97 verify
`;
    case "codex":
      return `${PRELUDE}
Npm-Global '@openai/codex' 30
Mark 97 verify
`;
    case "gemini":
      return `${PRELUDE}
Npm-Global '@google/gemini-cli' 30
Mark 97 verify
`;
  }
}
