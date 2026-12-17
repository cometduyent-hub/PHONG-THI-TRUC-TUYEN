"use client";
import { ChangeEvent, CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { createClient } from "@supabase/supabase-js";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
type Section = "MCQ" | "TF" | "SHORT" | "ESSAY";
type Difficulty = "NB" | "TH" | "VD" | "VDC";
type SubTFItem = {
  id: string;
  content: string;
  key: boolean;
  difficulty: Difficulty;
};
type Question = {
  id: string;
  section: Section;
  subject: string;
  grade: string;
  topic: string;
  chapter?: string;
  lesson?: string;
  difficulty: Difficulty;
  content: string;
  videoUrl?: string;
  audioUrl?: string;
  imageUrl?: string;
  options?: { key: string; text: string }[];
  correctOption?: string;
  subTfs?: SubTFItem[];
  shortAnswer?: string;
  tolerance?: number;
  points: number;
  qualityStatus?: "pending" | "approved" | "revise" | "check";
  qualityNote?: string;
};
type Matrix = {
  MCQ: Record<Difficulty, number>;
  TF: Record<Difficulty, number>;
  SHORT: Record<Difficulty, number>;
  ESSAY: Record<Difficulty, number>;
};
type MatrixRow = {
  id: string;
  chapter: string;
  unit: string;
  counts: Record<"MCQ" | "TF" | "SHORT" | "ESSAY", Record<Difficulty, number>>;
  pointValues?: Record<"MCQ" | "TF" | "SHORT" | "ESSAY", number>;
};
const blankCounts = () => ({
  MCQ: { NB: 0, TH: 0, VD: 0, VDC: 0 },
  TF: { NB: 0, TH: 0, VD: 0, VDC: 0 },
  SHORT: { NB: 0, TH: 0, VD: 0, VDC: 0 },
  ESSAY: { NB: 0, TH: 0, VD: 0, VDC: 0 }
});
function matrixRowPoints(row: MatrixRow): number {
  return (["MCQ", "TF", "SHORT", "ESSAY"] as const).reduce((sum, sec) =>
    sum + (["NB", "TH", "VD", "VDC"] as const).reduce((subtotal, d) =>
      subtotal + Number(row.counts[sec][d] || 0) * (row.pointValues?.[sec] ?? (sec === "MCQ" ? 0.25 : sec === "TF" ? 0.25 : sec === "SHORT" ? 0.5 : 0.5)), 0), 0);
}
type AttachmentItem = { name: string; type: string; size: number; data: string; source?: "upload" | "drawing"; };
type Submission = {
  id?: string;
  exam_id: string;
  student_name: string;
  student_class: string;
  student_school: string;
  auto_score: number;
  essay_score?: number | null;
  final_score?: number | null;
  answers_data: Record<string, any>;
  submitted_at: string;
  grade?: string | null;
  exit_count?: number | null;
  attachments_data?: Record<string, AttachmentItem | AttachmentItem[]>;
  essay_grading?: Record<string, { score: number; feedback: string }>;
};
type PublishedExam = {
  id: string;
  title?: string | null;
  topic?: string | null;
  duration?: number | null;
  link: string;
};
function scoreTF(userAns: Record<string, boolean> | undefined, subTfs: SubTFItem[] | undefined, totalPoint: number): number {
  if (!subTfs || !userAns) return 0;
  let wrongCount = 0;
  subTfs.forEach(sub => {
    const uVal = userAns[sub.id];
    if (uVal === undefined || uVal !== sub.key) {
      wrongCount++;
    }
  });
  let deduction = 0;
  if (wrongCount === 1) deduction = 0.50 * totalPoint;
  else if (wrongCount === 2) deduction = 0.75 * totalPoint;
  else if (wrongCount === 3) deduction = 0.90 * totalPoint;
  else if (wrongCount >= 4) deduction = totalPoint;
  return Math.max(0, totalPoint - deduction);
}
function getQuestionAutoScore(q: Question, answer: any): number {
  if (q.section === "MCQ") return answer === q.correctOption ? q.points : 0;
  if (q.section === "TF") return scoreTF(answer, q.subTfs, q.points);
  if (q.section === "SHORT") {
    if (answer === undefined || answer === null || String(answer).trim() === "") return 0;
    const n = Number(String(answer).trim().replace(",", "."));
    const key = Number(String(q.shortAnswer || "").trim().replace(",", "."));
    return Number.isFinite(n) && Number.isFinite(key) &&
      Math.abs(n - key) <= Number(q.tolerance || 0) ? q.points : 0;
  }
  return 0;
}
const seed: Question[] = [
  { 
    id: "KHTN001", 
    section: "MCQ", 
    subject: "Khoa học tự nhiên", 
    grade: "7", 
    topic: "Tốc độ chuyển động", 
    difficulty: "NB", 
    content: "Đại lượng cho biết mức độ nhanh hay chậm của chuyển động là:", 
    options: [{key:"A",text:"Khối lượng"},{key:"B",text:"Vận tốc"},{key:"C",text:"Lực"},{key:"D",text:"Áp suất"}], 
    correctOption: "B", 
    points: 0.25 
  },
  { 
    id: "KHTN002", 
    section: "TF", 
    subject: "Khoa học tự nhiên", 
    grade: "7", 
    topic: "Ánh sáng", 
    difficulty: "TH", 
    content: "Các nhận định về hiện tượng phản xạ ánh sáng:", 
    subTfs: [
      { id: "a", content: "Tia phản xạ nằm trong mặt phẳng chứa tia tới và pháp tuyến.", key: true, difficulty: "NB" },
      { id: "b", content: "Góc phản xạ luôn lớn hơn góc tới.", key: false, difficulty: "TH" },
      { id: "c", content: "Góc phản xạ bằng góc tới.", key: true, difficulty: "NB" },
      { id: "d", content: "Khi thay đổi góc tới thì góc phản xạ không đổi.", key: false, difficulty: "VD" }
    ], 
    points: 1.0 
  },
  { 
    id: "KHTN003", 
    section: "SHORT", 
    subject: "Khoa học tự nhiên", 
    grade: "7", 
    topic: "Âm thanh", 
    difficulty: "VD", 
    content: "Một nguồn âm dao động thực hiện 600 dao động trong 20 giây. Tần số dao động của nguồn âm là (Hz):", 
    shortAnswer: "30", 
    tolerance: 0.1, 
    points: 0.5 
  },
  { 
    id: "KHTN004", 
    section: "ESSAY", 
    subject: "Khoa học tự nhiên", 
    grade: "7", 
    topic: "Trao đổi chất", 
    difficulty: "VD", 
    content: "Viết phương trình hóa học minh họa cho phản ứng giữa axit HCl và kẽm Zn, giải thích hiện tượng?", 
    points: 2.0 
  }
];
const matrixCell: CSSProperties = { border: "1px solid #cbd5e1", padding: "6px", textAlign: "center", verticalAlign: "middle" };
const matrixInput: CSSProperties = { width: "100%", minWidth: "115px", boxSizing: "border-box", padding: "5px", border: "1px solid #cbd5e1", borderRadius: "4px", fontSize: "11px" };
const defaultMatrix: Matrix = {
  MCQ: { NB: 1, TH: 1, VD: 0, VDC: 0 },
  TF: { NB: 0, TH: 1, VD: 0, VDC: 0 },
  SHORT: { NB: 0, TH: 1, VD: 0, VDC: 0 },
  ESSAY: { NB: 0, TH: 0, VD: 1, VDC: 0 }
};
const sectionLabel: Record<Section, string> = { 
  MCQ: "Phần I: Trắc nghiệm nhiều lựa chọn", 
  TF: "Phần II: Trắc nghiệm đúng / sai", 
  SHORT: "Phần III: Trắc nghiệm trả lời ngắn", 
  ESSAY: "Phần IV: Tự luận" 
};
const diffLabel: Record<Difficulty, string> = { NB: "Nhận biết", TH: "Thông hiểu", VD: "Vận dụng", VDC: "Vận dụng cao" };
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function shuffleExamSections(questionList: Question[]): Question[] {
  const mcq = questionList.filter(q => q.section === "MCQ");
  const tf = questionList.filter(q => q.section === "TF");
  const short = questionList.filter(q => q.section === "SHORT");
  const essay = questionList.filter(q => q.section === "ESSAY");
  const shuffleArray = <T,>(arr: T[]): T[] => {
    const shuffled = [...arr];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  };
  return [
    ...shuffleArray(mcq).map(q => q.options ? { ...q, options: shuffleArray(q.options) } : q),
    ...shuffleArray(tf),
    ...shuffleArray(short),
    ...shuffleArray(essay)
  ];
}
function parseRow(r: Record<string, any>): Question {
  const section = String(r.section || "MCQ").toUpperCase() as Section;
  
  const options = section === "MCQ" 
    ? ["A", "B", "C", "D"].map(k => ({ key: k, text: String(r[`option${k}`] ?? r[`option_${k.toLowerCase()}`] ?? "") })).filter(x => x.text)
    : undefined;
  const subTfs: SubTFItem[] = ["a", "b", "c", "d"].map((id) => {
    const upperId = id.toUpperCase();
    const contentText = String(
      r[`option${upperId}`] || 
      r[`option_${id}`] || 
      r[`tf_content_${id}`] || 
      `Nhận định ${upperId}`
    );
    const rawKey = r[`tf_key_${id}`] ?? r[`key_${id}`] ?? r[`tf_key_answer`] ?? true;
    const keyVal = String(rawKey).toLowerCase() === "true" || rawKey === 1 || rawKey === "1" || String(rawKey).toLowerCase() === "đ" || String(rawKey).toLowerCase() === "đúng";
    const diffVal = (String(r[`tf_diff_${id}`] || r.difficulty || "TH").toUpperCase() as Difficulty);
    return {
      id,
      content: contentText,
      key: keyVal,
      difficulty: diffVal
    };
  });
  return {
    id: String(r.id || crypto.randomUUID()),
    section,
    subject: String(r.subject || "Khoa học tự nhiên"),
    grade: String(r.grade || "7"),
    topic: String(r.topic || "Chủ đề mới"),
    chapter: String(r.chapter || r.chuong || ""),
    lesson: String(r.lesson || r.bai || ""),
    difficulty: (String(r.difficulty || "TH").toUpperCase() as Difficulty),
    content: String(r.content || ""),
    videoUrl: String(r.videoUrl || "") || undefined,
    audioUrl: String(r.audioUrl || "") || undefined,
    imageUrl: String(r.imageUrl || "") || undefined,
    options: options?.length ? options : (section === "MCQ" ? [{key:"A",text:"Đáp án A"},{key:"B",text:"Đáp án B"},{key:"C",text:"Đáp án C"},{key:"D",text:"Đáp án D"}] : undefined),
    correctOption: String(r.correctOption || "A"),
    subTfs: section === "TF" ? subTfs : undefined,
    shortAnswer: String(r.shortAnswer ?? "") || undefined,
    tolerance: Number(r.tolerance || 0),
    points: Number(r.points || (section === "MCQ" ? 0.25 : section === "TF" ? 1.0 : section === "SHORT" ? 0.5 : 2.0))
  };
}
function normalizeMatrixHeader(value: unknown): string {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}
function matrixHeaderKind(header: string): { field?: "grade" | "chapter" | "unit"; section?: Section; difficulty?: "NB" | "TH" | "VD" | "VDC"; point?: Section } {
  const h = normalizeMatrixHeader(header);
  if (["grade","khoi","khoi_lop","lop","khoi_hoc"].includes(h)) return { field: "grade" };
  if (["chapter","chuong","chu_de","chu_de_chuong","topic","chude","chuong_chu_de"].includes(h) || h.includes("chu_de_chuong")) return { field: "chapter" };
  if (["unit","lesson","bai","noi_dung","noi_dung_don_vi_kien_thuc","don_vi_kien_thuc","ten_bai"].includes(h) || h.includes("noi_dung_don_vi")) return { field: "unit" };
  const diff = h.includes("van_dung_cao") || h.endsWith("_vdc") || h.includes("vdc") ? "VDC" : h.includes("nhan_biet") || h.endsWith("_nb") || h.includes("_nb_") ? "NB" : h.includes("thong_hieu") || h.endsWith("_th") || h.includes("_th_") ? "TH" : h.includes("van_dung") || h.endsWith("_vd") || h.includes("_vd_") ? "VD" : undefined;
  const sec = h.includes("dung_sai") || h.includes("dungsai") || h.includes("true_false") || h.includes("tf") ? "TF" : h.includes("tra_loi_ngan") || h.includes("tralo ngan") || h.includes("short") ? "SHORT" : h.includes("tu_luan") || h.includes("tuluan") || h.includes("essay") ? "ESSAY" : h.includes("tnkq") || h.includes("nhieu_lua_chon") || h.includes("trac_nghiem") || h.includes("multiple_choice") || h.includes("mcq") ? "MCQ" : undefined;
  if (h.startsWith("diem_") || h.startsWith("point_") || h.startsWith("diemcho_")) {
    const ps = h.includes("dung_sai") ? "TF" : h.includes("tra_loi_ngan") ? "SHORT" : h.includes("tu_luan") ? "ESSAY" : "MCQ";
    return { point: ps as Section };
  }
  return sec && diff ? { section: sec as Section, difficulty: diff as any } : {};
}
function parseMatrixWorkbook(wb: XLSX.WorkBook, fallbackGrade: string): { rows: MatrixRow[]; grade: string; sheet: string } {
  let best: { rows: MatrixRow[]; grade: string; sheet: string; score: number } | null = null;
  for (const sheetName of wb.SheetNames) {
    const sheet = wb.Sheets[sheetName];
    const grid = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: false }) as unknown[][];
    if (!grid.length) continue;
    const scanLimit = Math.min(8, grid.length);
    for (let headerRow = 0; headerRow < scanLimit; headerRow++) {
      const width = Math.max(...grid.slice(headerRow, Math.min(grid.length, headerRow + 3)).map(r => r.length));
      const headers: string[] = [];
      const firstHeaderRow = Math.max(0, headerRow - 2);
      const forwardFilled: string[][] = [];
      for (let rr = firstHeaderRow; rr <= headerRow; rr++) {
        const filled: string[] = [];
        let last = "";
        for (let c = 0; c < width; c++) {
          const raw = String(grid[rr]?.[c] ?? "").trim();
          if (raw) last = raw;
          filled[c] = raw || last;
        }
        forwardFilled.push(filled);
      }
      for (let c = 0; c < width; c++) {
        const parts = forwardFilled.map(row => row[c]).filter(Boolean);
        headers[c] = parts.join("_");
      }
      // Also include a flattened header window for merged, multi-level Excel headers.
      const kinds = headers.map(matrixHeaderKind);
      const recognized = kinds.filter(k => k.field || k.section || k.point).length;
      const matrixCols = kinds.filter(k => k.section && k.difficulty).length;
      if (recognized < 3 || matrixCols < 1) continue;
      const mapped: MatrixRow[] = [];
      let grade = fallbackGrade;
      for (let r = headerRow + 1; r < grid.length; r++) {
        const cells = grid[r] || [];
        if (!cells.some(v => String(v ?? "").trim())) continue;
        const counts = blankCounts();
        let chapter = ""; let unit = ""; let rowGrade = "";
        const pointValues: Record<Section, number> = { MCQ: 0.25, TF: 0.25, SHORT: 0.5, ESSAY: 0.5 };
        let hasCount = false;
        kinds.forEach((kind, c) => {
          const value = cells[c];
          if (kind.field === "grade" && String(value ?? "").trim()) { const match = String(value).match(/(?:^|\D)(6|7|8|9|10|11|12)(?:\D|$)/); if (match) rowGrade = match[1]; }
          if (kind.field === "chapter" && String(value ?? "").trim()) chapter = String(value).trim();
          if (kind.field === "unit" && String(value ?? "").trim()) unit = String(value).trim();
          if (kind.section && kind.difficulty) {
            const n = Number(String(value ?? "0").replace(/,/g, "."));
            if (Number.isFinite(n) && n >= 0) { counts[kind.section][kind.difficulty as Difficulty] = Math.floor(n); if (n > 0) hasCount = true; }
          }
          if (kind.point) {
            const n = Number(String(value ?? "").replace(/,/g, "."));
            if (Number.isFinite(n) && n > 0) pointValues[kind.point] = n;
          }
        });
        // Common flat Vietnamese templates where labels are not in the first two rows.
        if (!chapter) {
          const idx = headers.findIndex(h => /chu_de|chuong|topic/.test(normalizeMatrixHeader(h)));
          if (idx >= 0) chapter = String(cells[idx] ?? "").trim();
        }
        if (!unit) {
          const idx = headers.findIndex(h => /noi_dung|don_vi|bai|lesson|unit/.test(normalizeMatrixHeader(h)));
          if (idx >= 0) unit = String(cells[idx] ?? "").trim();
        }
        if (rowGrade && ["6","7","8","9","10","11","12"].includes(rowGrade)) grade = rowGrade;
        if (!chapter && !unit && !hasCount) continue;
        mapped.push({ id: `mx-${Date.now()}-${r}-${mapped.length}`, chapter: chapter || "Chủ đề chung", unit, counts, pointValues });
      }
      const score = mapped.length * 10 + recognized + matrixCols;
      if (mapped.length && (!best || score > best.score)) best = { rows: mapped, grade, sheet: sheetName, score };
    }
  }
  if (!best) throw new Error("Không nhận diện được bảng ma trận. Cần có cột Chủ đề/Chương, Nội dung/Bài và ít nhất một cột số lượng theo dạng câu + mức độ. Hãy dùng file mẫu Ma_tran.");
  return { rows: best.rows, grade: best.grade, sheet: best.sheet };
}
function normalizeQuestionText(value: string): string {
  return value.toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}
function questionSimilarity(a: string, b: string): number {
  const aa = new Set(normalizeQuestionText(a).split(" ").filter(x => x.length > 2));
  const bb = new Set(normalizeQuestionText(b).split(" ").filter(x => x.length > 2));
  if (!aa.size || !bb.size) return 0;
  let overlap = 0; aa.forEach(x => { if (bb.has(x)) overlap++; });
  return overlap / (aa.size + bb.size - overlap);
}

