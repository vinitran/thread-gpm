# Hướng dẫn GPM Tool cho người mới

## 1. Mở GPM và tool

Mở GPM trên máy chạy tool. GPMLogin v4 trên Windows thường dùng `http://127.0.0.1:19995/api/v3`; GPMLogin Global dùng cổng trong cài đặt GPM và `/api/v1`. Địa chỉ được chỉnh trong **Cài đặt → Kết nối GPM**. Nếu báo không kết nối được GPM, kiểm tra GPM đã mở và Local API hoạt động đúng cổng.

Mở dashboard tại http://127.0.0.1:4317. Đây là địa chỉ trên máy đang chạy tool.

Nếu chưa chạy dashboard, mở Terminal trong thư mục `gpm-tool`, chạy `npm start`. Lần đầu cài trên máy mới cần Node.js 20 trở lên và chạy `npm ci` trước. Giữ Terminal đang chạy; nếu hiện thông báo tool đã chạy, mở dashboard hiện tại thay vì khởi động thêm bản khác.

### Lệnh khởi động trên máy hiện tại (macOS)

Mở GPMLogin Global trước. Nếu tool chưa chạy, mở Terminal và chạy:

```sh
cd "/Users/vinhtran/Documents/Codex/2026-10-06/ba/outputs/thread-tool/gpm-tool"
npm start
```

Khi Terminal hiện `GPM tool UI: http://127.0.0.1:4317`, mở địa chỉ đó trong trình duyệt. Giữ cửa sổ Terminal hoạt động trong khi chạy tool.

Nếu là lần đầu cài lại và chưa có dependencies, chạy trước:

```sh
cd "/Users/vinhtran/Documents/Codex/2026-10-06/ba/outputs/thread-tool/gpm-tool"
npm ci
npm start
```

Không cần chạy `npm ci` mỗi lần mở tool. Nếu báo tool đang chạy hoặc cổng 4317 đã được dùng, mở dashboard hiện tại; không khởi động thêm một bản.

Để dừng hẳn: xoá bộ lọc, tích **Chọn đang hiển thị** rồi bấm **Dừng & đóng**, đợi các profile dừng/đóng xong, rồi bấm `Ctrl+C` ở Terminal. Chỉ bấm `Ctrl+C` khi phiên còn chạy sẽ giữ checkpoint để khôi phục lần sau.

## 2. Thêm profile

### Dùng profile đã có trong GPM

1. Bấm **+ Thêm profile → Có sẵn trong GPM**.
2. Tìm bằng tên/ID hoặc chọn nhóm GPM. Bấm dòng hoặc ô tích để chọn; danh sách không tự chọn sẵn.
3. Bấm **Thêm N profile vào tool**. Có thể dùng **Chọn tất cả profile có thể thêm** nếu muốn lấy cả danh sách đang hiển thị.
4. Tool chọn các profile vừa thêm và hiện hướng dẫn bước tiếp theo.

Nếu dùng file, chọn **+ Thêm profile → Nhập file danh sách**, chọn file JSON/CSV/TXT hoặc dán danh sách, rồi **Xem trước danh sách**, chọn profile và thêm vào tool.

Profile đã có trong tool được bỏ qua, giữ cấu hình/lịch sử. Chỉ có tên thì cần khớp duy nhất trong GPM; khi trùng tên, dùng ID. Tên và proxy được đọc từ GPM hiện tại. Nhập danh sách chưa mở profile và chưa chạy automation. File Excel/gói backup chưa hỗ trợ qua luồng này.

Profile mới nhập dùng cấu hình AI, nhịp chạy và folder ảnh đã lưu của tool; nháp chưa lưu không được dùng. Sau khi nhập, kiểm tra cài đặt chung.

### Tạo profile GPM mới

1. Bấm **+ Thêm profile → Tạo profile mới**.
2. Nhập tên dễ nhận biết, ví dụ `Threads 01`.
3. Nhập proxy nếu dùng; nếu không, để trống.
4. Có thể để trống phiên bản Chrome để tool lấy phiên bản từ profile Chrome hiện có trong GPM. Nếu không có profile tham chiếu, nhập đúng phiên bản Chrome đã cài trong GPM.
5. Bấm **Tạo và thêm vào tool**. Tool chọn đúng profile vừa tạo, chưa mở trình duyệt hoặc chạy tự động.

### Tạo acc Threads mới (tự xoay IP)

