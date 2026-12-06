/**
 * Emoji, reaction và sticker dùng chung cho main + renderer (không import Node).
 * Sticker chỉ để người xem: không bao giờ đưa vào context của agent.
 */

export type ReactionBy = { peerId: string; name: string };
export type ReactionMark = { emoji: string; by: ReactionBy[] };

/** Sticker gắn vào một dòng chat. `path` là file trên máy này, không gửi qua mạng. */
export type StickerRef = {
  pack: string;
  id: string;
  label: string;
  hash?: string;
  ext?: string;
  path?: string;
};

export type StickerItem = {
  id: string;
  label: string;
  /** Emoji hiển thị (gói dựng sẵn) — không có thì dùng ảnh `path`. */
  emoji?: string;
  path?: string;
};

export type StickerPack = {
  id: string;
  title: string;
  kind: "emoji" | "word" | "image";
  items: StickerItem[];
};

export const REACTION_QUICK = ["👍", "❤️", "😂", "😮", "😢", "🙏", "🔥", "🎉"];
export const REACTION_MAX_KINDS = 20;
export const REACTION_MAX_BY = 100;
/** Ảnh sticker tối đa (byte thật) gửi kèm qua socket. */
export const STICKER_MAX_BYTES = 400 * 1024;
export const STICKER_EXTS = ["png", "webp", "gif", "jpg", "jpeg", "svg"];

const split = (text: string): string[] => text.trim().split(/\s+/);

export const EMOJI_GROUPS: { id: string; title: string; icon: string; items: string[] }[] = [
  {
    id: "smile",
    title: "Mặt cười",
    icon: "😀",
    items: split(
      "😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 😉 😊 😇 🥰 😍 🤩 😘 😗 😚 😙 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🤫 🤔 🤐 🤨 😐 😑 😶 😏 😒 🙄 😬 😮‍💨 🤥 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🥵 🥶 🥴 😵 🤯 🤠 🥳 😎 🤓 🧐 😕 😟 🙁 😮 😯 😲 😳 🥺 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 👿 💀 💩 🤡 👻 👽 🤖 😺 😸 😹 😻 😼 😽 🙀 😿 😾",
    ),
  },
  {
    id: "hand",
    title: "Cử chỉ",
    icon: "👋",
    items: split(
      "👋 🤚 🖐️ ✋ 🖖 👌 🤌 🤏 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 👐 🤲 🤝 🙏 ✍️ 💅 💪 🦾 🧠 👀 👁️ 👅 👄 🫶 🙋 🙆 🙅 🤷 🤦 🙇 💁 🧑‍💻 👨‍💻 👩‍💻 🕺 💃",
    ),
  },
  {
    id: "heart",
    title: "Trái tim",
    icon: "❤️",
    items: split("❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 💯 💢 💥 💫 💦 💨 💬 💭 💤 ✨ ⭐ 🌟 ⚡ 🔥"),
  },
  {
    id: "nature",
    title: "Động vật",
    icon: "🐶",
    items: split(
      "🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🙈 🙉 🙊 🐔 🐧 🐦 🐤 🦆 🦉 🦇 🐺 🐴 🦄 🐝 🐛 🦋 🐌 🐞 🐢 🐍 🦖 🐙 🦀 🐠 🐬 🐳 🦈 🐊 🐘 🦒 🐕 🐈 🌵 🌲 🌴 🌱 🍀 🍁 🌸 🌻 🌹 🌈 ☀️ 🌙 ☁️ ⛄ 🌊",
    ),
  },
  {
    id: "food",
    title: "Đồ ăn",
    icon: "🍜",
    items: split(
      "🍏 🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🍒 🍑 🥭 🍍 🥥 🥑 🍆 🥕 🌽 🌶️ 🥦 🍄 🥜 🍞 🥐 🥖 🧀 🥚 🍳 🥓 🍔 🍟 🍕 🌭 🥪 🌮 🍜 🍲 🍛 🍣 🍱 🥟 🍤 🍙 🍚 🍰 🎂 🍩 🍪 🍫 🍬 🍭 🍦 ☕ 🍵 🧋 🥤 🍺 🍻 🥂 🍷",
    ),
  },
  {
    id: "activity",
    title: "Hoạt động",
    icon: "⚽",
    items: split(
      "⚽ 🏀 🏈 ⚾ 🎾 🏐 🏓 🏸 🥊 🎯 🎳 🎮 🕹️ 🎲 🧩 ♟️ 🎨 🎬 🎤 🎧 🎵 🎶 🎹 🎸 🥁 🏆 🥇 🥈 🥉 🏅 🎉 🎊 🎈 🎁 🎀 🪄 🏃 🚴 🏊 🧘",
    ),
  },
  {
    id: "object",
    title: "Đồ vật",
    icon: "💡",
    items: split(
      "💻 🖥️ ⌨️ 🖱️ 📱 ☎️ 🔋 🔌 💡 🔦 🧯 🛠️ 🔧 🔨 ⚙️ 🧰 🧪 🔬 🔭 📡 💾 💿 📷 🎥 📺 📻 ⏰ ⏳ ⌛ 📅 📌 📍 📎 🖇️ ✂️ 📝 ✏️ 🖊️ 📚 📖 📒 📁 📂 📊 📈 📉 🗂️ 🗑️ 🔒 🔓 🔑 💰 💵 💳 📦 📮 ✉️ 📧 🚀 ✈️ 🚗 🚲 🏠 🏢 🏝️",
    ),
  },
  {
    id: "symbol",
    title: "Ký hiệu",
    icon: "✅",
    items: split(
      "✅ ☑️ ✔️ ❌ ❎ ➕ ➖ ➗ ✖️ ❓ ❔ ❗ ❕ ‼️ ⁉️ ⚠️ 🚫 ⛔ 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🟥 🟩 🟦 🔺 🔻 🔸 🔹 ▶️ ⏸️ ⏹️ ⏺️ ⏭️ 🔁 🔄 🔀 ⬆️ ⬇️ ⬅️ ➡️ ↩️ ↪️ 🆗 🆕 🆒 🆘 🔝 💲 ♻️ 🏁 🚩 🇻🇳",
    ),
  },
];

