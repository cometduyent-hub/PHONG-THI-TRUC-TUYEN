# ĐẤU TRƯỜNG KHOA HỌC TỰ NHIÊN – V1.1

Ứng dụng Next.js + Supabase cho ngân hàng câu hỏi, ma trận tạo đề, thi online, chấm tự động, xem lại bài làm và xuất Excel.

## 1. Cấu trúc

- `app/PhysicsArena.tsx`: giao diện và logic chính.
- `app/page.tsx`: trang chính.
- `app/layout.tsx`: metadata/layout.
- `app/globals.css`: CSS tối thiểu.
- `supabase_schema_v1.sql`: tạo bảng Supabase.
- `.env.example`: mẫu biến môi trường.

## 2. Supabase

1. Tạo project Supabase.
2. Mở SQL Editor.
3. Chạy toàn bộ `supabase_schema_v1.sql`.
4. Lấy Project URL và anon/public key.

Không đưa `service_role` key vào biến `NEXT_PUBLIC_*`.

## 3. Chạy local

Tạo `.env.local` từ `.env.example`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

Sau đó:

```bash
npm install
npm run build
npm run dev
```

## 4. Deploy Vercel

- Push toàn bộ thư mục lên GitHub.
- Import repository vào Vercel.
- Framework: Next.js (Vercel tự nhận).
- Thêm 2 Environment Variables:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Deploy.

## 5. Chức năng V1.1

- Ngân hàng câu hỏi: nhập Excel/CSV/JSON, thêm câu.
- Ma trận theo 4 mức độ NB/TH/VD/VDC.
- Tạo đề ngẫu nhiên và đảo câu/đáp án.
- Xuất link đề theo mã đề.
- Học sinh làm bài trực tuyến.
- Đồng hồ dựa trên deadline tuyệt đối, giảm lỗi trôi thời gian khi tab bị treo.
- Tự động nộp khi hết giờ.
- Chấm MCQ, Đúng/Sai, trả lời ngắn.
- Hiển thị lại bài làm sau khi nộp, đánh dấu câu sai màu đỏ.
- Lưu bài làm lên Supabase.
- Giáo viên tải kết quả và xuất Excel.
- Ghi nhận việc học sinh rời tab ở mức cảnh báo phía trình duyệt.

## 6. Lưu ý V1

V1 sử dụng Supabase anon key phía trình duyệt và lưu dữ liệu đề có đáp án. Đây chưa phải kiến trúc chống gian lận tuyệt đối. V2 nên chuyển đáp án/chấm điểm sang server-side Edge Function/RPC và dùng Supabase Auth + RLS chặt chẽ.


## 7. AI tạo đề

Phiên bản nâng cấp bổ sung AI tạo câu hỏi và AI tạo toàn bộ đề theo ma trận.

- API server: `/api/ai/generate`
- AI key dùng phía server: `GEMINI_API_KEY`
- Có thể đặt `GEMINI_MODEL`; mặc định là `gemini-3.8-flash`.
- AI tạo toàn bộ đề theo đúng ma trận NB/TH/VD/VDC và 4 dạng MCQ/TF/SHORT/ESSAY.
- Đề AI tạo xong sẽ chuyển sang **Xem & Sửa đề** để giáo viên kiểm tra trước khi SAVE và phát mã đề.
- Chức năng tạo đề từ ngân hàng cũ vẫn giữ nguyên.
- Tài liệu TXT/MD/CSV/JSON/XLSX được trích xuất nội dung; PDF/hình ảnh có thể gửi trực tiếp cho AI theo khả năng của model.
- Không đưa `GEMINI_API_KEY` hoặc các biến `NEXT_PUBLIC_*` chứa khóa thật vào GitHub. Khóa thật phải đặt trong Vercel Environment Variables.

### Biến môi trường Vercel

```env
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
GEMINI_API_KEY=...
# tùy chọn
GEMINI_MODEL=gemini-3.8-flash
```


## Bản sửa ma trận, AI và lưu trữ

1. API AI dùng endpoint đúng `/api/ai/generate` tại `app/api/ai/generate/route.ts`. Trước đây route bị đặt nhầm dưới `app/teacher/app/api/...`, khiến client nhận HTTP 404.
2. Mặc định dùng `gemini-3.8-flash`; có thể đặt `GEMINI_MODEL` trong Vercel. Cấu hình `GEMINI_API_KEY` trong Project Settings → Environment Variables rồi redeploy.
3. Trang Ma trận có bảng theo Chương, Nội dung/đơn vị kiến thức, 4 loại câu hỏi và 3 mức độ (Biết/Hiểu/Vận dụng). Bảng ma trận tổng hợp cũ vẫn giữ để không làm mất luồng tạo đề từ ngân hàng.
4. Chạy `supabase/migration_fix_matrix_ai_storage.sql` trong Supabase SQL Editor để bổ sung các cột mà code hiện tại sử dụng khi lưu đề, lưu ma trận và lưu bài nộp. Sao lưu dữ liệu trước khi chạy. Migration này dành cho schema legacy có `exams.id` kiểu text như `supabase_schema_v1.sql`; nếu dự án đang dùng schema mới có `exams.id` kiểu UUID thì cần đối chiếu schema trước, không chạy trực tiếp vì kiểu khóa chính không tương thích với mã đề dạng text.
5. Không đưa `.env.local` hoặc khóa bí mật vào ZIP/Git. Tệp `.env.example` chỉ chứa giá trị minh họa.
6. Nếu vẫn báo `Failed to fetch`, kiểm tra URL Supabase và anon key trong Vercel, project Supabase có hoạt động không, và RLS/network policies. Lỗi kết nối trình duyệt không thể khắc phục chỉ bằng code nếu biến môi trường hoặc dịch vụ bên ngoài sai.

