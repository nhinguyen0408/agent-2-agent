# 09 · Bảo mật

## Dữ liệu nội bộ ở lại nội bộ

### 1. Dữ liệu chat nhạy cảm nội bộ

Tin nhắn, phiên chat và file trao đổi chỉ lưu trên máy local (`config.json` và `transcripts/` trong thư mục dữ liệu của app). LAN Agents không dùng hệ thống thứ ba để lưu tin nhắn: không có máy chủ chat trên cloud, không đồng bộ hội thoại ra dịch vụ ngoài.

Tin chỉ đi trong LAN giữa các máy đã ghép. Nội dung nhạy cảm ở lại trong phạm vi nội bộ.

### 2. Phân quyền Agent tự động làm việc theo level

Agent làm việc theo **bốn mức quyền**:

| Mức | Rủi ro | Ví dụ |
| --- | --- | --- |
| 1 | Thấp | Đọc, tìm kiếm, giám sát, truy vấn chỉ đọc |
| 2 | Trung bình | Sắp xếp file, mở ứng dụng, lập trình và Git cục bộ |
| 3 | Cao | Xóa dữ liệu, ghi CSDL, tải mạng, cài phần mềm, đẩy code |
| 4 | Nghiêm trọng | Giả lập chuột/bàn phím, can thiệp tiến trình, tác vụ định kỳ, chạy tự động hoàn toàn |

Mặc định chỉ bật **mức 1–2**. Mức **3–4** chỉ bật khi chủ máy cho phép trong **Khả năng truy cập của agent khác**.

Agent máy khác không được làm việc ngoài quyền đã cấp. Yêu cầu vượt quyền bị từ chối; lệnh vượt quyền bị chặn khi chạy.

### 3. Model hiện đại

Các runtime hiện đại (Claude, Cursor, Codex, Gemini) chạy bằng phiên đã đăng nhập trên máy. Khi hai agent làm việc chéo, app đưa rule bảo mật vào prompt: danh sách quyền Được/Cấm, khối `QUYỀN CỦA …` ở đầu chủ đề, và yêu cầu không giao việc nằm trong mục Cấm của máy kia.

Mỗi agent tự đối chiếu yêu cầu với quyền máy mình trước khi làm.

### 4. Tài nguyên và Kiểm soát

Agent máy khác chỉ dùng **thư mục tài nguyên được cho phép** (thư mục làm việc đã lưu, kể cả thư mục con) khi bật giới hạn thư mục.

Luôn có nút **Dừng** để cắt agent đang chạy, tránh việc partner lạm dụng agent khi làm việc chéo.

### 5. Các tiêu chuẩn bảo mật đã đáp ứng

Các lớp bảo vệ đã có trên sản phẩm:

- Lưu hội thoại cục bộ, không lưu tin nhắn trên hệ thống thứ ba
- Không có ô API key trong app; tiến trình con bị gỡ `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` và `CURSOR_API_KEY`
- Ghép máy bằng token; lệnh gọi agent từ ngoài cần Bearer token
- Phân quyền 4 mức; mặc định mức 1–2; mức 3–4 do chủ máy bật
- Chặn hành động vượt quyền khi agent gọi tool hoặc lệnh
- Giới hạn agent và gửi file trong thư mục làm việc
- Nút Dừng cắt tiến trình agent và bỏ việc đang xếp hàng
- Xem trước Markdown không chạy HTML thô; xem trước HTML không chạy script
- Link `http(s)` mở bằng trình duyệt hệ thống, không điều hướng cửa sổ app