Dùng khi cần đăng ký hoặc đăng nhập một tài khoản Threads mới với IP mới từ proxy điện thoại.

1. App macOS: bấm **Tạo acc Threads mới…**. Dashboard: mở **Tạo profile mới**, nhập tên rồi bấm **Tạo acc Threads mới · xoay IP**.
2. Nhập tên profile như khi tạo mới; không cần điền proxy. Phiên bản Chrome và bộ prompt/chủ đề giống **Tạo mới**.
3. Tool gọi API xoay IP của điện thoại (thường 10–15 giây), tạo profile GPM với proxy vừa nhận, thêm vào bảng rồi mở trình duyệt của profile. Cả lượt thường mất 30–60 giây.
4. Tự vào Threads trong cửa sổ vừa mở để đăng ký hoặc đăng nhập. Tool chưa chạy comment tự động.

Lưu ý: mọi profile dùng proxy điện thoại chung một IP. Khi xoay, các profile đang chạy qua proxy này bị ngắt 10–15 giây và đổi sang IP mới. Nếu xoay IP lỗi, tool không tạo profile. Nếu đã tạo profile nhưng chưa mở được trình duyệt, chọn profile đó rồi bấm **Mở trình duyệt**.

### Mở profile với IP mới

Chọn đúng 1 profile rồi bấm **Mở · xoay IP mới** (cạnh **Mở trình duyệt**). Mỗi lần bấm, tool:

1. Đóng trình duyệt của profile nếu đang mở.
2. Gọi API xoay IP điện thoại và đợi proxy ra đúng IP mới.
3. Gán proxy điện thoại cho profile trong GPM rồi mở trình duyệt. Dòng trạng thái hiện IP cũ và IP mới.

Nút bị tắt khi chọn nhiều profile. Profile đang chạy tự động phải bấm **Dừng & đóng** trước. Lưu ý về việc ngắt kết nối khi xoay giống mục trên: mọi profile dùng proxy điện thoại đều đổi sang IP mới.

## 3. Nhập hoặc đổi proxy

Trong hàng profile, bấm **Sửa profile**. Nhập proxy rồi bấm **Lưu profile**.

Ví dụ định dạng (không phải proxy sử dụng được):

```text
203.0.113.10:8080:username:password
```

Dùng địa chỉ, cổng, tài khoản và mật khẩu do bên cung cấp proxy đưa. Để trống ô proxy nghĩa là bỏ proxy. Tool cũng nhận proxy dạng URL HTTP/HTTPS/SOCKS5.

Nếu profile đang chạy, bấm **Dừng profile** trước khi sửa. Đổi proxy sẽ đóng trình duyệt profile đó; sau khi lưu, bấm **Mở** để mở lại. Tên và proxy thay đổi bên GPM được cập nhật lên bảng khoảng mỗi 3 giây. Khi mở/chạy, tool đọc lại proxy hiện tại từ GPM.

## 4. Mở profile và đăng nhập Threads

1. Bấm thẻ để chọn một hoặc nhiều profile, rồi bấm **Mở trình duyệt**. Hoặc bấm **Mở** ngay trên một thẻ.
2. Trong cửa sổ GPM vừa mở, đăng nhập Threads bằng tài khoản của profile đó.
3. Kiểm tra đã xem được bảng tin, xử lý xong các yêu cầu đăng nhập/xác minh và đóng popup còn mở.

Nút **Mở** và **Mở trình duyệt** chỉ mở/kết nối profile GPM, không tự mở tab hoặc chuyển trang sang Threads. Các tab GPM khôi phục khi mở profile vẫn giữ nguyên. Bạn có thể tự vào Threads để đăng nhập. Khi bấm **Chạy tự động**, tool mới mở Threads nếu chưa có tab và bắt đầu phiên comment. Không cần tự nhập cổng CDP.

## 5. Cài đặt AI và nhịp chạy

