# AI đa nhà cung cấp – V2.1

## Nhà cung cấp

- Google Gemini: `GEMINI_API_KEY` (mặc định `gemini-3.8-flash`). Hỗ trợ gửi trực tiếp PDF/PNG/JPG/WEBP tối đa 15 MB.
- OpenAI / ChatGPT: `OPENAI_API_KEY` (mặc định `gpt-6.3-astra`). Dùng Responses API và JSON mode.
- Anthropic / Claude: `ANTHROPIC_API_KEY` (mặc định `claude-sonnet-5`). Dùng Messages API.
- OpenRouter: `OPENROUTER_API_KEY` (mặc định `openai/gpt-6.3-astra`). Dùng Chat Completions API.

Model ID có thể sửa trong giao diện theo model mà tài khoản API được cấp quyền. Model mặc định chỉ là gợi ý; không bảo đảm mọi tài khoản đều có quyền sử dụng.

## Cấu hình Vercel

Project → Settings → Environment Variables. Thêm key tương ứng với nhà cung cấp sẽ dùng. Key phải là biến server-side, tuyệt đối không đặt tiền tố `NEXT_PUBLIC_`. Sau khi lưu biến, Redeploy dự án.

## Luồng tạo đề

1. Chọn nhà cung cấp và model ở tab “AI Tạo đề thông minh”.
2. Chọn khối 6–12, dạng câu hỏi, số lượng và tài liệu tham khảo.
3. Tạo câu hỏi đơn lẻ để bổ sung ngân hàng hoặc sang Ma trận & Tạo đề để tạo đề theo ma trận.
4. Kiểm tra nội dung, đáp án, mức độ, số lượng và điểm; sau đó mới thêm vào ngân hàng hoặc lưu/phát hành đề.

## Tài liệu

Gemini nhận PDF và ảnh trực tiếp. Với OpenAI, Claude và OpenRouter, hệ thống gửi phần văn bản đã trích xuất trong trình duyệt; nếu tệp không trích xuất được thành văn bản, hãy dán nội dung hoặc dùng Gemini.

## Bảo mật và kiểm soát chất lượng

- API key chỉ đọc ở máy chủ trong `app/api/ai/generate/route.ts`; không gửi về trình duyệt.
- Không lưu API key trong Supabase, GitHub, file ZIP hay trường nhập liệu trên trang.
- Nội dung AI sinh ra chỉ là bản nháp. Giáo viên cần thẩm định nội dung, đáp án, điểm số, ma trận và mức độ trước khi lưu hoặc phát hành.
- API trả lỗi model/permission nếu model ID không tồn tại hoặc tài khoản không được cấp quyền; thay model ID trong giao diện hoặc kiểm tra quyền ở nhà cung cấp.
