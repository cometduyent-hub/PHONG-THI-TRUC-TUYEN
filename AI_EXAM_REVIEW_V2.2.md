# AI biên soạn + phản biện độc lập – V2.2

## Quy trình
1. Chọn nhà cung cấp và model biên soạn, cung cấp chủ đề/tài liệu, tạo câu hỏi hoặc tạo đề theo ma trận.
2. Xem trước kết quả. Không tự động phát hành.
3. Chọn nhà cung cấp/model phản biện (khuyến nghị khác nhà cung cấp tạo đề) và chạy **AI phản biện độc lập**.
4. Báo cáo gồm kết luận tổng quan, điểm tham khảo, vấn đề theo mức độ nghiêm trọng, nhận xét từng câu và checklist giáo viên.
5. Hệ thống chạy thêm kiểm tra cấu trúc ở phía ứng dụng: nội dung, loại câu, đủ 4 lựa chọn MCQ, cấu trúc Đúng/Sai, điểm số.
6. Giáo viên tự kiểm tra và quyết định chỉnh sửa/duyệt. AI không tự sửa câu hỏi hoặc đáp án.

## API
- Giữ nguyên `POST /api/ai/generate`.
- `mode=review` nhận `questions` JSON, `provider`, `model`, `grade`, `topic`, `documentText`.
- Trả về `{ review, provider, model }`.
- Không thêm bảng SQL, không thay đổi schema Supabase.

## Vercel Environment Variables
Dùng lại các biến hiện có: `GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `OPENROUTER_API_KEY`. Chỉ cần cấu hình key của các nhà cung cấp định dùng. Không nhập API key trong trình duyệt.

## Model mặc định
- Gemini: `gemini-3.8-flash`
- OpenAI: `gpt-6.3-astra`
- Anthropic: `claude-sonnet-5-5`
- OpenRouter: `openai/gpt-6.3-astra`

Model ID có thể thay đổi theo quyền truy cập/tài khoản API. Nếu provider báo model không khả dụng, chọn model ID được hiển thị trong trang quản trị của chính nhà cung cấp.

## Giới hạn và kiểm thử
- Báo cáo phản biện là hỗ trợ chuyên môn, không phải chứng nhận tính đúng tuyệt đối.
- Kiểm tra cấu trúc cục bộ không chứng minh đáp án đúng về mặt kiến thức.
- Gemini hỗ trợ file PDF/ảnh theo luồng hiện tại; provider khác cần văn bản trích xuất.
- Không thay đổi cơ sở dữ liệu, biến môi trường hiện có hay quy trình phát hành đề.
