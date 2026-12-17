# PHÒNG THI TRỰC TUYẾN – V2.3

## Phạm vi
- Giữ nguyên ứng dụng Next.js 14 / React 18, PhysicsArena, luồng thi, chấm điểm, phát hành đề, Supabase và các API AI hiện có.
- Không thêm migration SQL và không thay đổi schema Supabase.
- Không đưa `.env.local` hoặc API key vào gói bàn giao.

## Nâng cấp ma trận Excel
- Đọc nhiều sheet và chọn sheet có cấu trúc ma trận phù hợp nhất.
- Nhận diện tiêu đề một tầng hoặc nhiều tầng, tiêu đề tiếng Việt có dấu/không dấu, các nhóm cột và ô gộp.
- Nhận diện chủ đề/chương, bài/nội dung, khối, số lượng theo dạng câu và NB/TH/VD/VDC, điểm từng dạng.
- Bổ sung VDC vào ma trận chi tiết, tính điểm, xuất Excel, chọn câu từ ngân hàng và tạo đề AI.
- Chuẩn hóa ma trận cũ khi tải lại, bổ sung ô VDC = 0 để tương thích dữ liệu đã lưu.

## Quản trị chất lượng ngân hàng
- Thêm trang **Kiểm định ngân hàng AI** theo khối 6–12.
- Thống kê trạng thái chờ kiểm định/đã duyệt/cần sửa/cần xác minh.
- Kiểm tra cấu trúc cơ bản: nội dung, đủ 4 lựa chọn MCQ, cấu trúc Đúng/Sai và điểm.
- Phát hiện câu gần trùng bằng độ tương đồng từ khóa (ngưỡng 0,84).
- Cho phép giáo viên gán trạng thái và lưu trạng thái trong `payload` của `question_bank_items`.
- Gọi AI phản biện độc lập tối đa 40 câu/lần qua endpoint hiện có. Không tự sửa câu hoặc đáp án.

## Triển khai
- Không cần chạy SQL migration mới nếu hệ thống đã có bảng `question_bank_items` và `assessment_matrices` từ V2.
- Giữ nguyên Environment Variables Vercel hiện có.
- Cài dependencies theo `package.json`, sau đó chạy `npm run build` trước khi deploy.

## Kiểm thử trong môi trường đóng gói
- Đã kiểm tra cú pháp TS/TSX bằng TypeScript `transpileModule`.
- Đã kiểm tra cấu trúc ZIP và rà soát không đóng gói `.env.local`.
- Chưa xác nhận `next build`: `npm install` bị timeout trong môi trường đóng gói; npm cache offline không có đủ dependencies. Cần chạy production build trên CI/máy triển khai trước khi deploy.

## Lưu ý nghiệp vụ
- Bộ nhập Excel hỗ trợ nhiều cấu trúc tiêu đề phổ biến, nhưng file có bố cục đặc thù, công thức lỗi hoặc dữ liệu chủ đề nằm trong textbox/hình ảnh vẫn cần chuẩn hóa về bảng ô Excel.
- Đúng/Sai trong ma trận chi tiết là số ý nhận định. Giáo viên cần kiểm tra số ý, điểm và cách nhóm thành câu.
- Báo cáo AI là công cụ hỗ trợ, không phải chứng nhận đúng tuyệt đối. Giáo viên duyệt cuối cùng.
