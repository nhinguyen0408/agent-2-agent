import path from "node:path";
import { app, BrowserWindow, dialog, ipcMain, Notification, screen, shell, type OpenDialogOptions } from "electron";
import { BRIEF_EXTEND } from "../shared/brief";
import { mergeCodingStep, type CodingLive, type CodingViewSnap } from "../shared/codingLive";
import { IPC, type ChatNotice, type CliHistoryRef, type FileRef, type Settings } from "../shared/types";
import { fileRef } from "../shared/preview";
import { insideDir, listWorkFiles } from "./files";
import { AppCore } from "./core";
import { allowPreview, attachPreviewProtocol, registerPreviewScheme } from "./preview";

registerPreviewScheme();
app.setAppUserModelId("local.lanagents.app");

const DISCUSS_EXTENSIONS = ["txt", "md", "markdown", "png", "jpg", "jpeg", "gif", "webp", "bmp", "avif", "jfif", "apng", "pdf", "docx", "xlsx", "xls", "csv"];

const profileArg = process.argv.find((arg) => arg.startsWith("--profile="));
const profile = (profileArg?.slice("--profile=".length) || "default").replace(/[^a-zA-Z0-9_-]/g, "") || "default";
const sessionAutoAccept = process.argv.includes("--auto-accept");
const debugArg = process.argv.find((arg) => arg.startsWith("--debug-port="));
if (debugArg) {
  app.commandLine.appendSwitch("remote-debugging-port", debugArg.slice("--debug-port=".length));
}

app.setPath("userData", path.join(app.getPath("appData"), "lan-agents", profile));

let reportCrash: (scope: string, err: unknown) => void = () => undefined;

