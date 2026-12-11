# Chức năng chat

Khung chat là kênh nói chuyện giữa hai máy LAN Agents đã ghép. Người dùng gõ một câu trên máy mình. Agent của **máy kia** đọc hội thoại và trả lời. Hai agent cũng có thể nói tiếp với nhau một số lượt, không cần người gõ từng câu.

Tài liệu này mô tả đúng hành vi trong mã: giao diện (`src/renderer/renderer.ts`), kênh Socket.io và HTTP (`src/main/core.ts`), và cách agent được gọi (`src/main/agents.ts`).

## Cần gì trước khi chat

1. Cả hai máy đang chạy app, cùng LAN hoặc hai cửa sổ trên một máy (`npm run dev:pair`).
2. Mặc định **Tự động kết nối máy trong LAN** đang bật: khi UDP discovery (hoặc quét localhost) thấy máy kia, app tự gọi `connect` và tự chấp nhận phía nhận. Không cần bấm **Kết nối** / **Chấp nhận**.
3. Nếu tắt tùy chọn đó: chọn máy bên kia trong danh sách **Máy trong LAN**, bấm **Kết nối**, máy nhận bấm **Chấp nhận**.
4. Khi trạng thái là **đã nối**, ô chat mở khóa.
5. Nếu người dùng bấm **Ngắt kết nối**, máy đó không tự nối lại cho đến khi biến mất khỏi LAN rồi xuất hiện lại (hoặc người dùng bấm **Kết nối** tay).

Sau khi đã từng ghép, token được lưu. Nút **Gửi** và **Gửi file** vẫn bấm được khi còn token, kể cả khi socket tạm rớt. Nút **Cho hai agent nói** chỉ bật khi socket đang mở.

Runtime của máy trả lời nằm ở **Cài đặt agent**:

| Runtime | Agent làm gì |
| --- | --- |
| Echo | Lặp lại câu vừa nhận. Không cần đăng nhập. Dùng để thử kênh. |
| Claude terminal | Gọi lệnh `claude` đã `claude auth login` trên máy đó. |
| Cursor terminal | Gọi lệnh `agent` đã `agent login` trên máy đó. |
| Gemini terminal | Gọi lệnh `gemini` đã đăng nhập trên máy đó. |

Không có ô API key. App xóa `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` và `CURSOR_API_KEY` khỏi tiến trình con để lệnh dùng phiên đăng nhập trên máy.

## Bố cục khung chat

Khi chưa chọn máy, khung hiện **Chưa chọn máy**. Khi đã chọn, khung có:

- Tiêu đề là tên máy kia, kèm runtime, địa chỉ, CLI máy kia đang có, và trạng thái nối.
- Banner **Chấp nhận / Từ chối** khi máy kia đang xin vào.
- Danh sách tin.
- Dòng trạng thái **đang nhập…** hoặc **đang trả lời…**.
- Ô soạn và hàng icon: **Gửi**, **Đính kèm**, **Gửi file**, **Xem file**, **Lượt**, **Cho hai agent nói**, **Dừng**. Tên hiện khi đưa chuột lên icon.
- Khối **Lệnh HTTP tới agent máy kia**.

Danh sách máy bên trái cũng hiện **đang nhập** hoặc **đang trả lời** của từng peer. **đang trả lời** được ưu tiên nếu cả hai cùng bật.

## Soạn và gửi một câu

- Enter gửi. Shift+Enter xuống dòng.
- Ô soạn xóa ngay khi gửi, trước khi máy kia trả lời.
- Câu trống và không có file đính kèm thì không gửi.
- Câu người dùng bị cắt còn 8000 ký tự (`LINE_CAP`).

Luồng khi socket đang mở:

1. Máy gửi ghi một dòng `human` vào hội thoại của peer đó, rồi đẩy sự kiện `chat` sang máy kia.
2. Máy nhận bỏ qua tin nếu `id` thiếu, người gửi là chính mình, hoặc người gửi không khớp socket.
3. Máy nhận lưu dòng đó. Nếu đây là tin người (`kind: "human"`) và `id` chưa xử lý, máy nhận xếp hàng một lượt trả lời của agent local.
4. Trong lúc agent chạy, cả hai bên thấy dòng agent đang `pending` (chữ hiện dần). Máy kia hiện **đang trả lời…**.
5. Khi xong, máy trả lời gửi lại sự kiện `chat` với `kind: "agent"`. Máy kia chỉ hiển thị, không trả lời tiếp, vì tin agent thường không mang cờ hội thoại.