1. Mở phần **Cài đặt**; phần cài đặt chung áp dụng cho tất cả profile.
2. App có sẵn key AI đã mã hoá cho dịch vụ `https://vps.hoanxu.com/v1`. Lần đầu mở app trên máy, nhập mật khẩu mở app được cấp; key được giải mã và lưu trên máy, các lần sau không hỏi lại. Ô API key chỉ dùng khi muốn đổi sang key khác của cùng dịch vụ.
3. Chọn model được key đó hỗ trợ; có thể dùng **Tải danh sách model**. Khi đổi key, lưu trước rồi tải danh sách vì nút tải dùng key đã lưu.
4. Chọn hoặc tạo bộ **prompt / chủ đề**, sửa nội dung phù hợp rồi bấm **Lưu bộ**.
5. Người mới có thể giữ mặc định: gõ 60ms, chờ giữa bước 2 giây, nghỉ tìm bài 30 giây, lịch ngẫu nhiên theo chu kỳ 3 giờ, ngẫu nhiên 5–7 lượt giới thiệu xen kẽ, nghỉ 3 giờ trả lời thông thường.
6. Chọn bật/tắt **Cuộn nhẹ lên/xuống khi nghỉ** và **Thả tim khi chờ**.
7. Ảnh: để trống folder để dùng ảnh đi kèm. Folder riêng cần `app_store.png` và ít nhất 2 ảnh khác; bấm **Kiểm tra folder** trước khi lưu.
8. Bấm **Lưu cài đặt chung**, đợi báo đã lưu.

Để trống API key khi sửa cài đặt sẽ giữ key đã lưu. Model AI, API key, ảnh, nhịp chạy và các tùy chọn dùng chung cho tất cả profile. Chỉ prompt và chủ đề được lưu trong các bộ cài đặt riêng, chọn cho từng profile. Proxy, kết nối và lịch sử được giữ riêng. Có thể đổi nhịp chạy, chủ đề và AI khi đang chạy: bấm **Lưu cài đặt chung** hoặc **Lưu bộ** theo phần đang sửa, bước tiếp theo dùng cài đặt mới; thao tác đang thực hiện tiếp tục hoàn tất. Đổi kết nối hoặc proxy cần dừng profile trước.

### Bộ prompt và chủ đề cho từng profile

- Trong **Cài đặt**, chọn bộ đang xem rồi bấm **Tạo bộ mới…**. Đặt tên, sửa **Hướng dẫn cho AI (prompt)** và **Chủ đề muốn tìm**, bấm **Lưu bộ**. Tạo mới sao chép nội dung bộ đang xem để bạn chỉnh tiếp.
- Bộ **Mặc định** lấy prompt và chủ đề đã lưu trước khi cập nhật. Các profile đã thêm cũ tự dùng bộ này; lịch sử được giữ nguyên. Có thể sửa nội dung bộ Mặc định, không xóa bộ này.
- Khi **Tạo mới**, **Từ GPM** hoặc **Nhập file**, chọn bộ prompt/chủ đề trước khi xác nhận thêm profile. Không chọn thì dùng Mặc định.
- Bảng profile hiển thị cột **Bộ cài đặt**. Chọn một hoặc nhiều profile rồi bấm **Đổi bộ cài đặt…** để gán bộ khác.
- **Lưu bộ** chỉ áp dụng cho các profile đang dùng bộ đó. Các lượt AI/comment đang thực hiện sẽ hoàn tất; bước tiếp theo dùng nội dung mới. Cả chạy tự động và chạy bằng extension dùng bộ đã chọn.
- **Lưu cài đặt chung** áp dụng model, API key, nhịp chạy, ảnh, tag/thả tim cho tất cả profile, giữ nguyên bộ prompt/chủ đề của từng profile.
- Muốn xóa một bộ, đổi các profile đang dùng bộ đó sang bộ khác trước, rồi bấm **Xóa bộ**. Danh sách bộ và lựa chọn của profile được lưu trong SQLite trên máy.

### Cách AI chọn bài theo chủ đề