process.on("uncaughtException", (err) => {
  console.error("[lan] uncaught", err);
  reportCrash("lỗi ngoài ý muốn", err);
});
process.on("unhandledRejection", (err) => {
  console.error("[lan] rejection", err);
  reportCrash("tác vụ nền", err);
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  let core: AppCore | null = null;
  reportCrash = (scope, err) => core?.noteError(scope, err);

  // Link trong câu trả lời agent hay file Markdown: mở bằng trình duyệt hệ thống,
  // không mở cửa sổ Electron mới và không điều hướng cửa sổ app.
  app.on("web-contents-created", (_event, contents) => {
    const external = (url: string) => {
      if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
    };
    contents.setWindowOpenHandler(({ url }) => {
      external(url);
      return { action: "deny" };
    });
    contents.on("will-navigate", (event, url) => {
      event.preventDefault();
      external(url);
    });
  });

  const expose = (channel: string, fn: (event: Electron.IpcMainInvokeEvent, ...args: any[]) => unknown) => {
    ipcMain.handle(channel, async (event, ...args) => {
      try {
        return await fn(event, ...args);
      } catch (err) {
        const label = channel.replace(/^lan:/, "").replace(/-/g, " ");
        core?.noteError(label, err);
        throw err;
      }
    });
  };
  let mainWindow: BrowserWindow | null = null;
  let previewWindow: BrowserWindow | null = null;
  let pendingPreview: FileRef | null = null;
  let codingWindow: BrowserWindow | null = null;
  let pendingCoding: CodingViewSnap | null = null;
  let codingOpenId = "";

  const broadcast = () => {
    if (!core || !mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.send(IPC.state, core.snapshot());
  };

  const showNotice = (notice: ChatNotice) => {
    const win = mainWindow;
    if (win && !win.isDestroyed() && !win.isFocused()) win.flashFrame(true);
    const focused = Boolean(win && !win.isDestroyed() && win.isFocused());
    if (focused || !Notification.isSupported()) return;
    const toast = new Notification({ title: notice.title, body: notice.body });
    toast.on("click", () => {
      const shown = mainWindow;
      if (!shown || shown.isDestroyed()) return;
      if (shown.isMinimized()) shown.restore();
      shown.show();
      shown.focus();
      shown.webContents.send(IPC.notice, { ...notice, open: true });
    });
    toast.show();
  };

  const dialogHost = (): BrowserWindow | undefined => {
    const win = BrowserWindow.getFocusedWindow() ?? mainWindow;
    return win && !win.isDestroyed() ? win : undefined;
  };

  const choosePath = async (options: OpenDialogOptions): Promise<string | null> => {
    const win = dialogHost();
    const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
    if (result.canceled) return null;
    return result.filePaths[0] ?? null;
  };

  const openPreviewWindow = (file: FileRef) => {
    pendingPreview = file;
    if (previewWindow && !previewWindow.isDestroyed()) {
      previewWindow.setTitle(file.name);
      if (previewWindow.isMinimized()) previewWindow.restore();
      previewWindow.show();
      previewWindow.focus();
      previewWindow.webContents.send(IPC.previewFile, file);
      return;
    }
    const win = new BrowserWindow({
      width: 860,
      height: 640,
      minWidth: 420,
      minHeight: 320,
      backgroundColor: "#f5f5f7",
      title: file.name,
      autoHideMenuBar: true,
      show: false,
      webPreferences: {
        preload: path.join(__dirname, "preload.js"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    previewWindow = win;
    win.removeMenu();
    if (mainWindow && !mainWindow.isDestroyed()) {
      const bounds = mainWindow.getBounds();
      const area = screen.getDisplayMatching(bounds).workArea;
      let x = bounds.x + bounds.width + 12;
      let y = bounds.y;
      if (x + 860 > area.x + area.width) x = Math.max(area.x, bounds.x + 36);
      if (y + 640 > area.y + area.height) y = area.y + Math.max(0, area.height - 640);
      win.setPosition(Math.round(x), Math.round(y));
    }
    win.once("ready-to-show", () => {
      if (!win.isDestroyed()) win.show();
    });
    win.webContents.on("did-finish-load", () => {
      const current = pendingPreview;
      if (!current || win.isDestroyed()) return;
      win.setTitle(current.name);
      win.webContents.send(IPC.previewFile, current);
    });
    win.on("closed", () => {
      if (previewWindow === win) previewWindow = null;
    });
    void win.loadFile(path.join(__dirname, "preview.html"));
  };

  const patchCodingSnap = (event: CodingLive) => {
    const snap = pendingCoding;
    if (!snap || event.sessionId !== snap.sessionId) return;
    if (event.reset) {
      snap.steps = [];
      snap.live = true;
    }
    if (event.step?.key) {
      const index = snap.steps.findIndex((step) => step.key === event.step?.key);
      const merged = mergeCodingStep(index >= 0 ? snap.steps[index] : undefined, event.step);
      if (index >= 0) snap.steps[index] = merged;
      else snap.steps.push(merged);
      while (snap.steps.length > 40) snap.steps.shift();
      if (event.step.status === "run") snap.live = true;
      else if (!snap.steps.some((step) => step.status === "run")) snap.live = false;
    }
  };

  const sendCodingSnap = (win: BrowserWindow, snap: CodingViewSnap) => {
    if (win.isDestroyed()) return;
    win.setTitle(snap.title ? `Coding · ${snap.title}` : "Coding");
    win.webContents.send(IPC.codingView, snap);
  };

  const openCodingWindow = (snap: CodingViewSnap) => {
    pendingCoding = snap;
    codingOpenId = snap.sessionId;
    if (codingWindow && !codingWindow.isDestroyed()) {
      if (codingWindow.isMinimized()) codingWindow.restore();
      codingWindow.show();
      codingWindow.focus();
      sendCodingSnap(codingWindow, snap);
      return;
    }
    const win = new BrowserWindow({
      width: 1100,
      height: 720,
      minWidth: 760,
      minHeight: 360,
      backgroundColor: "#121214",
      title: snap.title ? `Coding · ${snap.title}` : "Coding",
      autoHideMenuBar: true,
      show: false,
      webPreferences: {
        preload: path.join(__dirname, "preload.js"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    codingWindow = win;
    win.removeMenu();
    if (mainWindow && !mainWindow.isDestroyed()) {
      const bounds = mainWindow.getBounds();
      const area = screen.getDisplayMatching(bounds).workArea;
      let x = bounds.x + bounds.width + 12;
      let y = bounds.y;
      if (x + 1100 > area.x + area.width) x = Math.max(area.x, bounds.x + 36);
      if (y + 720 > area.y + area.height) y = area.y + Math.max(0, area.height - 720);
      win.setPosition(Math.round(x), Math.round(y));
    }
    win.once("ready-to-show", () => {
      if (!win.isDestroyed()) win.show();
    });
    win.webContents.on("did-finish-load", () => {
      const current = pendingCoding;
      if (!current || win.isDestroyed()) return;
      sendCodingSnap(win, current);
    });
    win.on("closed", () => {
      if (codingWindow === win) codingWindow = null;
      codingOpenId = "";
      pendingCoding = null;
      const host = mainWindow;
      if (host && !host.isDestroyed()) host.webContents.send(IPC.codingViewClosed);
    });
    void win.loadFile(path.join(__dirname, "coding.html"));
  };

  const toggleCodingWindow = (snap: CodingViewSnap): boolean => {
    const open = codingWindow && !codingWindow.isDestroyed() && codingWindow.isVisible() && codingOpenId === snap.sessionId;
    if (open && codingWindow) {
      codingWindow.close();
      return false;
    }
    openCodingWindow(snap);
    return true;
  };

  const createWindow = async () => {
    core = new AppCore(profile, sessionAutoAccept);
    core.onChange = broadcast;
    core.onNotice = showNotice;
    core.onCliRun = (event) => {
      const win = mainWindow;
      if (win && !win.isDestroyed()) win.webContents.send(IPC.cliHistoryRun, event);
    };
    core.onCodingLive = (event) => {
      const win = mainWindow;
      if (win && !win.isDestroyed()) win.webContents.send(IPC.codingLive, event);
      const board = codingWindow;
      if (!board || board.isDestroyed()) return;
      if (board.webContents.isLoading()) patchCodingSnap(event);
      else board.webContents.send(IPC.codingLive, event);
    };
    await core.start();
    const win = new BrowserWindow({
      width: 1180,
      height: 780,
      minWidth: 960,
      minHeight: 640,
      backgroundColor: "#f5f5f7",
      title: `LAN Agents — ${core.store.settings.name}`,
      autoHideMenuBar: true,
      show: false,
      webPreferences: {
        preload: path.join(__dirname, "preload.js"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    mainWindow = win;
    win.removeMenu();
    win.on("closed", () => {
      if (mainWindow === win) mainWindow = null;
      if (previewWindow && !previewWindow.isDestroyed()) previewWindow.close();
      if (codingWindow && !codingWindow.isDestroyed()) codingWindow.close();
    });
    win.on("focus", () => {
      core?.setWindowFocused(true);
      win.flashFrame(false);
    });
    win.on("blur", () => core?.setWindowFocused(false));
    win.once("ready-to-show", () => win.show());
    win.webContents.on("did-finish-load", () => {
      if (!core) return;
      win.setTitle(`LAN Agents — ${core.store.settings.name}`);
      broadcast();
    });
    await win.loadFile(path.join(__dirname, "index.html"));
  };

  app.on("second-instance", () => {
    const win = mainWindow;
    if (!win || win.isDestroyed()) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app
    .whenReady()
    .then(() => {
      expose(IPC.getState, () => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.snapshot();
      });
      expose(IPC.watch, (_event, peerId: string, sessionId: string) => {
        core?.setWatch(String(peerId ?? ""), String(sessionId ?? ""));
      });
      expose(IPC.saveSettings, (_event, settings: Settings) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        const state = core.saveSettings(settings);
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setTitle(`LAN Agents — ${state.self.name}`);
        return state;
      });
      expose(IPC.connect, (_event, peerId: string) => core?.connect(peerId));
      expose(IPC.connectAddress, (_event, host: string, port: number) => core?.connectAddress(host, port));
      expose(IPC.disconnect, (_event, peerId: string) => core?.disconnect(peerId));
      expose(IPC.accept, (_event, peerId: string) => core?.accept(peerId));
      expose(IPC.reject, (_event, peerId: string) => core?.reject(peerId));
      expose(IPC.send, (_event, peerId: string, text: string, attachmentPath?: string, replyToId?: string) =>
        core?.sendHuman(peerId, text, attachmentPath, replyToId ? String(replyToId) : undefined),
      );
      expose(IPC.pickDiscuss, async () => {
        const picked = await choosePath({
          properties: ["openFile"],
          filters: [{ name: "File để trao đổi", extensions: DISCUSS_EXTENSIONS }],
        });
        return picked;
      });
      expose(IPC.pickBriefFiles, async () => {
        const options: OpenDialogOptions = {
          properties: ["openFile", "multiSelections"],
          filters: [{ name: "File context", extensions: DISCUSS_EXTENSIONS }],
        };
        const host = dialogHost();
        const picked = host ? await dialog.showOpenDialog(host, options) : await dialog.showOpenDialog(options);
        return picked.canceled ? [] : picked.filePaths;
      });
      expose(IPC.saveBrief, (_event, peerId: string, patch: { topic?: string; goal?: string; turnLimit?: number; coding?: boolean; phased?: boolean }) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.saveBrief(String(peerId), patch ?? {});
      });
      expose(IPC.addBriefFiles, (_event, peerId: string, paths: string[]) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.addBriefFiles(String(peerId), Array.isArray(paths) ? paths : []);
      });
      expose(IPC.removeBriefFile, (_event, peerId: string, name: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.removeBriefFile(String(peerId), String(name ?? ""));
      });
      expose(IPC.openBriefFile, async (_event, sessionId: string, name: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        const found = core.locateBriefFile(String(sessionId), String(name ?? ""));
        if (!found) return null;
        if (found.preview) {
          openPreviewWindow(found.preview);
          return found.preview;
        }
        const error = await shell.openPath(found.path);
        if (error) throw new Error("Không mở được file đính kèm.");
        return null;
      });
      expose(IPC.startBrief, (_event, peerId: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.startBrief(String(peerId));
      });
      expose(IPC.extendBrief, (_event, peerId: string, extra?: number) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.extendBrief(String(peerId), Number(extra) || BRIEF_EXTEND);
      });
      expose(IPC.queueTopic, (_event, peerId: string, topic: string, goal: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.queueTopic(String(peerId), String(topic ?? ""), String(goal ?? ""));
      });
      expose(IPC.dropTopic, (_event, peerId: string, id: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.dropTopic(String(peerId), String(id ?? ""));
      });
      expose(IPC.createGroup, () => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.createGroup();
      });
      expose(IPC.inviteGroup, (_event, groupId: string, peerId: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.inviteGroup(String(groupId), String(peerId));
      });
      expose(IPC.leaveGroup, (_event, groupId: string, peerId?: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.leaveGroup(String(groupId), peerId ? String(peerId) : undefined);
      });
      expose(IPC.setMemberRole, (_event, groupId: string, peerId: string, role: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.setMemberRole(String(groupId), String(peerId), String(role ?? ""));
      });
      expose(IPC.renameGroup, (_event, groupId: string, title: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.renameGroup(String(groupId), String(title ?? ""));
      });
      expose(IPC.setNickname, (_event, peerId: string, nickname: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.setNickname(String(peerId), String(nickname ?? ""));
      });
      expose(IPC.deleteSession, (_event, peerId: string, sessionId: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.deleteSession(String(peerId), String(sessionId));
      });
      expose(IPC.summarizeSession, (_event, peerId: string, sessionId: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.summarizeSession(String(peerId), String(sessionId));
      });
      expose(IPC.summarizeSelection, (_event, peerId: string, sessionId: string, lineIds: string[], mode: string, request?: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        const kind = mode === "detail" ? "detail" : "brief";
        const ids = Array.isArray(lineIds) ? lineIds.map((id) => String(id ?? "")) : [];
        return core.summarizeSelection(String(peerId), String(sessionId), ids, kind, request ? String(request) : undefined);
      });
      expose(IPC.createTodo, (_event, peerId: string, sessionId: string, lineId: string, title: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.createTodo(String(peerId), String(sessionId), String(lineId), String(title ?? ""));
      });
      expose(IPC.updateTodo, (_event, id: string, patch: { title?: string; status?: string; description?: string }) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        const status = patch?.status === "doing" || patch?.status === "done" || patch?.status === "todo" ? patch.status : undefined;
        return core.updateTodo(String(id), {
          title: typeof patch?.title === "string" ? patch.title : undefined,
          status,
          description: typeof patch?.description === "string" ? patch.description : undefined,
        });
      });
      expose(IPC.deleteTodo, (_event, id: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.deleteTodo(String(id));
      });
      expose(IPC.endAgentSession, (_event, peerId: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.endAgentSession(String(peerId));
      });
      expose(IPC.dialogue, (_event, peerId: string, topic: string, replies: number) =>
        core?.startDialogue(peerId, topic, replies),
      );
      expose(IPC.stop, (_event, peerId: string) => core?.stopTalk(peerId));
      expose(IPC.gateAnswer, (_event, askId: string, verdict: string) => core?.gateAnswer(String(askId), String(verdict)));
      expose(IPC.gateNote, (_event, sessionId: string, text: string) => core?.gateNote(String(sessionId), String(text ?? "")));
      expose(IPC.gateReply, (_event, askId: string, text: string) => core?.gateReply(String(askId), String(text ?? "")));
      expose(IPC.activity, (_event, peerId: string, patch: { typing?: boolean; replying?: boolean }) => {
        core?.notifyActivity(peerId, patch);
      });
      expose(IPC.rescanClis, () => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.rescanClis();
      });
      expose(IPC.cliInstall, (_event, id: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.cliInstall(String(id));
      });
      expose(IPC.cliLogin, (_event, id: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.cliLogin(String(id));
      });
      expose(IPC.cliCancel, (_event, id: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.cliCancel(String(id));
      });
      expose(IPC.cliTerminal, (_event, id: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.cliTerminal(String(id));
      });
      expose(IPC.cliInput, (_event, id: string, text: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.cliInput(String(id), String(text ?? ""));
      });
      attachPreviewProtocol(() => core?.store.settings.workDir ?? "");
      expose(IPC.createSession, (_event, peerId: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.createSession(String(peerId));
      });
      expose(IPC.openSession, (_event, peerId: string, sessionId: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.openSession(String(peerId), String(sessionId));
      });
      expose(IPC.renameSession, (_event, peerId: string, sessionId: string, title: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.renameSession(String(peerId), String(sessionId), String(title ?? ""));
      });
      expose(IPC.setSessionIntro, (_event, peerId: string, sessionId: string, intro: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.setSessionIntro(String(peerId), String(sessionId), String(intro ?? ""));
      });
      expose(IPC.react, (_event, peerId: string, sessionId: string, lineId: string, emoji: string) => {
        core?.react(String(peerId ?? ""), String(sessionId ?? ""), String(lineId ?? ""), String(emoji ?? ""));
      });
      expose(IPC.sendSticker, (_event, peerId: string, pack: string, id: string) =>
        core?.sendSticker(String(peerId ?? ""), String(pack ?? ""), String(id ?? "")),
      );
      expose(IPC.listStickers, () => core?.listStickers() ?? []);
      expose(IPC.openStickerDir, async () => {
        if (!core) return;
        const error = await shell.openPath(core.stickerDir());
        if (error) throw new Error(`Không mở được thư mục sticker: ${error}`);
      });
      expose(IPC.listCliHistory, () => core?.listCliHistory() ?? []);
      expose(IPC.shareCliHistory, (_event, peerId: string, ref: CliHistoryRef) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.shareCliHistory(String(peerId ?? ""), ref);
      });
      expose(IPC.recentCliHistory, (_event, ref: CliHistoryRef) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.recentCliHistory(ref);
      });
      expose(IPC.runCliHistory, (_event, runId: string, ref: CliHistoryRef, text: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.runCliHistory(String(runId ?? ""), ref, String(text ?? ""));
      });
      expose(IPC.stopCliHistory, (_event, runId: string) => core?.stopCliHistory(String(runId ?? "")));
      expose(IPC.openCliTerminal, (_event, ref: CliHistoryRef) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        return core.openCliTerminal(ref);
      });
      expose(IPC.listWorkFiles, async (_event, dir: string, root?: string) => {
        if (typeof dir !== "string" || !dir.trim()) return { found: false, files: [] };
        const base = path.resolve(typeof root === "string" && root.trim() ? root : dir);
        const target = path.resolve(dir);
        if (!insideDir(base, target)) return { found: false, files: [] };
        const listed = await listWorkFiles(target);
        for (const file of listed.files) {
          if (file.preview) allowPreview(file.path);
        }
        return listed;
      });
      expose(IPC.showPreview, (_event, raw: unknown) => {
        const picked = raw && typeof raw === "object" && "path" in raw ? fileRef(String((raw as { path: unknown }).path)) : null;
        if (!picked) return false;
        allowPreview(picked.path);
        openPreviewWindow(picked);
        return true;
      });
      expose(IPC.deleteCodingLog, (_event, filePath: string) => {
        if (!core) return false;
        return core.deleteCodingLog(String(filePath ?? ""));
      });
      expose(IPC.codingReplay, (_event, sessionId: string) => {
        if (!core) return [];
        return core.codingReplay(String(sessionId ?? ""));
      });
      expose(IPC.toggleCodingView, (_event, snap: CodingViewSnap) => {
        if (!snap || typeof snap.sessionId !== "string" || !snap.sessionId) return false;
        return toggleCodingWindow({
          sessionId: snap.sessionId,
          title: typeof snap.title === "string" ? snap.title : "",
          steps: Array.isArray(snap.steps) ? snap.steps : [],
          live: Boolean(snap.live),
          workDir: typeof snap.workDir === "string" ? snap.workDir : "",
        });
      });
      expose(IPC.openPreview, async () => {
        const picked = await choosePath({
          properties: ["openFile"],
          filters: [
            {
              name: "Xem trước",
              extensions: ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "avif", "ico", "apng", "jfif", "pjpeg", "pjp", "html", "htm", "md", "markdown", "txt", "log", "csv", "json", "mp3", "wav", "ogg", "m4a", "flac", "mp4", "webm", "mov", "ogv"],
            },
          ],
        });
        const ref = picked ? fileRef(picked) : null;
        if (!ref) return null;
        allowPreview(ref.path);
        return ref;
      });
      expose(IPC.sendFile, async (_event, peerId: string) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        const filePath = await choosePath({ properties: ["openFile"] });
        if (!filePath) return null;
        await core.sendFile(peerId, filePath, true);
        return filePath;
      });
      expose(IPC.sendFileData, async (_event, peerId: string, name: string, data: unknown) => {
        if (!core) throw new Error("App chưa sẵn sàng");
        if (typeof peerId !== "string" || !peerId) throw new Error("Chưa chọn máy để gửi.");
        if (!(data instanceof Uint8Array)) throw new Error("Dữ liệu file không hợp lệ.");
        return core.sendFileData(peerId, typeof name === "string" ? name : "", Buffer.from(data.buffer, data.byteOffset, data.byteLength));
      });
      expose(IPC.pickCwd, () => choosePath({ properties: ["openDirectory"] }));
      return createWindow();
    })
    .catch((err) => {
      console.error(err);
      app.quit();
    });

  app.on("window-all-closed", () => app.quit());
  app.on("before-quit", () => {
    void core?.stop();
  });
}
