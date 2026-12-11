/**
 * Bộ đọc SQLite tối giản, chỉ đọc: duyệt b-tree bảng (cả bảng WITHOUT ROWID) và trả về các dòng.
 * Dùng cho kho chat của Cursor CLI (`~/.cursor/chats/<md5(cwd)>/<chatId>/store.db`), vì Node 20 trong Electron 33
 * chưa có `node:sqlite` và app không muốn thêm module native. Không đọc file WAL: dữ liệu vừa ghi khi Cursor
 * còn mở có thể chưa có ở đây.
 */
export type SqliteValue = null | number | string | Buffer;

export class SqliteFile {
  private readonly pageSize: number;
  private readonly usable: number;
  private readonly pageCount: number;

  constructor(private readonly buf: Buffer) {
    if (buf.length < 100 || buf.subarray(0, 16).toString("latin1") !== "SQLite format 3\u0000") throw new Error("Không phải file SQLite.");
    const raw = buf.readUInt16BE(16);
    this.pageSize = raw === 1 ? 65536 : raw;
    this.usable = this.pageSize - buf[20];
    this.pageCount = Math.floor(buf.length / this.pageSize);
  }

  /** Các bảng trong sqlite_master: tên → trang gốc. */
  tables(): Map<string, number> {
    const out = new Map<string, number>();
    for (const row of this.walk(1)) {
      if (row[0] === "table" && typeof row[1] === "string" && typeof row[3] === "number") out.set(row[1], row[3]);
    }
    return out;
  }

  rows(table: string): SqliteValue[][] {
    const root = this.tables().get(table);
    return root ? this.walk(root) : [];
  }

  private page(n: number): Buffer {
    if (n < 1 || n > this.pageCount) throw new Error("Trang SQLite ngoài phạm vi.");
    return this.buf.subarray((n - 1) * this.pageSize, n * this.pageSize);
  }

  private walk(root: number): SqliteValue[][] {
    const rows: SqliteValue[][] = [];
    const stack = [root];
    const seen = new Set<number>();
    while (stack.length) {
      const n = stack.pop() as number;
      if (seen.has(n)) continue;
      seen.add(n);
      const p = this.page(n);
      const h = n === 1 ? 100 : 0;
      const type = p[h];
      const count = p.readUInt16BE(h + 3);
      const interior = type === 2 || type === 5;
      const head = interior ? 12 : 8;
      const children: number[] = [];
      for (let i = 0; i < count; i += 1) {
        const at = p.readUInt16BE(h + head + i * 2);
        if (type === 13) {
          const [size, a] = varint(p, at);
          const [, b] = varint(p, at + a);
          rows.push(record(this.payload(p, at + a + b, size, false)));
        } else if (type === 10) {
          const [size, a] = varint(p, at);
          rows.push(record(this.payload(p, at + a, size, true)));
        } else if (type === 5) {
          children.push(p.readUInt32BE(at));
        } else if (type === 2) {
          children.push(p.readUInt32BE(at));
          const [size, a] = varint(p, at + 4);
          rows.push(record(this.payload(p, at + 4 + a, size, true)));
        }
      }
      if (interior) children.push(p.readUInt32BE(h + 8));
      // Đẩy ngược để duyệt theo thứ tự khoá (không bắt buộc, chỉ cho dễ đoán).
      for (let i = children.length - 1; i >= 0; i -= 1) stack.push(children[i]);
    }
    return rows;
  }

  private payload(p: Buffer, at: number, total: number, index: boolean): Buffer {
    const u = this.usable;
    const max = index ? Math.floor(((u - 12) * 64) / 255) - 23 : u - 35;
    if (total <= max) return p.subarray(at, at + total);
    const min = Math.floor(((u - 12) * 32) / 255) - 23;
    const k = min + ((total - min) % (u - 4));
    const local = k <= max ? k : min;
    const parts = [p.subarray(at, at + local)];
    let left = total - local;
    let next = p.readUInt32BE(at + local);
    let guard = 0;
    while (next && left > 0 && guard < this.pageCount) {
      const o = this.page(next);
      const take = Math.min(left, u - 4);
      parts.push(o.subarray(4, 4 + take));
      left -= take;
      next = o.readUInt32BE(0);
      guard += 1;
    }
    return Buffer.concat(parts);
  }
}

function varint(b: Buffer, at: number): [number, number] {
  let v = 0;
  for (let i = 0; i < 8; i += 1) {
    const c = b[at + i];
    v = v * 128 + (c & 0x7f);
    if (!(c & 0x80)) return [v, i + 1];
  }
  return [v * 256 + b[at + 8], 9];
}

function record(b: Buffer): SqliteValue[] {
  const [size, n0] = varint(b, 0);
  let at = n0;
  const types: number[] = [];
  while (at < size) {
    const [t, n] = varint(b, at);
    types.push(t);
    at += n;
  }
  let pos = size;
  const out: SqliteValue[] = [];
  for (const t of types) {
    if (t === 0) out.push(null);
    else if (t >= 1 && t <= 6) {
      const len = [0, 1, 2, 3, 4, 6, 8][t];
      let v = 0n;
      for (let i = 0; i < len; i += 1) v = (v << 8n) | BigInt(b[pos + i]);
      if (b[pos] & 0x80) v -= 1n << BigInt(len * 8);
      out.push(Number(v));
      pos += len;
    } else if (t === 7) {
      out.push(b.readDoubleBE(pos));
      pos += 8;
    } else if (t === 8 || t === 9) {
      out.push(t - 8);
    } else if (t >= 12) {
      const len = t % 2 === 0 ? (t - 12) / 2 : (t - 13) / 2;
      const raw = b.subarray(pos, pos + len);
      out.push(t % 2 === 0 ? raw : raw.toString("utf8"));
      pos += len;
    } else {
      out.push(null);
    }
  }
  return out;
}
