import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

export const runtime = "nodejs";
export const maxDuration = 60;

type Provider = "gemini" | "openai" | "anthropic" | "openrouter";

function jsonFromModel(text: string): any {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try { return JSON.parse(cleaned); } catch {}
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
  throw new Error("AI trả về nội dung không phải JSON hợp lệ. Hãy thử lại hoặc rút ngắn tài liệu.");
}

function safeJson(s: string): any { try { return JSON.parse(s); } catch { return {}; } }

function getTextFromOpenAI(data: any): string {
  if (typeof data?.output_text === "string") return data.output_text;
  const chunks: string[] = [];
  for (const item of data?.output || []) for (const part of item?.content || []) {
    if (part?.type === "output_text" && part.text) chunks.push(part.text);
  }
  return chunks.join("\n");
}

async function callProvider(provider: Provider, model: string, prompt: string, file: File | null): Promise<string> {
  if (provider === "gemini") {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) throw new Error("Chưa cấu hình GEMINI_API_KEY trên Vercel.");
    const parts: any[] = [{ text: prompt }];
    if (file && file.size > 0) {
      if (file.size > 15 * 1024 * 1024) throw new Error("Tệp tài liệu tối đa 15 MB.");
      const mime = file.type || "application/octet-stream";
      if (!["application/pdf", "image/png", "image/jpeg", "image/webp"].includes(mime)) {
        throw new Error("Gemini chỉ nhận PDF/PNG/JPG/WEBP trực tiếp ở bước này. Hãy dùng phần văn bản đã trích xuất hoặc dán nội dung tài liệu.");
      }
      const bytes = Buffer.from(await file.arrayBuffer());
      parts.unshift({ inlineData: { mimeType: mime, data: bytes.toString("base64") } });
    }
    const client = new GoogleGenerativeAI(apiKey);
    const gemini = client.getGenerativeModel({
      model: model || process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash",
      generationConfig: { responseMimeType: "application/json" }
    });
    const result = await gemini.generateContent(parts);
    return result.response.text() || "";
  }

  if (file && file.size > 0) {
    throw new Error("Với OpenAI, Claude và OpenRouter, hãy dùng văn bản đã trích xuất hoặc dán nội dung tài liệu. Tệp PDF/ảnh trực tiếp hiện chỉ hỗ trợ qua Gemini.");
  }

  if (provider === "openai") {
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) throw new Error("Chưa cấu hình OPENAI_API_KEY trên Vercel.");
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: model || "gpt-6.3-astra",
        instructions: "Bạn là chuyên gia biên soạn đề kiểm tra Khoa học tự nhiên. Tuân thủ chính xác cấu trúc JSON được yêu cầu.",
        input: prompt,
        text: { format: { type: "json_object" } },
        max_output_tokens: 12000
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error?.message || `OpenAI API lỗi HTTP ${response.status}. Kiểm tra model và API key.`);
    return getTextFromOpenAI(data);
  }

  if (provider === "anthropic") {
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) throw new Error("Chưa cấu hình ANTHROPIC_API_KEY trên Vercel.");
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json"
      },
      body: JSON.stringify({
        model: model || "claude-sonnet-5",
        max_tokens: 12000,
        system: "Bạn là chuyên gia biên soạn đề kiểm tra Khoa học tự nhiên. Chỉ trả về JSON hợp lệ theo yêu cầu.",
        messages: [{ role: "user", content: prompt }]
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error?.message || `Anthropic API lỗi HTTP ${response.status}. Kiểm tra model và API key.`);
    return (data?.content || []).filter((x: any) => x.type === "text").map((x: any) => x.text).join("\n");
  }

  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) throw new Error("Chưa cấu hình OPENROUTER_API_KEY trên Vercel.");
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "https://vercel.app",
      "X-Title": "Phong Thi Truc Tuyen"
    },
    body: JSON.stringify({
      model: model || "openai/gpt-6.3-astra",
      messages: [
        { role: "system", content: "Bạn là chuyên gia biên soạn đề kiểm tra Khoa học tự nhiên. Chỉ trả về JSON hợp lệ." },
        { role: "user", content: prompt }
      ],
      response_format: { type: "json_object" },
      max_tokens: 12000
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error?.message || `OpenRouter API lỗi HTTP ${response.status}. Kiểm tra model và API key.`);
  return data?.choices?.[0]?.message?.content || "";
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const providerRaw = String(form.get("provider") || "gemini").toLowerCase();
    const provider = (["gemini", "openai", "anthropic", "openrouter"].includes(providerRaw) ? providerRaw : "gemini") as Provider;
    const model = String(form.get("model") || "").trim().slice(0, 160);
    const mode = String(form.get("mode") || "question");
    const reviewQuestions = safeJson(String(form.get("questions") || "[]"));
    const topic = String(form.get("topic") || "Khoa học tự nhiên").slice(0, 500);
    const grade = String(form.get("grade") || "6");
    const section = String(form.get("section") || "MCQ").toUpperCase();
    const count = Math.min(40, Math.max(1, Number(form.get("count") || 3)));
    const documentText = String(form.get("documentText") || "").slice(0, 100000);
    const matrix = safeJson(String(form.get("matrix") || "{}"));
    const matrixRows = safeJson(String(form.get("matrixRows") || "[]"));
    const fileValue = form.get("file");
    const file = fileValue instanceof File && fileValue.size > 0 ? fileValue : null;
    if (!["6", "7", "8", "9", "10", "11", "12"].includes(grade)) {
      return NextResponse.json({ error: "Khối lớp không hợp lệ." }, { status: 400 });
    }
    if (file && file.size > 15 * 1024 * 1024) return NextResponse.json({ error: "Tệp tài liệu tối đa 15 MB." }, { status: 413 });
    if (provider !== "gemini" && file && !documentText.trim()) {
      return NextResponse.json({ error: "Nhà cung cấp này cần văn bản đã trích xuất. Hãy dán nội dung hoặc chuyển sang Gemini để gửi PDF/ảnh trực tiếp." }, { status: 415 });
    }

    let instruction = "";
    if (mode === "review") {
      if (!Array.isArray(reviewQuestions) || !reviewQuestions.length || reviewQuestions.length > 40) {
        return NextResponse.json({ error: "Danh sách câu hỏi phản biện không hợp lệ (1–40 câu)." }, { status: 400 });
      }
      instruction = `Bạn là chuyên gia khảo thí Khoa học tự nhiên độc lập. Hãy phản biện bộ câu hỏi sau cho lớp ${grade}, chủ đề ${topic}. Không tự sửa câu hỏi, không tự thay đáp án. Kiểm tra: (1) đúng/sai kiến thức và đáp án; (2) câu chữ rõ ràng, không đa nghĩa; (3) phương án nhiễu hợp lý, không có nhiều đáp án đúng; (4) phù hợp lứa tuổi/chương trình và tài liệu; (5) đúng loại câu, mức độ, điểm; (6) trùng lặp; (7) lỗi dữ kiện/đơn vị/công thức. Phân biệt lỗi chắc chắn với điểm cần giáo viên xác minh. Trả JSON: {"overall":"pass|needs_revision|fail","score":0,"summary":"...","issues":[{"severity":"critical|major|minor|check","questionIndex":1,"category":"...","finding":"...","recommendation":"..."}],"questionReviews":[{"questionIndex":1,"status":"pass|check|revise","answerCheck":"...","clarity":"...","matrixFit":"..."}],"teacherChecklist":["..."]}.
DỮ LIỆU CÂU HỎI: ${JSON.stringify(reviewQuestions).slice(0, 90000)}`;
    } else if (mode === "exam") {
      const rows = Array.isArray(matrixRows) ? matrixRows : [];
      const countByCell: Record<string, number> = {};
      if (rows.length) {
        for (const row of rows) for (const sec of ["MCQ", "TF", "SHORT", "ESSAY"]) for (const d of ["NB", "TH", "VD", "VDC"]) {
          const n = Math.max(0, Math.floor(Number(row?.counts?.[sec]?.[d] || 0)));
          if (n) countByCell[`${sec}-${d}`] = (countByCell[`${sec}-${d}`] || 0) + n;
        }
      } else {
        for (const sec of ["MCQ", "TF", "SHORT", "ESSAY"]) for (const d of ["NB", "TH", "VD", "VDC"]) {
          const n = Math.max(0, Math.floor(Number(matrix?.[sec]?.[d] || 0)));
          if (n) countByCell[`${sec}-${d}`] = (countByCell[`${sec}-${d}`] || 0) + n;
        }
      }
      const rawCellTotal = Object.values(countByCell).reduce((a, n) => a + n, 0);
      const tfItems = rows.reduce((sum: number, row: any) => sum + (["NB", "TH", "VD", "VDC"] as const).reduce((n, d) => n + Math.max(0, Math.floor(Number(row?.counts?.TF?.[d] || 0))), 0), 0);
      const nonTfItems = rawCellTotal - tfItems;
      const tfQuestionCount = rows.length
        ? Object.values(rows.reduce((groups: Record<string, number>, row: any) => {
            const chapter = String(row?.chapter || row?.id || "Chủ đề chung");
            const n = (["NB", "TH", "VD", "VDC"] as const).reduce((subtotal, d) => subtotal + Math.max(0, Math.floor(Number(row?.counts?.TF?.[d] || 0))), 0);
            groups[chapter] = (groups[chapter] || 0) + n;
            return groups;
          }, {})).reduce((sum: number, n: any) => sum + Math.ceil(Number(n) / 4), 0)
        : Math.ceil(tfItems / 4);
      const requested = rows.length ? nonTfItems + tfQuestionCount : rawCellTotal;
      if (!requested) return NextResponse.json({ error: "Ma trận chưa có số lượng câu hỏi." }, { status: 400 });
      if (requested > 40) return NextResponse.json({ error: "Mỗi lần tạo tối đa 40 câu hỏi." }, { status: 400 });
      instruction = `Tạo đúng ${requested} đối tượng câu hỏi cho đề kiểm tra Khoa học tự nhiên lớp ${grade}, chủ đề ${topic}. Phân bổ số lượng ô theo ma trận: ${JSON.stringify(countByCell)}.
Với ma trận theo chương/bài, các số ở cột Đúng-Sai là số ý nhận định (mỗi ý 0,25 điểm), KHÔNG phải số câu Đúng-Sai hoàn chỉnh. Gom các ý theo chương thành câu Đúng-Sai có tối đa 4 ý a/b/c/d; giữ nguyên tổng số ý theo từng mức độ NB/TH/VD/VDC trong từng chương khi có thể. Mỗi câu Đúng-Sai có points tổng bằng số ý × 0,25.
Nếu có ma trận theo chương/bài bên dưới, câu hỏi phải bám đúng từng dòng và phân bổ đúng số lượng ở từng ô; không được tự ý thay đổi loại câu hoặc mức độ.
Ma trận chương/bài: ${JSON.stringify(rows)}.
Mỗi câu gồm section (MCQ/TF/SHORT/ESSAY), grade, topic, difficulty (NB/TH/VD/VDC), content, points. MCQ phải có options gồm đủ A-D và correctOption. TF phải có subTfs gồm a,b,c,d (ý cuối có thể bỏ nếu ít hơn 4), mỗi ý có content,key,difficulty. SHORT phải có shortAnswer và tolerance. ESSAY phải có nội dung, points; điểm của câu tự luận phải bám pointValues trong từng dòng ma trận.
Điểm mặc định: MCQ 0.25; mỗi ý TF 0.25; SHORT 0.5; ESSAY theo ma trận. Chỉ dùng kiến thức phù hợp chương trình lớp ${grade}. Trả về JSON thuần: {"questions":[...]}.`;
    } else {
      instruction = `Bạn là chuyên gia biên soạn câu hỏi Khoa học tự nhiên. Tạo đúng ${count} câu cho lớp ${grade}, chủ đề ${topic}, loại ${section}. MCQ có 4 lựa chọn A-D và correctOption; TF có tối đa 4 ý a-d với key boolean; SHORT có shortAnswer; ESSAY có nội dung và điểm. Mỗi câu phải có section,grade,topic,difficulty (NB/TH/VD/VDC),content,points. Trả về JSON thuần dạng {"questions":[...]}.`;
    }

    const prompt = [
      "QUY TẮC BIÊN SOẠN: Bám sát chương trình GDPT 2018 và tài liệu giáo viên cung cấp; không tự bịa dữ kiện hoặc nguồn trích dẫn. Phân biệt rõ kiến thức, năng lực và mức độ nhận thức. Đáp án phải có căn cứ, câu hỏi rõ nghĩa, không đánh đố, không trùng lặp.",
      documentText.trim() ? `TÀI LIỆU THAM KHẢO DO GIÁO VIÊN CUNG CẤP:\n${documentText}` : "",
      instruction,
      "Chỉ trả về JSON hợp lệ, không dùng Markdown, không thêm lời dẫn."
    ].filter(Boolean).join("\n\n");

    const raw = await callProvider(provider, model, prompt, file);
    const data = jsonFromModel(raw || "");
    if (mode === "review") {
      if (!data || !Array.isArray(data.issues) || !Array.isArray(data.questionReviews)) throw new Error("Phản hồi phản biện thiếu cấu trúc issues/questionReviews.");
      return NextResponse.json({ review: data, provider, model: model || undefined });
    }
    if (!Array.isArray(data.questions)) throw new Error("Phản hồi AI thiếu danh sách questions.");
    const questions = data.questions.slice(0, 40).map((q: any) => ({
      ...q,
      grade: String(q.grade || grade),
      topic: String(q.topic || topic),
      section: String(q.section || section).toUpperCase()
    }));
    return NextResponse.json({ questions, provider, model: model || undefined });
  } catch (err: any) {
    console.error("AI generation failed:", err);
    const message = String(err?.message || "Không thể tạo câu hỏi bằng AI.");
    const status = /API|key|authentication|unauthorized|permission/i.test(message) ? 401 : /404|not found|model/i.test(message) ? 502 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