/** Gói "Biểu cảm": emoji cỡ lớn, có hiệu ứng nhẹ. Không cần tải ảnh. */
export const EMOJI_STICKERS: StickerItem[] = split(
  "😂 🤣 😍 🥰 😘 😎 🤩 🥳 😭 😱 😡 🤯 🥺 😴 🤔 🙄 😏 🤗 🤡 💀 👻 🙈 👍 👏 🙌 🙏 💪 🫶 ❤️ 💔 🔥 💯 🎉 🚀 ⭐ 🐶 🐱 🐧 🦄 🐛 ☕ 🍻",
).map((emoji) => ({ id: emoji, label: emoji, emoji }));

/** Gói "Lời nhắn": thẻ chữ tiếng Việt kèm emoji. */
export const WORD_STICKERS: StickerItem[] = [
  ["ok", "👌", "OK"],
  ["thanks", "🙏", "Cảm ơn nhé"],
  ["great", "🎉", "Tuyệt vời"],
  ["fire", "🔥", "Đỉnh quá"],
  ["haha", "😂", "Haha"],
  ["wait", "⏳", "Chờ chút"],
  ["done", "✅", "Xong rồi"],
  ["go", "🚀", "Triển thôi"],
  ["think", "🤔", "Để xem đã"],
  ["look", "👀", "Đang xem"],
  ["cheer", "💪", "Cố lên"],
  ["coffee", "☕", "Nghỉ chút"],
  ["love", "❤️", "Thương"],
  ["bug", "🐛", "Có bug rồi"],
  ["wow", "😮", "Ồ hay"],
  ["sleep", "😴", "Buồn ngủ"],
  ["sorry", "🙇", "Xin lỗi nha"],
  ["hi", "👋", "Chào cả nhà"],
].map(([id, emoji, label]) => ({ id, emoji, label }));

export const BUILTIN_PACKS: StickerPack[] = [
  { id: "emoji", title: "Biểu cảm", kind: "emoji", items: EMOJI_STICKERS },
  { id: "word", title: "Lời nhắn", kind: "word", items: WORD_STICKERS },
];

