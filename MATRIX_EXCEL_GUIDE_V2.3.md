# Hướng dẫn nhập ma trận Excel – PHÒNG THI TRỰC TUYẾN V2.3

## Cách dùng
1. Mở **Ma trận & tạo đề**.
2. Chọn khối lớp trước khi nhập (nếu file không có cột `grade`).
3. Chọn **Nhập Excel** và tải file `.xlsx`, `.xls` hoặc `.csv`.
4. Hệ thống quét các sheet, nhận diện bảng tiêu đề một tầng hoặc nhiều tầng/ô gộp, sau đó hiển thị số dòng kiến thức được nhập.
5. Kiểm tra các cột chủ đề/chương, bài/nội dung, số câu/ý ở NB–TH–VD–VDC và điểm; sau đó bấm **Lưu ma trận**.

## Cột được nhận diện
- Khối: `grade`, `khoi`, `khoi_lop`.
- Chủ đề/chương: `chapter`, `chuong`, `chu_de`, `Chủ đề/Chương`.
- Nội dung/bài: `unit`, `lesson`, `bai`, `noi_dung`, `Nội dung/đơn vị kiến thức`.
- Số lượng: `TNKQ_NB`, `MCQ_NB`, `DungSai_TH`, `TF_VD`, `TraLoiNgan_NB`, `SHORT_TH`, `TuLuan_VD`, `ESSAY_VDC` và tiêu đề tiếng Việt tương ứng có nhóm dạng câu + mức độ.
- Điểm mỗi câu/ý: `diem_MCQ`, `diem_TF`, `diem_SHORT`, `diem_ESSAY`.

## Lưu ý
- Cột Đúng/Sai trong ma trận chi tiết được hiểu là **số ý nhận định**, không phải số câu hoàn chỉnh. Khi tạo đề, các ý có thể được nhóm thành câu Đúng/Sai tối đa 4 ý.
- V2.3 hỗ trợ đủ 4 mức độ: Nhận biết (NB), Thông hiểu (TH), Vận dụng (VD), Vận dụng cao (VDC).
- Nếu file có nhiều sheet, hệ thống chọn sheet có cấu trúc ma trận nhận diện tốt nhất. Sheet và số dòng được báo sau khi nhập.
- Nếu không nhận diện được, ứng dụng báo rõ nguyên nhân thay vì âm thầm nhập bảng rỗng.
- Ma trận nhập Excel chỉ được đưa vào màn hình; giáo viên cần rà soát và bấm **Lưu ma trận** để lưu Supabase.
