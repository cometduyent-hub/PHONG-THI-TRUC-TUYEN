# Phòng thi trực tuyến – Ghi chú nâng cấp V2

## Các tệp chính được cập nhật

- `components/PhysicsArena.tsx`: lưu/tải ngân hàng câu hỏi theo khối; lọc khối và tìm kiếm; nhập dữ liệu không làm mất các câu hiện có; xóa câu khỏi kho; lưu/tải ma trận; nhập/xuất ma trận Excel; tạo đề theo khối, chương/bài, dạng câu và mức độ; chọn các ý Đúng/Sai theo mức độ trong ma trận; sửa luồng lưu đề và tra cứu đề bằng mã `access_code`.
- `supabase/migration_upgrade_bank_matrix_v2.sql`: tạo hai bảng lưu trữ mới, policy tương thích V1 và bổ sung các cột/khóa mà luồng lưu đề legacy đang cần.
- `data/question-bank-template.csv`, `data/question-bank-template.json`: bổ sung trường `chapter`, `lesson`, các khóa và mức độ từng ý Đúng/Sai.
- `README.md`: hướng dẫn migration và sử dụng V2.

## Kiểm tra thực hiện trong môi trường này

- Đã kiểm tra cú pháp TSX/TypeScript bằng TypeScript transpile: không có lỗi cú pháp.
- Đã rà soát các truy vấn lưu đề và sửa dùng `access_code` nhất quán khi lưu, tải link và tra cứu.
- Chưa chạy được `next build` trong môi trường đóng gói vì quá trình cài npm dependencies bị timeout; cần chạy `npm install` và `npm run build` sau khi tải ZIP về hoặc trên CI/Vercel trước khi triển khai.

## Triển khai an toàn

1. Sao lưu Supabase trước khi thay đổi.
2. Chạy SQL theo hướng dẫn mục 8 trong README.
3. Thay mã nguồn bằng thư mục ZIP V2, giữ các biến môi trường hiện có trong Vercel.
4. Chạy `npm install` và `npm run build` trước khi đẩy lên GitHub.
5. Vào Ngân hàng câu hỏi, chọn từng khối, nhập dữ liệu và nhấn lưu. Sau đó tải lại để xác nhận dữ liệu thực sự nằm trên Supabase.

Không có tệp `.env.local` hoặc khóa bí mật trong ZIP bàn giao.

## V2.0.1 – hotfix lỗi TypeScript khi deploy Vercel
- Sửa nút “Tải ma trận”: không truyền trực tiếp `loadSavedMatrices` (hàm nhận `gradeValue?: string`) vào `onClick` (React truyền `MouseEvent`).
- Nút hiện gọi `loadSavedMatrices(selectedGrade)` thông qua callback không tham số, bảo đảm tải ma trận đúng khối đang chọn và khớp kiểu `MouseEventHandler`.
- Đây là bản vá trực tiếp cho lỗi tại `components/PhysicsArena.tsx:1553` trong Build Logs.
