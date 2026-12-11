import { contextBridge, ipcRenderer } from "electron";
import type { CodingLive, CodingStep, CodingViewSnap } from "../shared/codingLive";
import {
  IPC,
  type AppState,
  type ChatNotice,
  type CliHistoryRecent,
  type CliHistoryRef,
  type CliHistoryRunEvent,
  type CliHistorySession,
  type FileRef,
  type GateVerdict,
  type LanApi,
  type Settings,
  type StickerPack,
} from "../shared/types";

const api: LanApi = {
  getState: () => ipcRenderer.invoke(IPC.getState) as Promise<AppState>,
  watch: (peerId, sessionId) => ipcRenderer.invoke(IPC.watch, peerId, sessionId) as Promise<void>,
  saveSettings: (settings: Settings) => ipcRenderer.invoke(IPC.saveSettings, settings) as Promise<AppState>,
  connect: (peerId: string) => ipcRenderer.invoke(IPC.connect, peerId) as Promise<void>,
  connectAddress: (host: string, port: number) => ipcRenderer.invoke(IPC.connectAddress, host, port) as Promise<void>,
  disconnect: (peerId: string) => ipcRenderer.invoke(IPC.disconnect, peerId) as Promise<void>,
  accept: (peerId: string) => ipcRenderer.invoke(IPC.accept, peerId) as Promise<void>,
  reject: (peerId: string) => ipcRenderer.invoke(IPC.reject, peerId) as Promise<void>,
  send: (peerId: string, text: string, attachmentPath?: string, replyToId?: string) =>
    ipcRenderer.invoke(IPC.send, peerId, text, attachmentPath, replyToId) as Promise<void>,
  pickDiscuss: () => ipcRenderer.invoke(IPC.pickDiscuss) as Promise<string | null>,
  dialogue: (peerId: string, topic: string, replies: number) =>
    ipcRenderer.invoke(IPC.dialogue, peerId, topic, replies) as Promise<void>,
  saveBrief: (peerId, patch) => ipcRenderer.invoke(IPC.saveBrief, peerId, patch) as Promise<AppState>,
  pickBriefFiles: () => ipcRenderer.invoke(IPC.pickBriefFiles) as Promise<string[]>,
  addBriefFiles: (peerId, paths) => ipcRenderer.invoke(IPC.addBriefFiles, peerId, paths) as Promise<AppState>,
  removeBriefFile: (peerId, name) => ipcRenderer.invoke(IPC.removeBriefFile, peerId, name) as Promise<AppState>,
  openBriefFile: (sessionId, name) => ipcRenderer.invoke(IPC.openBriefFile, sessionId, name) as Promise<FileRef | null>,
  startBrief: (peerId) => ipcRenderer.invoke(IPC.startBrief, peerId) as Promise<AppState>,
  extendBrief: (peerId, extra) => ipcRenderer.invoke(IPC.extendBrief, peerId, extra) as Promise<AppState>,
  queueTopic: (peerId, topic, goal) => ipcRenderer.invoke(IPC.queueTopic, peerId, topic, goal) as Promise<AppState>,
  dropTopic: (peerId, id) => ipcRenderer.invoke(IPC.dropTopic, peerId, id) as Promise<AppState>,
  createGroup: () => ipcRenderer.invoke(IPC.createGroup) as Promise<AppState>,
  inviteGroup: (groupId, peerId) => ipcRenderer.invoke(IPC.inviteGroup, groupId, peerId) as Promise<AppState>,
  leaveGroup: (groupId, peerId) => ipcRenderer.invoke(IPC.leaveGroup, groupId, peerId) as Promise<AppState>,
  renameGroup: (groupId, title) => ipcRenderer.invoke(IPC.renameGroup, groupId, title) as Promise<AppState>,
  setMemberRole: (groupId, peerId, role) => ipcRenderer.invoke(IPC.setMemberRole, groupId, peerId, role) as Promise<AppState>,
  setNickname: (peerId, nickname) => ipcRenderer.invoke(IPC.setNickname, peerId, nickname) as Promise<AppState>,
  deleteSession: (peerId, sessionId) => ipcRenderer.invoke(IPC.deleteSession, peerId, sessionId) as Promise<AppState>,
  summarizeSession: (peerId, sessionId) => ipcRenderer.invoke(IPC.summarizeSession, peerId, sessionId) as Promise<void>,
  summarizeSelection: (peerId, sessionId, lineIds, mode, request) =>
    ipcRenderer.invoke(IPC.summarizeSelection, peerId, sessionId, lineIds, mode, request) as Promise<void>,
  createTodo: (peerId, sessionId, lineId, title) =>
    ipcRenderer.invoke(IPC.createTodo, peerId, sessionId, lineId, title) as Promise<AppState>,
  updateTodo: (id, patch) => ipcRenderer.invoke(IPC.updateTodo, id, patch) as Promise<AppState>,
  deleteTodo: (id) => ipcRenderer.invoke(IPC.deleteTodo, id) as Promise<AppState>,
  endAgentSession: (peerId) => ipcRenderer.invoke(IPC.endAgentSession, peerId) as Promise<AppState>,
  stop: (peerId: string) => ipcRenderer.invoke(IPC.stop, peerId) as Promise<void>,
  gateAnswer: (askId: string, verdict: GateVerdict) => ipcRenderer.invoke(IPC.gateAnswer, askId, verdict) as Promise<void>,
  gateNote: (sessionId: string, text: string) => ipcRenderer.invoke(IPC.gateNote, sessionId, text) as Promise<void>,
  gateReply: (askId: string, text: string) => ipcRenderer.invoke(IPC.gateReply, askId, text) as Promise<void>,
  pickCwd: () => ipcRenderer.invoke(IPC.pickCwd) as Promise<string | null>,
  rescanClis: () => ipcRenderer.invoke(IPC.rescanClis) as Promise<AppState>,
  cliInstall: (id) => ipcRenderer.invoke(IPC.cliInstall, id) as Promise<AppState>,
  cliLogin: (id) => ipcRenderer.invoke(IPC.cliLogin, id) as Promise<AppState>,
  cliCancel: (id) => ipcRenderer.invoke(IPC.cliCancel, id) as Promise<AppState>,
  cliInput: (id, text) => ipcRenderer.invoke(IPC.cliInput, id, text) as Promise<AppState>,
  cliTerminal: (id) => ipcRenderer.invoke(IPC.cliTerminal, id) as Promise<AppState>,
  activity: (peerId, patch) => ipcRenderer.invoke(IPC.activity, peerId, patch) as Promise<void>,
  sendFile: (peerId) => ipcRenderer.invoke(IPC.sendFile, peerId) as Promise<string | null>,
  sendFileData: (peerId, name, data) => ipcRenderer.invoke(IPC.sendFileData, peerId, name, data) as Promise<string>,
  openPreview: () => ipcRenderer.invoke(IPC.openPreview),
  showPreview: (file: FileRef) => ipcRenderer.invoke(IPC.showPreview, file) as Promise<boolean>,
  deleteCodingLog: (filePath: string) => ipcRenderer.invoke(IPC.deleteCodingLog, filePath) as Promise<boolean>,
  toggleCodingView: (snap: CodingViewSnap) => ipcRenderer.invoke(IPC.toggleCodingView, snap) as Promise<boolean>,
  codingReplay: (sessionId: string) => ipcRenderer.invoke(IPC.codingReplay, sessionId) as Promise<CodingStep[]>,
  listWorkFiles: (dir, root) => ipcRenderer.invoke(IPC.listWorkFiles, dir, root),
  createSession: (peerId) => ipcRenderer.invoke(IPC.createSession, peerId) as Promise<AppState>,
  openSession: (peerId, sessionId) => ipcRenderer.invoke(IPC.openSession, peerId, sessionId) as Promise<AppState>,
  renameSession: (peerId, sessionId, title) =>
    ipcRenderer.invoke(IPC.renameSession, peerId, sessionId, title) as Promise<AppState>,
  setSessionIntro: (peerId, sessionId, intro) =>
    ipcRenderer.invoke(IPC.setSessionIntro, peerId, sessionId, intro) as Promise<AppState>,
  react: (peerId, sessionId, lineId, emoji) => ipcRenderer.invoke(IPC.react, peerId, sessionId, lineId, emoji) as Promise<void>,
  sendSticker: (peerId, pack, id) => ipcRenderer.invoke(IPC.sendSticker, peerId, pack, id) as Promise<void>,
  listStickers: () => ipcRenderer.invoke(IPC.listStickers) as Promise<StickerPack[]>,
  openStickerDir: () => ipcRenderer.invoke(IPC.openStickerDir) as Promise<void>,
  listCliHistory: () => ipcRenderer.invoke(IPC.listCliHistory) as Promise<CliHistorySession[]>,
  shareCliHistory: (peerId: string, ref: CliHistoryRef) => ipcRenderer.invoke(IPC.shareCliHistory, peerId, ref) as Promise<void>,
  recentCliHistory: (ref: CliHistoryRef) => ipcRenderer.invoke(IPC.recentCliHistory, ref) as Promise<CliHistoryRecent>,
  runCliHistory: (runId: string, ref: CliHistoryRef, text: string) => ipcRenderer.invoke(IPC.runCliHistory, runId, ref, text) as Promise<void>,
  stopCliHistory: (runId: string) => ipcRenderer.invoke(IPC.stopCliHistory, runId) as Promise<void>,
  openCliTerminal: (ref: CliHistoryRef) => ipcRenderer.invoke(IPC.openCliTerminal, ref) as Promise<void>,
  onCliHistoryRun: (listener) => {
    const wrapped = (_event: unknown, event: CliHistoryRunEvent) => listener(event);
    ipcRenderer.on(IPC.cliHistoryRun, wrapped);
    return () => ipcRenderer.removeListener(IPC.cliHistoryRun, wrapped);
  },
  onState: (listener) => {
    const wrapped = (_event: unknown, state: AppState) => listener(state);
    ipcRenderer.on(IPC.state, wrapped);
    return () => ipcRenderer.removeListener(IPC.state, wrapped);
  },
  onNotice: (listener) => {
    const wrapped = (_event: unknown, notice: ChatNotice) => listener(notice);
    ipcRenderer.on(IPC.notice, wrapped);
    return () => ipcRenderer.removeListener(IPC.notice, wrapped);
  },
  onPreviewFile: (listener) => {
    const wrapped = (_event: unknown, file: FileRef) => listener(file);
    ipcRenderer.on(IPC.previewFile, wrapped);
    return () => ipcRenderer.removeListener(IPC.previewFile, wrapped);
  },
  onCodingLive: (listener) => {
    const wrapped = (_event: unknown, event: CodingLive) => listener(event);
    ipcRenderer.on(IPC.codingLive, wrapped);
    return () => ipcRenderer.removeListener(IPC.codingLive, wrapped);
  },
  onCodingView: (listener) => {
    const wrapped = (_event: unknown, snap: CodingViewSnap) => listener(snap);
    ipcRenderer.on(IPC.codingView, wrapped);
    return () => ipcRenderer.removeListener(IPC.codingView, wrapped);
  },
  onCodingViewClosed: (listener) => {
    const wrapped = () => listener();
    ipcRenderer.on(IPC.codingViewClosed, wrapped);
    return () => ipcRenderer.removeListener(IPC.codingViewClosed, wrapped);
  },
};

contextBridge.exposeInMainWorld("lan", api);