- Tool đọc các bài trên bảng tin trang chủ, rồi AI chấm từng bài 0–100 theo **Chủ đề muốn tìm** của bộ đang dùng. Chủ đề là tiêu chí chính, xét theo ý nghĩa bài viết, không khớp chữ: bài chỉ nhắc từ khóa nhưng nội dung là tin tức, drama, tuyển dụng hay rao bán vẫn bị loại.
- Mỗi chủ đề cách nhau bằng dấu phẩy. Viết chủ đề cụ thể (ví dụ "hỏi mua đồ", "săn voucher", "homestay Đà Lạt") sẽ chọn bài sát hơn chủ đề quá chung.
- Lượt **giới thiệu** chỉ nhận bài từ 70 điểm: bài thuộc chủ đề và có nhu cầu mua, xin review, so sánh, săn sale hoặc trải nghiệm mua hàng. Lượt **trả lời thường** nhận bài từ 40 điểm: bài thuộc chủ đề nhưng không cần có cửa giới thiệu.
- Trước khi gọi AI, tool tự bỏ các bài hay là bài ảo: bài ngắn chỉ hỏi giá, xin link, "ib"; ảnh sản phẩm kèm một câu hỏi mua ở đâu; nhiều tác giả đăng nội dung gần y hệt nhau; tác giả từng đăng bài mồi (chặn 30 ngày); tác giả đã được một tài khoản bất kỳ của mình comment trong 3 ngày. Danh sách tác giả này dùng chung cho mọi profile.
- Lượt **giới thiệu** chỉ vào bài có người thật tương tác: mặc định từ 10 like hoặc 3 trả lời, đăng trong 24 giờ, chưa quá 150 trả lời. Bài mới đăng dưới 1 giờ có từ 3 lượt tương tác cũng được. Chỉnh ba số này ở **Lọc bài trước khi comment giới thiệu**. Lượt trả lời thường không cần ngưỡng tương tác.
- Nhật ký ghi số bài bị lọc và lý do, ví dụ "Lọc trước AI: bỏ 12/30 bài (8 ít tương tác, 3 bài mồi hỏi giá/xin link, 1 đã comment tác giả này trong 3 ngày)". Mỗi bình luận đã đăng lưu kèm số like, trả lời, tuổi bài và điểm AI lúc comment để sau này thống kê.
- Không có bài đạt điểm thì tool không bình luận bừa mà cuộn tìm tiếp. Nếu hết khung giờ của lượt mà vẫn chưa có bài phù hợp, lượt đó được bỏ qua.
- Nhật ký ghi bài được chọn kèm điểm và chủ đề khớp, ví dụ "ưu tiên @abc 92 điểm · chủ đề săn sale". **Chạy thử · không đăng** cũng báo điểm, chủ đề và số bài đạt từng loại lượt.

## 6. Chạy tool

Bấm thẻ để chọn profile, sau đó **Chạy tự động**. Tool mở profile nếu cần, bắt đầu tìm bài, gọi AI và đăng bình luận bằng cài đặt chung đã lưu. Nên chạy một profile trước để quan sát kết quả.

Tool bình luận trực tiếp vào bài viết. Chức năng follow đã được gỡ khỏi cả chạy trực tiếp và chạy bằng extension; cài đặt follow cũ không còn tác dụng.

Muốn chạy nhiều profile, kiểm tra đăng nhập từng profile và lưu cài đặt chung trước, rồi chọn các profile cần chạy. Thanh thao tác giữ trên màn hình khi cuộn; **Bỏ chọn** xoá toàn bộ lựa chọn. Nếu chọn profile nằm ngoài bộ lọc hiện tại, tool báo số lượng cạnh phần chọn.

Theo dõi **Xem log** ở từng hàng, trạng thái phiên, **Lượt trong chu kỳ**, **Hôm nay / Tổng**, lượt tiếp theo và lịch sử. “Chưa xác minh” nghĩa là đã ghi nhận gửi nhưng chưa xác nhận được comment; kiểm tra bài gốc trước khi thao tác thủ công để tránh trùng.

Mỗi profile có chu kỳ 3 giờ với ngẫu nhiên 5–7 lượt giới thiệu. Sau mỗi lượt giới thiệu là ngẫu nhiên 1–2 trả lời thông thường chỉ nói về nội dung bài, không dùng prompt quảng bá, không ảnh và không tag. Prompt và cách tạo nội dung giới thiệu giữ nguyên. Lịch 10–21 lượt được phân bố ngẫu nhiên, lưu trong SQLite; hết 3 giờ tool đóng profile GPM và nghỉ 3 giờ rồi tự mở lại, áp dụng cả chạy trực tiếp và extension. Dừng huỷ lượt tự mở lại. Không đăng bù dồn khi bỏ lỡ khung giờ hoặc gặp lỗi; 5 lượt là mục tiêu khi đủ bài và không có lỗi. Thả tim khi nghỉ ngẫu nhiên 2–5 bài, giữ nhịp thao tác hiện có.

Giữ máy, GPM và dashboard hoạt động để tiếp tục đúng lịch. Không chạy bộ tự động độc lập của extension cũ đồng thời với tool trên cùng profile.

## 7. Dừng và xử lý lỗi

