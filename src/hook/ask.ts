/**
 * Lệnh agent chạy để hỏi chủ máy: ask.js <url> "câu hỏi // lựa chọn …"  hoặc  ask.js <url>/<id> để chờ tiếp.
 * Chạy bằng chính Electron (ELECTRON_RUN_AS_NODE=1). Không dùng curl: curl.exe trên Windows đọc đối số theo
 * bảng mã ANSI nên mất dấu tiếng Việt, còn node đọc đối số dạng Unicode.
 * In thẳng câu trả lời của app (text) ra stdout cho agent đọc.
 */
import http from "node:http";

const [target = "", ...words] = process.argv.slice(2);
const question = words.join(" ").trim();

function finish(text: string): void {
  process.stdout.write(`${text.trim()}\n`, () => process.exit(0));
}

let url: URL | null = null;
try {
  url = new URL(target);
} catch {
  url = null;
}
if (!url || url.hostname !== "127.0.0.1" || !url.pathname.startsWith("/agent-ask/")) {
  finish("Lệnh hỏi chủ máy sai địa chỉ. Tự chọn hướng an toàn nhất, làm tiếp và nói rõ giả định.");
} else {
  const body = Buffer.from(question, "utf8");
  const req = http.request(
    url,
    { method: "POST", headers: { "content-type": "text/plain; charset=utf-8", "content-length": body.length } },
    (res) => {
      let text = "";
      res.setEncoding("utf8");
      res.on("data", (chunk: string) => {
        text += chunk;
      });
      res.on("end", () => finish(text || "LAN Agents không trả lời. Tự chọn hướng an toàn nhất, làm tiếp và nói rõ giả định."));
    },
  );
  req.on("error", () => finish("Không liên lạc được LAN Agents để hỏi chủ máy. Tự chọn hướng an toàn nhất, làm tiếp và nói rõ giả định."));
  req.end(body);
}
