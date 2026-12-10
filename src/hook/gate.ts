/**
 * Hook PreToolUse/PostToolUse của Claude CLI. Chạy bằng chính Electron (ELECTRON_RUN_AS_NODE=1),
 * nên máy không cần cài node. Gọi về app qua HTTP local và in câu trả lời của app ra stdout.
 *   pre:  app có thể giữ request tới khi chủ máy bấm Cho phép/Từ chối.
 *   post: app trả ý kiến chủ máy vừa gửi thêm (additionalContext).
 * Không liên lạc được app ở bước pre → từ chối (đóng an toàn), vì agent đang chạy cờ bỏ qua mọi bước duyệt.
 */
import http from "node:http";

const stage = process.argv[2] === "post" ? "post" : "pre";
const base = process.env.LAN_GATE_URL || "";
const token = process.env.LAN_GATE_TOKEN || "";

function finish(body: string): void {
  process.stdout.write(body, () => process.exit(0));
}

function refuse(reason: string): void {
  if (stage === "post") {
    finish("{}");
    return;
  }
  finish(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason },
    }),
  );
}

function send(payload: string): void {
  let url: URL;
  try {
    url = new URL(`${base.replace(/\/+$/, "")}/${stage}`);
  } catch {
    refuse("LAN Agents: thiếu địa chỉ cổng duyệt, nên lệnh này không được chạy.");
    return;
  }
  if (url.hostname !== "127.0.0.1" || !token) {
    refuse("LAN Agents: cổng duyệt không hợp lệ, nên lệnh này không được chạy.");
    return;
  }
  const req = http.request(
    url,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "content-length": Buffer.byteLength(payload),
        authorization: `Bearer ${token}`,
      },
    },
    (res) => {
      let text = "";
      res.setEncoding("utf8");
      res.on("data", (chunk: string) => {
        text += chunk;
      });
      res.on("end", () => {
        if (res.statusCode !== 200) {
          refuse(`LAN Agents từ chối (${res.statusCode}).`);
          return;
        }
        try {
          JSON.parse(text);
        } catch {
          refuse("LAN Agents trả lời không hợp lệ.");
          return;
        }
        finish(text);
      });
    },
  );
  req.on("error", () => refuse("Không liên lạc được LAN Agents để xin duyệt, nên lệnh này không được chạy."));
  req.end(payload);
}

let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk: string) => {
  input += chunk;
});
process.stdin.on("end", () => send(input.trim() || "{}"));
process.stdin.on("error", () => refuse("LAN Agents không đọc được yêu cầu tool."));