## 8. Nâng cấp V2 – Ngân hàng theo khối, ma trận Excel và tạo đề theo ma trận

### Chức năng bổ sung

- Ngân hàng câu hỏi được phân loại theo khối 6, 7, 8, 9, 10, 11 và 12.
- Có thể tải ngân hàng của từng khối từ Supabase, nhập thêm câu hỏi từ Excel/CSV/JSON và lưu lâu dài lên Supabase.
- Khi tạo đề từ ngân hàng, hệ thống chỉ lấy câu hỏi thuộc khối đang chọn; với ma trận chương/bài, hệ thống đối chiếu chủ đề/nội dung câu hỏi, dạng câu và mức độ nhận thức.
- Với câu Đúng/Sai trong ma trận chi tiết, các số NB/TH/VD được hiểu là số ý nhận định; hệ thống chọn các ý tương ứng từ câu hỏi nguồn và tính điểm theo số ý được chọn.
- Ma trận có thể nhập từ Excel, tự tạo/chỉnh sửa từng dòng, lưu thành mẫu theo khối, tải lại và xuất Excel.
- Lưu đề dùng `access_code` làm khóa xung đột, đồng thời bảo đảm `id` có giá trị mặc định ở schema legacy.

### Cập nhật Supabase (bắt buộc trước khi deploy)

Với cơ sở dữ liệu V1 đang dùng cho `components/PhysicsArena.tsx`, mở Supabase → SQL Editor và chạy theo thứ tự nếu chưa chạy trước đó:

1. `supabase_schema_v1.sql` (schema nền V1).
2. `supabase/migration_fix_matrix_ai_storage.sql` (các cột lưu đề/ma trận/bài nộp mà ứng dụng hiện tại đang sử dụng).
3. `supabase/migration_upgrade_bank_matrix_v2.sql` (hai bảng mới `question_bank_items`, `assessment_matrices`, đồng thời vá cột/khóa lưu đề legacy).

Nếu bước 1 và 2 đã được thực hiện trước đây thì chỉ cần chạy bước 3. Migration V2 không xóa dữ liệu cũ. Không chạy `supabase/schema.sql` thay cho schema V1 trong một cơ sở dữ liệu đang dùng các bảng legacy của ứng dụng, vì đó là cấu trúc mới khác kiểu khóa và luồng dữ liệu.

### Cách sử dụng

1. Mở **Ngân hàng câu hỏi**, chọn khối cần làm việc.
2. Nhấn **Tải ngân hàng** để lấy dữ liệu đã lưu. Nhập Excel/JSON hoặc thêm câu mới; sau đó nhấn **Lưu ngân hàng lên Supabase**.
3. Mở **Ma trận & Tạo đề**, chọn cùng khối. Nhập ma trận Excel hoặc tự tạo các dòng chương/bài và số lượng theo dạng/mức độ.
4. Nhấn **Lưu ma trận** để dùng lại; có thể xuất Excel hoặc tải ma trận đã lưu.
5. Nhấn **Tạo đề từ ngân hàng**. Hệ thống báo rõ số câu/ý đã chọn so với số ô yêu cầu. Nếu thiếu, bổ sung câu hỏi đúng khối, chủ đề, dạng và mức độ rồi tạo lại.
6. Kiểm tra đề trong **Xem & Sửa đề**, nhấn lưu chỉnh sửa trước khi phát hành link.

### Lưu ý về bảo mật và tương thích

- Ứng dụng V1 hiện dùng Supabase anon key ở trình duyệt và cơ chế mật khẩu giáo viên qua RPC; các policy V2 tiếp tục tương thích mô hình này để không làm gián đoạn triển khai. Đây chưa phải RLS cách ly dữ liệu theo tài khoản. Khi cần triển khai nhiều giáo viên/trường độc lập, cần chuyển sang Supabase Auth và owner-based RLS.
- Chạy SQL migration trước khi deploy bản code V2; nếu không, thao tác lưu/tải ngân hàng hoặc ma trận sẽ báo thiếu bảng.
- Không đưa `app/.env.local`, `.env.local`, khóa Supabase hoặc `GEMINI_API_KEY` vào GitHub/ZIP chia sẻ. Chỉ giữ `.env.example` với giá trị minh họa.

### Cập nhật AI theo mô hình Gemini hiện hành