export default function PhysicsArena() {
  const [mode, setMode] = useState<"teacher" | "student">("teacher");
  const [tab, setTab] = useState<"bank" | "matrix" | "exam" | "grading" | "stats" | "ai_gen" | "quality" | "teacher_accounts">("bank");
  const [questions, setQuestions] = useState<Question[]>(seed);
  const [selectedGrade, setSelectedGrade] = useState<string>("7");
  const [bankSearch, setBankSearch] = useState("");
  const [isSavingBank, setIsSavingBank] = useState(false);
  const [isLoadingBank, setIsLoadingBank] = useState(false);
  const [matrixTitle, setMatrixTitle] = useState("Ma trận kiểm tra KHTN");
  const [savedMatrices, setSavedMatrices] = useState<Array<{id:string; title:string; grade:string; matrix_data:MatrixRow[]}>>([]);
  const [isSavingMatrix, setIsSavingMatrix] = useState(false);
  const [matrix, setMatrix] = useState<Matrix>(defaultMatrix);
  const [matrixRows, setMatrixRows] = useState<MatrixRow[]>([
    { id: "r1", chapter: "Chương II. Ánh sáng", unit: "Bài 5. Khúc xạ ánh sáng (2t)", pointValues: { MCQ: 0.25, TF: 0.25, SHORT: 0.5, ESSAY: 0.5 }, counts: { ...blankCounts(), ESSAY: { NB: 1, TH: 0, VD: 0 } } },
    { id: "r2", chapter: "Chương II. Ánh sáng", unit: "Bài 6. Phản xạ toàn phần (2t)", counts: { ...blankCounts(), SHORT: { NB: 0, TH: 0, VD: 1 } } },
    { id: "r3", chapter: "Chương II. Ánh sáng", unit: "Bài 6. Lăng kính (2t)", counts: { ...blankCounts(), MCQ: { NB: 1, TH: 1, VD: 0 }, SHORT: { NB: 0, TH: 1, VD: 0 } } },
    { id: "r4", chapter: "Chương II. Ánh sáng", unit: "Bài 7. Thấu kính (2t)", counts: { ...blankCounts(), MCQ: { NB: 1, TH: 1, VD: 0 } } },
    { id: "r5", chapter: "Chương VI. Kim loại và phi kim", unit: "Bài 18. Tính chất của kim loại (3t)", counts: { ...blankCounts(), MCQ: { NB: 1, TH: 1, VD: 0 } } },
    { id: "r6", chapter: "Chương VI. Kim loại và phi kim", unit: "Bài 19. Dãy hoạt động hóa học (3t)", counts: { ...blankCounts(), MCQ: { NB: 0, TH: 1, VD: 0 } } },
    { id: "r7", chapter: "Chương VI. Kim loại và phi kim", unit: "Bài 20. Tách kim loại và sử dụng hợp kim (3t)", pointValues: { MCQ: 0.25, TF: 0.25, SHORT: 0.5, ESSAY: 0.5 }, counts: { ...blankCounts(), TF: { NB: 1, TH: 2, VD: 0 }, ESSAY: { NB: 1, TH: 0, VD: 0 } } },
    { id: "r8", chapter: "Chương VI. Kim loại và phi kim", unit: "Bài 21. Sự khác nhau cơ bản giữa phi kim và kim loại (3t)", pointValues: { MCQ: 0.25, TF: 0.25, SHORT: 0.5, ESSAY: 0.5 }, counts: { ...blankCounts(), TF: { NB: 1, TH: 0, VD: 0 }, ESSAY: { NB: 0, TH: 0, VD: 1 } } },
    { id: "r9", chapter: "Chương VII. Hydrocarbon. Nhiên liệu", unit: "Bài 22. Giới thiệu về hợp chất hữu cơ (3t)", counts: { ...blankCounts(), SHORT: { NB: 1, TH: 0, VD: 0 } } },
    { id: "r10", chapter: "Chương VII. Hydrocarbon. Nhiên liệu", unit: "Bài 23. Alkane (2t)", pointValues: { MCQ: 0.25, TF: 0.25, SHORT: 0.5, ESSAY: 0.5 }, counts: { ...blankCounts(), SHORT: { NB: 0, TH: 0, VD: 1 }, ESSAY: { NB: 0, TH: 0, VD: 1 } } },
    { id: "r11", chapter: "Chương XI. Di truyền học Mendel, cơ sở phân tử của di truyền", unit: "Bài 36. Khái quát về di truyền (1t)", counts: { ...blankCounts(), MCQ: { NB: 1, TH: 0, VD: 0 } } },
    { id: "r12", chapter: "Chương XI. Di truyền học Mendel, cơ sở phân tử của di truyền", unit: "Bài 37. Các quy luật di truyền của Mendel (4t)", counts: { ...blankCounts(), MCQ: { NB: 1, TH: 0, VD: 0 } } },
    { id: "r13", chapter: "Chương XI. Di truyền học Mendel, cơ sở phân tử của di truyền", unit: "Bài 38. Nucleic acid và gene (3t)", counts: { ...blankCounts(), MCQ: { NB: 1, TH: 1, VD: 0 } } },
    { id: "r14", chapter: "Chương XII. Di truyền NST", unit: "Bài 42. NST và bộ NST (2t)", counts: { ...blankCounts(), MCQ: { NB: 0, TH: 1, VD: 0 } } },
    { id: "r15", chapter: "Chương XII. Di truyền NST", unit: "Bài 43. Nguyên phân và giảm phân (3t)", pointValues: { MCQ: 0.25, TF: 0.25, SHORT: 0.5, ESSAY: 0.25 }, counts: { ...blankCounts(), TF: { NB: 0, TH: 2, VD: 2 }, ESSAY: { NB: 1, TH: 0, VD: 0 } } },
    { id: "r16", chapter: "Chương XII. Di truyền NST", unit: "Bài 44. NST giới tính và cơ chế xác định giới tính (1t)", pointValues: { MCQ: 0.25, TF: 0.25, SHORT: 0.5, ESSAY: 0.25 }, counts: { ...blankCounts(), ESSAY: { NB: 1, TH: 0, VD: 2 } } }
  ]);
  const [examMinutes, setExamMinutes] = useState<number>(45);
  const [examTopic, setExamTopic] = useState<string>("Chủ đề kiểm tra"); 
  const [exam, setExam] = useState<Question[]>([]);
  const [examCodeId, setExamCodeId] = useState<string>("KHTN_" + Math.random().toString(36).substring(2, 10).toUpperCase());
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const answersRef = useRef<Record<string, any>>({});
  const examRef = useRef<Question[]>([]);
  const [submitted, setSubmitted] = useState(false);
  
  const [studentName, setStudentName] = useState("");
  const [studentClass, setStudentClass] = useState("");
  const [studentGrade, setStudentGrade] = useState("");
  const [studentSchool, setStudentSchool] = useState("");
  const [seconds, setSeconds] = useState(45 * 60);
  const [examStarted, setExamStarted] = useState(false);
  const [studentAttachments, setStudentAttachments] = useState<Record<string, AttachmentItem[]>>({});
  const [showEquationPanel, setShowEquationPanel] = useState<string | null>(null);
  const [essayFeedbacks, setEssayFeedbacks] = useState<Record<string, string>>({});
  const [selectedExportClass, setSelectedExportClass] = useState("");
  const [isSavingExam, setIsSavingExam] = useState(false);
  const [essayScores, setEssayScores] = useState<Record<string, number>>({});
  const [notice, setNotice] = useState("");
  const [antiCheatWarnings, setAntiCheatWarnings] = useState(0);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  
  // AI Question Generation States
  const [aiTopic, setAiTopic] = useState("Trao đổi chất và chuyển hóa năng lượng ở sinh vật");
  const [aiProvider, setAiProvider] = useState("gemini");
  const [aiModel, setAiModel] = useState("gemini-3.8-flash");
  const [aiGrade, setAiGrade] = useState("7");
  const [aiSection, setAiSection] = useState<Section>("MCQ");
  const [aiCount, setAiCount] = useState<number>(3);
  const [aiGeneratedQuestions, setAiGeneratedQuestions] = useState<Question[]>([]);
  const [aiReviewProvider, setAiReviewProvider] = useState("openai");
  const [aiReviewModel, setAiReviewModel] = useState("gpt-6.3-astra");
  const [aiReviewResult, setAiReviewResult] = useState<any>(null);
  const [isReviewingAi, setIsReviewingAi] = useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  // AI document upload additions
  const [aiDocumentName, setAiDocumentName] = useState("");
  const [aiDocumentText, setAiDocumentText] = useState("");
  const [aiDocumentFile, setAiDocumentFile] = useState<File | null>(null);
  const [isReadingAiDocument, setIsReadingAiDocument] = useState(false);
  const aiDocumentInputRef = useRef<HTMLInputElement | null>(null);
  // Published exam link history additions
  const [publishedExams, setPublishedExams] = useState<PublishedExam[]>([]);
  const [teacherPasswordOld, setTeacherPasswordOld] = useState("");
  const [teacherPasswordNew, setTeacherPasswordNew] = useState("");
  const [teacherPasswordConfirm, setTeacherPasswordConfirm] = useState("");
  const [isChangingTeacherPassword, setIsChangingTeacherPassword] = useState(false);
  const [isLoadingPublishedExams, setIsLoadingPublishedExams] = useState(false);

  // Student Review & Lookup state additions
  const [studentViewTab, setStudentViewTab] = useState<"take" | "lookup">("take");
  const [lookupExamCode, setLookupExamCode] = useState("");
  const [lookupStudentName, setLookupStudentName] = useState("");
  const [lookupResult, setLookupResult] = useState<Submission | null>(null);
  const [lookupQuestions, setLookupQuestions] = useState<Question[]>([]);
  const [reviewFilter, setReviewFilter] = useState<"all" | "correct" | "incorrect" | "unanswered">("all");
  const [viewingSubmission, setViewingSubmission] = useState<Submission | null>(null);
  const [showDrawingModal, setShowDrawingModal] = useState(false);
  const [activeEssayQId, setActiveEssayQId] = useState<string | null>(null);
  
  // Canvas drawing state managed via useRef (optimized for high-performance rendering & diagram features)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const drawColorRef = useRef("#0f766e");
  const drawWidthRef = useRef(2);
  const toolRef = useRef<"pen" | "eraser">("pen");
  const essayTextareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const deadlineRef = useRef<number | null>(null);
  const submitExamRef = useRef<() => void>(() => undefined);
  useEffect(() => { answersRef.current = answers; }, [answers]);
  useEffect(() => { examRef.current = exam; }, [exam]);
  useEffect(() => {
    if (mode === "student" && exam.length > 0 && examStarted && !submitted && !deadlineRef.current) {
      const startSeconds = Math.max(1, examMinutes * 60);
      deadlineRef.current = Date.now() + startSeconds * 1000;
      setSeconds(startSeconds);
    }
  }, [mode, exam.length, examStarted, submitted, examMinutes]);
  useEffect(() => {
    if (mode !== "student" || exam.length === 0 || !examStarted || submitted || !deadlineRef.current) return;
    const tick = () => {
      const remain = Math.max(0, Math.ceil((deadlineRef.current! - Date.now()) / 1000));
      setSeconds(remain);
      if (remain <= 0) submitExamRef.current();
    };
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [mode, exam.length, examStarted, submitted]);
  useEffect(() => {
    if (mode !== "student" || exam.length === 0 || !examStarted || submitted) return;
    const onVisibility = () => {
      if (document.hidden) {
        setAntiCheatWarnings(v => v + 1);
        setNotice("Cảnh báo: bạn vừa rời khỏi màn hình làm bài. Hệ thống đã ghi nhận.");
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [mode, exam.length, examStarted, submitted]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const examId = params.get("exam");
    if (examId) {
      setMode("student");
      setExamCodeId(examId);
      async function fetchExamFromCloud() {
        if (!supabase) {
          setNotice("Chưa cấu hình Supabase. Hãy kiểm tra biến môi trường trên Vercel.");
          return;
        }
        const { data, error } = await supabase
  .from("exams")
  .select("questions_data, duration_minutes, topic, title, matrix_data")
  .eq("access_code", examId)
  .single();
        if (error) {
          setNotice("Không tải được đề thi: " + error.message);
          return;
        }
        if (data?.questions_data) {
          const loadedExam = data.questions_data as Question[];
          const duration = Number(data.duration_minutes || 45);
          setExam(loadedExam);
          setExamMinutes(duration);
          setExamTopic(String(data?.topic || data?.title || "Chủ đề kiểm tra"));
          if (loadedExam[0]?.grade) setSelectedGrade(String(loadedExam[0].grade));
          if (Array.isArray(data?.matrix_data) && data.matrix_data.length) setMatrixRows(data.matrix_data as MatrixRow[]);
          deadlineRef.current = null;
          setExamStarted(false);
          setSeconds(duration * 60);
          setNotice(`Đã tải thành công đề thi (${examId}) cho học sinh. Bấm “Làm bài kiểm tra” để bắt đầu tính giờ.`);
        } else {
          setNotice("Không tìm thấy mã đề thi này hoặc link không hợp lệ.");
        }
      }
      fetchExamFromCloud();
    }
  }, []);
  useEffect(() => {
    const hasExamLink = new URLSearchParams(window.location.search).has("exam");
    if (supabase && !hasExamLink) {
      void loadQuestionBank("7");
      void loadSavedMatrices();
    }
  }, []);
  const autoScore = useMemo(() => exam.reduce((sum, q) => sum + getQuestionAutoScore(q, answers[q.id]), 0), [exam, answers]);
  const essayTotalScore = Object.values(essayScores).reduce((a, b) => a + b, 0);
  const finalScore = autoScore + essayTotalScore;
  const submissionDetails = useMemo(() => {
    if (!submitted) return [];
    return exam.map(q => {
      const ans = answers[q.id];
      let studentAnswerStr = "";
      let correctAnswerStr = "";
      let isCorrect = false;
      let isUnanswered = false;
      if (q.section === "MCQ") {
        studentAnswerStr = ans || "Chưa chọn";
        correctAnswerStr = q.correctOption || "";
        isCorrect = ans === q.correctOption;
        isUnanswered = !ans;
      } else if (q.section === "TF") {
        studentAnswerStr = q.subTfs?.map(sub => `${sub.id.toUpperCase()}: ${ans?.[sub.id] === true ? 'Đúng' : ans?.[sub.id] === false ? 'Sai' : 'Chưa làm'}`).join(", ") || "";
        correctAnswerStr = q.subTfs?.map(sub => `${sub.id.toUpperCase()}: ${sub.key ? 'Đúng' : 'Sai'}`).join(", ") || "";
        const score = getQuestionAutoScore(q, ans);
        isCorrect = score === q.points;
        isUnanswered = !ans || Object.keys(ans).length === 0;
      } else if (q.section === "SHORT") {
        studentAnswerStr = ans !== undefined && ans !== "" ? String(ans) : "Chưa trả lời";
        correctAnswerStr = q.shortAnswer || "";
        const score = getQuestionAutoScore(q, ans);
        isCorrect = score === q.points;
        isUnanswered = ans === undefined || ans === "" || String(ans).trim() === "";
      } else if (q.section === "ESSAY") {
        studentAnswerStr = ans || "Không làm";
        correctAnswerStr = "(Chấm tự luận bởi giáo viên)";
        isCorrect = false;
        isUnanswered = !ans;
      }
      return {
        question: q,
        questionText: q.content,
        studentAnswer: studentAnswerStr,
        correctAnswer: correctAnswerStr,
        isCorrect,
        isUnanswered
      };
    });
  }, [submitted, exam, answers]);

  async function handleAIDocumentUpload(file: File) {
    setIsReadingAiDocument(true);
    setAiDocumentName(file.name);
    setAiDocumentFile(file);
    try {
      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith(".txt") || lowerName.endsWith(".md") || lowerName.endsWith(".csv") || lowerName.endsWith(".json")) {
        const content = await file.text();
        setAiDocumentText(content.slice(0, 120000));
        setNotice(`Đã chọn tài liệu "${file.name}". Khi bấm tạo đề, tài liệu sẽ được gửi nguyên file cho AI để phân tích.`);
      } else if (lowerName.endsWith(".xlsx")) {
        const buffer = await file.arrayBuffer();
        const wb = XLSX.read(buffer, { type: "array" });
        const textFromSheets = wb.SheetNames.map(sheetName => {
          const sheet = wb.Sheets[sheetName];
          return `--- ${sheetName} ---\n${XLSX.utils.sheet_to_csv(sheet)}`;
        }).join("\n");
        setAiDocumentText(textFromSheets.slice(0, 120000));
        setNotice(`Đã đọc nhanh Excel "${file.name}". AI sẽ nhận cả file gốc và phần văn bản đã trích xuất.`);
      } else if (lowerName.endsWith(".pdf") || lowerName.endsWith(".doc") || lowerName.endsWith(".docx")) {
        setAiDocumentText("");
        setNotice(`Đã chọn ${file.name}. PDF/DOC/DOCX sẽ được gửi trực tiếp tới AI ở máy chủ để đọc nội dung, thay vì chỉ nhận tên file như V1.5.`);
      } else {
        setAiDocumentText("");
        setNotice(`Đã chọn tài liệu "${file.name}". AI sẽ nhận file gốc khi tạo đề.`);
      }
    } catch (error) {
      console.error("Không thể đọc tài liệu AI:", error);
      setAiDocumentText("");
      setNotice(`Đã chọn tài liệu "${file.name}" nhưng không thể đọc nhanh trên trình duyệt. AI vẫn sẽ nhận file gốc khi tạo đề.`);
    } finally {
      setIsReadingAiDocument(false);
    }
  }

  function clearAiDocument() {
    setAiDocumentName("");
    setAiDocumentText("");
    setAiDocumentFile(null);
    if (aiDocumentInputRef.current) aiDocumentInputRef.current.value = "";
  }

  async function loadPublishedExams() {
    if (!supabase) {
      setNotice("Chưa cấu hình Supabase nên chưa thể tải danh sách link đã xuất.");
      return;
    }
    setIsLoadingPublishedExams(true);
    const { data, error } = await supabase
      .from("exams")
      .select("id, access_code, title, topic, duration_minutes")
      .order("id", { ascending: false });
    setIsLoadingPublishedExams(false);
    if (error) {
      setNotice("Không tải được danh sách link đã xuất: " + error.message);
      return;
    }
    setPublishedExams(
      (data || []).map((item: any) => ({
        id: String(item.access_code || item.id),
        title: item.title,
        topic: item.topic,
        duration: Number(item.duration_minutes || 0),
        link: `${window.location.origin}/?exam=${encodeURIComponent(String(item.access_code || item.id))}`
      }))
    );
  }

  useEffect(() => {
    if (mode === "teacher" && tab === "matrix") {
      void loadPublishedExams();
    }
  }, [mode, tab]);

  // AI Question Generation V1.6: gửi tài liệu thật tới API server để AI đọc và sinh câu hỏi
  async function handleAIGenerate() {
    if (!aiTopic.trim()) {
      setNotice("Vui lòng nhập chủ đề trước khi tạo câu hỏi.");
      return;
    }
    if (!aiDocumentFile && !aiDocumentText.trim()) {
      setNotice("Vui lòng tải tài liệu lên hoặc nhập nội dung tài liệu trước khi yêu cầu AI tạo câu hỏi.");
      return;
    }
    if (aiProvider !== "gemini" && aiDocumentFile && !aiDocumentText.trim()) {
      setNotice("Nhà cung cấp đã chọn cần văn bản có thể đọc. Hãy dán nội dung tài liệu hoặc chọn Gemini để gửi PDF/ảnh trực tiếp.");
      return;
    }

    setIsGeneratingAi(true);
    setAiGeneratedQuestions([]);
    setAiReviewResult(null);
    try {
      const form = new FormData();
      form.append("provider", aiProvider);
      form.append("model", aiModel.trim());
      form.append("topic", aiTopic.trim());
      form.append("grade", aiGrade);
      form.append("section", aiSection);
      form.append("count", String(aiCount));
      form.append("documentName", aiDocumentName);
      if (aiDocumentText) form.append("documentText", aiDocumentText);
      if (aiDocumentFile && aiProvider === "gemini") form.append("file", aiDocumentFile, aiDocumentFile.name);

      const response = await fetch("/api/ai/generate", { method: "POST", body: form });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result?.error || `AI trả về lỗi HTTP ${response.status}.`);
      }

      const generated = Array.isArray(result?.questions) ? result.questions : [];
      const normalized: Question[] = generated.map((q: any, index: number) => ({
        id: `AI_GEN_${Date.now()}_${index + 1}`,
        section: q.section as Section,
        subject: q.subject || "Khoa học tự nhiên",
        grade: String(q.grade || aiGrade),
        topic: q.topic || aiTopic,
        difficulty: (q.difficulty || "TH") as Difficulty,
        content: String(q.content || ""),
        options: Array.isArray(q.options) ? q.options : undefined,
        correctOption: q.correctOption || undefined,
        subTfs: Array.isArray(q.subTfs) ? q.subTfs : undefined,
        shortAnswer: q.shortAnswer ?? undefined,
        tolerance: q.tolerance ?? undefined,
        points: Number(q.points ?? (aiSection === "MCQ" ? 0.25 : aiSection === "TF" ? 1 : aiSection === "SHORT" ? 0.5 : 2))
      }));

      if (!normalized.length) throw new Error("AI không tạo được câu hỏi từ tài liệu này.");
      setAiGeneratedQuestions(normalized);
      setNotice(`🤖 Đã phân tích tài liệu "${aiDocumentName || aiTopic}" và tạo ${normalized.length} câu hỏi. Hãy kiểm tra trước khi đưa vào Ngân hàng.`);
    } catch (error: any) {
      console.error("AI V1.6 error:", error);
      setNotice(`❌ ${error?.message || "Không thể tạo câu hỏi bằng AI."}`);
    } finally {
      setIsGeneratingAi(false);
    }
  }


  // AI Full Exam Generation: creates the whole exam from the current matrix.
  async function handleAIFullExam() {
    if (!aiTopic.trim() && !examTopic.trim()) {
      setNotice("Vui lòng nhập chủ đề kiểm tra trước khi tạo đề bằng AI.");
      return;
    }
    if (aiProvider !== "gemini" && aiDocumentFile && !aiDocumentText.trim()) {
      setNotice("Nhà cung cấp đã chọn cần văn bản có thể đọc. Hãy dán nội dung tài liệu hoặc chọn Gemini để gửi PDF/ảnh trực tiếp.");
      return;
    }

    const rowTotal = matrixRows.reduce((sum, row) => sum + (["MCQ", "TF", "SHORT", "ESSAY"] as const).reduce(
      (subtotal, sec) => subtotal + (["NB", "TH", "VD", "VDC"] as const).reduce((n, d) => n + Math.max(0, Number(row.counts[sec][d] || 0)), 0), 0
    ), 0);
    const total = rowTotal || (Object.keys(matrix) as Section[]).reduce(
      (sum, sec) => sum + (Object.keys(matrix[sec]) as Difficulty[]).reduce(
        (s, d) => s + Math.max(0, Number(matrix[sec][d] || 0)), 0
      ), 0
    );
    if (!total) {
      setNotice("Ma trận chưa có số lượng câu hỏi. Hãy nhập số câu theo từng mức độ trước.");
      return;
    }
    if (total > 40) {
      setNotice("AI chỉ tạo tối đa 40 câu trong một lần để bảo đảm chất lượng và thời gian xử lý.");
      return;
    }

    setIsGeneratingAi(true);
    setAiGeneratedQuestions([]);
    setAiReviewResult(null);
    try {
      const form = new FormData();
      form.append("provider", aiProvider);
      form.append("model", aiModel.trim());
      form.append("mode", "exam");
      form.append("topic", (examTopic.trim() || aiTopic.trim()));
      form.append("grade", selectedGrade);
      form.append("matrix", JSON.stringify(matrix));
      form.append("matrixRows", JSON.stringify(matrixRows));
      if (aiDocumentName) form.append("documentName", aiDocumentName);
      if (aiDocumentText) form.append("documentText", aiDocumentText);
      if (aiDocumentFile && aiProvider === "gemini") form.append("file", aiDocumentFile, aiDocumentFile.name);

      const response = await fetch("/api/ai/generate", { method: "POST", body: form });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result?.error || `AI trả về lỗi HTTP ${response.status}.`);
      }

      const generated = Array.isArray(result?.questions) ? result.questions : [];
      const normalized: Question[] = generated.map((q: any, index: number) => ({
        id: `AI_EXAM_${Date.now()}_${index + 1}`,
        section: q.section as Section,
        subject: q.subject || "Khoa học tự nhiên",
        grade: String(q.grade || selectedGrade),
        topic: q.topic || examTopic || aiTopic,
        difficulty: (q.difficulty || "TH") as Difficulty,
        content: String(q.content || ""),
        options: Array.isArray(q.options) ? q.options : undefined,
        correctOption: q.correctOption || undefined,
        subTfs: Array.isArray(q.subTfs) ? q.subTfs : undefined,
        shortAnswer: q.shortAnswer ?? undefined,
        tolerance: q.tolerance ?? undefined,
        points: Number(q.points ?? (q.section === "MCQ" ? 0.25 : q.section === "TF" ? 1 : q.section === "SHORT" ? 0.5 : 2))
      })).filter((q: Question) => q.content.trim());

      if (!normalized.length) {
        throw new Error("AI không tạo được đề từ ma trận và tài liệu đã cung cấp.");
      }

      setExam(shuffleExamSections(normalized));
      setExamTopic(examTopic.trim() || aiTopic.trim());
      setAnswers({});
      setSubmitted(false);
      setEssayScores({});
      deadlineRef.current = null;
      setSeconds(examMinutes * 60);
      setTab("exam");
      setNotice(`🤖 AI đã tạo ${normalized.length}/${total} câu theo ma trận. Hãy kiểm tra, chỉnh sửa nếu cần rồi bấm SAVE chỉnh sửa.`);
    } catch (error: any) {
      console.error("AI full exam error:", error);
      setNotice(`❌ ${error?.message || "Không thể tạo đề bằng AI."}`);
    } finally {
      setIsGeneratingAi(false);
    }
  }

  async function handleAIReview(questionsToReview: Question[] = (aiGeneratedQuestions.length ? aiGeneratedQuestions : exam), gradeOverride?: string) {
    if (!questionsToReview.length) { setNotice("Chưa có câu hỏi để phản biện."); return; }
    setIsReviewingAi(true); setAiReviewResult(null);
    try {
      const form = new FormData();
      form.append("mode", "review");
      form.append("provider", aiReviewProvider);
      form.append("model", aiReviewModel.trim());
      form.append("grade", gradeOverride || aiGrade);
      form.append("topic", aiTopic || examTopic);
      form.append("documentText", aiDocumentText.slice(0, 80000));
      form.append("questions", JSON.stringify(questionsToReview));
      const preflightIssues: string[] = [];
      questionsToReview.forEach((q, i) => {
        if (!q.content?.trim()) preflightIssues.push(`Câu ${i + 1}: thiếu nội dung.`);
        if (!["MCQ", "TF", "SHORT", "ESSAY"].includes(q.section)) preflightIssues.push(`Câu ${i + 1}: dạng câu không hợp lệ.`);
        if (q.section === "MCQ" && (!q.options || q.options.length !== 4 || !q.options.some(o => o.key === q.correctOption))) preflightIssues.push(`Câu ${i + 1}: MCQ cần đủ 4 lựa chọn và đáp án đúng hợp lệ.`);
        if (q.section === "TF" && (!q.subTfs || q.subTfs.length < 2 || q.subTfs.length > 4)) preflightIssues.push(`Câu ${i + 1}: Đúng/Sai cần từ 2 đến 4 ý.`);
        if (!(Number(q.points) > 0)) preflightIssues.push(`Câu ${i + 1}: điểm số chưa hợp lệ.`);
      });
      const response = await fetch("/api/ai/generate", { method: "POST", body: form });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.error || `Phản biện lỗi HTTP ${response.status}.`);
      setAiReviewResult({ ...(result.review || {}), preflightIssues });
      setNotice("AI phản biện đã hoàn tất. Đây là báo cáo tham khảo; giáo viên cần kiểm tra các nhận xét trước khi duyệt đề.");
    } catch (error: any) {
      setNotice(`Không thể phản biện đề: ${error?.message || "Lỗi không xác định."}`);
    } finally { setIsReviewingAi(false); }
  }

  async function handleStudentLookup() {
    if (!lookupExamCode.trim() || !lookupStudentName.trim()) {
      alert("Vui lòng nhập đầy đủ Mã đề thi và Họ và tên học sinh để tra cứu!");
      return;
    }
    if (!supabase) {
      alert("Chưa cấu hình Supabase kết nối cơ sở dữ liệu.");
      return;
    }
    const { data: subData, error: subError } = await supabase
      .from("student_submissions")
      .select("*")
      .eq("exam_id", lookupExamCode.trim())
      .ilike("student_name", `%${lookupStudentName.trim()}%`)
      .order("submitted_at", { ascending: false })
      .limit(1);
    if (subError || !subData || subData.length === 0) {
      alert("Không tìm thấy bài nộp phù hợp với thông tin đã nhập!");
      setLookupResult(null);
      return;
    }
    const foundSub = subData[0] as Submission;
    setLookupResult(foundSub);
    const { data: examData, error: examError } = await supabase
      .from("exams")
      .select("questions_data, topic, title")
      .eq("access_code", lookupExamCode.trim())
      .single();
    if (!examError && examData?.questions_data) {
      setLookupQuestions(examData.questions_data as Question[]);
      setExamTopic(String(examData.topic || examData.title || "Chủ đề kiểm tra"));
    } else {
      setLookupQuestions([]);
    }
    setNotice("Đã tìm thấy thông tin bài làm của học sinh!");
  }
  async function loadQuestionBank(gradeValue = selectedGrade) {
    if (!supabase) { setNotice("Chưa cấu hình Supabase để tải ngân hàng câu hỏi."); return; }
    setIsLoadingBank(true);
    const { data, error } = await supabase.from("question_bank_items").select("id, grade, payload").eq("grade", gradeValue).order("created_at", { ascending: false });
    setIsLoadingBank(false);
    if (error) { setNotice("Không tải được ngân hàng câu hỏi: " + error.message); return; }
    const loaded = (data || []).map((row: any) => ({ ...(row.payload || {}), id: String(row.id), grade: String(row.grade || gradeValue) })) as Question[];
    setQuestions(prev => loaded.length ? loaded : prev.filter(q => String(q.grade) === gradeValue));
    setNotice(`Đã tải ${loaded.length} câu hỏi của khối ${gradeValue}${loaded.length ? "" : " (chưa có dữ liệu lưu; dữ liệu mẫu hiện tại được giữ nguyên)"}.`);
  }

  async function saveQuestionBank() {
    if (!supabase) { setNotice("Chưa cấu hình Supabase. Không thể lưu ngân hàng."); return; }
    const rows = questions.filter(q => String(q.grade) === selectedGrade);
    if (!rows.length) { setNotice(`Ngân hàng khối ${selectedGrade} chưa có câu hỏi để lưu.`); return; }
    setIsSavingBank(true);
    const payload = rows.map(q => ({ id: String(q.id), grade: String(q.grade), subject: q.subject || "Khoa học tự nhiên", topic: q.topic || "", section: q.section, difficulty: q.difficulty, payload: q, updated_at: new Date().toISOString() }));
    const { error } = await supabase.from("question_bank_items").upsert(payload, { onConflict: "id" });
    setIsSavingBank(false);
    if (error) { setNotice("Lưu ngân hàng thất bại: " + error.message); return; }
    setNotice(`Đã lưu ${rows.length} câu hỏi vào ngân hàng khối ${selectedGrade}.`);
  }

  async function updateQuestionQuality(question: Question, status: "pending" | "approved" | "revise" | "check") {
    const updated = { ...question, qualityStatus: status };
    setQuestions(prev => prev.map(q => q.id === question.id ? updated : q));
    if (!supabase) { setNotice("Đã cập nhật trạng thái trên màn hình. Cần cấu hình Supabase để lưu lâu dài."); return; }
    const { error } = await supabase.from("question_bank_items").upsert([{
      id: String(updated.id), grade: String(updated.grade), subject: updated.subject || "Khoa học tự nhiên",
      topic: updated.topic || "", section: updated.section, difficulty: updated.difficulty,
      payload: updated, updated_at: new Date().toISOString()
    }], { onConflict: "id" });
    setNotice(error ? `Chưa lưu được trạng thái kiểm định: ${error.message}` : `Đã cập nhật trạng thái câu ${question.id}.`);
  }

  async function deleteBankQuestion(question: Question) {
    if (!confirm("Xóa câu hỏi này khỏi danh sách và ngân hàng đã lưu?")) return;
    setQuestions(prev => prev.filter(q => q.id !== question.id));
    if (supabase) {
      const { error } = await supabase.from("question_bank_items").delete().eq("id", question.id);
      if (error) setNotice("Đã xóa trên màn hình nhưng chưa xóa được trên máy chủ: " + error.message);
      else setNotice("Đã xóa câu hỏi khỏi ngân hàng.");
    }
  }

  function exportMatrixExcel() {
    const rows = matrixRows.map(row => ({
      grade: selectedGrade, chapter: row.chapter, unit: row.unit,
      ...Object.fromEntries(([["MCQ","TNKQ"],["TF","DungSai"],["SHORT","TraLoiNgan"],["ESSAY","TuLuan"]] as const).flatMap(([sec,prefix]) => (["NB","TH","VD","VDC"] as const).map(d => [`${prefix}_${d}`, row.counts[sec][d]]))),
      diem_MCQ: row.pointValues?.MCQ ?? 0.25, diem_TF: row.pointValues?.TF ?? 0.25, diem_SHORT: row.pointValues?.SHORT ?? 0.5, diem_ESSAY: row.pointValues?.ESSAY ?? 0.5
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Ma_tran");
    XLSX.writeFile(wb, `Ma_tran_KHTN_khoi_${selectedGrade}.xlsx`);
  }

  function importMatrixExcel(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const wb = XLSX.read(ev.target?.result, { type: "array", cellDates: false });
        const parsed = parseMatrixWorkbook(wb, selectedGrade);
        if (!parsed.rows.length) throw new Error("Không tìm thấy dòng chủ đề/bài có dữ liệu.");
        if (parsed.grade !== selectedGrade) {
          setSelectedGrade(parsed.grade);
          void loadQuestionBank(parsed.grade);
          void loadSavedMatrices(parsed.grade);
        }
        setMatrixRows(parsed.rows);
        setMatrixTitle(file.name.replace(/\.(xlsx?|csv)$/i, ""));
        const topicCount = parsed.rows.filter(r => r.chapter || r.unit).length;
        setNotice(`Đã nhập ${parsed.rows.length} dòng (${topicCount} chủ đề/bài) từ sheet “${parsed.sheet}”, khối ${parsed.grade}. Hãy kiểm tra rồi lưu ma trận.`);
      } catch (err: any) {
        setNotice("Không đọc được ma trận Excel: " + (err?.message || "Sai định dạng."));
      } finally {
        e.target.value = "";
      }
    };
    reader.onerror = () => { setNotice("Không thể đọc tệp Excel. Vui lòng thử lưu lại dưới định dạng .xlsx."); e.target.value = ""; };
    reader.readAsArrayBuffer(file);
  }

  async function saveMatrixTemplate() {
    if (!supabase) { setNotice("Chưa cấu hình Supabase để lưu ma trận."); return; }
    setIsSavingMatrix(true);
    const id = `MATRIX_${selectedGrade}_${matrixTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g,"_").slice(0,32)}`;
    const { error } = await supabase.from("assessment_matrices").upsert([{ id, grade:selectedGrade, title:matrixTitle.trim() || `Ma trận khối ${selectedGrade}`, matrix_data:matrixRows, updated_at:new Date().toISOString() }], { onConflict:"id" });
    setIsSavingMatrix(false);
    if (error) { setNotice("Không lưu được ma trận: " + error.message); return; }
    await loadSavedMatrices();
    setNotice(`Đã lưu ma trận “${matrixTitle}” cho khối ${selectedGrade}.`);
  }

  async function loadSavedMatrices(gradeValue = selectedGrade) {
    if (!supabase) return;
    const { data, error } = await supabase.from("assessment_matrices").select("id,title,grade,matrix_data").eq("grade", gradeValue).order("updated_at", { ascending:false });
    if (error) { setNotice("Không tải được danh sách ma trận: " + error.message); return; }
    setSavedMatrices((data || []) as any);
  }

  function applySavedMatrix(id: string) {
    const found = savedMatrices.find(m => m.id === id);
    if (!found) return;
    const normalizedRows = (found.matrix_data || []).map((row: any, index: number) => {
      const counts = blankCounts();
      (["MCQ", "TF", "SHORT", "ESSAY"] as Section[]).forEach(sec => (["NB", "TH", "VD", "VDC"] as Difficulty[]).forEach(d => {
        counts[sec][d] = Math.max(0, Math.floor(Number(row?.counts?.[sec]?.[d] || 0)));
      }));
      return { ...row, id: String(row.id || `saved-${index}`), chapter: String(row.chapter || ""), unit: String(row.unit || ""), counts } as MatrixRow;
    });
    setMatrixRows(normalizedRows); setMatrixTitle(found.title);
    setNotice(`Đã mở ma trận “${found.title}” gồm ${normalizedRows.length} dòng kiến thức.`);
  }

  function generateExam() {
    const selected: Question[] = [];
    const used = new Set<string>();
    const gradePool = questions.filter(q => String(q.grade) === selectedGrade);
    const matchRow = (q: Question, row: MatrixRow) => {
      const topic = String(q.topic || "").toLocaleLowerCase("vi");
      const searchable = `${q.chapter || ""} ${q.lesson || ""} ${q.topic || ""} ${q.content || ""}`.toLocaleLowerCase("vi");
      const unit = String(row.unit || "").toLocaleLowerCase("vi");
      const chapter = String(row.chapter || "").toLocaleLowerCase("vi");
      if (!unit && !chapter) return true;
      return (!!unit && (searchable.includes(unit) || (!!topic && unit.includes(topic)))) || (!!chapter && searchable.includes(chapter));
    };
    const sourceRows = matrixRows.filter(r => (r.chapter || r.unit) && (["MCQ","TF","SHORT","ESSAY"] as const).some(sec => (["NB","TH","VD","VDC"] as const).some(d => Number(r.counts[sec][d] || 0) > 0)));
    let requestedCells = 0;
    let selectedCells = 0;
    if (sourceRows.length) {
      sourceRows.forEach((row, rowIndex) => {
        const rowPool = gradePool.filter(q => matchRow(q,row));
        (["MCQ","SHORT","ESSAY"] as const).forEach(sec => (["NB","TH","VD","VDC"] as const).forEach(d => {
          const n = Number(row.counts[sec][d] || 0);
          requestedCells += n;
          if (!n) return;
          const pool = shuffle(rowPool.filter(q => q.section === sec && q.difficulty === d && !used.has(q.id)));
          const chosen = pool.slice(0,n);
          chosen.forEach(q => { selected.push(q); used.add(q.id); selectedCells++; });
        }));
        // Trong ma trận chi tiết, các ô Đúng/Sai là số ý nhận định theo mức độ.
        const remaining: Record<Difficulty,number> = { NB:Number(row.counts.TF.NB||0), TH:Number(row.counts.TF.TH||0), VD:Number(row.counts.TF.VD||0), VDC:Number(row.counts.TF.VDC||0) };
        requestedCells += remaining.NB + remaining.TH + remaining.VD + remaining.VDC;
        const tfPool = shuffle(rowPool.filter(q => q.section === "TF" && q.subTfs?.length && !used.has(q.id)));
        tfPool.forEach(q => {
          const picked: SubTFItem[] = [];
          (q.subTfs || []).forEach(item => {
            if ((item.difficulty === "NB" || item.difficulty === "TH" || item.difficulty === "VD" || item.difficulty === "VDC") && remaining[item.difficulty] > 0) { picked.push(item); remaining[item.difficulty]--; }
          });
          if (picked.length) {
            const clone: Question = { ...q, id: `${q.id}_M${rowIndex}_${Date.now().toString(36)}`, subTfs:picked, difficulty:picked[0].difficulty, points:picked.length * 0.25 };
            selected.push(clone); used.add(q.id); selectedCells += picked.length;
          }
        });
      });
    } else {
      (["MCQ","TF","SHORT","ESSAY"] as Section[]).forEach(sec => (["NB","TH","VD","VDC"] as Difficulty[]).forEach(d => {
        const n = matrix[sec][d]; requestedCells += n;
        const pool = shuffle(gradePool.filter(q => q.section === sec && q.difficulty === d && !used.has(q.id)));
        const chosen = pool.slice(0,n);
        chosen.forEach(q => { selected.push(q); used.add(q.id); selectedCells++; });
      }));
    }
    const randomized = shuffleExamSections(selected);
    if (randomized.length === 0) { setNotice(`Không tìm thấy câu hỏi phù hợp khối ${selectedGrade} với ma trận. Hãy kiểm tra khối, chủ đề, dạng câu và mức độ.`); return; }
    setExam(randomized); setAnswers({}); setSubmitted(false); setEssayScores({}); deadlineRef.current = null; setSeconds(examMinutes * 60); setTab("exam");
    setNotice(selectedCells < requestedCells ? `Đã tạo ${randomized.length} câu / ${selectedCells} ô ma trận trên ${requestedCells} ô yêu cầu cho khối ${selectedGrade}. Còn thiếu ${requestedCells-selectedCells} câu/ý; hãy bổ sung câu hỏi đúng chủ đề và mức độ.` : `Đã tạo ${randomized.length} câu thi cho khối ${selectedGrade}, đáp ứng đủ ${requestedCells} ô ma trận.`);
  }
  async function saveExamEdits() {
    if (!supabase) { setNotice("Chưa cấu hình Supabase."); return; }
    if (!examCodeId.trim() || exam.length === 0) { setNotice("Chưa có mã đề hoặc đề để lưu."); return; }
    setIsSavingExam(true);
 
const { error } = await supabase.from("exams").upsert([{
  access_code: examCodeId.trim(),
  title: "Kiểm tra Khoa học tự nhiên",
  topic: examTopic.trim() || "Chủ đề kiểm tra",
  duration_minutes: examMinutes,
  questions_data: exam,
  matrix_data: matrixRows
}], { onConflict: "access_code" });

    setIsSavingExam(false);
    setNotice(error ? "Không lưu được chỉnh sửa đề: " + error.message : `💾 Đã lưu toàn bộ chỉnh sửa đề ${examCodeId.trim()} thành công.`);
  }

  function startStudentExam() {
    if (!exam.length || submitted || examStarted) return;
    if (!studentName.trim() || !studentClass.trim() || !studentGrade.trim()) {
      alert("Vui lòng nhập Họ tên, Khối lớp và Lớp trước khi bắt đầu làm bài.");
      return;
    }
    setExamStarted(true);
    deadlineRef.current = Date.now() + Math.max(1, examMinutes * 60) * 1000;
    setSeconds(examMinutes * 60);
    setNotice(`Đã bắt đầu làm bài mã đề ${examCodeId}. Đồng hồ đã khởi động.`);
  }

  function handleStudentAttachment(qId: string, file: File) {
    if (file.size > 5 * 1024 * 1024) { alert("Mỗi file tối đa 5 MB."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const data = String(reader.result || "");
      const item: AttachmentItem = { name: file.name, type: file.type || "application/octet-stream", size: file.size, data, source: "upload" };
      setStudentAttachments(prev => ({ ...prev, [qId]: [...(prev[qId] || []), item] }));
      setAnswers(prev => ({ ...prev, [qId]: prev[qId] || "" }));
    };
    reader.readAsDataURL(file);
  }

  function addDrawingToEssay() {
    const canvas = canvasRef.current;
    if (!canvas || !activeEssayQId) { setShowDrawingModal(false); return; }
    const data = canvas.toDataURL("image/png");
    const item: AttachmentItem = { name: `Hinh_ve_${activeEssayQId}.png`, type: "image/png", size: Math.round(data.length * 0.75), data, source: "drawing" };
    setStudentAttachments(prev => ({ ...prev, [activeEssayQId]: [...(prev[activeEssayQId] || []), item] }));
    setAnswers(prev => ({ ...prev, [activeEssayQId]: prev[activeEssayQId] || "" }));
    setShowDrawingModal(false);
  }

  function normalizeAttachments(value: AttachmentItem | AttachmentItem[] | undefined): AttachmentItem[] {
    if (!value) return [];
    return Array.isArray(value) ? value : [value];
  }

  async function uploadAttachmentIfPossible(examId: string, studentNameValue: string, qId: string, item: AttachmentItem, index: number): Promise<AttachmentItem> {
    if (!supabase || !item.data.startsWith("data:")) return item;
    try {
      const match = item.data.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) return item;
      const byteChars = atob(match[2]);
      const bytes = new Uint8Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) bytes[i] = byteChars.charCodeAt(i);
      const blob = new Blob([bytes], { type: match[1] });
      const safeExam = String(examId || "LOCAL_TEST").replace(/[^a-zA-Z0-9_-]/g, "_");
      const safeName = String(studentNameValue || "student").replace(/[^a-zA-Z0-9_-]/g, "_");
      const ext = item.type.split("/")[1]?.replace(/[^a-zA-Z0-9]/g, "") || "bin";
      const path = `${safeExam}/${Date.now()}_${safeName}_${qId}_${index}.${ext}`;
      const { error } = await supabase.storage.from("student-submissions").upload(path, blob, { upsert: true, contentType: item.type });
      if (error) return item;
      const { data } = supabase.storage.from("student-submissions").getPublicUrl(path);
      if (!data?.publicUrl) return item;
      return { ...item, data: data.publicUrl };
    } catch {
      return item;
    }
  }

  async function saveEssayGrade(submission: Submission, qId: string, score: number, feedback: string) {
    if (!supabase || !submission.id) return;
    const current = submission.essay_grading || {};
    const next = { ...current, [qId]: { score: Math.max(0, Number(score) || 0), feedback } };
    const essayScore = Object.values(next).reduce((sum: number, item: any) => sum + Math.max(0, Number(item?.score) || 0), 0);
    const final = Number(submission.auto_score || 0) + essayScore;
    const { error } = await supabase.from("student_submissions").update({ essay_score: essayScore, final_score: final, essay_grading: next }).eq("id", submission.id);
    if (error) { setNotice("Không lưu được điểm tự luận: " + error.message); return; }
    const updated = { ...submission, essay_score: essayScore, final_score: final, essay_grading: next };
    setViewingSubmission(updated);
    setSubmissions(prev => prev.map(s => s.id === submission.id ? updated : s));
    setNotice(`Đã lưu điểm/nhận xét tự luận cho ${submission.student_name}.`);
  }

  async function exportSubmissionsByClass(className: string) {
    if (!className.trim()) { setNotice("Vui lòng chọn lớp cần xuất."); return; }
    if (!supabase) { setNotice("Chưa cấu hình Supabase."); return; }
    const { data, error } = await supabase.from("student_submissions").select("*").eq("student_class", className.trim()).order("submitted_at", { ascending: true });
    if (error) { setNotice("Không tải được kết quả theo lớp: " + error.message); return; }
    if (!data?.length) { setNotice(`Lớp ${className} chưa có bài nộp.`); return; }
    const examIds = Array.from(new Set(data.map((s: any) => String(s.exam_id))));
    const { data: examRows } = await supabase.from("exams").select("access_code, topic, title").in("access_code", examIds);
    const topicMap = new Map((examRows || []).map((e: any) => [String(e.access_code), String(e.topic || e.title || "")])) ;
    const rows = data.map((s: any, i: number) => ({ STT: i + 1, Mã_đề: s.exam_id, Chủ_đề: topicMap.get(String(s.exam_id)) || "", Họ_tên: s.student_name, Khối: s.grade || "", Lớp: s.student_class, Trường: s.student_school, Điểm_tự_động: Number(s.auto_score || 0), Điểm_tự_luận: Number(s.essay_score || 0), Tổng_điểm: Number(s.final_score ?? s.auto_score ?? 0), Số_lần_thoát: Number(s.exit_count || 0), Thời_gian_nộp: s.submitted_at }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Kết quả");
    XLSX.writeFile(wb, `Ket_qua_lop_${className.replace(/[^a-zA-Z0-9_-]/g, "_")}.xlsx`);
  }

  async function handlePublishAndGetLink() {
    if (!supabase) {
      alert("Chưa cấu hình Supabase. Hãy thêm NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY trên Vercel.");
      return;
    }
    if (exam.length === 0) {
      alert("Chưa có đề thi nào được tạo! Thầy hãy bấm 'Tạo đề thi' trước.");
      return;
    }
    if (!examCodeId.trim()) {
      alert("Vui lòng nhập mã đề thi hợp lệ!");
      return;
    }
    const { error } = await supabase.from('exams').upsert([{ 
      access_code: examCodeId.trim(),
      title: "Kiểm tra Khoa học tự nhiên",
      topic: examTopic.trim() || "Chủ đề kiểm tra",
      duration_minutes: examMinutes,
      questions_data: exam,
      matrix_data: matrixRows
    }], { onConflict: "access_code" });
    if (error) {
      alert("Lỗi khi lưu đề lên hệ thống: " + error.message);
    } else {
      const shareLink = `${window.location.origin}/?exam=${examCodeId.trim()}`;
      await loadPublishedExams();
      prompt(`Đã lưu và xuất link thành công cho mã đề [${examCodeId.trim()}]! Thầy hãy copy đường link sau gửi cho học sinh:`, shareLink);
    }
  }
  function updateMatrix(sec: Section, d: Difficulty, value: number) {
    setMatrix(m => ({ ...m, [sec]: { ...m[sec], [d]: Math.max(0, Math.floor(value || 0)) } }));
  }
  function downloadExcelTemplate() {
    const templateData = [
      {
        id: "KHTN_MCQ_01",
        section: "MCQ",
        subject: "Khoa học tự nhiên",
        grade: "7",
        chapter: "Chủ đề 1. Tốc độ",
        lesson: "Bài 8. Tốc độ chuyển động",
        topic: "Tốc độ chuyển động",
        difficulty: "NB",
        content: "Đại lượng cho biết mức độ nhanh hay chậm của chuyển động là gì?",
        optionA: "Khối lượng",
        optionB: "Vận tốc",
        optionC: "Lực",
        optionD: "Áp suất",
        correctOption: "B",
        points: 0.25,
        shortAnswer: "",
        tolerance: 0,
        imageUrl: "", videoUrl: "", audioUrl: ""
      },
      {
        id: "KHTN_TF_01",
        section: "TF",
        subject: "Khoa học tự nhiên",
        grade: "7",
        chapter: "Chủ đề Ánh sáng",
        lesson: "Bài về ánh sáng",
        topic: "Ánh sáng",
        difficulty: "TH",
        content: "Các nhận định về hiện tượng phản xạ ánh sáng:",
        optionA: "Tia phản xạ nằm trong mặt phẳng chứa tia tới và pháp tuyến.",
        optionB: "Góc phản xạ luôn lớn hơn góc tới.",
        optionC: "Góc phản xạ bằng góc tới.",
        optionD: "Khi thay đổi góc tới thì góc phản xạ không đổi.",
        correctOption: "",
        points: 1.0, 
        shortAnswer: "", 
        tolerance: 0,
        tf_key_a: "TRUE", tf_diff_a: "NB",
        tf_key_b: "FALSE", tf_diff_b: "TH",
        tf_key_c: "TRUE", tf_diff_c: "NB",
        tf_key_d: "FALSE", tf_diff_d: "VD",
        imageUrl: "", videoUrl: "", audioUrl: ""
      },
      {
        id: "KHTN_SHORT_01",
        section: "SHORT",
        subject: "Khoa học tự nhiên",
        grade: "7",
        chapter: "Chủ đề Âm thanh",
        lesson: "Bài về âm thanh",
        topic: "Âm thanh",
        difficulty: "VD",
        content: "Một nguồn âm dao động thực hiện 600 dao động trong 20 giây. Tần số dao động là (Hz):",
        optionA: "", optionB: "", optionC: "", optionD: "", correctOption: "",
        points: 0.5, shortAnswer: "30", tolerance: 0.1,
        imageUrl: "", videoUrl: "", audioUrl: ""
      },
      {
        id: "KHTN_ESSAY_01",
        section: "ESSAY",
        subject: "Khoa học tự nhiên",
        grade: "7",
        chapter: "Chủ đề Sinh học",
        lesson: "Bài trao đổi chất",
        topic: "Trao đổi chất",
        difficulty: "VD",
        content: "Giải thích vai trò của quá trình quang hợp đối với sự sống trên Trái Đất?",
        optionA: "", optionB: "", optionC: "", optionD: "", correctOption: "",
        points: 2.0, shortAnswer: "", tolerance: 0,
        imageUrl: "", videoUrl: "", audioUrl: ""
      }
    ];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(templateData);
    XLSX.utils.book_append_sheet(wb, ws, "Mau_4_Dang_Cau_Hoi");
    XLSX.writeFile(wb, "File_Mau_Ngan_Hang_KHTN_Full.xlsx");
  }
  function importFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = ev.target?.result;
        let rows: Record<string, any>[] = [];
        if (file.name.endsWith(".json")) rows = JSON.parse(String(data));
        else {
          const wb = XLSX.read(data, { type: "array" });
          rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
        }
        const parsed = rows.map(parseRow).filter(q => q.content);
        const gradeCounts = Array.from(new Set(parsed.map(q => String(q.grade))));
        if (gradeCounts.length === 1 && ["6","7","8","9","10","11","12"].includes(gradeCounts[0])) setSelectedGrade(gradeCounts[0]);
        setQuestions(prev => [...parsed, ...prev.filter(old => !parsed.some(incoming => incoming.id === old.id))]);
        setNotice(`Đã nhập và gộp ${parsed.length} câu hỏi từ ${file.name}. Bấm “Lưu ngân hàng lên Supabase” để lưu lâu dài.`);
      } catch { 
        setNotice("Không đọc được file. Hãy kiểm tra định dạng mẫu."); 
      }
    };
    if (file.name.endsWith(".json")) reader.readAsText(file); else reader.readAsArrayBuffer(file);
  }
  function handleMediaUpload(qId: string, type: "imageUrl" | "videoUrl" | "audioUrl", file: File) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const res = e.target?.result as string;
      setQuestions(prev => prev.map(q => q.id === qId ? { ...q, [type]: res } : q));
      setExam(prev => prev.map(q => q.id === qId ? { ...q, [type]: res } : q));
    };
    reader.readAsDataURL(file);
  }
  function insertSymbolToEssay(qId: string, symbol: string) {
    const textarea = essayTextareaRefs.current[qId];
    const currentVal = answers[qId] || "";
    if (!textarea) {
      setAnswers(prev => ({ ...prev, [qId]: currentVal + symbol }));
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const newVal = currentVal.substring(0, start) + symbol + currentVal.substring(end);
    setAnswers(prev => ({ ...prev, [qId]: newVal }));
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + symbol.length, start + symbol.length);
    }, 0);
  }
  async function submitExam() {
    if (submitted) return;
    if (!studentName.trim()) {
      alert("Vui lòng điền họ và tên học sinh trước khi nộp bài!");
      return;
    }
    const currentAnswers = answersRef.current;
    const currentExam = examRef.current;
    const score = currentExam.reduce((sum, q) => sum + getQuestionAutoScore(q, currentAnswers[q.id]), 0);
    const storedAttachments: Record<string, AttachmentItem[]> = {};
    for (const [qId, items] of Object.entries(studentAttachments)) {
      storedAttachments[qId] = [];
      for (let i = 0; i < items.length; i++) {
        storedAttachments[qId].push(await uploadAttachmentIfPossible(examCodeId.trim() || "LOCAL_TEST", studentName.trim(), qId, items[i], i));
      }
    }
    setSubmitted(true);
    setSeconds(0);
    setTab("grading");
    if (!supabase) {
      setNotice("Bài đã được chấm trên máy. Chưa lưu Cloud vì Supabase chưa được cấu hình.");
      return;
    }
    const { error } = await supabase.from("student_submissions").insert([{
      exam_id: examCodeId.trim() || "LOCAL_TEST",
      student_name: studentName.trim(),
      student_class: studentClass.trim(),
      student_school: studentSchool.trim(),
      grade: studentGrade.trim(),
      exit_count: antiCheatWarnings,
      attachments_data: storedAttachments,
      essay_grading: {},
      auto_score: score,
      essay_score: 0,
      final_score: score,
      answers_data: currentAnswers,
      submitted_at: new Date().toISOString()
    }]);
    if (error) {
      console.error("Không thể lưu kết quả lên Cloud:", error.message);
      setNotice("Bài đã được chấm nhưng chưa lưu được lên Cloud: " + error.message + (String(error.message).toLowerCase().includes("fetch") ? " Kiểm tra NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY trên Vercel, URL project còn hoạt động và quyền RLS của bảng student_submissions." : " Kiểm tra cột/bảng Supabase và chính sách RLS."));
      return;
    }
    setNotice("Bài đã được nộp, chấm tự động và lưu trên Supabase thành công!");
  }
  submitExamRef.current = submitExam;
  async function loadSubmissions() {
    if (!supabase || !examCodeId) {
      setNotice("Chưa có kết nối Supabase hoặc chưa có mã đề.");
      return;
    }
    const { data, error } = await supabase.from("student_submissions")
      .select("id, exam_id, student_name, student_class, student_school, grade, auto_score, essay_score, final_score, answers_data, attachments_data, essay_grading, exit_count, submitted_at")
      .eq("exam_id", examCodeId.trim())
      .order("submitted_at", { ascending: false });
    if (error) { setNotice("Không tải được kết quả: " + error.message); return; }
    setSubmissions((data || []) as Submission[]);
  }