- **Dừng profile**: gửi lệnh dừng ngay tới GPM và hủy lịch của profile đó.
- **Dừng & đóng**: dừng và đóng nhóm được chọn; hủy các lượt mở còn chờ trong hàng đợi.
- Muốn dừng toàn bộ: xoá bộ lọc, tích **Chọn đang hiển thị**, bấm **Dừng & đóng**.
- Chỉ đóng trang dashboard không phải yêu cầu dừng. Muốn dừng hẳn, dùng các nút dừng trước khi tắt tool.
- **Mở/Chạy bị khóa**: chưa chọn profile, tất cả profile được chọn đang chạy/dừng hoặc tool đang xử lý yêu cầu khác.
- **AI timeout**: mỗi request chờ tối đa 90 giây; lỗi thì nghỉ 120 giây và thử lại tối đa 3 lần sau lần đầu. Nếu hết lượt, xem nguyên nhân trong log, kiểm tra key/model/kết nối rồi chạy lại.
- **GPM chưa đồng bộ**: kiểm tra GPM và Local API. CDP chưa kết nối không chứng minh profile đã đóng; trạng thái mở/đóng có thể chưa xác định.
- **Invalid origin/token**: tải lại dashboard ở đúng địa chỉ `http://127.0.0.1:4317`, tránh mở nhiều bản tool cùng dữ liệu. Tool có cơ chế tải lại token khi token cũ bị từ chối.

Luồng lần đầu: mở GPM → thêm/nhập profile → nhập proxy → Mở trình duyệt → đăng nhập Threads → Cài đặt AI → Lưu và áp dụng → chọn profile → Chạy tự động → theo dõi log.

Lịch mới thay thế nhịp nghỉ 30–40 phút và giới hạn phiên 10 lần gửi trước đây. Giữ app và máy hoạt động để chạy đúng lịch; khi thiếu bài hoặc lỗi AI không tăng tốc đăng bù.

Đổi model rồi bấm **Lưu cài đặt chung** sẽ áp dụng chính model đang chọn (Sol, Luna hoặc model khác) cho mọi profile đã thêm và profile mới. Lượt AI đang thực hiện hoàn tất; lần gọi AI tiếp theo dùng model mới. Nhật ký ghi model được dùng khi lọc bài và tạo bình luận. Nếu một profile chưa áp dụng được, giao diện báo lỗi để bấm Lưu thử lại.

## 8. Chuyển profile sang máy khác, giữ cookie/phiên Threads

### Trên máy nguồn

1. Bấm **Mở** cho các profile cần chuyển; kiểm tra Threads vẫn đang đăng nhập trong GPM.
2. Trong tool, bấm **Xuất / Chuyển máy**.
3. Chọn **Chuyển máy · kèm cookie/phiên Threads**. Chọn tất cả hoặc chỉ các profile đang tích, tối đa 50 profile / 5 MB mỗi file.
4. Bấm **Tải file JSON**. Chuyển file `hoanxu-transfer-....json` sang máy đích.

### Trên máy đích

1. Cài và mở GPM, bật Local API. Mở tool, kiểm tra địa chỉ GPM trong Cài đặt đúng máy đích.
2. Bấm **+ Thêm profile → Nhập file danh sách**, chọn file chuyển máy rồi **Xem trước danh sách**.
3. Nếu cần, nhập **Phiên bản Chrome trên máy đích** (phiên bản đã cài trong GPM) rồi xem trước lại. Để trống sẽ dùng phiên bản trong file.
4. Chọn profile cần nhập rồi xác nhận. Tool tạo profile GPM khi chưa có ID tương ứng, đặt tên/proxy, mở trình duyệt và khôi phục cookie, local storage của Threads/Meta.
5. Kiểm tra đăng nhập trong GPM trước khi bấm **Chạy tự động**. Cài đặt AI và nhịp chạy dùng cấu hình chung của tool trên máy đích.

Profile đã có trong tool được bỏ qua để giữ phiên hiện tại. Nếu nhập lỗi, profile đã tạo được đánh dấu để lần nhập lại thử khôi phục tiếp, không tạo trùng. Import không tự chạy automation.

