# thread-gpm

Người mới bắt đầu: [Hướng dẫn cài đặt và sử dụng](HUONG-DAN-CHO-NGUOI-MOI.md).

# thread-tool

Dự án gồm Chrome extension **0.11.30** và tool riêng điều khiển GPM **0.3.2**. Cả hai dùng chung bộ chạy phiên, đọc DOM Threads, lọc bài bằng AI và logic comment. Không dùng API Threads.

## Chạy bằng extension trong app native

Trên macOS Apple Silicon và Windows x64, chọn profile rồi bấm **Chạy bằng extension**. App tự nạp extension theo từng profile; các thao tác trình duyệt chuyển sang API Chrome của extension, còn bộ logic hiện tại, AI, cài đặt realtime và SQLite dùng chung trong app. Giữ app mở; dừng trước khi chuyển bộ chạy. Xem [hướng dẫn](gpm-tool/HUONG-DAN-SU-DUNG.md#chạy-bằng-extension-trong-app-macos--windows).

## Tool GPM

```sh
cd gpm-tool
npm ci
npm start
```

Mở http://127.0.0.1:4317. Tự mở profile GPM và đăng nhập Threads, nhập CDP của profile, lưu key/model/prompt rồi Start. Chọn profile, nhập proxy nếu cần hoặc để trống để mở không proxy. Lưu rồi bấm Áp dụng cấu hình & mở profile: tool cập nhật mạng trước khi mở và tự lấy CDP. Xem [hướng dẫn tool](gpm-tool/README.md).

UI có Start/Stop, log trực tiếp, thống kê, xuất lịch sử, chỉnh prompt và folder ảnh. Bảng profile cho chọn chạy đồng thời; phiên, lịch sử và lịch nghỉ được tính riêng theo Profile ID. Tool chạy bằng Node độc lập, không cần cài extension trong profile. Dừng phiên extension trước khi dùng tool.

## Bộ cài đặt theo profile

Trong app native, **Cài đặt** có các bộ prompt/chủ đề đặt tên để tạo, sửa và chọn cho từng profile. Chỉ hai trường này thuộc bộ riêng; model, API key, nhịp chạy, ảnh và các tùy chọn còn lại dùng chung. Profile cũ tự chọn **Mặc định** từ nội dung đã lưu trước khi cập nhật. Khi tạo hoặc nhập từ GPM, chọn bộ trước khi xác nhận; đổi sau bằng nút **Đổi bộ cài đặt…** ở bảng profile. Xem [hướng dẫn](gpm-tool/HUONG-DAN-SU-DUNG.md#bộ-prompt-và-chủ-đề-cho-từng-profile).

## Chrome extension

Mở chrome://extensions, bật Developer mode, chọn Load unpacked với thư mục extension. Nhập API key trong UI và Lưu. Bản GitHub/ZIP kết hợp không chứa key mặc định.

## Luồng hiện tại

* Dùng tab Threads hiện có, chờ tải ban đầu 15 giây. Gom bài mới, AI chọn bài tiếng Việt ưu tiên mua sắm; giữ lịch sử để tránh gửi trùng.
* Ghép ngang tối đa 3 ảnh bài gốc cho AI. Lượt comment ảnh gửi 3 file riêng: 2 ảnh ngẫu nhiên và app_store.png ở giữa; bộ mặc định gồm 13 ảnh.
* Mỗi profile có lịch ngẫu nhiên trong 3 giờ với ngẫu nhiên 5–7 lượt giới thiệu; sau mỗi lượt là 1–2 trả lời thông thường dựa trên bài viết, không quảng bá, không ảnh và không tag. Prompt và logic nội dung giới thiệu giữ nguyên.
* Lọc bài ảo trước AI (`extension/post-quality.js`): bỏ bài mồi hỏi giá/xin link/"ib", bài trùng nội dung giữa nhiều tác giả, tác giả từng đăng bài mồi (30 ngày) hoặc vừa được tài khoản bất kỳ của mình comment (3 ngày; bảng `author_memory` trong `tool.sqlite`, dùng chung mọi profile). Lượt giới thiệu còn cần tương tác thật (mặc định ≥10 like hoặc ≥3 trả lời, bài ≤24 giờ, ≤150 trả lời; chỉnh ở cài đặt). AI chấm bài nhận thêm `engagement` {likes, replies, age_minutes} và luật nhận diện bài mồi. Lịch sử bài đã comment lưu kèm số liệu lúc comment.
* Chống lặp câu chữ: mỗi lượt AI nhận thêm giọng riêng cố định theo profile, hướng viết, độ dài, các ý về app cần nêu (luôn có tên Hoàn Xu, lời rủ và ý hoàn tiền; mỗi lượt chọn thêm 1–2 ý khác), gợi ý câu chữ và 2 cụm cấm đổi ngẫu nhiên, cùng 5 bình luận cùng loại gần nhất của profile để tránh lặp lại. Phần này nằm trong `extension/comment-style.js`, áp cho cả prompt tự sửa. Máy còn để nguyên prompt mặc định cũ được tự chuyển sang prompt mặc định mới khi mở app; prompt đã sửa giữ nguyên.
* Sau click Post, ghi nhận lần gửi trước, chờ ngẫu nhiên 25–35 giây rồi kiểm tra bình luận và tìm link. Nếu xác minh được, lưu link bình luận vào log và lịch sử. Nếu chưa xác minh được, ghi lý do và tiếp tục về trang chủ, không gửi lại bài đó.
* Hết chu kỳ 3 giờ, đóng profile GPM nghỉ 3 giờ rồi tự mở lại để chạy chu kỳ mới. Lịch và bộ đếm được lưu; không đăng bù dồn khi lỡ giờ hoặc gặp lỗi.
* Stop hủy lịch tiếp theo. Trạng thái và receipt lưu trên máy; không tự gửi lại bài có kết quả chưa rõ. Lỗi đăng nhập/quota vẫn cần xử lý.

Giữ trình duyệt, máy và Node (nếu dùng tool) hoạt động. Trạng thái tab, đăng nhập, mạng và DOM Threads có thể ảnh hưởng phiên chạy.

## Kiểm thử

```sh
npm test
npm run test:all --prefix gpm-tool
```

Kiểm thử tool dùng Chrome tạm và trang fixture, không đăng thật. Dữ liệu riêng ở gpm-tool/data, key/proxy, node_modules và ZIP không đưa vào Git. Không chia sẻ file state.json.

API key tự cấu hình: [hướng dẫn](CAU-HINH-KEY.md). Bản EXE/DMG mới không nhúng key.