- Route AI chính đặt mặc định `GEMINI_MODEL=gemini-3.8-flash`; có thể đổi model bằng biến môi trường Vercel nếu tài khoản/project có quyền truy cập model đó. Google hiện liệt kê Gemini 3.8 Flash là model ổn định và khuyến nghị dùng cho dự án mới.
- Để hạn chế rủi ro khi thay đổi đồng thời nhiều thành phần đang chạy, V2 giữ nguyên SDK `@google/generative-ai` và luồng `generateContent` hiện tại. Google đã giới thiệu Interactions API làm giao diện mặc định mới từ tháng 6/2026 và xem `generateContent` là giao diện legacy; nên lên kế hoạch chuyển SDK/API thành một đợt riêng sau khi kiểm thử đầy đủ luồng tài liệu PDF/ảnh và đầu ra JSON. V2 không tuyên bố đã hoàn tất việc chuyển API này.


## 9. AI đa nhà cung cấp – V2.1

Trang **AI Tạo đề thông minh** hỗ trợ chọn nhà cung cấp và model:

- **Google Gemini** – giữ khả năng gửi trực tiếp PDF/ảnh (PDF, PNG, JPG, WEBP) tới Gemini.
- **OpenAI / ChatGPT** – gọi Responses API phía máy chủ, yêu cầu đầu ra JSON.
- **Anthropic / Claude** – gọi Messages API phía máy chủ.
- **OpenRouter** – gọi Chat Completions API, cho phép chọn model theo model ID của OpenRouter.

### Cấu hình Vercel

Vào Project → Settings → Environment Variables. Chỉ thêm khóa của nhà cung cấp mà giáo viên muốn dùng:

| Nhà cung cấp | Environment Variable |
|---|---|
| Gemini | `GEMINI_API_KEY` |
| OpenAI | `OPENAI_API_KEY` |
| Claude | `ANTHROPIC_API_KEY` |
| OpenRouter | `OPENROUTER_API_KEY` |

Không tạo biến có tiền tố `NEXT_PUBLIC_` cho các API key. Sau khi thêm/sửa biến môi trường, cần Redeploy.

### Model ID

Model mặc định được điền trong giao diện nhưng giáo viên có thể thay đổi bằng model ID được cấp quyền trong tài khoản API. Model ID và quyền truy cập có thể khác nhau theo tài khoản, khu vực và thời điểm; nếu API trả lỗi model không tồn tại/không có quyền, hãy kiểm tra model ID tại trang quản lý chính thức của nhà cung cấp.

### Giới hạn tài liệu

- Gemini nhận PDF và ảnh trực tiếp trong giới hạn 15 MB.
- OpenAI, Claude và OpenRouter ở phiên bản này nhận nội dung văn bản đã trích xuất từ tài liệu. Với tệp PDF/ảnh chưa có văn bản trích xuất, hãy chuyển sang Gemini hoặc dán nội dung tài liệu vào ô tham khảo.
- Các nhà cung cấp được gọi từ API route server-side. API key không được gửi về trình duyệt.
- Đầu ra AI luôn cần giáo viên kiểm tra nội dung, đáp án, điểm số và mức độ trước khi đưa vào ngân hàng hoặc phát hành đề.

### API và tương thích

- API route: `app/api/ai/generate/route.ts`.
- Không cần cài thêm package mới; các nhà cung cấp ngoài Gemini dùng `fetch` trực tiếp.
- Gemini tiếp tục dùng SDK `@google/generative-ai`/GenerateContent đang có trong dự án để giảm thay đổi dependency. Google hiện vẫn hỗ trợ GenerateContent song song với Interactions API.
- OpenAI dùng Responses API và JSON mode; đầu ra được parse/kiểm tra JSON ở máy chủ. JSON mode không thay thế việc giáo viên thẩm định nội dung và quy tắc ma trận.

## Nâng cấp V2.2 – AI phản biện đề độc lập

V2.2 bổ sung chế độ `mode=review` trong API AI và giao diện phản biện độc lập. Giáo viên có thể dùng nhà cung cấp/mô hình khác với AI biên soạn để rà soát đáp án, độ rõ nghĩa, độ phù hợp ma trận, mức độ, điểm số, lỗi dữ kiện và trùng lặp. Ứng dụng cũng kiểm tra cấu trúc câu hỏi trước khi gửi phản biện. Xem `AI_EXAM_REVIEW_V2.2.md`.

Không có migration SQL mới. Các API key tiếp tục được cấu hình ở Vercel Environment Variables phía máy chủ.


## V2.3 – Matrix Excel & AI Question Quality

- Import matrix workbooks across multiple sheets with flexible Vietnamese/English and multi-row headers.
- Detailed matrix supports NB/TH/VD/VDC across all question types.
- Added teacher-facing question-bank quality review, structural checks, near-duplicate screening, and persisted review statuses in each question payload.
- See `MATRIX_EXCEL_GUIDE_V2.3.md` and `UPGRADE_V2.3_NOTES.md`.