File chứa proxy và dữ liệu đăng nhập; giữ riêng tư như tài khoản của bạn. File không chứa API key hay lịch sử gửi của tool. Đây là gói cookie/local storage cho Threads/Meta, không phải bản backup đầy đủ GPM: không sao chép toàn bộ fingerprint, mật khẩu lưu, extension, IndexedDB hoặc dữ liệu trình duyệt khác. Threads có thể yêu cầu đăng nhập/xác minh lại nếu phiên hết hạn hoặc kiểm tra khi đổi máy. Chưa xác minh trên hai máy với tài khoản thật.

### Chỉ chuyển danh sách

Chọn **Chỉ danh sách ID và tên** để tải file `hoanxu-profiles-....json`. Trên máy đích, các profile tương ứng cần có sẵn trong GPM. Nhập file, xem trước, chọn và thêm các profile còn thiếu. Tên/proxy lấy lại từ GPM; các profile đã có được bỏ qua.

File danh sách từ tool hỗ trợ tối đa 10.000 profile / 5 MB, tự nhập theo từng đợt 500 profile. JSON/CSV/TXT thông thường giữ giới hạn 500 profile / 1 MB. File danh sách không chứa cookie, proxy, API key, cài đặt hay lịch sử.

## Lưu dữ liệu từ bản 0.4.1

App lưu dữ liệu trong SQLite `tool.sqlite` bên ngoài thư mục cài đặt. Mỗi profile có namespace riêng; lịch sử chống gửi trùng, cấu hình và trạng thái chạy được giữ khi cập nhật app. JSON cũ tự chuyển và được giữ dưới tên `state.pre-sqlite.json`. Muốn sao lưu, thoát app trước rồi copy toàn bộ thư mục data. Không ghi lại bằng phiên bản trước 0.4.1 sau khi chuyển SQLite.

## Chạy bằng extension trong app macOS / Windows

1. Trong tab **Profile**, chọn các profile muốn chạy.
2. Lưu API key, model và nhịp chạy chung ở **Cài đặt**; chọn bộ prompt/chủ đề cho profile như bình thường.
3. Bấm **Chạy bằng extension**. App đọc profile/proxy từ GPM, tự chuẩn bị extension theo từng profile, nạp extension nếu thiếu rồi bắt đầu chạy. Không cần cài thủ công từ Chrome Web Store.
4. Xem tiến độ, log và lịch sử ở app. Giữ app mở trong suốt quá trình chạy; extension nhận lệnh từ app trên máy này.
5. Bấm **Dừng & đóng** để dừng và đóng profile qua GPM. Dừng trước khi đổi giữa **Chạy tự động** và **Chạy bằng extension**.

Chế độ này dùng cùng bộ logic, AI, cấu hình realtime, giới hạn phiên và SQLite với chế độ chạy hiện tại. Các thao tác tab/DOM, nhập chữ, đính kèm ảnh và bấm nút được thực hiện qua API Chrome của extension. Tool chỉ tìm bài và bình luận, không follow người đăng hoặc chờ sau follow. Khi nghỉ vẫn chỉ thả tim ngẫu nhiên 2–5 bài. Không sử dụng bộ chạy độc lập của extension cũ.

App lưu extension trong thư mục dữ liệu riêng của profile, ngoài thư mục cài app. Mỗi lần bấm Chạy bằng extension, app xoá file extension cũ trong thư mục riêng, chép bản hiện tại và thay extension có cùng ID. Không xoá các extension khác. Chrome cũ không hỗ trợ gỡ/nạp qua CDP sẽ tải lại extension cùng ID. Nếu Chrome đang mở chưa hỗ trợ nạp nóng, app có thể đóng/mở lại đúng profile đã chọn để nạp extension. Nếu GPM/Chrome không cho phép tự nạp extension, app báo lỗi và không tự đổi sang chạy trực tiếp. Cần dùng profile Chrome; Firefox chưa hỗ trợ chế độ này.