export function builtinSticker(pack: string, id: string): StickerItem | undefined {
  return BUILTIN_PACKS.find((item) => item.id === pack)?.items.find((item) => item.id === id);
}

const PICTO = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

/** Emoji hợp lệ để thả reaction: ngắn, có ký tự hình, không có chữ/thẻ. */
export function isReactionEmoji(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (!value || value.length > 16) return false;
  if (/[\s<>&"'`a-zA-Z]/.test(value)) return false;
  return PICTO.test(value);
}

function cleanBy(raw: unknown): ReactionBy | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Partial<ReactionBy>;
  const peerId = String(item.peerId ?? "").trim().slice(0, 80);
  if (!peerId) return null;
  const name = String(item.name ?? "").replace(/\s+/g, " ").trim().slice(0, 80) || "Máy";
  return { peerId, name };
}

export function cleanReactions(raw: unknown): ReactionMark[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: ReactionMark[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const emoji = (entry as ReactionMark).emoji;
    if (!isReactionEmoji(emoji) || out.some((item) => item.emoji === emoji)) continue;
    const by: ReactionBy[] = [];
    for (const person of Array.isArray((entry as ReactionMark).by) ? (entry as ReactionMark).by : []) {
      const clean = cleanBy(person);
      if (clean && !by.some((item) => item.peerId === clean.peerId)) by.push(clean);
      if (by.length >= REACTION_MAX_BY) break;
    }
    if (by.length) out.push({ emoji, by });
    if (out.length >= REACTION_MAX_KINDS) break;
  }
  return out.length ? out : undefined;
}

/** Bật/tắt một reaction của một người. Trả mảng mới (undefined khi trống). */
export function applyReaction(
  current: ReactionMark[] | undefined,
  emoji: string,
  who: ReactionBy,
  on: boolean,
): ReactionMark[] | undefined {
  if (!isReactionEmoji(emoji)) return current;
  const list = (current ?? []).map((item) => ({ emoji: item.emoji, by: item.by.slice() }));
  let mark = list.find((item) => item.emoji === emoji);
  if (on) {
    if (!mark) {
      if (list.length >= REACTION_MAX_KINDS) return current;
      mark = { emoji, by: [] };
      list.push(mark);
    }
    const mine = mark.by.find((item) => item.peerId === who.peerId);
    if (mine) mine.name = who.name;
    else if (mark.by.length < REACTION_MAX_BY) mark.by.push(who);
  } else if (mark) {
    mark.by = mark.by.filter((item) => item.peerId !== who.peerId);
  }
  const kept = list.filter((item) => item.by.length);
  return kept.length ? kept : undefined;
}

export function stickerExt(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return STICKER_EXTS.includes(ext) ? ext : "";
}

/** Làm sạch sticker nhận từ mạng/đĩa (bỏ `path`, main tự gán lại). */
export function cleanStickerRef(raw: unknown): StickerRef | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const item = raw as Partial<StickerRef>;
  const pack = String(item.pack ?? "").trim().slice(0, 80);
  const id = String(item.id ?? "").trim().slice(0, 160);
  if (!pack || !id) return undefined;
  const builtin = builtinSticker(pack, id);
  if (builtin) return { pack, id, label: builtin.label };
  if (pack === "emoji" || pack === "word") return undefined;
  const hash = String(item.hash ?? "").toLowerCase();
  const ext = stickerExt(`x.${String(item.ext ?? "")}`);
  if (!/^[a-f0-9]{40}$/.test(hash) || !ext) return undefined;
  const label = String(item.label ?? "").replace(/\s+/g, " ").trim().slice(0, 60) || "Sticker";
  return { pack, id, label, hash, ext };
}

export function stickerLabel(sticker: StickerRef): string {
  const builtin = builtinSticker(sticker.pack, sticker.id);
  if (builtin?.emoji && builtin.label !== builtin.emoji) return `Sticker ${builtin.emoji} ${builtin.label}`;
  if (builtin?.emoji) return `Sticker ${builtin.emoji}`;
  return `Sticker ${sticker.label}`;
}