const exportSubmissionsExcel = () => {
    if (!submissions.length) { setNotice("Chưa có kết quả để xuất Excel."); return; }
    const rows = submissions.map((s, i) => ({
      STT: i + 1,
      Mã_đề: s.exam_id,
      Chủ_đề: examTopic || "",
      Họ_tên: s.student_name,
      Khối: s.grade || "",
      Lớp: s.student_class,
      Trường: s.student_school,
      Điểm_tự_động: s.auto_score,
      Điểm_tự_luận: s.essay_score ?? 0,
      Tổng_điểm: s.final_score ?? s.auto_score,
      Số_lần_thoát: s.exit_count ?? 0,
      Thời_gian_nộp: s.submitted_at
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);

    const colWidths = Object.keys(rows[0] || {}).map(key => ({
      wch: Math.max(key.length, ...rows.map(r => String(r[key as keyof typeof r] || '').length)) + 3
    }));
    ws['!cols'] = colWidths;

    XLSX.utils.book_append_sheet(wb, ws, "Kết quả");

    const examCode = submissions[0]?.exam_id || "KHTN";
    XLSX.writeFile(wb, `Ket_qua_${examCode}.xlsx`);
  };
  return (
    <main className="app-shell" style={{
      fontFamily: "Inter, system-ui, Arial, sans-serif",
      background: "linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)",
      minHeight: "100vh",
      paddingBottom: "40px",
      color: "#0f172a"
    }}>
      <header className="topbar" style={{ 
        display: "flex", justifyContent: "space-between", alignItems: "center", 
        padding: "16px 28px", background: "#ffffff", 
        borderBottom: "3px solid #0d9488", 
        boxShadow: "0 10px 25px -5px rgba(13, 148, 136, 0.15)" 
      }}>
        <div className="brand" style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <span className="atom" style={{ fontSize: "32px", background: "#ccfbf1", padding: "8px 12px", borderRadius: "14px", border: "2px solid #2dd4bf" }}></span>
          <div>
            <h1 style={{ 
              fontSize: "22px", margin: 0, fontWeight: "900", color: "#0f766e",
              textShadow: "2px 2px 0px #99f6e4, 4px 4px 0px rgba(13,148,136,0.2)",
              letterSpacing: "0.5px"
            }}>
              ĐẤU TRƯỜNG KHOA HỌC TỰ NHIÊN
            </h1>
            <div style={{ fontSize: "12px", color: "#047857", fontWeight: "700", marginTop: "2px" }}>
              Hệ thống ôn tập & kiểm tra trực tuyến chuẩn cấp 2 (THẦY TUẤN)
            </div>
          </div>
        </div>
        <div className="top-actions" style={{ display: "flex", gap: "10px" }}>
          {mode === "teacher" ? (
            <button onClick={() => setMode("student")} style={{ padding: "8px 14px", background: "#f0fdf4", border: "1px solid #5eead4", borderRadius: "8px", cursor: "pointer", fontWeight: "700", color: "#0f766e" }}>🔓 Thoát quyền GV</button>
          ) : (
            <button onClick={async () => {
              const pass = prompt("Nhập mật khẩu giáo viên:");
              if (pass === null) return;
              if (!supabase) { alert("Chưa cấu hình Supabase."); return; }
              const { data, error } = await supabase.rpc("verify_teacher_password", { p_password: pass });
              if (error) { alert("Không kiểm tra được mật khẩu: " + error.message); return; }
              if (data === true) setMode("teacher"); else alert("Sai mật khẩu giáo viên!");
            }} style={{ padding: "8px 14px", background: "#f0fdf4", border: "1px solid #5eead4", borderRadius: "8px", cursor: "pointer", fontWeight: "700", color: "#0f766e" }}>🔒 Giáo viên</button>
          )}
          <button onClick={() => setMode("student")} style={{ padding: "8px 14px", background: mode === "student" ? "#0d9488" : "#f0fdf4", color: mode === "student" ? "#fff" : "#0f766e", border: "1px solid #5eead4", borderRadius: "8px", cursor: "pointer", fontWeight: "700" }}>👨🎓 Học sinh</button>
        </div>
      </header>
      {notice && <div className="notice" style={{ background: "#f0fdf4", border: "1px solid #5eead4", padding: "12px 24px", margin: "20px 28px", borderRadius: "10px", color: "#115e59", display: "flex", justifyContent: "space-between", alignItems: "center", boxShadow: "0 2px 4px rgba(0,0,0,0.02)" }}><span>{notice}</span><button onClick={() => setNotice("")} style={{ background: "none", border: "none", cursor: "pointer", fontWeight: "bold", fontSize: "16px", color: "#0f766e" }}>×</button></div>}
      {mode === "teacher" ? (
        <section className="workspace" style={{ display: "grid", gridTemplateColumns: "260px 1fr", gap: "24px", padding: "0 28px", marginTop: "24px" }}>
          <aside className="sidebar" style={{ background: "#ffffff", padding: "18px", borderRadius: "14px", border: "1px solid #cbd5e1", height: "fit-content", boxShadow: "0 4px 12px -2px rgba(0, 0, 0, 0.05)" }}>
            <div className="side-title" style={{ fontSize: "11px", fontWeight: "700", color: "#0d9488", marginBottom: "12px", letterSpacing: "1px" }}>BẢNG ĐIỀU KHIỂN KHTN</div>
            {[
              ["bank", "📚", "Ngân hàng câu hỏi"],
              ["ai_gen", "🤖", "AI Tạo đề thông minh"],
              ["quality", "🧪", "Kiểm định ngân hàng AI"],
              ["matrix", "🧩", "Ma trận & tạo đề"],
              ["exam", "📝", "Xem & Sửa đề"],
              ["grading", "✍️", "Chấm bài tự luận"],
              ["stats", "📊", "Thống kê phổ điểm"],
              ["teacher_accounts", "🔐", "Quản lý mật khẩu GV"]
            ].map(([id, icon, label]) => (
              <button key={id} onClick={() => setTab(id as any)} style={{ width: "100%", textAlign: "left", padding: "12px 14px", background: tab === id ? "#ccfbf1" : "transparent", color: tab === id ? "#115e59" : "#334155", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: tab === id ? "700" : "500", display: "flex", gap: "10px", marginBottom: "6px", transition: "all 0.2s" }}>
                <span>{icon}</span>{label}
              </button>
            ))}
          </aside>
          
          <div className="content" style={{ background: "#ffffff", padding: "24px", borderRadius: "14px", border: "1px solid #cbd5e1", boxShadow: "0 4px 12px -2px rgba(0, 0, 0, 0.05)" }}>
            {tab === "bank" && (
              <div>
                <div className="panel-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px", flexWrap: "wrap", gap: "10px" }}>
                  <div><h2 style={{ fontSize: "20px", margin: 0, color: "#0f766e" }}>Ngân hàng câu hỏi KHTN</h2><p style={{ color: "#64748b", margin: 0, fontSize: "13px" }}>Hỗ trợ đầy đủ 4 dạng: Trắc nghiệm, Đúng/Sai, Trả lời ngắn, Tự luận kèm file mẫu chuẩn.</p></div>
                  <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                    <select value={selectedGrade} onChange={e => { const g=e.target.value; setSelectedGrade(g); void loadQuestionBank(g); void loadSavedMatrices(g); }} style={{ padding:"9px 10px", border:"1px solid #99f6e4", borderRadius:8, fontWeight:700, color:"#0f766e" }}>{["6","7","8","9","10","11","12"].map(g=><option key={g} value={g}>Khối {g}</option>)}</select>
                    <button onClick={() => loadQuestionBank(selectedGrade)} disabled={isLoadingBank} style={{ background: "#475569", color: "#fff", border: "none", padding: "10px 14px", borderRadius: "8px", cursor: "pointer", fontSize: "13px", fontWeight: "600" }}>{isLoadingBank ? "Đang tải..." : "☁️ Tải ngân hàng"}</button>
                    <button onClick={saveQuestionBank} disabled={isSavingBank} style={{ background: "#0369a1", color: "#fff", border: "none", padding: "10px 14px", borderRadius: "8px", cursor: "pointer", fontSize: "13px", fontWeight: "700" }}>{isSavingBank ? "Đang lưu..." : "💾 Lưu ngân hàng lên Supabase"}</button>
                    <button onClick={downloadExcelTemplate} style={{ background: "#059669", color: "#fff", border: "none", padding: "10px 14px", borderRadius: "8px", cursor: "pointer", fontSize: "13px", fontWeight: "600" }}>📥 Tải file mẫu 4 dạng đề</button>
                    <label style={{ background: "#0d9488", color: "#fff", padding: "10px 16px", borderRadius: "8px", cursor: "pointer", fontSize: "13px", fontWeight: "600", display: "inline-flex", alignItems: "center", gap: "6px" }}>📤 Nhập file Excel/JSON
                      <input hidden type="file" accept=".xlsx,.csv,.json" onChange={importFile} />
                    </label>
                    <button style={{ background: "#0284c7", color: "#fff", border: "none", padding: "10px 16px", borderRadius: "8px", fontWeight: "600", cursor: "pointer", fontSize: "13px" }} onClick={() => {
                      const newQ: Question = {
                        id: "KHTN_" + Date.now(),
                        section: "MCQ",
                        subject: "Khoa học tự nhiên",
                        grade: selectedGrade,
                        topic: "Chủ đề mới",
                        chapter: "",
                        lesson: "",
                        difficulty: "TH",
                        content: "Nội dung câu hỏi mới...",
                        options: [{ key: "A", text: "Đáp án A" }, { key: "B", text: "Đáp án B" }, { key: "C", text: "Đáp án C" }, { key: "D", text: "Đáp án D" }],
                        correctOption: "A",
                        points: 0.25
                      };
                      setQuestions(prev => [newQ, ...prev]);
                    }}>➕ Thêm câu mới</button>
                  </div>
                </div>
                <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap",marginBottom:12,background:"#f0fdfa",padding:10,borderRadius:8}}>
                  <b style={{color:"#0f766e"}}>Khối {selectedGrade}</b>
                  <input value={bankSearch} onChange={e=>setBankSearch(e.target.value)} placeholder="Tìm nội dung, chủ đề, mã câu..." style={{flex:1,minWidth:220,padding:9,border:"1px solid #cbd5e1",borderRadius:7}} />
                  <span style={{fontSize:12,color:"#475569"}}>Hiển thị {questions.filter(q=>String(q.grade)===selectedGrade && (!bankSearch || `${q.id} ${q.content} ${q.topic}`.toLowerCase().includes(bankSearch.toLowerCase()))).length} câu</span>
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                    <thead>
                      <tr style={{ background: "#f8fafc", textAlign: "left", color: "#0f766e" }}>
                        <th style={{ padding: "10px", border: "1px solid #cbd5e1" }}>ID</th>
                        <th style={{ padding: "10px", border: "1px solid #cbd5e1" }}>Phần / Dạng</th>
                        <th style={{ padding: "10px", border: "1px solid #cbd5e1" }}>Nội dung</th>
                        <th style={{ padding: "10px", border: "1px solid #cbd5e1" }}>Điểm</th>
                        <th style={{ padding: "10px", border: "1px solid #cbd5e1" }}>Media</th>
                        <th style={{ padding: "10px", border: "1px solid #cbd5e1" }}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {questions.filter(q => String(q.grade) === selectedGrade && (!bankSearch || `${q.id} ${q.content} ${q.topic}`.toLowerCase().includes(bankSearch.toLowerCase()))).map((q, index) => (
                        <tr key={q.id || index}>
                          <td style={{ padding: "10px", border: "1px solid #cbd5e1" }}><b>{q.id}</b></td>
                          <td style={{ padding: "10px", border: "1px solid #cbd5e1" }}>{sectionLabel[q.section]}<div style={{fontSize:11,color:"#64748b"}}>{q.lesson || q.topic}</div></td>
                          <td style={{ padding: "10px", border: "1px solid #cbd5e1" }}>{q.content}</td>
                          <td style={{ padding: "10px", border: "1px solid #cbd5e1" }}><b>{q.points}đ</b></td>
                          <td style={{ padding: "10px", border: "1px solid #cbd5e1" }}>
                            <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                              {q.imageUrl && <span style={{ color: "#0284c7" }}>🖼️</span>}
                              {q.videoUrl && <span style={{ color: "#7c3aed" }}>🎥</span>}
                              {q.audioUrl && <span style={{ color: "#059669" }}>🔊</span>}
                              {!q.imageUrl && !q.videoUrl && !q.audioUrl && <span style={{ color: "#94a3b8" }}>-</span>}
                            </div>
                          </td>
                          <td style={{ padding: "10px", border: "1px solid #cbd5e1" }}>
                            <button style={{ background: "#fee2e2", color: "#991b1b", border: "none", padding: "6px 10px", borderRadius: "6px", cursor: "pointer" }} onClick={() => deleteBankQuestion(q)}>🗑️ Xóa</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            
            {/* TÍNH NĂNG MỚI: AI TẠO ĐỀ THÔNG MINH */}
            {tab === "ai_gen" && (
              <div>
                <div style={{ marginBottom: "20px" }}>
                  <h2 style={{ fontSize: "20px", margin: 0, color: "#0f766e" }}>🤖 AI Tạo đề thông minh từ ứng dụng giáo viên</h2>
                  <p style={{ color: "#64748b", margin: "4px 0 0 0", fontSize: "13px" }}>Hệ thống trợ lý AI sẽ tự động biên soạn câu hỏi chuẩn xác bám sát chương trình KHTN dựa theo chủ đề bạn yêu cầu.</p>
                </div>
                <div style={{ background: "#f0fdfa", padding: "16px", borderRadius: "10px", border: "1px solid #99f6e4", marginBottom: "16px" }}>
                  <div style={{ fontSize: "14px", fontWeight: "800", color: "#115e59", marginBottom: "10px" }}>🔌 Nhà cung cấp AI & mô hình</div>
                  <div style={{ display: "grid", gridTemplateColumns: "minmax(180px, 1fr) minmax(220px, 1.4fr)", gap: "12px" }}>
                    <div>
                      <label style={{ fontSize: "12px", fontWeight: "700", display: "block", marginBottom: "6px" }}>Nhà cung cấp</label>
                      <select value={aiProvider} onChange={e => {
                        const provider = e.target.value;
                        setAiProvider(provider);
                        setAiModel(provider === "gemini" ? "gemini-3.8-flash" : provider === "openai" ? "gpt-6.3-astra" : provider === "anthropic" ? "claude-sonnet-5-5" : "openai/gpt-6.3-astra");
                      }} style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1", background: "#fff" }}>
                        <option value="gemini">Google Gemini</option>
                        <option value="openai">OpenAI – ChatGPT</option>
                        <option value="anthropic">Anthropic – Claude</option>
                        <option value="openrouter">OpenRouter – đa mô hình</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: "12px", fontWeight: "700", display: "block", marginBottom: "6px" }}>Model (có thể thay đổi)</label>
                      <input value={aiModel} onChange={e => setAiModel(e.target.value)} placeholder="Nhập model ID theo tài khoản API" style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
                    </div>
                  </div>
                  <div style={{ color: "#475569", fontSize: "11px", marginTop: "9px", lineHeight: 1.5 }}>
                    API key được cấu hình riêng trên Vercel Environment Variables, không nhập hoặc lưu khóa tại trình duyệt. Gemini hỗ trợ PDF/ảnh trực tiếp; các nhà cung cấp khác dùng văn bản đã trích xuất từ tài liệu.
                  </div>
                </div>
                <div style={{ background: "#f8fafc", padding: "16px", borderRadius: "10px", border: "1px solid #cbd5e1", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "20px" }}>
                  <div>
                    <label style={{ fontSize: "12px", fontWeight: "700", color: "#0f766e", display: "block", marginBottom: "6px" }}>Chủ đề / Nội dung bài học:</label>
                    <input 
                      type="text" 
                      value={aiTopic} 
                      onChange={e => setAiTopic(e.target.value)} 
                      placeholder="VD: Định luật phản xạ ánh sáng, Tốc độ chuyển động..." 
                      style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px" }} 
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: "12px", fontWeight: "700", color: "#0f766e", display: "block", marginBottom: "6px" }}>Khối lớp:</label>
                    <select 
                      value={aiGrade} 
                      onChange={e => setAiGrade(e.target.value)} 
                      style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px", background: "#fff" }}
                    >
                      <option value="6">Lớp 6</option>
                      <option value="7">Lớp 7</option>
                      <option value="8">Lớp 8</option>
                      <option value="9">Lớp 9</option>
                      <option value="10">Lớp 10</option>
                      <option value="11">Lớp 11</option>
                      <option value="12">Lớp 12</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: "12px", fontWeight: "700", color: "#0f766e", display: "block", marginBottom: "6px" }}>Dạng câu hỏi muốn tạo:</label>
                    <select 
                      value={aiSection} 
                      onChange={e => setAiSection(e.target.value as Section)} 
                      style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px", background: "#fff" }}
                    >
                      <option value="MCQ">Trắc nghiệm nhiều lựa chọn</option>
                      <option value="TF">Trắc nghiệm Đúng / Sai</option>
                      <option value="SHORT">Trắc nghiệm trả lời ngắn</option>
                      <option value="ESSAY">Tự luận</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: "12px", fontWeight: "700", color: "#0f766e", display: "block", marginBottom: "6px" }}>Số lượng câu hỏi:</label>
                    <input 
                      type="number" 
                      min="1" 
                      max="10" 
                      value={aiCount} 
                      onChange={e => setAiCount(Number(e.target.value))} 
                      style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px" }} 
                    />
                  </div>
                </div>
                <div style={{ background: "#eff6ff", padding: "14px", borderRadius: "10px", border: "1px solid #93c5fd", marginBottom: "20px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    <div>
                      <div style={{ fontSize: "13px", fontWeight: "800", color: "#1d4ed8" }}>📚 Tải tài liệu lên cho AI</div>
                      <div style={{ fontSize: "11px", color: "#64748b", marginTop: "3px" }}>Hỗ trợ TXT, MD, CSV, XLSX, JSON, PDF, DOC và DOCX. File được gửi tới máy chủ AI để phân tích nội dung thật trước khi sinh câu hỏi.</div>
                    </div>
                    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      <label style={{ background: "#2563eb", color: "#fff", padding: "9px 14px", borderRadius: "7px", cursor: "pointer", fontSize: "12px", fontWeight: "700" }}>
                        {isReadingAiDocument ? "⏳ Đang đọc..." : "📤 Tải tài liệu lên"}
                        <input ref={aiDocumentInputRef} hidden type="file" accept=".txt,.md,.csv,.xlsx,.json,.pdf,.doc,.docx" onChange={e => {
                          const file = e.target.files?.[0];
                          if (file) void handleAIDocumentUpload(file);
                        }} />
                      </label>
                      {aiDocumentName && (
                        <button type="button" onClick={clearAiDocument} style={{ background: "#fff", color: "#dc2626", border: "1px solid #fca5a5", padding: "8px 10px", borderRadius: "7px", cursor: "pointer", fontSize: "12px", fontWeight: "700" }}>
                          ✕ Bỏ tài liệu
                        </button>
                      )}
                    </div>
                  </div>
                  {aiDocumentName && (
                    <div style={{ marginTop: "10px", background: "#fff", padding: "9px 10px", borderRadius: "7px", border: "1px solid #bfdbfe", fontSize: "12px", color: "#1e3a8a" }}>
                      <b>📎 Tài liệu:</b> {aiDocumentName}
                      {aiDocumentText && <span> · Đã đọc nhanh {aiDocumentText.length.toLocaleString("vi-VN")} ký tự</span>}
                    </div>
                  )}
                </div>
                <div style={{ display: "flex", gap: "10px", marginBottom: "24px" }}>
                  <button 
                    onClick={handleAIGenerate} 
                    disabled={isGeneratingAi}
                    style={{ background: "#0d9488", color: "#fff", border: "none", padding: "10px 20px", borderRadius: "8px", fontWeight: "700", cursor: "pointer", fontSize: "13px" }}
                  >
                    {isGeneratingAi ? "⏳ Đang tổng hợp từ AI..." : "✨ Yêu cầu AI soạn câu hỏi"}
                  </button>
                  {aiGeneratedQuestions.length > 0 && (
                    <button 
                      onClick={() => {
                        setQuestions(prev => [...aiGeneratedQuestions, ...prev]);
                        setNotice(`Đã thêm ${aiGeneratedQuestions.length} câu hỏi do AI tạo vào Ngân hàng!`);
                        setAiGeneratedQuestions([]);
                      }}
                      style={{ background: "#059669", color: "#fff", border: "none", padding: "10px 20px", borderRadius: "8px", fontWeight: "700", cursor: "pointer", fontSize: "13px" }}
                    >
                      📥 Thêm tất cả vào Ngân hàng câu hỏi
                    </button>
                  )}
                </div>

                {(aiGeneratedQuestions.length > 0 || aiReviewResult) && (
                  <div style={{ background: "#fff7ed", border: "1px solid #fdba74", borderRadius: "10px", padding: "14px", marginBottom: "16px" }}>
                    <h3 style={{ margin: "0 0 8px", color: "#9a3412", fontSize: "15px" }}>🧪 AI phản biện độc lập</h3>
                    <p style={{ margin: "0 0 10px", color: "#7c2d12", fontSize: "12px" }}>Chọn một mô hình khác với mô hình tạo câu hỏi để kiểm tra đáp án, kiến thức, cách diễn đạt, độ phù hợp khối lớp và lỗi trùng lặp. AI chỉ đưa nhận xét, không tự sửa đề.</p>
                    <div style={{ display: "grid", gridTemplateColumns: "minmax(160px,1fr) minmax(180px,1.3fr)", gap: "10px", marginBottom: "10px" }}>
                      <select value={aiReviewProvider} onChange={e => { const v=e.target.value; setAiReviewProvider(v); setAiReviewModel(v === "gemini" ? "gemini-3.8-flash" : v === "openai" ? "gpt-6.3-astra" : v === "anthropic" ? "claude-sonnet-5-5" : "openai/gpt-6.3-astra"); }} style={{ padding: "9px", border: "1px solid #fdba74", borderRadius: "6px" }}>
                        <option value="openai">OpenAI – ChatGPT</option><option value="gemini">Google Gemini</option><option value="anthropic">Anthropic – Claude</option><option value="openrouter">OpenRouter</option>
                      </select>
                      <input value={aiReviewModel} onChange={e=>setAiReviewModel(e.target.value)} placeholder="Model phản biện" style={{ padding: "9px", border: "1px solid #fdba74", borderRadius: "6px" }} />
                    </div>
                    <button type="button" onClick={() => void handleAIReview()} disabled={isReviewingAi} style={{ background: "#c2410c", color: "white", border: 0, borderRadius: "7px", padding: "10px 15px", fontWeight: 700, cursor: "pointer" }}>{isReviewingAi ? "⏳ Đang phản biện..." : "🔍 Chạy phản biện độc lập"}</button>
                    {aiReviewResult && <div style={{ marginTop: "12px", padding: "12px", borderRadius: "8px", background: "white", border: "1px solid #fed7aa" }}>
                      <div style={{ fontWeight: 800, color: "#9a3412", marginBottom: "6px" }}>Kết luận: {aiReviewResult.overall || "Cần giáo viên xem xét"} · Điểm tham khảo: {aiReviewResult.score ?? "—"}/100</div>
                      <p style={{ fontSize: "13px", margin: "4px 0 10px" }}>{aiReviewResult.summary}</p>
                      {(aiReviewResult.preflightIssues || []).length > 0 && <div style={{ background: "#fef2f2", padding: "8px", borderRadius: "6px", marginBottom: "8px", fontSize: "12px" }}><b>Kiểm tra cấu trúc tự động:</b>{aiReviewResult.preflightIssues.map((x: string, i: number) => <div key={i}>• {x}</div>)}</div>}
                      {(aiReviewResult.issues || []).map((issue: any, i: number) => <div key={i} style={{ borderTop: "1px solid #ffedd5", padding: "8px 0", fontSize: "12px" }}><b>{String(issue.severity || "check").toUpperCase()} · Câu {issue.questionIndex || "—"} · {issue.category || "Nhận xét"}</b><div>{issue.finding}</div><div style={{ color: "#9a3412" }}>Đề xuất: {issue.recommendation}</div></div>)}
                      <div style={{ fontSize: "11px", color: "#7c2d12", marginTop: "8px" }}>Báo cáo AI không thay thế thẩm định chuyên môn của giáo viên. Không phát hành đề chỉ dựa trên điểm AI.</div>
                    </div>}
                  </div>
                )}

                {aiGeneratedQuestions.length > 0 && (
                  <div>
                    <h3 style={{ fontSize: "15px", color: "#0f766e", marginBottom: "12px" }}>Kết quả AI vừa biên soạn ({aiGeneratedQuestions.length} câu):</h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      {aiGeneratedQuestions.map((q, idx) => (
                        <div key={q.id} style={{ background: "#fdfefe", border: "1px solid #2dd4bf", padding: "14px", borderRadius: "8px" }}>
                          <div style={{ fontWeight: "700", color: "#0f766e", marginBottom: "4px", fontSize: "13px" }}>Câu {idx + 1} [{sectionLabel[q.section]}]</div>
                          <div style={{ fontSize: "13px", color: "#334155", marginBottom: "6px" }}>{q.content}</div>
                          {q.section === "MCQ" && q.options && (
                            <div style={{ fontSize: "12px", color: "#64748b", display: "flex", flexDirection: "column", gap: "2px" }}>
                              {q.options.map(o => <span key={o.key}><b>{o.key}.</b> {o.text} {o.key === q.correctOption ? " (Đúng)" : ""}</span>)}
                            </div>
                          )}
                          {q.section === "TF" && q.subTfs && (
                            <div style={{ fontSize: "12px", color: "#64748b", display: "flex", flexDirection: "column", gap: "2px" }}>
                              {q.subTfs.map(s => <span key={s.id}><b>{s.id.toUpperCase()}.</b> {s.content} - Đáp án: <b>{s.key ? "Đúng" : "Sai"}</b></span>)}
                            </div>
                          )}
                          {q.section === "SHORT" && <div style={{ fontSize: "12px", color: "#059669" }}>Đáp án ngắn chuẩn: <b>{q.shortAnswer}</b></div>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === "quality" && (() => {
              const gradeQuestions = questions.filter(q => String(q.grade) === selectedGrade);
              const pending = gradeQuestions.filter(q => !q.qualityStatus || q.qualityStatus === "pending").length;
              const approved = gradeQuestions.filter(q => q.qualityStatus === "approved").length;
              const revise = gradeQuestions.filter(q => q.qualityStatus === "revise").length;
              const check = gradeQuestions.filter(q => q.qualityStatus === "check").length;
              const duplicateIds = new Set<string>();
              for (let i = 0; i < gradeQuestions.length; i++) for (let j = i + 1; j < gradeQuestions.length; j++) {
                if (questionSimilarity(gradeQuestions[i].content, gradeQuestions[j].content) >= 0.84) { duplicateIds.add(gradeQuestions[i].id); duplicateIds.add(gradeQuestions[j].id); }
              }
              const incomplete = gradeQuestions.filter(q => !q.content?.trim() || (q.section === "MCQ" && (!q.options || q.options.length !== 4 || !q.options.some(o => o.key === q.correctOption))) || (q.section === "TF" && (!q.subTfs || q.subTfs.length < 2 || q.subTfs.length > 4)) || !(Number(q.points) > 0));
              return <div>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
                  <div><h2 style={{margin:0,color:"#0f766e"}}>Kiểm định chất lượng ngân hàng câu hỏi</h2><p style={{margin:"5px 0 0",fontSize:13,color:"#64748b"}}>Rà soát cấu trúc tự động, phát hiện câu có nội dung gần trùng và theo dõi quyết định chuyên môn của giáo viên.</p></div>
                  <select value={selectedGrade} onChange={e=>{const g=e.target.value;setSelectedGrade(g);void loadQuestionBank(g);}} style={{padding:9,border:"1px solid #99f6e4",borderRadius:8,fontWeight:700}}>{["6","7","8","9","10","11","12"].map(g=><option key={g} value={g}>Khối {g}</option>)}</select>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:10,margin:"18px 0"}}>
                  {[ ["Tổng câu",gradeQuestions.length,"#e0f2fe"],["Chưa kiểm định",pending,"#f1f5f9"],["Đã duyệt",approved,"#dcfce7"],["Cần sửa",revise,"#fee2e2"],["Cần xác minh",check,"#fef3c7"],["Gần trùng",duplicateIds.size,"#ffedd5"],["Lỗi cấu trúc",incomplete.length,"#fce7f3"] ].map(([label,value,bg])=><div key={String(label)} style={{padding:12,borderRadius:9,background:String(bg),border:"1px solid #e2e8f0"}}><div style={{fontSize:11,color:"#475569"}}>{label}</div><b style={{fontSize:22,color:"#0f172a"}}>{value}</b></div>)}
                </div>
                <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:12,alignItems:"center"}}>
                  <select value={aiReviewProvider} onChange={e=>{const v=e.target.value;setAiReviewProvider(v);setAiReviewModel(v==="gemini"?"gemini-3.8-flash":v==="openai"?"gpt-6.3-astra":v==="anthropic"?"claude-sonnet-5-5":"openai/gpt-6.3-astra");}} style={{padding:"8px",border:"1px solid #cbd5e1",borderRadius:7}}><option value="openai">OpenAI</option><option value="gemini">Gemini</option><option value="anthropic">Claude</option><option value="openrouter">OpenRouter</option></select>
                  <input value={aiReviewModel} onChange={e=>setAiReviewModel(e.target.value)} aria-label="Model AI kiểm định" placeholder="Model kiểm định" style={{padding:"8px",border:"1px solid #cbd5e1",borderRadius:7,minWidth:190}} />
                  <button onClick={()=>void loadQuestionBank(selectedGrade)} style={{padding:"8px 12px",border:0,borderRadius:7,background:"#475569",color:"white",cursor:"pointer"}}>↻ Tải lại ngân hàng</button>
                  <button onClick={()=>void handleAIReview(gradeQuestions.slice(0,40), selectedGrade)} disabled={isReviewingAi || !gradeQuestions.length} style={{padding:"8px 12px",border:0,borderRadius:7,background:"#c2410c",color:"white",cursor:"pointer"}}>{isReviewingAi?"Đang kiểm định AI...":"🤖 AI phản biện tối đa 40 câu đầu"}</button>
                  <button onClick={()=>setTab("ai_gen")} style={{padding:"8px 12px",border:0,borderRadius:7,background:"#0d9488",color:"white",cursor:"pointer"}}>Mở trang AI tạo đề</button>
                </div>
                {aiReviewResult && <div style={{padding:12,background:"#fff7ed",border:"1px solid #fdba74",borderRadius:8,marginBottom:12}}><b>Kết quả AI gần nhất:</b> {aiReviewResult.overall} · {aiReviewResult.summary}</div>}
                <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}><thead><tr style={{background:"#f0fdfa"}}>{["Câu hỏi","Chủ đề · Dạng · Mức độ","Kiểm tra","Trạng thái","Thao tác"].map(x=><th key={x} style={{padding:9,border:"1px solid #cbd5e1",textAlign:"left"}}>{x}</th>)}</tr></thead><tbody>
                  {gradeQuestions.map(q=>{const structural = !q.content?.trim() || (q.section === "MCQ" && (!q.options || q.options.length!==4 || !q.options.some(o=>o.key===q.correctOption))) || (q.section === "TF" && (!q.subTfs || q.subTfs.length<2 || q.subTfs.length>4)) || !(Number(q.points)>0); const duplicate=duplicateIds.has(q.id); return <tr key={q.id}><td style={{padding:9,border:"1px solid #e2e8f0",minWidth:260}}><b>{q.id}</b><div style={{marginTop:4}}>{q.content}</div></td><td style={{padding:9,border:"1px solid #e2e8f0"}}>{q.chapter || q.topic}<div>{q.section} · {q.difficulty}</div></td><td style={{padding:9,border:"1px solid #e2e8f0",color:structural||duplicate?"#b91c1c":"#047857"}}>{structural?"Lỗi cấu trúc":duplicate?"Có câu gần trùng":"Cấu trúc cơ bản đạt"}</td><td style={{padding:9,border:"1px solid #e2e8f0"}}>{({pending:"Chưa kiểm định",approved:"Đã duyệt",revise:"Cần sửa",check:"Cần xác minh"} as any)[q.qualityStatus || "pending"]}</td><td style={{padding:9,border:"1px solid #e2e8f0",minWidth:170}}><div style={{display:"flex",gap:5,flexWrap:"wrap"}}><button onClick={()=>void updateQuestionQuality(q,"approved")} style={{padding:"5px 7px",border:0,borderRadius:5,background:"#dcfce7",cursor:"pointer"}}>Duyệt</button><button onClick={()=>void updateQuestionQuality(q,"revise")} style={{padding:"5px 7px",border:0,borderRadius:5,background:"#fee2e2",cursor:"pointer"}}>Cần sửa</button><button onClick={()=>void updateQuestionQuality(q,"check")} style={{padding:"5px 7px",border:0,borderRadius:5,background:"#fef3c7",cursor:"pointer"}}>Xác minh</button></div></td></tr>})}
                  {!gradeQuestions.length && <tr><td colSpan={5} style={{padding:18,textAlign:"center",color:"#64748b"}}>Chưa có câu hỏi trong ngân hàng khối {selectedGrade}. Hãy tải ngân hàng hoặc nhập câu hỏi.</td></tr>}
                </tbody></table></div>
                <p style={{fontSize:11,color:"#64748b",marginTop:10}}>Lưu ý: phát hiện gần trùng dựa trên độ tương đồng từ khóa, không thay thế đánh giá nội dung. AI phản biện chỉ hỗ trợ; giáo viên chịu trách nhiệm duyệt cuối cùng.</p>
              </div>;
            })()}

            {tab === "matrix" && (
              <div>
                <div className="panel-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px", flexWrap: "wrap", gap: "10px" }}>
                  <div><h2 style={{ fontSize: "20px", margin: 0, color: "#0f766e" }}>Ma trận & Tạo đề</h2><p style={{ color: "#64748b", margin: 0, fontSize: "13px" }}>Chọn khối lớp, cấu hình ma trận, lấy câu hỏi đúng chủ đề/mức độ từ ngân hàng và tạo đề.</p></div>
                  <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", background: "#f0fdf4", padding: "6px 12px", borderRadius: "8px", border: "1px solid #5eead4" }}>
                      <span style={{ fontSize: "13px", fontWeight: "700", color: "#0f766e" }}>🏷️ Mã đề:</span>
                      <input 
                        type="text" 
                        value={examCodeId} 
                        onChange={e => setExamCodeId(e.target.value)} 
                        placeholder="Nhập mã đề (VD: DE_01)" 
                        style={{ padding: "4px 8px", borderRadius: "6px", border: "1px solid #cbd5e1", fontWeight: "600", width: "130px" }} 
                      />
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", background: "#f0fdf4", padding: "6px 12px", borderRadius: "8px", border: "1px solid #5eead4" }}>
                      <span style={{ fontSize: "13px", fontWeight: "700", color: "#0f766e" }}>⏱️ Thời gian:</span>
                      <select value={examMinutes} onChange={e => setExamMinutes(Number(e.target.value))} style={{ padding: "4px 8px", borderRadius: "6px", border: "1px solid #cbd5e1", fontWeight: "600" }}>
                        <option value={15}>15 phút</option>
                        <option value={30}>30 phút</option>
                        <option value={45}>45 phút</option>
                        <option value={60}>60 phút</option>
                        <option value={90}>90 phút</option>
                      </select>
                    </div>
                    <button onClick={generateExam} style={{ background: "#0d9488", color: "#fff", border: "none", padding: "10px 16px", borderRadius: "8px", fontWeight: "600", cursor: "pointer" }}>Tạo đề từ ngân hàng</button>
                    <button onClick={handleAIFullExam} disabled={isGeneratingAi} style={{ background: "#7c3aed", color: "#fff", border: "none", padding: "10px 16px", borderRadius: "8px", fontWeight: "700", cursor: isGeneratingAi ? "wait" : "pointer", opacity: isGeneratingAi ? 0.7 : 1 }}>
                      {isGeneratingAi ? "⏳ AI đang tạo đề..." : "🤖 AI tạo toàn bộ đề"}
                    </button>
                    <button onClick={() => void handleAIReview(exam)} disabled={!exam.length || isReviewingAi} style={{ background: "#c2410c", color: "#fff", border: "none", padding: "10px 16px", borderRadius: "8px", fontWeight: "700", cursor: exam.length ? "pointer" : "not-allowed", opacity: exam.length ? 1 : 0.5 }}>🔍 AI phản biện đề đang mở</button>
                    <button onClick={handlePublishAndGetLink} style={{ background: "#0284c7", color: "#fff", border: "none", padding: "10px 16px", borderRadius: "8px", fontWeight: "600", cursor: "pointer" }}>🔗 Xuất link gửi học sinh</button>
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "10px", marginBottom: "14px", background: "#ecfeff", padding: "12px", borderRadius: "8px", border: "1px solid #67e8f9" }}>
                  <div>
                    <label style={{ fontSize: "12px", fontWeight: "800", color: "#0e7490", display: "block", marginBottom: "5px" }}>📚 Chủ đề kiểm tra:</label>
                    <input type="text" value={examTopic} onChange={e => setExamTopic(e.target.value)} placeholder="VD: Chương 3 – Tốc độ" style={{ width: "100%", padding: "9px 10px", borderRadius: "6px", border: "1px solid #67e8f9", background: "#fff", fontSize: "13px" }} />
                  </div>
                </div>
                <div style={{ margin: "16px 0", border: "1px solid #99f6e4", borderRadius: "10px", padding: "12px", background: "#f0fdfa" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    <div><h3 style={{ margin: 0, color: "#0f766e", fontSize: "16px" }}>Ma trận theo mẫu đính kèm</h3>
                    <p style={{ margin: "4px 0", fontSize: "12px", color: "#475569" }}>Chương → Nội dung/đơn vị kiến thức → TNKQ (nhiều lựa chọn, đúng-sai, trả lời ngắn) → Tự luận; mức độ Biết, Hiểu, Vận dụng.</p></div>
                    <select value={selectedGrade} onChange={e=>{const g=e.target.value;setSelectedGrade(g);void loadQuestionBank(g);void loadSavedMatrices(g);}} style={{padding:"8px",border:"1px solid #99f6e4",borderRadius:7,fontWeight:700}}>{["6","7","8","9","10","11","12"].map(g=><option key={g} value={g}>Khối {g}</option>)}</select>
                    <input value={matrixTitle} onChange={e=>setMatrixTitle(e.target.value)} placeholder="Tên ma trận" style={{padding:"8px",border:"1px solid #cbd5e1",borderRadius:7,width:160}} />
                    <label style={{background:"#2563eb",color:"white",padding:"8px 10px",borderRadius:7,cursor:"pointer",fontSize:12,fontWeight:700}}>📥 Nhập Excel<input hidden type="file" accept=".xlsx,.xls,.csv" onChange={importMatrixExcel}/></label>
                    <button onClick={exportMatrixExcel} style={{background:"#059669",color:"white",border:0,borderRadius:7,padding:"8px 10px",fontWeight:700,cursor:"pointer"}}>📤 Xuất Excel</button>
                    <button onClick={saveMatrixTemplate} disabled={isSavingMatrix} style={{background:"#0369a1",color:"white",border:0,borderRadius:7,padding:"8px 10px",fontWeight:700,cursor:"pointer"}}>{isSavingMatrix?"Đang lưu...":"💾 Lưu ma trận"}</button>
                    <button onClick={() => { void loadSavedMatrices(selectedGrade); }} style={{background:"#475569",color:"white",border:0,borderRadius:7,padding:"8px 10px",fontWeight:700,cursor:"pointer"}}>☁️ Tải ma trận</button>
                    <select defaultValue="" onChange={e=>applySavedMatrix(e.target.value)} style={{padding:"8px",border:"1px solid #cbd5e1",borderRadius:7,maxWidth:190}}><option value="">Chọn ma trận đã lưu</option>{savedMatrices.map(m=><option key={m.id} value={m.id}>{m.title} (khối {m.grade})</option>)}</select>
                    <button onClick={() => setMatrixRows(rows => [...rows, { id: `row-${Date.now()}`, chapter: "", unit: "", counts: blankCounts(), pointValues: { MCQ: 0.25, TF: 0.25, SHORT: 0.5, ESSAY: 0.5 } }])} style={{ background: "#0f766e", color: "#fff", border: 0, borderRadius: "7px", padding: "8px 12px", fontWeight: 700, cursor: "pointer" }}>+ Thêm dòng kiến thức</button>
                  </div>
                  <div style={{ overflowX: "auto", marginTop: "10px" }}>
                    <table style={{ borderCollapse: "collapse", minWidth: "1180px", width: "100%", fontSize: "11px", background: "#fff" }}>
                      <thead>
                        <tr style={{ background: "#ccfbf1" }}>
                          <th rowSpan={2} style={matrixCell}>Chủ đề/Chương</th><th rowSpan={2} style={matrixCell}>Nội dung/đơn vị kiến thức</th>
                          <th colSpan={4} style={matrixCell}>Nhiều lựa chọn</th><th colSpan={4} style={matrixCell}>Đúng - Sai</th><th colSpan={4} style={matrixCell}>Trả lời ngắn</th><th colSpan={4} style={matrixCell}>Tự luận</th><th rowSpan={2} style={matrixCell}>Tổng câu/ý</th><th rowSpan={2} style={matrixCell}>Điểm</th><th rowSpan={2} style={matrixCell}>Tỉ lệ % điểm</th><th rowSpan={2} style={matrixCell}>Xóa</th>
                        </tr>
                        <tr style={{ background: "#f0fdfa" }}>{Array.from({length:4}).flatMap((_,i)=>["Biết","Hiểu","Vận dụng","Vận dụng cao"].map((d,j)=><th key={`${i}-${j}`} style={matrixCell}>{d}</th>))}</tr>
                      </thead>
                      <tbody>
                        {matrixRows.map(row => {
                          const totalQuestions = (["MCQ","TF","SHORT","ESSAY"] as const).reduce((sum, sec) => sum + (["NB","TH","VD","VDC"] as const).reduce((n,d)=>n+Number(row.counts[sec][d]||0),0),0);
                          const points = matrixRowPoints(row);
                          const totalMatrixPoints = matrixRows.reduce((sum, item) => sum + matrixRowPoints(item), 0);
                          return <tr key={row.id}>
                            <td style={matrixCell}><input aria-label="Chủ đề hoặc chương" value={row.chapter} onChange={e=>setMatrixRows(rows=>rows.map(r=>r.id===row.id?{...r,chapter:e.target.value}:r))} placeholder="Chương..." style={matrixInput}/></td>
                            <td style={matrixCell}><input aria-label="Nội dung đơn vị kiến thức" value={row.unit} onChange={e=>setMatrixRows(rows=>rows.map(r=>r.id===row.id?{...r,unit:e.target.value}:r))} placeholder="Bài..." style={{...matrixInput,minWidth:"210px"}}/></td>
                            {(["MCQ","TF","SHORT","ESSAY"] as const).flatMap(sec=>(["NB","TH","VD","VDC"] as const).map(d=><td key={`${sec}-${d}`} style={matrixCell}><input aria-label={`${sec} ${d}`} type="number" min="0" max="40" value={row.counts[sec][d]} onChange={e=>{const v=Math.max(0,Math.min(40,Math.floor(Number(e.target.value)||0)));setMatrixRows(rows=>rows.map(r=>r.id===row.id?{...r,counts:{...r.counts,[sec]:{...r.counts[sec],[d]:v}}}:r));}} style={{...matrixInput,width:"48px",textAlign:"center"}}/></td>))}
                            <td style={matrixCell}><b>{totalQuestions}</b></td><td style={matrixCell}><b>{points.toFixed(2)}</b></td><td style={matrixCell}><b>{totalMatrixPoints ? (points / totalMatrixPoints * 100).toFixed(1) : "0.0"}%</b></td>
                            <td style={matrixCell}><button onClick={()=>setMatrixRows(rows=>rows.filter(r=>r.id!==row.id))} style={{color:"#b91c1c",border:0,background:"transparent",cursor:"pointer"}}>Xóa</button></td>
                          </tr>;
                        })}
                      </tbody>
                      <tfoot><tr style={{background:"#ccfbf1"}}><td colSpan={2} style={matrixCell}><b>TỔNG</b></td>
                        {(["MCQ","TF","SHORT","ESSAY"] as const).flatMap(sec=>(["NB","TH","VD","VDC"] as const).map(d=><td key={`${sec}-${d}`} style={matrixCell}><b>{matrixRows.reduce((n,r)=>n+Number(r.counts[sec][d]||0),0)}</b></td>))}
                        <td style={matrixCell}><b>{matrixRows.reduce((sum,r)=>sum+(["MCQ","TF","SHORT","ESSAY"] as const).reduce((a,sec)=>a+(["NB","TH","VD","VDC"] as const).reduce((b,d)=>b+Number(r.counts[sec][d]||0),0),0),0)}</b></td>
                        <td style={matrixCell}><b>{matrixRows.reduce((sum,r)=>sum+matrixRowPoints(r),0).toFixed(2)}</b></td><td style={matrixCell}><b>{matrixRows.reduce((sum,r)=>sum+matrixRowPoints(r),0) ? "100%" : "0%"}</b></td><td style={matrixCell}>—</td></tr></tfoot>
                    </table>
                  </div>
                  <p style={{ fontSize: "11px", color: "#64748b", marginBottom: 0 }}>Bảng ma trận theo chương/bài được dùng khi tạo đề AI. Bảng phân bổ tổng hợp bên dưới vẫn được giữ để tương thích chức năng tạo đề từ ngân hàng hiện có.</p>
                </div>
                {(Object.keys(matrix) as Section[]).map(sec => (
                  <div key={sec} style={{ display: "grid", gridTemplateColumns: "220px repeat(4, 1fr)", gap: "12px", alignItems: "center", marginBottom: "12px", background: "#f8fafc", padding: "12px", borderRadius: "8px", border: "1px solid #cbd5e1" }}>
                    <strong style={{ color: "#0f766e", fontSize: "13px" }}>{sectionLabel[sec]}</strong>
                    {(["NB", "TH", "VD", "VDC"] as Difficulty[]).map(d => (
                      <div key={d} style={{ display: "flex", flexDirection: "column" }}>
                        <label style={{ fontSize: "11px", color: "#0d9488", fontWeight: "600" }}>{diffLabel[d]}</label>
                        <input type="number" min="0" value={matrix[sec][d]} onChange={e => updateMatrix(sec, d, Number(e.target.value))} style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", background: "#fff" }} />
                      </div>
                    ))}
                  </div>
                ))}

                <div style={{ marginTop: "24px", background: "#f8fafc", padding: "16px", borderRadius: "10px", border: "1px solid #cbd5e1" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "12px" }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: "16px", color: "#0f766e" }}>🔗 Danh sách link đề đã xuất</h3>
                      <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#64748b" }}>Các mã đề đã lưu trên Supabase. Có thể mở lại, sao chép link hoặc dùng mã đề để tra cứu bài làm.</p>
                    </div>
                    <button onClick={loadPublishedExams} disabled={isLoadingPublishedExams} style={{ background: "#fff", color: "#0f766e", border: "1px solid #5eead4", padding: "7px 12px", borderRadius: "7px", cursor: isLoadingPublishedExams ? "wait" : "pointer", fontWeight: "700", fontSize: "12px" }}>
                      {isLoadingPublishedExams ? "⏳ Đang tải..." : "🔄 Làm mới danh sách"}
                    </button>
                  </div>
                  {!supabase ? (
                    <div style={{ padding: "12px", background: "#fff7ed", color: "#9a3412", border: "1px solid #fdba74", borderRadius: "7px", fontSize: "12px" }}>Chưa cấu hình Supabase.</div>
                  ) : publishedExams.length === 0 ? (
                    <div style={{ padding: "16px", textAlign: "center", color: "#64748b", fontSize: "12px" }}>Chưa có đề nào được xuất hoặc chưa tải danh sách.</div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {publishedExams.map(item => (
                        <div key={item.id} style={{ display: "grid", gridTemplateColumns: "140px 1fr auto", gap: "10px", alignItems: "center", background: "#fff", padding: "10px", borderRadius: "7px", border: "1px solid #e2e8f0" }}>
                          <div><b style={{ color: "#0f766e", fontSize: "12px" }}>{item.id}</b><div style={{ fontSize: "10px", color: "#334155", marginTop: "2px" }}>{item.topic || "Chưa đặt chủ đề"}</div><div style={{ fontSize: "10px", color: "#94a3b8", marginTop: "2px" }}>{item.duration ? `${item.duration} phút` : "Không rõ thời gian"}</div></div>
                          <input readOnly value={item.link} onFocus={e => e.currentTarget.select()} style={{ width: "100%", padding: "7px 9px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "11px", color: "#334155", background: "#f8fafc" }} />
                          <div style={{ display: "flex", gap: "6px" }}>
                            <button onClick={() => window.open(item.link, "_blank", "noopener,noreferrer")} style={{ background: "#eff6ff", color: "#1d4ed8", border: "1px solid #93c5fd", padding: "7px 9px", borderRadius: "6px", cursor: "pointer", fontSize: "11px", fontWeight: "700" }}>Mở</button>
                            <button onClick={() => navigator.clipboard?.writeText(item.link).then(() => setNotice(`Đã sao chép link mã đề ${item.id}.`)).catch(() => prompt("Sao chép link này:", item.link))} style={{ background: "#f0fdf4", color: "#047857", border: "1px solid #86efac", padding: "7px 9px", borderRadius: "6px", cursor: "pointer", fontSize: "11px", fontWeight: "700" }}>📋 Copy</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
            {tab === "exam" && (
              <div>
                <div className="panel-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                  <div><h2 style={{ fontSize: "20px", margin: 0, color: "#0f766e" }}>Xem & Chỉnh sửa đề thi hiện tại ({examCodeId})</h2><p style={{ color: "#64748b", margin: 0, fontSize: "13px" }}>Quản lý thang điểm, nội dung, Media và cấu hình mức độ từng ý Đúng/Sai.</p></div>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}><button onClick={saveExamEdits} disabled={isSavingExam} style={{ background: "#059669", color: "#fff", border: "none", padding: "8px 14px", borderRadius: "8px", cursor: isSavingExam ? "wait" : "pointer", fontWeight: "700" }}>{isSavingExam ? "⏳ Đang lưu..." : "💾 SAVE chỉnh sửa"}</button><button onClick={generateExam} style={{ background: "#f0fdf4", border: "1px solid #5eead4", padding: "8px 14px", borderRadius: "8px", cursor: "pointer", fontWeight: "600", color: "#0f766e" }}>🔄 Tạo đề mới</button></div>
                </div>
                {exam.length === 0 ? <div style={{ textAlign: "center", padding: "30px", color: "#64748b" }}>Chưa có đề. Vui lòng vào Ma trận & tạo đề.</div> : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
                    {exam.map((q, i) => (
                      <div key={q.id} style={{ border: "1px solid #cbd5e1", padding: "16px", borderRadius: "10px", background: "#fdfefe" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px", alignItems: "center" }}>
                          <span style={{ fontWeight: "700", color: "#0d9488" }}>Câu {i + 1} ({sectionLabel[q.section]})</span>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <span style={{ fontSize: "12px", color: "#64748b", fontWeight: "600" }}>Thang điểm:</span>
                            <input 
                              type="number" 
                              step="0.25"
                              value={q.points} 
                              onChange={e => {
                                const p = Number(e.target.value);
                                setExam(prev => prev.map((item, idx) => idx === i ? { ...item, points: p } : item));
                              }}
                              style={{ width: "65px", padding: "4px", border: "1px solid #cbd5e1", borderRadius: "4px", fontWeight: "700", color: "#0f766e" }} 
                            />
                          </div>
                        </div>
                        <input 
                          type="text" 
                          value={q.content} 
                          onChange={e => {
                            const val = e.target.value;
                            setExam(prev => prev.map((item, idx) => idx === i ? { ...item, content: val } : item));
                          }}
                          style={{ width: "100%", padding: "10px", border: "1px solid #cbd5e1", borderRadius: "6px", marginBottom: "10px", fontWeight: "600" }} 
                        />
                        
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px", marginTop: "8px", background: "#f8fafc", padding: "10px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                          <div>
                            <label style={{ fontSize: "11px", fontWeight: "700", color: "#0284c7", display: "block", marginBottom: "4px" }}>🖼️ Tải Ảnh lên:</label>
                            <input type="file" accept="image/*" onChange={e => { if (e.target.files?.[0]) handleMediaUpload(q.id, "imageUrl", e.target.files[0]); }} style={{ fontSize: "11px", width: "100%" }} />
                            {q.imageUrl && <span style={{ fontSize: "10px", color: "#059669", display: "block", marginTop: "2px" }}>✓ Đã có ảnh</span>}
                          </div>
                          <div>
                            <label style={{ fontSize: "11px", fontWeight: "700", color: "#7c3aed", display: "block", marginBottom: "4px" }}>🎥 Tải Video lên:</label>
                            <input type="file" accept="video/*" onChange={e => { if (e.target.files?.[0]) handleMediaUpload(q.id, "videoUrl", e.target.files[0]); }} style={{ fontSize: "11px", width: "100%" }} />
                            {q.videoUrl && <span style={{ fontSize: "10px", color: "#059669", display: "block", marginTop: "2px" }}>✓ Đã có video</span>}
                          </div>
                          <div>
                            <label style={{ fontSize: "11px", fontWeight: "700", color: "#059669", display: "block", marginBottom: "4px" }}>🔊 Tải Ghi âm lên:</label>
                            <input type="file" accept="audio/*" onChange={e => { if (e.target.files?.[0]) handleMediaUpload(q.id, "audioUrl", e.target.files[0]); }} style={{ fontSize: "11px", width: "100%" }} />
                            {q.audioUrl && <span style={{ fontSize: "10px", color: "#059669", display: "block", marginTop: "2px" }}>✓ Đã có audio</span>}
                          </div>
                        </div>
                        {q.section === "MCQ" && (
                          <div style={{ marginTop: "12px", background: "#f8fafc", padding: "12px", borderRadius: "8px", border: "1px solid #cbd5e1" }}>
                            <div style={{ fontSize: "12px", fontWeight: "700", color: "#0f766e", marginBottom: "8px" }}>🔤 Chỉnh sửa 4 phương án và đáp án chuẩn:</div>
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                              {(["A","B","C","D"] as const).map(key => {
                                const option = q.options?.find(o => o.key === key) || { key, text: "" };
                                return <div key={key} style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                                  <b style={{ width: "20px", color: "#0284c7" }}>{key}.</b>
                                  <input type="text" value={option.text} onChange={e => setExam(prev => prev.map((item, idx) => idx === i ? { ...item, options: (["A","B","C","D"] as const).map(k => k === key ? { key: k, text: e.target.value } : (item.options?.find(o => o.key === k) || { key: k, text: "" })) } : item))} style={{ flex: 1, padding: "7px 8px", border: "1px solid #cbd5e1", borderRadius: "5px", fontSize: "12px" }} />
                                </div>;
                              })}
                            </div>
                            <div style={{ marginTop: "10px", display: "flex", alignItems: "center", gap: "8px" }}>
                              <b style={{ fontSize: "12px", color: "#0f766e" }}>Đáp án chuẩn:</b>
                              <select value={q.correctOption || "A"} onChange={e => setExam(prev => prev.map((item, idx) => idx === i ? { ...item, correctOption: e.target.value } : item))} style={{ padding: "6px 10px", borderRadius: "5px", border: "1px solid #cbd5e1", fontWeight: "700" }}>
                                <option value="A">A</option><option value="B">B</option><option value="C">C</option><option value="D">D</option>
                              </select>
                            </div>
                          </div>
                        )}
                        {q.section === "SHORT" && (
                          <div style={{ marginTop: "10px", background: "#f8fafc", padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1", display: "flex", gap: "10px", alignItems: "center" }}>
                            <span style={{ fontSize: "12px", fontWeight: "700", color: "#0f766e" }}>Đáp án chuẩn:</span>
                            <input 
                              type="text" 
                              value={q.shortAnswer || ""} 
                              onChange={e => {
                                const val = e.target.value;
                                setExam(prev => prev.map((item, idx) => idx === i ? { ...item, shortAnswer: val } : item));
                              }}
                              style={{ padding: "6px 10px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "4px", fontWeight: "600" }} 
                            />
                          </div>
                        )}
                        {q.section === "TF" && q.subTfs && (
                          <div style={{ marginTop: "12px", background: "#f8fafc", padding: "12px", borderRadius: "8px", border: "1px solid #cbd5e1" }}>
                            <div style={{ fontSize: "12px", fontWeight: "700", color: "#0f766e", marginBottom: "8px" }}>Cấu hình 4 ý (a, b, c, d) & Mức độ nhận thức:</div>
                            {q.subTfs.map((sub, sIdx) => (
                              <div key={sub.id} style={{ display: "grid", gridTemplateColumns: "30px 1fr 130px 90px", gap: "8px", alignItems: "center", marginBottom: "8px" }}>
                                <b style={{ color: "#0284c7" }}>{sub.id.toUpperCase()}.</b>
                                <input 
                                  type="text" 
                                  value={sub.content} 
                                  onChange={e => {
                                    const val = e.target.value;
                                    setExam(prev => prev.map((item, idx) => idx === i ? {
                                      ...item,
                                      subTfs: item.subTfs?.map((s, sI) => sI === sIdx ? { ...s, content: val } : s)
                                    } : item));
                                  }}
                                  style={{ padding: "6px 8px", fontSize: "12px", border: "1px solid #cbd5e1", borderRadius: "4px" }}
                                />
                                <select 
                                  value={sub.difficulty}
                                  onChange={e => {
                                    const val = e.target.value as Difficulty;
                                    setExam(prev => prev.map((item, idx) => idx === i ? {
                                      ...item,
                                      subTfs: item.subTfs?.map((s, sI) => sI === sIdx ? { ...s, difficulty: val } : s)
                                    } : item));
                                  }}
                                  style={{ padding: "6px", fontSize: "11px", border: "1px solid #cbd5e1", borderRadius: "4px", fontWeight: "600", color: "#0f766e" }}
                                >
                                  <option value="NB">Nhận biết</option>
                                  <option value="TH">Thông hiểu</option>
                                  <option value="VD">Vận dụng</option>
                                  <option value="VDC">Vận dụng cao</option>
                                </select>
                                <label style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "12px", fontWeight: "600" }}>
                                  <input 
                                    type="checkbox" 
                                    checked={sub.key} 
                                    onChange={e => {
                                      const val = e.target.checked;
                                      setExam(prev => prev.map((item, idx) => idx === i ? {
                                        ...item,
                                        subTfs: item.subTfs?.map((s, sI) => sI === sIdx ? { ...s, key: val } : s)
                                      } : item));
                                    }}
                                  /> Đúng
                                </label>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {tab === "grading" && (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <div><h2 style={{ fontSize: "20px", color: "#0f766e", marginBottom: "6px" }}>Chấm bài & Kết quả</h2>
                  <p style={{ color: "#64748b", fontSize: "13px" }}>Tải kết quả từ Supabase, chấm tự luận, xem lại bài làm chi tiết và xuất Excel.</p></div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <input 
                      type="text" 
                      value={examCodeId} 
                      onChange={e => setExamCodeId(e.target.value)} 
                      placeholder="Mã đề cần xem" 
                      style={{ padding: "8px", borderRadius: 8, border: "1px solid #cbd5e1", width: "130px", fontSize: "13px", fontWeight: "600" }} 
                    />
                    <button onClick={loadSubmissions} style={{ padding: "9px 12px", borderRadius: 8, border: "1px solid #5eead4", background: "#f0fdf4", cursor: "pointer", fontWeight: "600", color: "#0f766e" }}>🔄 Tải kết quả</button>
                    <button onClick={exportSubmissionsExcel} style={{ padding: "9px 12px", borderRadius: 8, border: "none", background: "#0284c7", color: "#fff", cursor: "pointer", fontWeight: "600" }}>📊 Xuất theo mã đề</button><select value={selectedExportClass} onChange={e => setSelectedExportClass(e.target.value)} style={{ padding: "8px", borderRadius: 8, border: "1px solid #cbd5e1" }}><option value="">Chọn lớp để xuất</option>{Array.from(new Set(submissions.map(s => s.student_class).filter(Boolean))).map(c => <option key={c} value={c}>{c}</option>)}</select><button onClick={() => exportSubmissionsByClass(selectedExportClass)} style={{ padding: "9px 12px", borderRadius: 8, border: "none", background: "#7c3aed", color: "#fff", cursor: "pointer", fontWeight: "600" }}>📚 Xuất theo lớp</button>
                  </div>
                </div>
                <div style={{ marginTop: 18, background: "#f8fafc", padding: 16, borderRadius: 8, border: "1px solid #cbd5e1" }}>
                  <b>Đề hiện tại: {examCodeId}</b> · Tổng số bài đã nộp: <b>{submissions.length}</b>
                </div>
                {submissions.length > 0 && (
                  <div style={{ overflowX: "auto", marginTop: 16 }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                      <thead>
                        <tr style={{ background: "#f8fafc" }}>
                          {["STT", "Họ tên", "Khối", "Lớp", "Điểm tự động", "Tự luận", "Tổng", "Thoát trang", "Nộp lúc", "Thao tác"].map(h => (
                            <th key={h} style={{ padding: 9, border: "1px solid #cbd5e1", textAlign: "left" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {submissions.map((s, i) => (
                          <tr key={s.id || i}>
                            <td style={{ padding: 9, border: "1px solid #cbd5e1" }}>{i + 1}</td>
                            <td style={{ padding: 9, border: "1px solid #cbd5e1" }}><b>{s.student_name}</b></td>
                            <td style={{ padding: 9, border: "1px solid #cbd5e1" }}>{s.grade || ""}</td>
                            <td style={{ padding: 9, border: "1px solid #cbd5e1" }}>{s.student_class}</td>
                            <td style={{ padding: 9, border: "1px solid #cbd5e1" }}>{Number(s.auto_score || 0).toFixed(2)}</td>
                            <td style={{ padding: 9, border: "1px solid #cbd5e1" }}>{Number(s.essay_score || 0).toFixed(2)}</td>
                            <td style={{ padding: 9, border: "1px solid #cbd5e1", fontWeight: 800, color: "#0f766e" }}>{Number(s.final_score ?? s.auto_score ?? 0).toFixed(2)}</td>
                            <td style={{ padding: 9, border: "1px solid #cbd5e1", fontWeight: 700, color: Number(s.exit_count || 0) > 0 ? "#dc2626" : "#059669" }}>{Number(s.exit_count || 0)}</td>
                            <td style={{ padding: 9, border: "1px solid #cbd5e1" }}>{new Date(s.submitted_at).toLocaleString("vi-VN")}</td>
                            <td style={{ padding: 9, border: "1px solid #cbd5e1" }}>
                              <button 
                                onClick={() => setViewingSubmission(s)}
                                style={{ background: "#ccfbf1", color: "#115e59", border: "1px solid #5eead4", padding: "4px 10px", borderRadius: "6px", cursor: "pointer", fontWeight: "700", fontSize: "12px" }}
                              >
                                👁️ Xem bài làm
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {viewingSubmission && (
                  <div style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", background: "rgba(0,0,0,0.5)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
                    <div style={{ background: "#fff", padding: "24px", borderRadius: "12px", width: "750px", maxWidth: "95%", maxHeight: "90vh", overflowY: "auto", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "2px solid #0d9488", paddingBottom: "12px", marginBottom: "16px" }}>
                        <div>
                          <h3 style={{ margin: 0, color: "#0f766e", fontSize: "18px" }}>Chi tiết bài làm: {viewingSubmission.student_name} ({viewingSubmission.student_class})</h3>
                          <span style={{ fontSize: "12px", color: "#64748b" }}>Khối: {viewingSubmission.grade || ""} · Trường: {viewingSubmission.student_school || "Không rõ"} · Rời trang: {Number(viewingSubmission.exit_count || 0)} lần · Nộp lúc: {new Date(viewingSubmission.submitted_at).toLocaleString("vi-VN")}</span>
                        </div>
                        <button onClick={() => setViewingSubmission(null)} style={{ background: "none", border: "none", fontSize: "20px", cursor: "pointer", fontWeight: "bold", color: "#64748b" }}>✕</button>
                      </div>
                      <div style={{ background: "#f8fafc", padding: "12px", borderRadius: "8px", border: "1px solid #cbd5e1", marginBottom: "16px", display: "flex", gap: "20px", fontSize: "13px" }}>
                        <div>Điểm trắc nghiệm: <b>{Number(viewingSubmission.auto_score || 0).toFixed(2)}đ</b></div>
                        <div>Tổng điểm: <b style={{ color: "#0f766e" }}>{Number(viewingSubmission.final_score ?? viewingSubmission.auto_score ?? 0).toFixed(2)}đ</b></div>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                        {exam.map((q, qIdx) => {
                          const stuAns = viewingSubmission.answers_data?.[q.id];
                          return (
                            <div key={q.id} style={{ border: "1px solid #cbd5e1", padding: "14px", borderRadius: "8px", background: "#fdfefe" }}>
                              <div style={{ fontWeight: "700", color: "#0f766e", marginBottom: "6px", fontSize: "13px" }}>
                                Câu {qIdx + 1} ({sectionLabel[q.section]} - {q.points}đ)
                              </div>
                              <div style={{ marginBottom: "8px", fontSize: "13px", color: "#334155" }}>{q.content}</div>
                              {q.section === "MCQ" && (
                                <div style={{ fontSize: "13px", background: "#f8fafc", padding: "8px", borderRadius: "6px" }}>
                                  <div>Học sinh chọn: <b style={{ color: stuAns === q.correctOption ? "#059669" : "#dc2626" }}>{stuAns || "Chưa chọn"}</b></div>
                                  <div>Đáp án đúng: <b style={{ color: "#059669" }}>{q.correctOption}</b></div>
                                </div>
                              )}
                              {q.section === "TF" && q.subTfs && (
                                <div style={{ fontSize: "13px", background: "#f8fafc", padding: "8px", borderRadius: "6px", display: "flex", flexDirection: "column", gap: "4px" }}>
                                  {q.subTfs.map(sub => {
                                    const uVal = stuAns?.[sub.id];
                                    const isCorrect = uVal === sub.key;
                                    return (
                                      <div key={sub.id} style={{ display: "flex", justifyContent: "space-between" }}>
                                        <span><b>{sub.id.toUpperCase()}.</b> {sub.content}</span>
                                        <span>HS chọn: <b style={{ color: isCorrect ? "#059669" : "#dc2626" }}>{uVal === undefined ? "Chưa làm" : (uVal ? "Đúng" : "Sai")}</b> (Đáp án: {sub.key ? "Đúng" : "Sai"})</span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                              {q.section === "SHORT" && (
                                <div style={{ fontSize: "13px", background: "#f8fafc", padding: "8px", borderRadius: "6px" }}>
                                  <div>Học sinh trả lời: <b style={{ color: "#0284c7" }}>{stuAns !== undefined && stuAns !== "" ? stuAns : "Chưa trả lời"}</b></div>
                                  <div>Đáp án chuẩn: <b style={{ color: "#059669" }}>{q.shortAnswer}</b> (Sai số cho phép: ±{q.tolerance || 0})</div>
                                </div>
                              )}
                              {q.section === "ESSAY" && (
                                <div style={{ fontSize: "13px", background: "#f8fafc", padding: "10px", borderRadius: "6px" }}>
                                  <div><b>Bài làm tự luận của học sinh:</b></div>
                                  <div style={{ background: "#fff", padding: "8px", border: "1px solid #cbd5e1", borderRadius: "4px", marginTop: "4px", whiteSpace: "pre-wrap", color: "#1e293b" }}>{stuAns || "Học sinh không làm phần này."}</div>
                                  {normalizeAttachments(viewingSubmission.attachments_data?.[q.id]).length > 0 && (
  <div style={{ marginTop: "8px", padding: "10px", background: "#fff", border: "1px solid #93c5fd", borderRadius: "6px" }}>
    <b>📎 Tệp/hình vẽ bài làm:</b>
    <div style={{ display: "grid", gap: "10px", marginTop: "8px" }}>
      {normalizeAttachments(viewingSubmission.attachments_data?.[q.id]).map((att, ai) => (
        <div key={ai} style={{ padding: "8px", border: "1px solid #e2e8f0", borderRadius: "6px", background: "#f8fafc" }}>
          <div style={{ fontSize: "12px", marginBottom: "6px" }}><b>{att.source === "drawing" ? "✏️ Hình vẽ" : "📎 Tệp"}:</b> {att.name}</div>
          {att.type.startsWith("image/") ? <img src={att.data} alt={att.name} style={{ display: "block", width: "100%", maxHeight: "520px", objectFit: "contain", background: "#fff", borderRadius: "5px" }} /> : <a href={att.data} target="_blank" rel="noreferrer">Mở tệp đính kèm</a>}
        </div>
      ))}
    </div>
  </div>
)}
                                  <div style={{ display: "grid", gridTemplateColumns: "120px 1fr", gap: "8px", marginTop: "10px", alignItems: "start" }}>
                                    <div><label style={{ fontSize: "11px", fontWeight: "700", color: "#0f766e" }}>Điểm (tối đa {q.points}):</label><input type="number" min="0" max={q.points} step="0.01" defaultValue={viewingSubmission.essay_grading?.[q.id]?.score ?? 0} onChange={e => setEssayScores(prev => ({ ...prev, [q.id]: Math.min(q.points, Math.max(0, Number(e.target.value) || 0)) }))} style={{ width: "100%", padding: "7px", border: "1px solid #cbd5e1", borderRadius: "5px" }} /></div>
                                    <div><label style={{ fontSize: "11px", fontWeight: "700", color: "#0f766e" }}>Nhận xét:</label><textarea rows={2} defaultValue={viewingSubmission.essay_grading?.[q.id]?.feedback || ""} onChange={e => setEssayFeedbacks(prev => ({ ...prev, [q.id]: e.target.value }))} style={{ width: "100%", padding: "7px", border: "1px solid #cbd5e1", borderRadius: "5px" }} /></div>
                                  </div>
                                  <button onClick={() => saveEssayGrade(viewingSubmission, q.id, essayScores[q.id] ?? viewingSubmission.essay_grading?.[q.id]?.score ?? 0, essayFeedbacks[q.id] ?? viewingSubmission.essay_grading?.[q.id]?.feedback ?? "")} style={{ marginTop: "8px", background: "#059669", color: "#fff", border: "none", padding: "7px 12px", borderRadius: "6px", cursor: "pointer", fontWeight: "700" }}>💾 Lưu điểm & nhận xét</button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "20px" }}>
                        <button onClick={() => setViewingSubmission(null)} style={{ background: "#0d9488", color: "#fff", border: "none", padding: "8px 16px", borderRadius: "8px", cursor: "pointer", fontWeight: "700" }}>Đóng cửa sổ</button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
            {tab === "teacher_accounts" && (
              <div>
                <h2 style={{ fontSize: "20px", color: "#0f766e", marginBottom: "8px" }}>🔐 Quản lý mật khẩu giáo viên</h2>
                <p style={{ color: "#64748b", fontSize: "13px" }}>Mật khẩu được lưu dưới dạng mã băm trong Supabase, không còn ghi cứng trong mã nguồn. Giáo viên khác có thể dùng mật khẩu này để mở quyền giáo viên trên cùng hệ thống.</p>
                <div style={{ background: "#f8fafc", padding: "16px", borderRadius: "10px", border: "1px solid #cbd5e1", maxWidth: "620px" }}>
                  <div style={{ display: "grid", gap: "10px" }}>
                    <input type="password" value={teacherPasswordOld} onChange={e => setTeacherPasswordOld(e.target.value)} placeholder="Mật khẩu hiện tại" style={{ padding: "9px", border: "1px solid #cbd5e1", borderRadius: "6px" }} />
                    <input type="password" value={teacherPasswordNew} onChange={e => setTeacherPasswordNew(e.target.value)} placeholder="Mật khẩu mới (tối thiểu 6 ký tự)" style={{ padding: "9px", border: "1px solid #cbd5e1", borderRadius: "6px" }} />
                    <input type="password" value={teacherPasswordConfirm} onChange={e => setTeacherPasswordConfirm(e.target.value)} placeholder="Nhập lại mật khẩu mới" style={{ padding: "9px", border: "1px solid #cbd5e1", borderRadius: "6px" }} />
                    <button disabled={isChangingTeacherPassword} onClick={async () => {
                      if (!supabase) { setNotice("Chưa cấu hình Supabase."); return; }
                      if (teacherPasswordNew.length < 6) { setNotice("Mật khẩu mới cần ít nhất 6 ký tự."); return; }
                      if (teacherPasswordNew !== teacherPasswordConfirm) { setNotice("Mật khẩu nhập lại không khớp."); return; }
                      setIsChangingTeacherPassword(true);
                      const { data, error } = await supabase.rpc("change_teacher_password", { p_old_password: teacherPasswordOld, p_new_password: teacherPasswordNew });
                      setIsChangingTeacherPassword(false);
                      if (error) { setNotice("Không đổi được mật khẩu: " + error.message); return; }
                      if (data !== true) { setNotice("Mật khẩu hiện tại không đúng."); return; }
                      setTeacherPasswordOld(""); setTeacherPasswordNew(""); setTeacherPasswordConfirm("");
                      setNotice("✅ Đã đổi mật khẩu giáo viên. Mật khẩu mới có hiệu lực ngay trên hệ thống.");
                    }} style={{ background: "#0d9488", color: "#fff", border: "none", padding: "10px 14px", borderRadius: "7px", fontWeight: "700", cursor: isChangingTeacherPassword ? "wait" : "pointer" }}>{isChangingTeacherPassword ? "⏳ Đang lưu..." : "💾 Đổi mật khẩu giáo viên"}</button>
                  </div>
                  <div style={{ marginTop: "12px", fontSize: "11px", color: "#64748b", lineHeight: 1.5 }}>Mật khẩu mặc định ban đầu của bản V1.5 là <b>123456</b> nếu cô chạy migration V1.5 đúng như hướng dẫn. Cô nên đổi ngay sau khi triển khai.</div>
                </div>
              </div>
            )}
            {tab === "stats" && (
              <div>
                <h2 style={{ fontSize: "20px", color: "#0f766e", marginBottom: "10px" }}>Thống kê phổ điểm theo khối</h2>
                <p style={{ color: "#64748b", fontSize: "13px" }}>Phân tích kết quả từ các bài đã tải ở mục Chấm bài.</p>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px", marginTop: "16px" }}>{["6","7","8","9"].map(g => { const rows = submissions.filter(s => String(s.grade || "") === g); const scores = rows.map(s => Number(s.final_score ?? s.auto_score ?? 0)); const avg = scores.length ? scores.reduce((a,b)=>a+b,0)/scores.length : 0; const max = scores.length ? Math.max(...scores) : 0; const min = scores.length ? Math.min(...scores) : 0; return <div key={g} style={{ background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: "10px", padding: "14px" }}><div style={{ fontWeight: "800", color: "#0f766e" }}>Khối {g}</div><div style={{ fontSize: "12px", marginTop: "8px" }}>Số bài: <b>{rows.length}</b></div><div style={{ fontSize: "12px" }}>Điểm TB: <b>{avg.toFixed(2)}</b></div><div style={{ fontSize: "12px" }}>Cao nhất: <b>{max.toFixed(2)}</b></div><div style={{ fontSize: "12px" }}>Thấp nhất: <b>{min.toFixed(2)}</b></div></div> })}</div>
                <button onClick={loadSubmissions} style={{ marginTop: "14px", background: "#eff6ff", color: "#1d4ed8", border: "1px solid #93c5fd", padding: "8px 12px", borderRadius: "7px", cursor: "pointer", fontWeight: "700" }}>🔄 Tải lại dữ liệu</button>
              </div>
            )}
          </div>
        </section>
      ) : (
        <section style={{ maxWidth: "900px", margin: "24px auto", background: "#fff", padding: "30px", borderRadius: "14px", border: "1px solid #cbd5e1", boxShadow: "0 4px 12px -2px rgba(0,0,0,0.05)" }}>
          {/* Student Sub-navigation: Take Exam vs Lookup & Review */}
          <div style={{ display: "flex", gap: "10px", marginBottom: "20px", borderBottom: "1px solid #cbd5e1", paddingBottom: "12px" }}>
            <button 
              onClick={() => setStudentViewTab("take")}
              style={{ padding: "8px 16px", borderRadius: "8px", border: studentViewTab === "take" ? "2px solid #0d9488" : "1px solid #cbd5e1", background: studentViewTab === "take" ? "#ccfbf1" : "#f8fafc", fontWeight: "700", color: "#0f766e", cursor: "pointer" }}
            >
              📝 Làm bài kiểm tra
            </button>
            <button 
              onClick={() => setStudentViewTab("lookup")}
              style={{ padding: "8px 16px", borderRadius: "8px", border: studentViewTab === "lookup" ? "2px solid #0d9488" : "1px solid #cbd5e1", background: studentViewTab === "lookup" ? "#ccfbf1" : "#f8fafc", fontWeight: "700", color: "#0f766e", cursor: "pointer" }}
            >
              🔍 Tra cứu & Xem lại bài làm
            </button>
          </div>
          {studentViewTab === "lookup" ? (
            <div>
              <h3 style={{ color: "#0f766e", marginBottom: "8px", fontSize: "18px" }}>Tra cứu kết quả & Xem lại bài làm chi tiết</h3>
              <p style={{ color: "#64748b", fontSize: "13px", marginBottom: "20px" }}>Nhập Mã đề thi và Họ tên học sinh để tra cứu điểm số và xem lại đáp án chi tiết bất kỳ lúc nào.</p>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: "10px", marginBottom: "20px", alignItems: "end" }}>
                <div>
                  <label style={{ fontSize: "12px", fontWeight: "700", color: "#0f766e", display: "block", marginBottom: "4px" }}>Mã đề thi:</label>
                  <input 
                    type="text" 
                    placeholder="Nhập mã đề (VD: KHTN_...)" 
                    value={lookupExamCode} 
                    onChange={e => setLookupExamCode(e.target.value)} 
                    style={{ width: "100%", padding: "10px", border: "1px solid #cbd5e1", borderRadius: "6px", fontSize: "13px" }} 
                  />
                </div>
                <div>
                  <label style={{ fontSize: "12px", fontWeight: "700", color: "#0f766e", display: "block", marginBottom: "4px" }}>Họ và tên học sinh:</label>
                  <input 
                    type="text" 
                    placeholder="Nhập họ và tên đầy đủ" 
                    value={lookupStudentName} 
                    onChange={e => setLookupStudentName(e.target.value)} 
                    style={{ width: "100%", padding: "10px", border: "1px solid #cbd5e1", borderRadius: "6px", fontSize: "13px" }} 
                  />
                </div>
                <button 
                  onClick={handleStudentLookup}
                  style={{ background: "#0d9488", color: "#fff", border: "none", padding: "10px 20px", borderRadius: "6px", fontWeight: "700", cursor: "pointer", fontSize: "13px", height: "41px" }}
                >
                  Tra cứu ngay
                </button>
              </div>
              {lookupResult && (
                <div style={{ marginTop: "24px", border: "1px solid #5eead4", background: "#f0fdf4", padding: "20px", borderRadius: "10px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "2px solid #2dd4bf", paddingBottom: "12px", marginBottom: "16px", flexWrap: "wrap", gap: "10px" }}>
                    <div>
                      <h4 style={{ margin: 0, color: "#0f766e", fontSize: "16px" }}>Kết quả bài làm: {lookupResult.student_name} ({lookupResult.student_class})</h4>
                      <div style={{ fontSize: "12px", color: "#1d4ed8", fontWeight: "800", marginTop: "4px" }}>📚 Chủ đề: {examTopic || "Chưa xác định"}</div>
                      <span style={{ fontSize: "12px", color: "#64748b" }}>Trường: {lookupResult.student_school || "Không rõ"} · Nộp lúc: {new Date(lookupResult.submitted_at).toLocaleString("vi-VN")}</span>
                    </div>
                    <div style={{ display: "flex", gap: "12px" }}>
                      <div style={{ background: "#fff", padding: "6px 12px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }}>
                        Điểm TN: <b>{Number(lookupResult.auto_score || 0).toFixed(2)}đ</b>
                      </div>
                      <div style={{ background: "#ccfbf1", padding: "6px 12px", borderRadius: "6px", border: "1px solid #2dd4bf", fontSize: "12px", color: "#115e59", fontWeight: "700" }}>
                        Tổng điểm: <b>{Number(lookupResult.final_score ?? lookupResult.auto_score ?? 0).toFixed(2)}đ</b>
                      </div>
                    </div>
                  </div>
                  <div style={{ fontSize: "14px", fontWeight: "800", color: "#0f766e", marginBottom: "12px" }}>Chi tiết các câu hỏi & Đáp án:</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    {lookupQuestions.map((q, qIdx) => {
                      const stuAns = lookupResult.answers_data?.[q.id];
                      let isCorrect = false;
                      let stuAnsStr = "";
                      let correctAnsStr = "";
                      if (q.section === "MCQ") {
                        stuAnsStr = stuAns || "Chưa chọn";
                        correctAnsStr = q.correctOption || "";
                        isCorrect = stuAns === q.correctOption;
                      } else if (q.section === "TF") {
                        stuAnsStr = q.subTfs?.map(sub => `${sub.id.toUpperCase()}: ${stuAns?.[sub.id] === true ? 'Đúng' : stuAns?.[sub.id] === false ? 'Sai' : 'Chưa làm'}`).join(", ") || "";
                        correctAnsStr = q.subTfs?.map(sub => `${sub.id.toUpperCase()}: ${sub.key ? 'Đúng' : 'Sai'}`).join(", ") || "";
                        isCorrect = getQuestionAutoScore(q, stuAns) === q.points;
                      } else if (q.section === "SHORT") {
                        stuAnsStr = stuAns !== undefined && stuAns !== "" ? String(stuAns) : "Chưa trả lời";
                        correctAnsStr = q.shortAnswer || "";
                        isCorrect = getQuestionAutoScore(q, stuAns) === q.points;
                      } else if (q.section === "ESSAY") {
                        stuAnsStr = stuAns || "Không làm";
                        correctAnsStr = "(Chấm tự luận bởi giáo viên)";
                      }
                      return (
                        <div key={q.id} style={{ background: "#fff", padding: "14px", borderRadius: "8px", border: `1px solid ${q.section === 'ESSAY' ? '#cbd5e1' : (isCorrect ? '#86efac' : '#fca5a5')}` }}>
                          <div style={{ fontWeight: "700", color: "#0f766e", marginBottom: "6px", fontSize: "13px" }}>
                            Câu {qIdx + 1} ({sectionLabel[q.section]} - {q.points}đ)
                          </div>
                          <div style={{ marginBottom: "8px", fontSize: "13px", color: "#334155" }}>{q.content}</div>
                          {q.section === "MCQ" && q.options && (
                            <div style={{ background: "#f8fafc", padding: "9px", borderRadius: "6px", marginBottom: "7px", display: "flex", flexDirection: "column", gap: "4px" }}>
                              {q.options.map(o => (
                                <div key={o.key} style={{ fontSize: "13px", padding: "4px 6px", borderRadius: "4px", background: o.key === q.correctOption ? "#dcfce7" : o.key === stuAns ? "#fee2e2" : "transparent", fontWeight: o.key === q.correctOption || o.key === stuAns ? "700" : "400" }}>
                                  <b>{o.key}.</b> {o.text} {o.key === q.correctOption ? " ✓ Đáp án chuẩn" : ""} {o.key === stuAns && o.key !== q.correctOption ? " ✕ Em chọn" : ""}
                                </div>
                              ))}
                            </div>
                          )}
                          {q.section === "TF" && q.subTfs && (
                            <div style={{ background: "#f8fafc", padding: "9px", borderRadius: "6px", marginBottom: "7px", display: "flex", flexDirection: "column", gap: "5px" }}>
                              {q.subTfs.map(sub => { const u = stuAns?.[sub.id]; const ok = u === sub.key; return (
                                <div key={sub.id} style={{ fontSize: "13px", padding: "5px 6px", borderRadius: "4px", background: ok ? "#dcfce7" : "#fee2e2" }}>
                                  <b>{sub.id.toUpperCase()}.</b> {sub.content}<br/>
                                  <span>Em chọn: <b>{u === undefined ? "Chưa làm" : u ? "Đúng" : "Sai"}</b> · Đáp án: <b>{sub.key ? "Đúng" : "Sai"}</b> {ok ? "✓" : "✕"}</span>
                                </div>
                              ); })}
                            </div>
                          )}
                          <div style={{ fontSize: "13px", background: "#f8fafc", padding: "8px", borderRadius: "6px", display: "flex", flexDirection: "column", gap: "4px" }}>
                            <div>- Bạn đã chọn / trả lời: <b style={{ color: q.section === 'ESSAY' ? '#0284c7' : (isCorrect ? '#059669' : '#dc2626') }}>{stuAnsStr}</b></div>
                            {q.section !== 'ESSAY' && <div>- Đáp án chuẩn: <b style={{ color: "#059669" }}>{correctAnsStr}</b></div>}
                          </div>
                          {q.section === "ESSAY" && normalizeAttachments(lookupResult.attachments_data?.[q.id]).length > 0 && (
                            <div style={{ marginTop: "8px", background: "#f8fafc", padding: "9px", borderRadius: "6px", border: "1px solid #bfdbfe" }}>
                              <b style={{ fontSize: "12px", color: "#1d4ed8" }}>📎 Tệp/hình vẽ đã nộp:</b>
                              {normalizeAttachments(lookupResult.attachments_data?.[q.id]).map((att, ai) => att.type.startsWith("image/") ? <img key={ai} src={att.data} alt={att.name} style={{ display: "block", width: "100%", maxHeight: "420px", objectFit: "contain", background: "#fff", marginTop: "7px", borderRadius: "5px" }} /> : <a key={ai} href={att.data} target="_blank" rel="noreferrer" style={{ display: "block", marginTop: "6px" }}>📎 {att.name}</a>)}
                            </div>
                          )}
                          {q.section === "ESSAY" && (lookupResult.essay_grading?.[q.id] || lookupResult.essay_score != null) && (
                            <div style={{ marginTop: "8px", background: "#f0fdf4", padding: "9px", borderRadius: "6px", border: "1px solid #86efac" }}>
                              <b style={{ fontSize: "12px", color: "#166534" }}>👩‍🏫 Giáo viên chấm:</b>
                              <div style={{ marginTop: "5px", fontSize: "13px" }}>Điểm câu: <b>{Number(lookupResult.essay_grading?.[q.id]?.score ?? 0).toFixed(2)}đ</b></div>
                              <div style={{ marginTop: "5px", fontSize: "13px", whiteSpace: "pre-wrap" }}>Nhận xét: <b>{lookupResult.essay_grading?.[q.id]?.feedback || "Chưa có nhận xét cho câu này."}</b></div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (!submitted ? (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "2px solid #0d9488", paddingBottom: "15px", marginBottom: "20px", flexWrap: "wrap", gap: "10px" }}>
                <div>
                  <h2 style={{ margin: 0, color: "#0f766e", fontSize: "20px" }}>Bài kiểm tra Khoa học tự nhiên ({examCodeId})</h2>
                  <div style={{ marginTop: "6px", fontSize: "13px", color: "#1d4ed8", fontWeight: "800" }}>📚 Chủ đề: {examTopic || "Chưa xác định"}</div>
                  <p style={{ margin: "4px 0 0 0", fontSize: "13px", color: "#64748b" }}>Điền thông tin và hoàn thành đầy đủ các phần câu hỏi bên dưới.</p>
                </div>
                <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                  <button onClick={() => setShowDrawingModal(true)} style={{ background: "#0284c7", color: "#fff", border: "none", padding: "8px 12px", borderRadius: "8px", fontWeight: "700", cursor: "pointer", fontSize: "13px" }}>✏️ Bảng vẽ hình / Nháp</button>
                  <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}><div style={{ background: "#eff6ff", color: "#1d4ed8", padding: "8px 12px", borderRadius: "8px", fontWeight: "800", border: "1px solid #93c5fd" }}>🏷️ Mã đề: {examCodeId}</div><div style={{ background: examStarted ? "#ccfbf1" : "#f1f5f9", color: examStarted ? "#115e59" : "#64748b", padding: "8px 14px", borderRadius: "8px", fontWeight: "700", border: "1px solid #2dd4bf" }}>⏱️ {examStarted ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : "Chưa bắt đầu"}</div></div>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "10px", marginBottom: "20px" }}>
                <input type="text" placeholder="Họ và tên học sinh (*)" value={studentName} onChange={e => setStudentName(e.target.value)} style={{ padding: "8px 12px", border: "1px solid #cbd5e1", borderRadius: "6px" }} />
                <select value={studentGrade} onChange={e => setStudentGrade(e.target.value)} style={{ padding: "8px 12px", border: "1px solid #cbd5e1", borderRadius: "6px", background: "#fff" }}><option value="">Khối lớp (*)</option><option value="6">Khối 6</option><option value="7">Khối 7</option><option value="8">Khối 8</option><option value="9">Khối 9</option></select>
                <input type="text" placeholder="Lớp (Ví dụ: 7/1)" value={studentClass} onChange={e => setStudentClass(e.target.value)} style={{ padding: "8px 12px", border: "1px solid #cbd5e1", borderRadius: "6px" }} />
                <input type="text" placeholder="Trường học" value={studentSchool} onChange={e => setStudentSchool(e.target.value)} style={{ padding: "8px 12px", border: "1px solid #cbd5e1", borderRadius: "6px" }} />
              </div>
              {exam.length > 0 && !examStarted && !submitted && (
                <div style={{ background: "#ecfeff", padding: "16px", borderRadius: "10px", border: "1px solid #67e8f9", marginBottom: "20px", textAlign: "center" }}>
                  <div style={{ fontWeight: "800", color: "#0e7490", marginBottom: "8px" }}>Mã đề đang chuẩn bị làm: {examCodeId}</div>
                  <div style={{ fontSize: "12px", color: "#64748b", marginBottom: "10px" }}>Đồng hồ chỉ bắt đầu khi em bấm nút bên dưới.</div>
                  <button onClick={startStudentExam} style={{ background: "#0d9488", color: "#fff", border: "none", padding: "11px 24px", borderRadius: "8px", fontWeight: "800", cursor: "pointer", fontSize: "14px" }}>▶️ LÀM BÀI KIỂM TRA</button>
                </div>
              )}
              {exam.length > 0 && (
                <div style={{ background: "#f8fafc", padding: "12px", borderRadius: "10px", border: "1px solid #cbd5e1", marginBottom: "20px" }}>
                  <div style={{ fontSize: "12px", fontWeight: "700", color: "#0f766e", marginBottom: "8px" }}>Danh sách câu hỏi (Xanh: Đã làm · Trắng: Chưa làm):</div>
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    {exam.map((q, qIdx) => {
                      const hasAns = answers[q.id] !== undefined && answers[q.id] !== "" && (typeof answers[q.id] !== "object" || Object.keys(answers[q.id]).length > 0);
                      return (
                        <a 
                          key={q.id} 
                          href={`#question_${qIdx}`}
                          style={{ 
                            width: "32px", height: "32px", display: "flex", alignItems: "center", justifyContent: "center", 
                            borderRadius: "6px", textDecoration: "none", fontSize: "12px", fontWeight: "700",
                            background: hasAns ? "#10b981" : "#ffffff", 
                            color: hasAns ? "#ffffff" : "#334155", 
                            border: hasAns ? "1px solid #059669" : "1px solid #cbd5e1"
                          }}
                        >
                          {qIdx + 1}
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
              {showDrawingModal && (
                <div style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", background: "rgba(0,0,0,0.5)", zIndex: 999, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <div style={{ background: "#fff", padding: "20px", borderRadius: "12px", width: "520px", maxWidth: "95%" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                      <strong>Bảng vẽ hình / Sơ đồ tư duy</strong>
                      <button onClick={() => setShowDrawingModal(false)} style={{ background: "none", border: "none", fontSize: "18px", cursor: "pointer" }}>✕</button>
                    </div>
                    <div style={{ display: "flex", gap: "10px", marginBottom: "8px", alignItems: "center", flexWrap: "wrap" }}>
                      <label style={{ fontSize: "12px", fontWeight: "700" }}>Màu vẽ:</label>
                      <input 
                        type="color" 
                        defaultValue="#0f766e" 
                        onChange={(e) => { drawColorRef.current = e.target.value; }}
                        style={{ border: "none", width: "30px", height: "24px", cursor: "pointer", background: "none" }}
                      />
                      <label style={{ fontSize: "12px", fontWeight: "700", marginLeft: "6px" }}>Độ dày:</label>
                      <select 
                        defaultValue="2" 
                        onChange={(e) => { drawWidthRef.current = Number(e.target.value); }}
                        style={{ padding: "2px 6px", borderRadius: "4px", border: "1px solid #cbd5e1", fontSize: "12px" }}
                      >
                        <option value="1">Mỏng (1px)</option>
                        <option value="2">Vừa (2px)</option>
                        <option value="4">Đậm (4px)</option>
                        <option value="8">Rất đậm (8px)</option>
                      </select>
                      <button 
                        type="button" 
                        onClick={() => { toolRef.current = "pen"; }}
                        style={{ padding: "4px 8px", background: "#f0fdf4", border: "1px solid #5eead4", borderRadius: "4px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}
                      >
                        ✏️ Bút vẽ
                      </button>
                      <button 
                        type="button" 
                        onClick={() => { toolRef.current = "eraser"; }}
                        style={{ padding: "4px 8px", background: "#fef2f2", border: "1px solid #fca5a5", borderRadius: "4px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}
                      >
                        🧹 Tẩy
                      </button>
                    </div>
                    <canvas 
                      ref={canvasRef}
                      width={480}
                      height={280}
                      style={{ border: "1px solid #cbd5e1", background: "#fdfefe", borderRadius: "6px", cursor: "crosshair", width: "100%" }}
                      onMouseDown={(e) => {
                        isDrawingRef.current = true;
                        const canvas = canvasRef.current;
                        if (!canvas) return;
                        const ctx = canvas.getContext("2d");
                        if (!ctx) return;
                        const rect = canvas.getBoundingClientRect();
                        ctx.beginPath();
                        ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
                      }}
                      onMouseMove={(e) => {
                        if (!isDrawingRef.current) return;
                        const canvas = canvasRef.current;
                        if (!canvas) return;
                        const ctx = canvas.getContext("2d");
                        if (!ctx) return;
                        const rect = canvas.getBoundingClientRect();
                        ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
                        ctx.strokeStyle = toolRef.current === "eraser" ? "#fdfefe" : drawColorRef.current;
                        ctx.lineWidth = toolRef.current === "eraser" ? 16 : drawWidthRef.current;
                        ctx.lineCap = "round";
                        ctx.lineJoin = "round";
                        ctx.stroke();
                      }}
                      onMouseUp={() => { isDrawingRef.current = false; }}
                      onMouseLeave={() => { isDrawingRef.current = false; }}
                      onTouchStart={(e) => { e.preventDefault(); const t=e.touches[0]; isDrawingRef.current=true; const canvas=canvasRef.current; if(!canvas) return; const ctx=canvas.getContext("2d"); if(!ctx) return; const rect=canvas.getBoundingClientRect(); ctx.beginPath(); ctx.moveTo((t.clientX-rect.left)*(canvas.width/rect.width),(t.clientY-rect.top)*(canvas.height/rect.height)); }}
                      onTouchMove={(e) => { e.preventDefault(); if(!isDrawingRef.current) return; const t=e.touches[0]; const canvas=canvasRef.current; if(!canvas) return; const ctx=canvas.getContext("2d"); if(!ctx) return; const rect=canvas.getBoundingClientRect(); ctx.lineTo((t.clientX-rect.left)*(canvas.width/rect.width),(t.clientY-rect.top)*(canvas.height/rect.height)); ctx.strokeStyle=toolRef.current === "eraser" ? "#fdfefe" : drawColorRef.current; ctx.lineWidth=toolRef.current === "eraser" ? 16 : drawWidthRef.current; ctx.lineCap="round"; ctx.lineJoin="round"; ctx.stroke(); }}
                      onTouchEnd={() => { isDrawingRef.current = false; }}
                    />
                    <div style={{ fontSize: "11px", color: "#64748b", marginTop: "6px" }}>Hình vẽ sẽ được lưu thành ảnh PNG và gắn trực tiếp vào đúng câu tự luận.</div>
                    <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "10px" }}>
                      <button onClick={() => {
                        const canvas = canvasRef.current;
                        if (!canvas) return;
                        const ctx = canvas.getContext("2d");
                        if (!ctx) return;
                        ctx.clearRect(0, 0, canvas.width, canvas.height);
                      }} style={{ padding: "6px 12px", background: "#fee2e2", color: "#991b1b", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px" }}>Xóa bảng</button>
                      <button onClick={() => {
                        const canvas = canvasRef.current;
                        if (!canvas || !activeEssayQId) {
                          setShowDrawingModal(false);
                          return;
                        }
                        addDrawingToEssay();
                      }} style={{ padding: "6px 14px", background: "#0d9488", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px" }}>Đưa hình vào bài tự luận</button>
                    </div>
                  </div>
                </div>
              )}
              {exam.length === 0 ? (
                <div style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>Chưa có đề thi nào được tải. Vui lòng kiểm tra lại đường link hoặc yêu cầu giáo viên cung cấp đề.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "24px", opacity: examStarted ? 1 : 0.62, pointerEvents: examStarted ? "auto" : "none" }}>
                  {(["MCQ", "TF", "SHORT", "ESSAY"] as Section[]).map(sectionKey => {
                    const sectionQuestions = exam.filter(q => q.section === sectionKey);
                    if (sectionQuestions.length === 0) return null;
                    const headerTitles: Record<Section, string> = {
                      MCQ: "PHẦN 1: TRẮC NGHIỆM NHIỀU LỰA CHỌN",
                      TF: "PHẦN 2: TRẮC NGHIỆM ĐÚNG/SAI",
                      SHORT: "PHẦN 3: TRẮC NGHIỆM TRẢ LỜI NGẮN",
                      ESSAY: "PHẦN 4: TỰ LUẬN"
                    };
                    return (
                      <div key={sectionKey} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                        <h3 style={{ 
                          fontSize: "15px", 
                          fontWeight: "800", 
                          color: "#0f766e", 
                          borderBottom: "2px solid #0d9488", 
                          paddingBottom: "6px", 
                          margin: "10px 0 4px 0",
                          letterSpacing: "0.5px"
                        }}>
                          {headerTitles[sectionKey]}
                        </h3>
                        {sectionQuestions.map((q) => {
                          const qIdx = exam.findIndex(item => item.id === q.id);
                          return (
                            <div key={q.id} id={`question_${qIdx}`} style={{ padding: "16px", background: "#f8fafc", borderRadius: "8px", border: "1px solid #cbd5e1" }}>
                              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                                <span style={{ fontWeight: "700", color: "#0f766e" }}>Câu {qIdx + 1}</span>
                                <span style={{ fontSize: "11px", background: "#ccfbf1", color: "#0f766e", padding: "2px 6px", borderRadius: "4px", fontWeight: "700" }}>({q.points} điểm)</span>
                              </div>
                              <div style={{ fontWeight: "600", color: "#334155", marginBottom: "8px" }}>{q.content}</div>
                              
                              {q.imageUrl && <img src={q.imageUrl} alt="minh họa" style={{ maxWidth: "100%", maxHeight: "220px", borderRadius: "6px", marginBottom: "10px" }} />}
                              {q.videoUrl && <video src={q.videoUrl} controls style={{ width: "100%", maxHeight: "240px", borderRadius: "6px", marginBottom: "10px" }} />}
                              {q.audioUrl && <audio src={q.audioUrl} controls style={{ width: "100%", marginBottom: "10px" }} />}
                              {q.section === "MCQ" && q.options && (
                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                  {q.options.map(opt => (
                                    <label key={opt.key} style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "13px" }}>
                                      <input 
                                        type="radio" 
                                        name={`q_${q.id}`} 
                                        checked={answers[q.id] === opt.key} 
                                        onChange={() => setAnswers(prev => ({ ...prev, [q.id]: opt.key }))} 
                                      />
                                      <b>{opt.key}.</b> {opt.text}
                                    </label>
                                  ))}
                                </div>
                              )}
                              {q.section === "TF" && q.subTfs && (
                                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                  {q.subTfs.map(sub => (
                                    <div key={sub.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#fff", padding: "8px", borderRadius: "6px", border: "1px solid #e2e8f0", flexWrap: "wrap", gap: "8px" }}>
                                      <span style={{ fontSize: "13px" }}><b>{sub.id.toUpperCase()}.</b> {sub.content}</span>
                                      <div style={{ display: "flex", gap: "12px" }}>
                                        <label style={{ fontSize: "12px", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}>
                                          <input 
                                            type="radio" 
                                            name={`tf_${q.id}_${sub.id}`} 
                                            checked={answers[q.id]?.[sub.id] === true}
                                            onChange={() => setAnswers(prev => ({ ...prev, [q.id]: { ...(prev[q.id] || {}), [sub.id]: true } }))}
                                          /> Đúng
                                        </label>
                                        <label style={{ fontSize: "12px", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}>
                                          <input 
                                            type="radio" 
                                            name={`tf_${q.id}_${sub.id}`} 
                                            checked={answers[q.id]?.[sub.id] === false}
                                            onChange={() => setAnswers(prev => ({ ...prev, [q.id]: { ...(prev[q.id] || {}), [sub.id]: false } }))}
                                          /> Sai
                                        </label>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {q.section === "SHORT" && (
                                <div style={{ marginTop: "8px" }}>
                                  <input 
                                    type="text" 
                                    placeholder="Nhập kết quả trả lời ngắn của bạn..."
                                    value={answers[q.id] || ""}
                                    onChange={e => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
                                    style={{ width: "100%", padding: "10px", border: "1px solid #cbd5e1", borderRadius: "6px", fontSize: "14px", fontWeight: "600", background: "#fff" }}
                                  />
                                </div>
                              )}
                              {q.section === "ESSAY" && (
                                <div style={{ marginTop: "8px" }}>
                                  <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", marginBottom: "6px", background: "#edf2f7", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
                                    <span style={{ fontSize: "11px", fontWeight: "700", color: "#475569", alignSelf: "center", marginRight: "4px" }}>Công cụ:</span>
                                    <button type="button" onClick={() => setShowEquationPanel(showEquationPanel === q.id ? null : q.id)} style={{ background: "#fff", border: "1px solid #7dd3fc", borderRadius: "4px", padding: "4px 8px", fontSize: "12px", fontWeight: "700", cursor: "pointer", color: "#0369a1" }}>∑ Công thức</button>
                                    {[
                                      ["²", "x²"], ["³", "x³"], ["₁", "x₁"], ["₂", "x₂"], ["₃", "x₃"], ["₀", "x₀"],
                                      ["±", "±"], ["≈", "≈"], ["≠", "≠"], ["≤", "≤"], ["≥", "≥"], ["√", "√"], ["∆", "∆"],
                                      ["α", "α"], ["β", "β"], ["γ", "γ"], ["λ", "λ"], ["ρ", "ρ"], ["η", "η"], ["Ω", "Ω"],
                                      ["→", "→"], ["⇄", "⇄"], ["°", "°"], ["·", "·"], ["×", "×"], ["÷", "÷"], ["/", "/"]
                                    ].map(([symbol, label]) => (
                                      <button 
                                        key={symbol}
                                        type="button"
                                        onClick={() => insertSymbolToEssay(q.id, symbol)}
                                        style={{ background: "#fff", border: "1px solid #cbd5e1", borderRadius: "4px", padding: "2px 8px", fontSize: "12px", fontWeight: "600", cursor: "pointer", color: "#0f766e" }}
                                      >
                                        {label}
                                      </button>
                                    ))}
                                  </div>
                                  {showEquationPanel === q.id && (
                                    <div style={{ background: "#f0f9ff", border: "1px solid #7dd3fc", borderRadius: "7px", padding: "8px", marginBottom: "7px" }}>
                                      <div style={{ fontSize: "11px", fontWeight: "800", color: "#0369a1", marginBottom: "6px" }}>CÔNG THỨC NHANH VẬT LÝ – HÓA HỌC – TOÁN</div>
                                      <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                                        {[
                                          ["v = s/t", "v = s/t"], ["a = ∆v/∆t", "a = ∆v/∆t"], ["P = A/t", "P = A/t"], ["A = F·s", "A = F·s"],
                                          ["Q = m·c·∆t", "Q = m·c·∆t"], ["I = U/R", "I = U/R"], ["U = I·R", "U = I·R"], ["P = U·I", "P = U·I"],
                                          ["R = ρ·l/S", "R = ρ·l/S"], ["n = sin i/sin r", "n = sin i/sin r"], ["H₂O", "H₂O"], ["CO₂", "CO₂"],
                                          ["H₂SO₄", "H₂SO₄"], ["CaCO₃", "CaCO₃"], ["Ca²⁺", "Ca²⁺"], ["SO₄²⁻", "SO₄²⁻"], ["2H₂ + O₂ → 2H₂O", "2H₂ + O₂ → 2H₂O"]
                                        ].map(([symbol, label]) => (
                                          <button key={symbol} type="button" onClick={() => insertSymbolToEssay(q.id, symbol)} style={{ background: "#fff", border: "1px solid #bae6fd", borderRadius: "5px", padding: "4px 7px", fontSize: "12px", cursor: "pointer", color: "#0f172a" }}>{label}</button>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                  <textarea 
                                    ref={el => { essayTextareaRefs.current[q.id] = el; }}
                                    rows={4}
                                    placeholder="Trình bày bài làm tự luận chi tiết của bạn vào đây..."
                                    value={answers[q.id] || ""}
                                    onChange={e => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
                                    style={{ width: "100%", padding: "10px", border: "1px solid #cbd5e1", borderRadius: "6px", fontSize: "13px", background: "#fff" }}
                                  />
                                  <div style={{ display: "flex", gap: "10px", marginTop: "8px", flexWrap: "wrap", alignItems: "center" }}>
                                    <label style={{ background: "#f0fdf4", border: "1px solid #5eead4", color: "#0f766e", padding: "6px 12px", borderRadius: "6px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}>
                                      📁 Tải file bài làm lên
                                      <input type="file" hidden onChange={e => {
                                        const f = e.target.files?.[0];
                                        if (f) { handleStudentAttachment(q.id, f); }
                                      }} />
                                    </label>
                                    <label style={{ background: "#eff6ff", border: "1px solid #93c5fd", color: "#1d4ed8", padding: "6px 12px", borderRadius: "6px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}>
                                      📷 Chụp ảnh bài làm từ điện thoại
                                      <input type="file" accept="image/*" capture="environment" hidden onChange={e => {
                                        const f = e.target.files?.[0];
                                        if (f) { handleStudentAttachment(q.id, f); }
                                      }} />
                                    </label>
                                    <button 
                                      type="button" 
                                      onClick={() => {
                                        setActiveEssayQId(q.id);
                                        setShowDrawingModal(true);
                                      }}
                                      style={{ background: "#faf5ff", border: "1px solid #d8b4fe", color: "#7e22ce", padding: "6px 12px", borderRadius: "6px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}
                                    >
                                      ✏️ Vẽ hình / Sơ đồ bài làm
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                  <button onClick={submitExam} style={{ background: "#0d9488", color: "#fff", border: "none", padding: "12px 20px", borderRadius: "8px", fontWeight: "700", cursor: "pointer", fontSize: "15px", marginTop: "10px" }}>
                    Nộp bài thi
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div style={{ padding: "10px 0" }}>
              <div style={{ textAlign: "center", padding: "10px 10px 22px" }}>
                <h2 style={{ color: "#0f766e", marginBottom: "6px" }}>🎉 Hoàn thành bài thi!</h2>
                <p style={{ color: "#64748b", marginTop: 0 }}>Học sinh có thể xem lại điểm số và toàn bộ bài làm chi tiết của mình dưới đây.</p>
                <div style={{ display: "flex", justifyContent: "center", gap: "10px", flexWrap: "wrap", marginTop: "14px", marginBottom: "12px" }}>
                  <button onClick={() => document.getElementById("student-review-details")?.scrollIntoView({ behavior: "smooth", block: "start" })} style={{ background: "#0d9488", color: "#fff", border: "none", padding: "9px 14px", borderRadius: "8px", cursor: "pointer", fontWeight: "700", fontSize: "12px" }}>🔎 Xem lại bài làm</button>
                  <button onClick={() => setStudentViewTab("lookup")} style={{ background: "#eff6ff", color: "#1d4ed8", border: "1px solid #93c5fd", padding: "9px 14px", borderRadius: "8px", cursor: "pointer", fontWeight: "700", fontSize: "12px" }}>📌 Tra cứu bài đã nộp</button>
                </div>
                <div style={{ display: "flex", justifyContent: "center", gap: "12px", flexWrap: "wrap", marginTop: "14px" }}>
                  <div style={{ background: "#f0fdf4", border: "1px solid #5eead4", padding: "14px 20px", borderRadius: "10px", minWidth: "190px" }}>
                    <div style={{ fontSize: "12px", color: "#64748b", marginBottom: "4px" }}>ĐIỂM TRẮC NGHIỆM</div>
                    <strong style={{ fontSize: "24px", color: "#0f766e" }}>{autoScore.toFixed(2)}</strong>
                  </div>
                  <div style={{ background: "#eff6ff", border: "1px solid #93c5fd", padding: "14px 20px", borderRadius: "10px", minWidth: "190px" }}>
                    <div style={{ fontSize: "12px", color: "#64748b", marginBottom: "4px" }}>TỔNG ĐIỂM HIỆN TẠI</div>
                    <strong style={{ fontSize: "24px", color: "#1d4ed8" }}>{finalScore.toFixed(2)}</strong>
                  </div>
                </div>
              </div>
              {/* Enhanced Review Filters */}
              <div style={{ display: "flex", gap: "8px", margin: "20px 0", flexWrap: "wrap", alignItems: "center" }}>
                <span style={{ fontSize: "13px", fontWeight: "700", color: "#0f766e" }}>Lọc kết quả xem lại:</span>
                {(["all", "correct", "incorrect", "unanswered"] as const).map(f => {
                  const labels = { all: "Tất cả", correct: "Đúng", incorrect: "Sai", unanswered: "Chưa làm" };
                  return (
                    <button
                      key={f}
                      onClick={() => setReviewFilter(f)}
                      style={{
                        padding: "6px 12px",
                        borderRadius: "6px",
                        border: reviewFilter === f ? "2px solid #0d9488" : "1px solid #cbd5e1",
                        background: reviewFilter === f ? "#ccfbf1" : "#f8fafc",
                        fontWeight: "700",
                        fontSize: "12px",
                        color: "#0f766e",
                        cursor: "pointer"
                      }}
                    >
                      {labels[f]}
                    </button>
                  );
                })}
              </div>
              <div id="student-review-details" style={{ marginTop: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <h3 style={{ fontSize: "16px", fontWeight: "800", color: "#0f766e" }}>Chi tiết bài làm và đáp án:</h3>
                {submissionDetails
                  .filter(item => {
                    if (reviewFilter === "correct") return item.isCorrect;
                    if (reviewFilter === "incorrect") return !item.isCorrect && !item.isUnanswered && item.question.section !== "ESSAY";
                    if (reviewFilter === "unanswered") return item.isUnanswered;
                    return true;
                  })
                  .map((item, idx) => (
                    <div key={idx} style={{ background: "#f8fafc", padding: "14px", borderRadius: "8px", border: "1px solid #cbd5e1" }}>
                      <div style={{ fontWeight: "700", color: "#0f766e", marginBottom: "4px", fontSize: "13px" }}>
                        {item.questionText} ({item.question.points}đ)
                      </div>
                      {item.question.section === "MCQ" && item.question.options && (
                        <div style={{ background: "#fff", padding: "8px", borderRadius: "6px", marginBottom: "7px", border: "1px solid #e2e8f0" }}>
                          {item.question.options.map(o => <div key={o.key} style={{ padding: "4px 6px", borderRadius: "4px", fontSize: "13px", background: o.key === item.question.correctOption ? "#dcfce7" : o.key === item.studentAnswer ? "#fee2e2" : "transparent", fontWeight: o.key === item.question.correctOption || o.key === item.studentAnswer ? "700" : "400" }}><b>{o.key}.</b> {o.text} {o.key === item.question.correctOption ? " ✓" : ""} {o.key === item.studentAnswer && o.key !== item.question.correctOption ? " ✕" : ""}</div>)}
                        </div>
                      )}
                      {item.question.section === "TF" && item.question.subTfs && (
                        <div style={{ background: "#fff", padding: "8px", borderRadius: "6px", marginBottom: "7px", border: "1px solid #e2e8f0" }}>
                          {item.question.subTfs.map(sub => { const u = answers[item.question.id]?.[sub.id] ; return <div key={sub.id} style={{ padding: "4px 6px", fontSize: "13px" }}><b>{sub.id.toUpperCase()}.</b> {sub.content} — Em chọn: <b>{u === undefined ? "Chưa làm" : u ? "Đúng" : "Sai"}</b> · Đáp án: <b>{sub.key ? "Đúng" : "Sai"}</b></div>; })}
                        </div>
                      )}
                      <div style={{ fontSize: "13px", color: "#334155" }}>
                        <div>- Bạn chọn/trả lời: <b>{item.studentAnswer}</b></div>
                        {item.question.section !== "ESSAY" && <div>- Đáp án chuẩn: <b style={{ color: "#059669" }}>{item.correctAnswer}</b></div>}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