**Chạy bằng extension** gửi cấu hình trực tiếp vào extension, kiểm tra cấu hình đã lưu và thử một lệnh đọc danh sách tab trước khi xác nhận kết nối; sau đó tự mở trang chủ Threads khi bắt đầu phiên. **Mở** riêng vẫn chỉ mở trình duyệt. App cần tiếp tục chạy vì AI, cài đặt và SQLite nằm trong app. Extension kết nối cổng localhost riêng của profile; khi app khởi động lại, bấm Chạy bằng extension trong app để cấp cấu hình kết nối mới. Nếu profile vẫn đang chạy, app chờ thao tác hiện tại hoàn tất rồi thay extension, cấp kết nối mới riêng cho profile và giữ lịch sử/phiên chạy. Nếu thao tác chưa xong sau 90 giây, app báo thử lại sau. Nếu phiên đã dừng hoặc bộ chạy đã thoát, dùng Dừng & đóng profile rồi Chạy bằng extension lại. Profile được mở với localhost bỏ qua proxy; lưu lượng Threads vẫn dùng proxy của profile. Nếu không kết nối được, popup hiển thị địa chỉ localhost và hướng dẫn thay cho lỗi `Failed to fetch`. Sau khi cập nhật app, dừng/đóng profile rồi bấm Chạy bằng extension để nạp bản mới. Khi kết nối lại, extension ưu tiên cấu hình vừa nhận từ app; cấu hình và lệnh chưa thực hiện của kết nối cũ không được dùng lại. Thao tác đã bắt đầu không tự chạy lại nếu mất kết nối lúc gửi kết quả.

## Kiểm tra bình luận sau khi gửi

Cả chế độ trực tiếp và extension đều lưu lần bấm Post trước, chờ ngẫu nhiên 25–35 giây rồi tìm bình luận khớp tài khoản/nội dung và lấy link. Khi cần, tool mở lại bài đích để kiểm tra thêm trong khoảng 5 giây. Bình luận đã xác minh có trạng thái `posted`, link bình luận và thời điểm xác minh trong lịch sử. Nếu chưa xác minh được hoặc bước kiểm tra lỗi, giữ `sent_unverified`, ghi lý do rồi tiếp tục nhịp chạy đã cài đặt; không tự gửi lại. Thời gian chờ này được dùng luôn trước khi về trang chủ, không chờ thêm một lượt 30 giây. Nút Dừng vẫn hủy được thời gian chờ.

Link được lấy từ liên kết thời gian của đúng bình luận: đúng tài khoản đang đăng nhập, khớp nội dung, là URL mới và khác URL bài đích. Ảnh có thể tải muộn khi bình luận nằm ngoài vùng nhìn thấy; điều này không chặn lưu permalink đã xác minh. `visible_images` chỉ ghi số ảnh đang thấy trong DOM, không phải số ảnh đã đăng trên máy chủ. Trước Post, tool vẫn kiểm tra đủ ảnh xem trước.

Tool hiện thao tác giao diện Chrome, không gọi endpoint đăng bình luận nội bộ của Threads. [Threads API chính thức của Meta](https://www.postman.com/meta/threads/documentation/dht3nzz/threads-api) có `reply_to_id` để tạo phản hồi, `threads_publish` để xuất bản và trường `permalink` khi đọc bài/phản hồi, dùng OAuth và Threads access token riêng. API key AI hoặc cookie GPM không phải Threads API access token; tool chưa tích hợp luồng API này.

## Thao tác chuột trong trình duyệt

Cả chạy trực tiếp và chạy bằng extension đều đưa con trỏ qua các điểm trung gian rồi click khi thả tim, mở trả lời, chọn ô nhập, Post và về trang chủ. Các bước tìm bài, đưa nút vào vùng nhìn thấy và cuộn nhẹ khi nghỉ dùng sự kiện bánh xe theo từng đoạn, có khoảng chờ. Tool đo lại vị trí và kiểm tra nút có bị che/disabled trước khi bấm; Dừng hủy thao tác đang di chuyển hoặc cuộn. Di chuyển diễn ra trong trình duyệt của từng profile.

Mỗi lần chuẩn bị ảnh gửi, tool đổi màu ngẫu nhiên 4 pixel trong vùng 2×2 pixel sát một trong bốn góc ngoài cùng. Số ngẫu nhiên lấy từ hệ thống để giảm tối đa khả năng trùng giữa các lượt và các profile. File gốc được giữ nguyên; ảnh cố định vẫn đứng giữa.

Bình luận có ảnh: đưa chuột đến **Reply** rồi click → nếu có **Expand composer**, đưa chuột đến và mở rộng → click ô nhập và gõ nội dung → gắn cùng lúc 3 ảnh vào input của đúng hộp trả lời → chờ đủ ảnh xem trước và nút Post ổn định. Riêng ảnh được gắn trực tiếp vào input; không bấm Attach media hay mở hộp chọn file của hệ điều hành. Input của composer nhỏ hoặc bài khác ngoài hộp trả lời không được dùng. Tool chỉ di chuột đến Post và bấm sau khi các kiểm tra này đạt.