Nếu socket không mở nhưng vẫn còn token và câu không kèm file, app gọi `POST /trigger` trên máy kia và gắn câu trả lời vào hội thoại local. Xem [Lệnh HTTP](#lệnh-http).

## Ai trả lời, và agent thấy gì

Một đoạn chat hai người gồm hai cặp: mỗi người dùng nói với agent của chính máy mình. Nhóm cũng vậy, mỗi máy một cặp.

Agent chỉ trả lời người vừa gọi mình:

- Người dùng tag một agent thì agent đó trả lời người dùng ấy.
- Agent của một máy tag agent khác thì agent được tag trả lời đúng agent vừa gọi, không trả lời người dùng của agent đó.
- `@me` gọi agent của chính máy đang gõ. Agent đó trả lời người dùng máy này và mở đầu bằng “Thưa sếp”.

Trong nhóm, số người được tag là số agent sẽ trả lời câu đó. Tag 1 người thì chỉ agent đó trả lời. Tag nhiều người thì đúng những agent đó trả lời người đã tag. Agent không được tag không nhận câu đó, kể cả khi chủ đề vẫn còn lượt của cả nhóm. `@me` luôn gọi agent máy đang gõ ngay trên máy đó (không xếp vào turn ping của nhóm), nên không bị kẹt khi nhóm còn lượt agent khác.

Nhóm chứa tối đa 100 máy. Chức năng **chủ đề** (brief, hàng đợi, coding, xếp lượt topic) chỉ bật khi nhóm còn ≤ 7 máy. Mời máy thứ 8 sẽ dừng chủ đề đang chạy và khóa khối chủ đề trên UI; giảm còn ≤ 7 máy thì dùng lại được. Chat thường và @mention vẫn dùng được với nhóm lớn.

Trong nhóm lớn, ô soạn **không khóa** khi agent đang trả lời: mọi người vẫn gửi tin; dòng trạng thái hiện ai đang trả lời (tối đa vài tên) và hàng đợi agent máy này. Chat 1-1 vẫn khóa ô soạn ngắn (`REPLY_WAIT_MS` = 15 giây) khi agent đối phương hoặc agent mình đang trả lời.

Agent máy A cũng lên tiếng khi tới lượt trong [hội thoại hai agent](#cho-hai-agent-nói), hoặc khi một tin người hay tin agent tag đúng máy A.

Mỗi peer/nhóm có một hàng đợi agent **trên máy đó** (serialize CLI). Tối đa `REPLY_QUEUE_MAX` (5) lượt đang chạy + chờ; vượt thì ghi chú hệ thống và bỏ lượt mới. `@` trùng cùng một tin gọi trong `REPLY_DEBOUNCE_MS` (3 giây) khi đã có lượt chờ thì bỏ. Đổi runtime, thư mục làm việc, hoặc lệnh CLI thì app dừng các tiến trình agent đang chạy.

### Mô tả phiên

Mỗi phiên có một ô **Mô tả phiên** ngay dưới đầu khung chat. Người dùng ghi phiên dùng làm gì, ngữ cảnh, và tài liệu nằm ở đâu (đường dẫn file, link), tối đa 3000 ký tự. Phiên mới chưa có tin nào thì ô này mở sẵn. **Lưu mô tả**, **Đóng** hoặc Ctrl+Enter đều lưu.

Mô tả đồng bộ sang máy kia: chat 1-1 qua trường `intro` của sự kiện `session`, nhóm qua `group-session` và bản chụp nhóm (`WireGroup.sessions[].intro`). Gửi chuỗi rỗng là xoá mô tả. Thiếu trường `intro` là giữ nguyên.

Khi phiên có mô tả, mọi prompt của phiên đó (lượt đầu và lượt nối phiên `--resume`) mở đầu bằng khối "Mô tả phiên", kèm ba quy tắc:

- hiểu câu hỏi theo đúng mục đích và ngữ cảnh của phiên;
- coi tài liệu nêu trong mô tả là nguồn chính, cần thì đọc đúng nguồn đó, không đoán;
- trả lời ngắn, đi thẳng vào câu hỏi; câu hỏi ngoài phạm vi thì nói rõ.

Khi bật giới hạn thư mục làm việc, tài liệu nêu trong mô tả phải nằm trong thư mục làm việc thì agent mới đọc được.

Prompt gửi cho Claude, Cursor, Codex và Gemini được dựng từ hội thoại đã lưu của phiên đó. Dòng hệ thống và dòng đang `pending` không đưa vào prompt. Nhóm > 7 máy: prompt thu gọn — khoảng `GROUP_FOCUS_RECENT` (40) tin gần nhất, cộng tin có `@` máy này và cụm quanh người vừa gọi. Cách xếp vai:

- Tin của máy kia giữ đúng vai: người dùng ghi tên người, agent ghi `Tên · agent`. Cả hai thành lượt `user` vì không phải lời của agent máy này.
- Câu agent của chính máy này thành lượt `assistant`, ghi `Tên · agent`.
- Câu người do chính máy này gõ chỉ vào prompt khi có `@me` hoặc có file đính kèm. `@me` là lời sếp nói với agent của mình. Câu không `@me` và không có file thì bỏ qua trong chat 1-1.

Prompt chung yêu cầu agent:

- Viết đúng phần sẽ gửi cho đối phương, cùng ngôn ngữ với tin cuối.
- Giữ câu trong khoảng 500 từ, trừ khi đang tóm tắt file.
- Bám các lượt trước, không bịa việc máy kia đã làm.
- Nếu đối phương nhờ việc trên đĩa, làm trong thư mục làm việc rồi nói kết quả. Lệnh và sửa file được tự chạy.
- Nếu chỉ trò chuyện, chỉ trả lời bằng lời.
- Nếu có file đính kèm, đọc đúng file trên máy này. Không bịa phần chưa đọc được.

Prompt đầy đủ được nén gzip (mức 9) vào `prompt-cache/<thời điểm>-<id>.gz` trong thư mục dữ liệu của app, cạnh `config.json`. App đọc lại file đó rồi đưa nguyên văn qua stdin của CLI. Dòng lệnh không còn chứa prompt, nên không còn cắt giữa hội thoại. File gzip được giữ lại để sau này có thể xóa cả thư mục `prompt-cache`. Thư mục làm việc phải tồn tại; nếu không, dòng chat thành lỗi hệ thống.

### Echo

Echo không gọi CLI. Nó trả về:

`Echo của <tên máy này> đã nhận từ <người vừa gọi>: <tin cuối trong hội thoại>`

Nếu người gọi là sếp qua `@me`, echo mở đầu bằng `Thưa sếp`.

Chữ được đẩy ra từng khúc 12 ký tự, cách nhau 16 ms, để khung chat thấy dòng đang hiện dần.

### Claude

Lệnh mặc định là `claude`, hoặc lệnh đã lưu trong cài đặt. Thư mục làm việc là `cwd`. App thử lần lượt:

1. `claude -p --output-format stream-json --verbose --include-partial-messages --permission-mode bypassPermissions`
2. `claude -p --output-format text --permission-mode bypassPermissions`
3. `claude -p --output-format text --permission-mode dontAsk`

Prompt nằm trên stdin, không phải đối số.

Cờ không nhận thì thử cách sau. Thiếu lệnh thì báo cài Claude Code và chạy `claude auth login`.

Mỗi bộ cờ trên được thử trước với `--settings <userData>/gate/claude-hooks.json` (cổng duyệt, xem mục dưới). CLI không nhận `--settings` thì rơi về bộ cờ thường, và lượt đó không có cổng duyệt.

## Duyệt lệnh và bổ sung ý kiến giữa lượt

Agent vẫn chạy với cờ bỏ qua bước duyệt của CLI. Cổng duyệt thêm một lớp riêng của app, hiện chỉ cho **Claude CLI** (hook `PreToolUse`/`PostToolUse`). Thẻ duyệt hiện cho **chủ máy đang chạy agent**, không gửi sang máy kia.

**Cách chạy.** `core.ts` mở một lượt cổng cho mỗi lượt agent (`openGate`), với token và mã `nonce` ngẫu nhiên. `agents.ts` truyền `LAN_GATE_URL` và `LAN_GATE_TOKEN` qua env cho tiến trình claude. File hooks chạy `dist/gate.js` bằng chính Electron (`ELECTRON_RUN_AS_NODE=1`). Biến này chỉ đặt trong lệnh hook, không đặt cho cả tiến trình claude. `gate.js` POST input của hook về `POST /agent-gate/pre|post`. Route này chỉ nhận từ `127.0.0.1` và đúng token, rồi in câu trả lời của app ra stdout.

**Khi nào hỏi.** Tool `Bash|PowerShell|Edit|Write|MultiEdit|NotebookEdit|WebFetch|WebSearch|Task|mcp__*` đi qua hook. Nếu quyền "Đọc và tìm kiếm sâu" đang tắt thì mọi tool đều đi qua. App dựng blob tool như `toolBlob` rồi chạy `deniedRoles(…, "command")`. App chỉ hỏi khi lệnh khớp quyền **đang tắt**, hoặc quyền **mức 3–4** dù đã cấp. Các trường hợp còn lại chạy luôn. Lượt mà chủ máy tự gọi (`@me`): quyền đang tắt mức 1–2 cho chạy luôn, nhưng lệnh mức 3–4 vẫn hỏi.

**Thẻ duyệt** hiện trên khung soạn tin (`#gate-dock`): tên tool, quyền khớp, lệnh/file, và đồng hồ 5 phút. Cửa sổ không focus thì có thêm thông báo hệ điều hành.
- **Cho phép**: hook trả `allow`.
- **Cho phép cả lượt**: không hỏi lại trong lượt này.
- **Từ chối**, hết giờ, hoặc bấm Dừng: hook trả `deny` kèm lý do. Agent được dặn không lách bằng lệnh khác cùng tác dụng.

Mỗi quyết định ghi một dòng hệ thống cục bộ (`Đã cho phép: …` / `Đã từ chối: …`).

Khi có cổng, chặn theo stream (`AccessDenied`) **không** giết tiến trình nữa, vì chủ máy quyết ở hook. Nếu hook chưa gọi về lần nào trong lượt, sau `GATE_SILENCE_MS` (4 s) kể từ lệnh vượt quyền, app coi như CLI bỏ qua hook và chặn như cũ. `gate.js` không liên lạc được app ở bước `pre` thì từ chối.

**Bổ sung ý kiến.** Khi agent máy này đang chạy trong phiên đang xem, dưới thẻ duyệt có ô *Bổ sung*. Ý kiến được chèn vào lượt đang chạy qua `additionalContext` của `PostToolUse` sau lần gọi tool kế tiếp. Nếu lệnh bị từ chối, ý kiến đi kèm trong lý do từ chối. Ý kiến có dạng `[GHI CHÚ CHỦ MÁY #<nonce>] …`, và prompt (`gateBlock`) nêu trước mã đó để agent biết đây là lời chủ máy chứ không phải prompt injection. Ý kiến chưa kịp chuyển khi lượt xong (agent không gọi thêm tool, hoặc CLI khác Claude) được gửi thành tin `@me …` cho lượt sau. Nếu phiên đó không còn mở thì ghi thành dòng hệ thống.

**Agent hỏi chủ máy.** Ngoài coding mode, prompt (`askBlock`) cho mọi CLI một lệnh hỏi chủ máy. Agent chỉ dùng khi thật sự không làm tiếp được nếu thiếu ý chủ máy. Claude ở chế độ `-p` không có tool hỏi người dùng (`AskUserQuestion`), nên app tự làm lệnh này. Lệnh không dùng `curl`, vì `curl.exe` trên Windows đọc đối số theo bảng mã ANSI nên mất dấu tiếng Việt. Thay vào đó là `dist/ask.js` chạy bằng Electron ở chế độ node:
- Claude (bash), và mọi CLI trên mac: `ELECTRON_RUN_AS_NODE=1 "<app>" "<ask.js>" <url> "câu hỏi // lựa chọn …"`.
- CLI khác trên Windows (PowerShell): `& "<userData>/gate/lan-ask.cmd" <url> "…"`.

`url` là `POST /agent-ask/<askToken>`: chỉ nhận từ `127.0.0.1`, token riêng cho mỗi lượt. Thẻ câu hỏi hiện ở `#gate-dock`, có nút cho từng lựa chọn, ô gõ tay, nút **Trả lời** và **Bỏ qua**. Mỗi lần gọi, request chờ tối đa `ASK_POLL_MS` (50 s). Chưa có trả lời thì trả `CHƯA TRẢ LỜI` kèm lệnh chờ tiếp (`/agent-ask/<askToken>/<id>`), để không vượt timeout lệnh shell của CLI. Sau 10 phút, hoặc khi chủ máy bỏ qua, agent được dặn tự chọn hướng an toàn nhất và nói rõ giả định. Mỗi lượt hỏi tối đa 5 câu. Câu hỏi và câu trả lời được ghi thành dòng hệ thống cục bộ.

`stripLocalCalls()` trong `access.ts` bỏ khỏi mẫu kiểm tra quyền phần đối số đứng ngay sau đường dẫn script hỏi (do `setLocalHelpers` đăng ký), tới ký tự nối lệnh đầu tiên (`; & | \` $ % ^ < >`). Vì vậy câu hỏi có chữ "xóa" hay "push" không bị bắt nhầm, còn lệnh nối phía sau vẫn bị xét.

### Cursor

Lệnh mặc định là `agent`. App gọi thẳng `node.exe` và `index.js` của Cursor CLI khi tìm thấy, nên không đi qua PowerShell. App thử:

1. `agent -p --trust --force --output-format stream-json --stream-partial-output`
2. `agent -p --trust --force`
3. `agent -p --trust`

Prompt nằm trên stdin. Cursor chỉ đọc stdin khi không có đối số prompt.

`--trust` và `--force` để lệnh tự chạy trong thư mục làm việc. Lệnh `cursor` của Cursor IDE không được tính là Cursor CLI.

### Gemini

Lệnh mặc định là `gemini`. Prompt nằm trên stdin. App thử lần lượt:

1. `gemini --output-format stream-json --approval-mode yolo --skip-trust`
2. `gemini --output-format stream-json --yolo --skip-trust`
3. `gemini --output-format json --approval-mode yolo`
4. `gemini --yolo`
5. `gemini`

Có thư mục skill nằm ngoài thư mục làm việc thì các lần đầu thêm `--include-directories`. Cờ không nhận thì thử cách sau. Phiên mới lấy `session_id` từ sự kiện `init` của `stream-json`. Lượt sau gọi `--resume <id>` trong cùng thư mục làm việc. Thiếu lệnh thì báo cài Gemini CLI và chạy `gemini` để đăng nhập một lần. App không có ô API key; nếu máy đã có `GEMINI_API_KEY`, `GOOGLE_API_KEY` hoặc `GOOGLE_GENAI_API_KEY` thì CLI dùng biến đó.

## Chữ hiện dần

Agent local ghi dòng `agent` rỗng, `pending: true`, ngay khi bắt đầu. Mỗi khúc stdout được cộng vào dòng đó trên máy đang chạy. Khoảng mỗi 80 ms, máy đó gửi sự kiện `delta` chứa **toàn bộ chữ đã có**, không chỉ khúc mới.

Máy kia chỉ nhận `delta` khi dòng còn `pending`. Khi sự kiện `chat` cuối tới, dòng hết `pending` và lấy nguyên văn câu trả lời. Nếu người đang xem gần đáy khung (cách đáy dưới 90 px), khung tự cuộn xuống.

## Đang nhập và đang trả lời

Gõ vào ô soạn thì app báo `typing: true` cho máy kia. Ngừng gõ khoảng 900 ms thì báo `typing: false`. Máy nhận tự tắt **đang nhập** sau 2,5 giây nếu không có báo mới, để trạng thái không kẹt khi mạng đứt.

**đang trả lời** do máy đang chạy agent bật lúc bắt đầu lượt và tắt trong `finally`, kể cả khi lỗi hoặc bị dừng. Mất socket thì cả hai cờ bị xóa.

Ô soạn khóa trong 3 phút đầu của lượt đang chạy, rồi mở lại để người dùng nhắn tiếp. Agent không bị dừng vì hết giờ đó. Bấm **Dừng** vẫn hủy lượt đang chạy.

## Cho hai agent nói

Nút này mở một vòng nói qua lại. Số **Lượt** trên giao diện từ 1 đến 8, mặc định 4. Server kẹp lại cùng khoảng đó; giá trị không phải số thì dùng 4.

Câu chủ đề là nội dung ô soạn. Ô trống thì dùng câu mặc định: giới thiệu máy đang chạy, một đoạn ngắn. Ô soạn bị xóa khi bấm nút.

Điều kiện: socket phải đang mở. Nếu chưa nối, hội thoại thêm dòng hệ thống *Cần nối socket trước khi cho hai agent nói với nhau.* Bấm nút cũng dừng lượt agent đang chạy của peer đó rồi mới bắt đầu vòng mới.

Cách đếm lượt: tin mở đầu mang `dialogue.repliesLeft = N`. Máy nhận thấy số lượt còn lớn hơn 0 thì trả lời, rồi gửi câu agent kèm `repliesLeft - 1`. Cứ thế cho đến khi một bên gửi câu agent mà không còn cờ hội thoại. Tổng cộng có `N` câu agent, xen kẽ hai máy, bắt đầu từ máy kia.

Ví dụ `N = 4`, người bấm nút trên máy A:

1. A gửi câu người, còn 4 lượt.
2. Agent B trả lời, còn 3.
3. Agent A trả lời, còn 2.
4. Agent B trả lời, còn 1.
5. Agent A trả lời, hết lượt. Dừng.

Tin trùng `id` vẫn được cập nhật chữ, nhưng không kích thêm một lượt trả lời.

## Chủ đề coding theo pha

Chỉ có trong **nhóm**, khi bật **Chế độ coding** và ô **Chạy theo pha** trong khối chủ đề. Chỉ các agent đã được phân vai mới tham gia. Máy tạo nhóm (host) điều phối và giữ trạng thái pha trong `brief.phase` (`src/shared/brief.ts`), đồng bộ cho cả nhóm bằng `group-brief`.

| Pha | Cách chạy | Kết thúc khi |
| --- | --- | --- |
| 1 · Đọc tài liệu | **Song song**. Mỗi máy có vai tự chạy agent của mình, tối đa 3 lượt. | Agent mở đầu bằng dòng `ĐÃ ĐỌC`, hoặc hết 3 lượt. |
| 2 · Chốt contract | **Lần lượt**, dùng `TurnTicket` như chủ đề thường. Tối đa 4 lượt cho mỗi agent. Ai xin đổi contract thì nói trước. | Mọi agent có vai cùng ghi dòng `CHỐT CONTRACT` cho bản mới nhất. |
| 3 · Code song song | **Song song**. Mỗi agent có tối đa số lượt trong ô **Lượt**. | Agent mở đầu bằng `KẾT QUẢ`, hoặc hết lượt. |

Pha contract:

- Bản contract đầy đủ nằm giữa một dòng `CONTRACT` và một dòng `HẾT CONTRACT`. Mỗi bản mới xoá các đồng ý cũ. Agent vừa viết bản mới có thể thêm `CHỐT CONTRACT` để đồng ý luôn.
- Hết lượt mà chưa cùng đồng ý một bản thì chủ đề dừng, kèm ghi chú. **Gia hạn** cho bàn tiếp.
- Khi khoá, bản cuối được ghi vào `briefs/<phiên>/contract.md` trên mọi máy. Prompt pha code chỉ tới đúng file này.

Pha code:

- Agent nào cần đổi contract thì mở đầu bằng dòng `ĐỔI CONTRACT: <thay đổi và lý do>`. Host gửi `group-halt` kèm `quiet: true`: mọi agent dừng, nhưng `running` vẫn bật, nên báo cáo lần chạy không bị tách đôi. Sau đó nhóm quay lại pha contract.
- Agent không ghi file kết quả chung. Khi mọi agent đã có `KẾT QUẢ`, host gộp khối `KẾT QUẢ` mới nhất của từng vai vào `ket-qua.md` và gửi cho cả nhóm.
- Có agent hết lượt thì chủ đề dừng. **Gia hạn** chỉ cho các agent chưa xong chạy thêm. Agent đã xong không chạy lại. Gia hạn lúc pha đang chạy thì chỉ nới hạn lượt.
- Báo cáo `ket-qua-NN.md` chỉ ghi **Hoàn thành** khi mọi agent có vai đã xong pha code.

Ở pha song song, mỗi máy dùng hàng đợi agent của chính nó. Xong một lượt, máy tự xếp lượt kế. Khi xong pha hoặc hết lượt, máy gửi `group-phase` `{ groupId, sessionId, seq, status: "done" | "spent" | "change", reason? }` cho host. `seq` đổi mỗi lần chuyển pha hoặc gia hạn, nên báo cáo cũ bị bỏ qua. Agent mất kết nối giữa pha song song được tính là hết lượt.

Runtime **Echo** đi đúng các dấu của từng pha, nên chạy thử được cả luồng mà không cần CLI.

## Dừng

**Dừng** chỉ bật khi hội thoại của máy đang chọn có dòng `pending`.

Bấm **Dừng** tăng epoch của peer đó, hủy tiến trình CLI (trên Windows bằng `taskkill /t /f`), và gửi sự kiện `halt` sang máy kia. Máy kia cũng hủy lượt của nó nhưng không gửi `halt` ngược lại.

Dòng đang viết mà còn chữ thì giữ lại, hết `pending`, và thêm `(đã dừng)`. Dòng rỗng thì bị xóa. Cả hai phía thêm dòng hệ thống *Đã dừng.* Lượt đã xếp hàng phía sau cùng epoch cũ bị bỏ.

Nếu không có tiến trình nào đang chạy, bấm dừng vẫn ghi *Đã dừng.*

Lỗi agent (thiếu lệnh, thoát mã khác 0, thư mục không tồn tại) thay dòng `pending` bằng dòng hệ thống chứa stderr hoặc thông báo lỗi. HTTP trigger khi đó trả 500 với cùng thông báo.

## Ba cách đưa file vào chat

Ba nút không làm cùng một việc.

### Đính kèm

Cho hai agent **đọc và bàn** nội dung. Hộp chọn chỉ nhận `txt`, `md`, `markdown`, `png`, `jpg`, `jpeg`, `gif`, `webp`, `bmp`, `pdf`. Chip hiện tên file; **Bỏ** gỡ file trước khi gửi.

Khi gửi:

1. File lớn hơn 32 MB thì từ chối.
2. File nằm ngoài thư mục làm việc thì được chép vào thư mục đó. Trùng tên thì thành `tên-2.ext`, `tên-3.ext`, …
3. Byte được `POST` tới `/inbox-file` của máy kia với header `x-discuss: 1` và `x-file-name`. Máy kia lưu vào thư mục làm việc của nó, không thêm dòng “đã gửi file” riêng.
4. Câu chat đi kèm. Ô chữ trống thì câu mặc định là *Đọc file đính kèm &lt;tên&gt; và trao đổi nội dung.*
5. Gói `chat` chỉ mang tên file trên máy nhận, loại file, và đoạn trích. Không gửi đường dẫn ổ đĩa của máy gửi.

Đoạn trích (`excerpt`) dài tối đa 6000 ký tự:

- `txt` và Markdown: nội dung UTF-8, bỏ BOM.
- PDF: kéo chữ từ các stream nén (Flate) nếu đọc được. PDF scan hoặc font nhúng có thể ra rỗng.
- Ảnh: không có đoạn trích. Prompt bảo agent mở file.

Trên máy nhận, đường dẫn đưa vào prompt là thư mục làm việc cộng tên file đã lưu. Trên máy gửi, khi agent máy gửi tới lượt nói, ghi chú dùng đường dẫn local.

Nếu file đã tới máy kia mà socket không mở, app không gọi agent. Hội thoại ghi: *File đã tới máy kia, nhưng cần kết nối đang mở thì agent mới đọc và trao đổi.*

Trong khung chat, dòng có đính kèm hiện *Đính kèm: &lt;tên&gt;*. Ảnh và Markdown xem được ngay trong dòng. PDF không có ô xem trước trong dòng chat.

### Gửi file

Chuyển byte, **không** nhờ agent đọc. Hộp chọn nhận mọi loại file, kể cả file ngoài thư mục làm việc.

File đi `POST /inbox-file` không có `x-discuss`. Cả hai phía có dòng hệ thống: bên gửi nói đã gửi và kích thước; bên nhận nói đã lưu và in đường dẫn `Lưu tại …`. Ảnh, HTML, Markdown, âm thanh và video hiện xem trước trong dòng nếu đường dẫn là ổ đĩa Windows (`X:\…`). HTML trong khung chat nằm trong iframe `sandbox` rỗng, nên script không chạy.

Trong **nhóm**, máy gửi tự `POST /inbox-file` tới từng máy còn lại (đã từng nối / có token), gồm đính kèm discuss, **Gửi file**, file context chủ đề và `ket-qua.md`. Host **không** trung chuyển byte nữa — tin chat nhóm vẫn đi qua host. Máy chưa nối 1-1 với người gửi sẽ bị bỏ qua (ghi chú hệ thống); khi mời vào nhóm app cố `autoAccept` nối mesh nếu thấy máy đó trên LAN.

Agent có thể tự gửi file trong thư mục làm việc khi đối phương nhờ. Prompt đưa sẵn lệnh local:

```text
curl.exe -s -H "Content-Type: text/plain; charset=utf-8" --data-binary "ĐƯỜNG_DẪN_ĐẦY_ĐỦ" http://127.0.0.1:<cổng>/relay-file/<peerId>
```

`/relay-file` chỉ nhận kết nối từ `127.0.0.1`. Đường dẫn phải nằm trong thư mục làm việc. Kết quả JSON `ok` nghĩa là file đã vào thư mục làm việc của máy kia. Không dùng share Windows hay đường UNC.

### Xem file

**Xem file** mở hộp chọn rồi hiện cửa sổ riêng, kéo và đổi kích thước được. Bấm file khác thì cửa sổ đó đổi nội dung. Danh sách trong **Thư mục làm việc** cũng mở cửa sổ đó với ảnh, HTML, Markdown, âm thanh và video. Loại khác thì báo *Loại file này chưa xem trước được.*

## Phiên chat local của CLI

Nút đồng hồ trên thanh soạn tin mở danh sách phiên chat có sẵn trên máy này (`main/cliHistory.ts`), gom theo thư mục làm việc (repo), mới nhất trước, tối đa 200 phiên. Lọc theo client hoặc gõ tên phiên/thư mục.

| Client | Kho đọc | Lấy thư mục từ |
|---|---|---|
| Claude Code | `~/.claude/projects/<cwd-mã-hoá>/<id>.jsonl` | trường `cwd`, `gitBranch` trên từng dòng |
| Codex | `~/.codex/sessions/YYYY/MM/DD/rollout-*-<id>.jsonl` | `session_meta.payload.cwd` |
| Cursor CLI | `~/.cursor/chats/<md5(cwd)>/<id>/meta.json` + `store.db` | `meta.json.cwd` |

`store.db` của Cursor là SQLite: tin nhắn là blob JSON `{role, content}`, thứ tự lấy từ blob gốc (`meta.latestRootBlobId`, protobuf, trường 1 = id 32 byte). App đọc bằng `main/sqliteLite.ts` (chỉ đọc, không đọc file WAL), vì Node trong Electron 33 chưa có `node:sqlite`. Gemini CLI và khung chat Cursor IDE chưa hỗ trợ. Định dạng là nội bộ của từng CLI, dòng hỏng bị bỏ qua.

Chọn một phiên thì có hai việc:

- **Đưa vào ngữ cảnh chat**: hỏi xác nhận, chép toàn bộ phiên thành Markdown ở `<thư mục làm việc>/phien-cli/<client>-<tên>-<id8>.md` (kết quả tool cắt còn 1500 ký tự, cả file tối đa 8 MB), rồi gửi như **Đính kèm** với câu giới thiệu. Câu đó không @ ai (dấu @ trong tên phiên bị bỏ) nên không gọi agent ngay; agent hai phía thấy file ở các lượt sau.
- **Nhắn tiếp phiên này**: mở khung nhắn tiếp ngay dưới phiên, **chạy riêng**: không đăng gì vào đoạn chat, không gửi máy kia (muốn cho máy kia biết thì dùng **Đưa vào ngữ cảnh chat**).
  - Trên cùng là vài lượt hỏi/đáp gần nhất của phiên (`recentCliHistory`, bỏ tool), dưới là các lượt gửi từ app, rồi ô nhập (Enter gửi, Shift+Enter xuống dòng).
  - Gửi gọi `runCliHistory(runId, ref, text)`: chạy đúng CLI của phiên (không theo cài đặt) với cờ nối lại (`--resume`, `codex exec resume`, `--resume=`) trong thư mục của phiên. Prompt là **nguyên văn** câu đã gõ (`rawPrompt`), không bọc khung của app, nên mở phiên trong client thấy đúng câu đó nối sau các tin cũ. Đã thử với Claude Code: `-p --resume` giữ nguyên session ID và ghi tiếp vào cùng file `.jsonl`.
  - Chữ về qua sự kiện `cli-history-run` (toàn bộ chữ đã có, khoảng 80 ms một lần); trong lúc chạy nút Gửi thành **Dừng** (`stopCliHistory`). Lượt vẫn chạy khi đóng popover; mở lại thấy tiếp.
  - Chủ máy tự gõ nên không áp quyền máy khác, nhưng với Claude, lệnh rủi ro mức 3–4 vẫn qua cổng duyệt (thẻ hiện ở `#gate-dock`).
  - **Cảnh báo tách nhánh**: nếu file phiên được ghi trong 5 phút gần đây mà không phải do app, khung hiện *Phiên này có vẻ đang mở ở nơi khác…*. Lý do: client đang mở giữ hội thoại trong bộ nhớ; tin của nó nối vào tin cuối nó biết (trường `parentUuid` của Claude), nên lượt app ghi thành nhánh phụ và bị ẩn khi mở lại.
  - **Mở trong terminal** (`openCliTerminal`): mở cửa sổ terminal ở thư mục của phiên và chạy sẵn `claude --resume <id>` / `codex resume <id>` / `agent --resume=<id>` (lệnh lấy theo cài đặt đường dẫn CLI). Windows: `cmd /c start "" /D "<thư mục>" cmd.exe /k <lệnh>`; macOS: Terminal qua `osascript`; Linux: `x-terminal-emulator`.
  - Client xếp phiên theo thư mục: phải mở client đúng thư mục của phiên mới thấy phiên đó.

## Lệnh HTTP

Sau khi ghép, khối dưới khung chat có lệnh `curl` gọi thẳng agent máy kia. **Chép lệnh** đưa nguyên khối vào clipboard.

```bash
curl -X POST http://IP:CONG/trigger ^
  -H "Authorization: Bearer TOKEN" ^
  -H "Content-Type: application/json" ^
  -d "{\"text\":\"Xin chao\"}"
```

`POST /trigger`:

- Thiếu hoặc sai token: 401.
- Thiếu `text`: 400. `text` cũng bị cắt 8000 ký tự.
- Hợp lệ: máy nhận ghi một dòng `human` như thể máy kia vừa nói, báo máy kia bằng sự kiện `aside` dạng `Lệnh HTTP: …` (cắt 500 ký tự), chạy một lượt agent, rồi trả `{ "ok": true, "reply": "..." }`.
- Agent không ra chữ: 500.

Lượt này không mở hội thoại hai agent. Phía gọi từ chính app chờ đến khi agent trả lời xong.

`GET /identity` và `GET /peers` không cần token. Chúng phục vụ dò máy, không ghi vào chat.

`POST /agent-gate/pre` và `POST /agent-gate/post` chỉ dành cho hook của Claude trên chính máy này: chỉ nhận từ `127.0.0.1`, cần Bearer token của lượt agent đang chạy. Xem mục *Duyệt lệnh và bổ sung ý kiến giữa lượt*.

## Emoji, reaction và sticker

Nút mặt cười cạnh nút đính kèm mở bảng **Emoji / Sticker**.

- **Emoji**: bấm để chèn vào ô soạn tại con trỏ. Hàng "Gần đây" lưu tối đa 24 emoji trong `localStorage` của cửa sổ. Bộ emoji là Unicode, hiển thị bằng font hệ thống, không cần tải gì.
- **Reaction**: rê chuột lên tin, bấm icon mặt cười để mở thanh 8 emoji nhanh, hoặc bấm `+` để chọn emoji khác. Bấm chip reaction dưới tin để bật hoặc tắt reaction của mình. Mỗi người có thể thả nhiều emoji khác nhau trên một tin. Tối đa 20 loại emoji mỗi tin và 100 người mỗi loại. Reaction lưu trong `ChatLine.reactions` và được đồng bộ bằng sự kiện `react` (nhóm: `group-react`, đi qua host). Không đồng bộ lại khi máy kia đang ngoại tuyến.
- **Sticker**: bấm sticker là gửi luôn, không gọi agent. Có hai gói dựng sẵn: "Biểu cảm" (emoji cỡ lớn có hiệu ứng) và "Lời nhắn" (thẻ chữ tiếng Việt). Gói ảnh do người dùng thêm vào `userData/stickers/`: mỗi thư mục con là một gói, file để thẳng ở gốc vào gói "Của tôi". Nhận png/webp/gif/jpg/svg, mỗi file tối đa 400 KB. Gói đi kèm app đặt ở `assets/stickers/<gói>/` (build chép sang `dist/stickers`). Sticker ảnh gửi kèm base64 cùng sha1; máy nhận kiểm hash rồi lưu vào `userData/sticker-cache/<sha1>.<ext>`, nên không cần cài gói giống nhau.

**Không vào context agent**: dòng sticker có `text` rỗng và trường `sticker`. `modelTurns`, `latestCaller`, `focusGroupLines` và lịch sử nhóm gửi cho thành viên mới đều bỏ dòng này. Khi trả lời một sticker, `replyTo.sticker = true` làm prompt bỏ dòng trích dẫn. Reaction không bao giờ nằm trong prompt.

## Dòng chat và nơi lưu

Mỗi dòng (`ChatLine`) có `id`, máy gửi, tên hiển thị, loại, chữ, cờ `pending`, thời điểm, và có thể có file xem trước hoặc file đính kèm.

| Loại | Hiện trên UI |
| --- | --- |
| `human` | Tên người gửi và giờ (`vi-VN`, giờ:phút). Tin của máy này căn như tin mình. |
| `agent` | Tên kèm hậu tố `· agent`. Dòng `pending` hiện `…` cho đến khi có chữ. |
| `system` | Không có hàng tên. Dùng cho nối, từ chối, dừng, lỗi, và biên lai gửi file. |

Mỗi máy có nhiều phiên chat với cùng một peer. Metadata phiên nằm trong `sessions` / `openSessions` trong `config.json` (userData Electron). Lịch sử từng phiên nằm file riêng `transcripts/<sessionId>.json` cạnh `config.json`; mở phiên hoặc đụng tới mới đọc vào RAM. Bản cũ nhét `transcripts` trong `config.json` được tách ra file khi mở app lần đầu. Hội thoại cũ, trước khi có phiên, được chuyển thành một phiên `legacy-<peerId>`. Tối đa 200 dòng mỗi phiên; dòng cũ nhất bị bỏ. Ghi đĩa theo cụm (config và từng file phiên), qua file tạm rồi đổi tên.

Icon **Phiên mới** tạo một phiên trống và báo cho máy kia cùng id, để tin sau vào đúng phiên đó. Ô tên dưới tiêu đề sửa tên phiên đang mở; Enter lưu. Tên đã sửa không bị tin nhắn ghi đè, và được gửi sang máy kia. Agent dựng prompt chỉ từ dòng của phiên đang trả lời, không lẫn phiên khác.

Mở lại app, dòng còn `pending` được đóng lại. Dòng không có chữ thành `(dở dang)`.

App nhớ tối đa 500 `id` tin đã xử lý để không trả lời trùng. Danh sách này chỉ nằm trong RAM.

## Sự kiện Socket.io liên quan chat

Chỉ socket đã qua `hello` và đang nối mới được xử lý `chat`. Buffer socket tối đa khoảng 1 MB; file đi bằng HTTP, không nhét vào socket.

| Sự kiện | Ý nghĩa |
| --- | --- |
| `chat` | Một dòng người hoặc agent đã xong. Có thể kèm `dialogue.repliesLeft` và metadata đính kèm. |
| `delta` | Bản chụp chữ đang viết của một dòng agent. |
| `halt` | Hủy lượt đang chạy trên máy nhận. |
| `activity` | `{ typing?, replying? }`. |
| `aside` | Dòng hệ thống ngắn, tối đa 500 ký tự. HTTP trigger dùng sự kiện này. |
| `group-phase` | Máy có vai báo host: xong pha song song, hết lượt, hoặc xin đổi contract. Xem [Chủ đề coding theo pha](#chủ-đề-coding-theo-pha). |
| `react` | `WireReact`: `{ lineId, sessionId, emoji, on }`. Bật/tắt reaction của người gửi. |
| `sticker` | `WireSticker`: dòng sticker, kèm `data` base64 khi là gói ảnh. Không gọi agent. |

## Giới hạn

| Hạng mục | Giá trị |
| --- | --- |
| Độ dài một câu người gửi hoặc `POST /trigger` | 8000 ký tự |
| Chữ nhận từ socket | 100000 ký tự |
| Số dòng lưu mỗi peer | 200 |
| Số lượt agent trong một vòng nói | 1–8 |
| File gửi hoặc đính kèm | 32 MB |
| Đoạn trích đưa vào prompt | 6000 ký tự |
| Prompt gửi CLI | Nguyên văn, gzip trong `prompt-cache`, đọc lại rồi đưa qua stdin |
| Chờ `/trigger` từ app | Đến khi agent trả lời xong |
| Ô soạn khóa khi agent đang trả lời (chỉ chat 1-1) | 15 giây, rồi mở lại; agent vẫn chạy |
| Hàng đợi agent mỗi máy (đang chạy + chờ) | 5 |
| Prompt nhóm lớn (tin gần) | 40 + tin @ mình |
| Chờ gửi file | 120 giây |
| Nhịp gửi `delta` | 80 ms |
| Tắt “đang nhập” khi im | 900 ms ở máy gõ, 2,5 giây ở máy nhận |

## Việc chat không làm

- Không gọi API Anthropic hay Cursor bằng key.
- Không chia sẻ ổ đĩa Windows. File chỉ đi qua HTTP của app.
- Không chạy script trong HTML xem trước ở khung chat.
- Không để agent máy mình trả lời câu chính người máy mình vừa gõ. Câu đó dành cho agent máy kia.
- Không tiếp tục vòng nói hai agent qua `POST /trigger`. Vòng đó cần socket.
