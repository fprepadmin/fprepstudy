import type {
  EssaySubPart,
  ExamQuestion,
  OrderedSentenceItem,
  QuestionType,
  ScoringMode,
  TrueFalseStatement,
} from "@/types";
import { SUBJECT_NAMES } from "./constants";

export type PromptCategory =
  | "natural_sciences"
  | "literature"
  | "english"
  | "social_sciences";

export interface PromptCategoryOption {
  key: PromptCategory;
  label: string;
  subtitle: string;
  defaultDuration: number;
}

export const PROMPT_CATEGORIES: PromptCategoryOption[] = [
  {
    key: "natural_sciences",
    label: "Toán & KHTN",
    subtitle: "Toán, Lý, Hóa, Sinh, Tin · Đủ 4 dạng thức + KaTeX",
    defaultDuration: 90,
  },
  {
    key: "literature",
    label: "Ngữ văn",
    subtitle: "Ngữ liệu đọc hiểu + Nghị luận · Hỗ trợ đủ 4 dạng thức",
    defaultDuration: 120,
  },
  {
    key: "english",
    label: "Tiếng Anh",
    subtitle: "Thông báo, Sắp xếp câu, Reading + Đủ 4 dạng thức",
    defaultDuration: 50,
  },
  {
    key: "social_sciences",
    label: "KHXH (Sử, Địa, GDCD)",
    subtitle: "Tư liệu + Đủ 4 dạng thức (TN, Đúng/Sai, TL ngắn, Tự luận)",
    defaultDuration: 50,
  },
];

export function detectPromptCategory(subjectName: string): PromptCategory {
  const lower = (subjectName || "").toLowerCase();
  if (lower.includes("văn")) return "literature";
  if (lower.includes("anh")) return "english";
  if (
    lower.includes("sử") ||
    lower.includes("địa") ||
    lower.includes("gdcd") ||
    lower.includes("ktpl")
  ) {
    return "social_sciences";
  }
  return "natural_sciences";
}

export interface ParsedExamPayload {
  title: string;
  description: string;
  thumbnailUrl: string;
  category: string;
  examPeriod: string;
  durationMinutes: number;
  maxScore: number;
  scoringMode: ScoringMode;
  passScore: number;
  questions: ExamQuestion[];
}

export interface ParseResult {
  valid: boolean;
  errors: string[];
  parsedExam?: ParsedExamPayload;
}

export const SAMPLE_EXAM_JSON = `{
  "title": "Đề Thi Thử THPT 2026 — Toán học (Chuẩn K6T3 / FPREP)",
  "description": "Đề thi chuẩn cấu trúc mới kèm công thức LaTeX KaTeX và đủ 4 dạng thức.",
  "category": "Toán học",
  "examPeriod": "Giữa kì 1",
  "durationMinutes": 90,
  "maxScore": 10,
  "scoringMode": "custom",
  "passPercentage": 50,
  "questions": [
    {
      "type": "multiple_choice",
      "content": "Cho hàm số $y = f(x)$ có đạo hàm $f'(x) = x(x - 1)(x + 2)^2$. Số điểm cực trị của hàm số đã cho là:",
      "options": ["$1$", "$2$", "$3$", "$4$"],
      "correctAnswer": 1,
      "maxScore": 2,
      "explanation": "$f'(x)$ đổi dấu khi qua các nghiệm đơn $x = 0$ và $x = 1$ (nghiệm bội chẵn $x = -2$ không đổi dấu). Do đó có $2$ điểm cực trị."
    },
    {
      "type": "true_false",
      "content": "Cho hàm số $y = x^3 - 3x + 1$. Xét tính đúng/sai của các mệnh đề sau:",
      "statements": [
        { "label": "a", "statement": "Đạo hàm của hàm số là $y' = 3x^2 - 3$.", "isCorrect": true },
        { "label": "b", "statement": "Hàm số đồng biến trên khoảng $(-1; 1)$.", "isCorrect": false },
        { "label": "c", "statement": "Giá trị cực đại của hàm số bằng $3$.", "isCorrect": true },
        { "label": "d", "statement": "Đồ thị hàm số cắt trục tung tại điểm $(0; 0)$.", "isCorrect": false }
      ],
      "maxScore": 3,
      "explanation": "$y' = 3x^2 - 3 = 0 \\\\Leftrightarrow x = \\\\pm 1$. Hàm số nghịch biến trên $(-1; 1)$, cực đại $y(-1) = 3$, giao $Oy$ tại $(0; 1)$."
    },
    {
      "type": "short_answer",
      "content": "Tính diện tích hình phẳng giới hạn bởi parabol $y = x^2 - 2x$ và trục hoành $Ox$: $S = \\\\int_0^2 |x^2 - 2x| \\\\, dx$.",
      "shortAnswerCorrect": "4/3",
      "shortAnswerAccepted": ["4/3", "1.33", "1,33"],
      "maxScore": 2,
      "explanation": "Phương trình hoành độ giao điểm: $x^2 - 2x = 0 \\\\Leftrightarrow x = 0$ hoặc $x = 2$. Suy ra $S = \\\\frac{4}{3}$."
    },
    {
      "type": "essay",
      "content": "Cho hàm số $y = x^3 - 3x + 2$. Thực hiện các yêu cầu sau:",
      "maxScore": 3,
      "subParts": [
        {
          "label": "a",
          "prompt": "Tìm các khoảng đơn điệu và cực trị của hàm số.",
          "points": 1.5,
          "rubricGuide": "- Tính $y' = 3x^2 - 3$ và giải $y' = 0 \\\\Leftrightarrow x = \\\\pm 1$: 0.5đ\\n- Lập bảng biến thiên và kết luận đúng: 1.0đ",
          "sampleAnswer": "$y' = 3x^2 - 3 = 0 \\\\Leftrightarrow x = \\\\pm 1$. Hàm số đồng biến trên $(-\\\\infty; -1)$ và $(1; +\\\\infty)$, nghịch biến trên $(-1; 1)$."
        },
        {
          "label": "b",
          "prompt": "Tìm giá trị lớn nhất và giá trị nhỏ nhất của hàm số trên đoạn $[0; 2]$.",
          "points": 1.5,
          "rubricGuide": "- Tính $f(0) = 2, f(1) = 0, f(2) = 4$: 0.75đ\\n- Kết luận $\\\\max = 4$ tại $x = 2$, $\\\\min = 0$ tại $x = 1$: 0.75đ",
          "sampleAnswer": "Trên $[0; 2]$ có $f(0)=2, f(1)=0, f(2)=4$. Vậy GTLN là $4$ tại $x=2$, GTNN là $0$ tại $x=1$."
        }
      ],
      "rubricGuide": "Tổng điểm câu tự luận là 3.0đ (ý a: 1.5đ, ý b: 1.5đ).",
      "sampleAnswer": "Xem lời giải chi tiết ở từng ý a), b)."
    }
  ]
}`;

export const SAMPLE_RAW_TEXT = `Đề Kiểm Tra Giữa Kì 1 — Toán 12

Câu 1: Cho hàm số $y = f(x)$ có đạo hàm $f'(x) = x(x - 1)(x + 2)^2$. Số điểm cực trị của hàm số đã cho là:
A. 1
B. 2
C. 3
D. 4
Đáp án: B
Lời giải: $f'(x)$ đổi dấu khi qua các nghiệm đơn $x = 0$ và $x = 1$. Do đó có 2 điểm cực trị.

Câu 2: Cho hàm số $y = x^3 - 3x + 1$. Xét tính đúng/sai của các khẳng định sau:
a) Đạo hàm của hàm số là $y' = 3x^2 - 3$. (Đúng)
b) Hàm số đồng biến trên khoảng $(-1; 1)$. (Sai)
c) Giá trị cực đại của hàm số bằng $3$. (Đúng)
d) Đồ thị cắt trục tung tại $(0; 0)$. (Sai)
Lời giải: $y' = 3x^2 - 3$, nghịch biến trên $(-1; 1)$, cực đại $y(-1) = 3$.

Câu 3: Tính diện tích hình phẳng giới hạn bởi $y = x^2 - 2x$ và trục $Ox$.
Đáp án: 4/3
Lời giải: Tích phân từ 0 đến 2 của $|x^2 - 2x|$ bằng $4/3$.
`;

function stripMarkdownFences(raw: string): string {
  let cleaned = raw.trim();
  const match = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (match) cleaned = match[1].trim();
  // Strip JS-style full-line // comments (common when copying template JSON)
  cleaned = cleaned.replace(/^\s*\/\/.*$/gm, "");
  return cleaned.trim();
}

function parseCorrectIndex(
  rawVal: unknown,
  optionsLength: number
): number | null {
  if (typeof rawVal === "number" && Number.isInteger(rawVal)) {
    if (rawVal >= 0 && rawVal < optionsLength) return rawVal;
  }
  if (typeof rawVal === "string") {
    const clean = rawVal.trim().toUpperCase();
    const letterIdx = ["A", "B", "C", "D", "E", "F"].indexOf(clean);
    if (letterIdx >= 0 && letterIdx < optionsLength) return letterIdx;
    const asNum = Number(clean);
    if (Number.isInteger(asNum) && asNum >= 0 && asNum < optionsLength) {
      return asNum;
    }
  }
  return null;
}

function resolveSubjectName(raw?: string, fallback = "Toán học"): string {
  if (!raw) return fallback;
  const lower = raw.trim().toLowerCase();
  const exact = SUBJECT_NAMES.find((s) => s.toLowerCase() === lower);
  if (exact) return exact;
  if (lower.includes("toán") || lower.includes("math")) return "Toán học";
  if (lower.includes("văn") || lower.includes("lit")) return "Ngữ văn";
  if (lower.includes("anh") || lower.includes("eng")) return "Tiếng Anh";
  if (lower.includes("lý") || lower.includes("phy")) return "Vật lý";
  if (lower.includes("hóa") || lower.includes("chem")) return "Hóa học";
  if (lower.includes("sinh") || lower.includes("bio")) return "Sinh học";
  if (lower.includes("sử") || lower.includes("his")) return "Lịch sử";
  if (lower.includes("địa") || lower.includes("geo")) return "Địa lý";
  if (lower.includes("tin") || lower.includes("it")) return "Tin học";
  if (lower.includes("gdcd") || lower.includes("ktpl")) return "GDCD / KTPL";
  if (lower.includes("khtn")) return "KHTN";
  return fallback;
}

function normalizeQuestionType(q: Record<string, unknown>): QuestionType {
  if (
    q.type === "multiple_choice" ||
    q.type === "true_false" ||
    q.type === "short_answer" ||
    q.type === "essay"
  ) {
    return q.type;
  }
  if (Array.isArray(q.statements) && q.statements.length > 0) return "true_false";
  if (typeof q.shortAnswerCorrect === "string") return "short_answer";
  if (typeof q.rubricGuide === "string" || typeof q.sampleAnswer === "string") {
    return "essay";
  }
  return "multiple_choice";
}

/**
 * Validate & parse JSON exam — 100% tương thích định dạng K6T3EXAM & FPREP STUDY.
 */
export function validateAndParseExamJSON(
  rawInput: string,
  defaults: {
    category: string;
    examPeriod: string;
    maxScore: number;
    scoringMode: ScoringMode;
  }
): ParseResult {
  const errors: string[] = [];
  const cleaned = stripMarkdownFences(rawInput);

  if (!cleaned) {
    return { valid: false, errors: ["Vui lòng dán hoặc tải lên nội dung JSON."] };
  }

  let data: Record<string, unknown>;
  try {
    data = JSON.parse(cleaned);
  } catch (err) {
    return {
      valid: false,
      errors: [
        `Lỗi cú pháp JSON: ${
          err instanceof Error ? err.message : "Không thể phân tích JSON"
        }`,
      ],
    };
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return {
      valid: false,
      errors: ["JSON gốc phải là một object { ... } chứa trường title và questions."],
    };
  }

  const title =
    typeof data.title === "string" && data.title.trim()
      ? data.title.trim()
      : "";
  if (!title) {
    errors.push('Thiếu trường "title" (tên đề thi).');
  }

  const rawQuestions = Array.isArray(data.questions) ? data.questions : null;
  if (!rawQuestions || rawQuestions.length === 0) {
    errors.push('Trường "questions" phải là mảng có ít nhất 1 câu hỏi.');
  }

  const questions: ExamQuestion[] = [];
  if (rawQuestions) {
    rawQuestions.forEach((item, idx) => {
      if (!item || typeof item !== "object") {
        errors.push(`Câu ${idx + 1}: Không đúng định dạng object.`);
        return;
      }
      const q = item as Record<string, unknown>;
      const qType = normalizeQuestionType(q);
      const text =
        (typeof q.text === "string" && q.text.trim()) ||
        (typeof q.content === "string" && q.content.trim()) ||
        "";
      if (!text) {
        errors.push(`Câu ${idx + 1}: Thiếu nội dung câu hỏi ("content" hoặc "text").`);
      }

      const rawPoints =
        typeof q.points === "number"
          ? q.points
          : typeof q.maxScore === "number"
          ? q.maxScore
          : undefined;

      const rawOrdered = Array.isArray(q.orderedSentences)
        ? (q.orderedSentences as Record<string, unknown>[]).map((s, sIdx) => ({
            label: String(s.label || ["a", "b", "c", "d", "e"][sIdx] || sIdx + 1),
            text: String(s.text || "").trim(),
          }))
        : undefined;

      const base: ExamQuestion = {
        id:
          (typeof q.id === "string" && q.id.trim()) ||
          `q_${Date.now()}_${idx}`,
        type: qType,
        text,
        imageUrl:
          typeof q.imageUrl === "string" && q.imageUrl.trim()
            ? q.imageUrl.trim()
            : undefined,
        exerciseInstruction:
          typeof q.exerciseInstruction === "string" && q.exerciseInstruction.trim()
            ? q.exerciseInstruction.trim()
            : undefined,
        passageTitle:
          typeof q.passageTitle === "string" && q.passageTitle.trim()
            ? q.passageTitle.trim()
            : undefined,
        passageAuthor:
          typeof q.passageAuthor === "string" && q.passageAuthor.trim()
            ? q.passageAuthor.trim()
            : undefined,
        passage:
          typeof q.passage === "string" && q.passage.trim()
            ? q.passage.trim()
            : undefined,
        orderedSentences:
          rawOrdered && rawOrdered.length > 0
            ? (rawOrdered as OrderedSentenceItem[])
            : undefined,
        options: [],
        correctIndex: 0,
        explanation:
          typeof q.explanation === "string" && q.explanation.trim()
            ? q.explanation.trim()
            : undefined,
        points: rawPoints && rawPoints > 0 ? rawPoints : undefined,
      };

      if (qType === "multiple_choice") {
        const rawOptions = Array.isArray(q.options)
          ? q.options.map((o) => String(o ?? "").trim()).filter(Boolean)
          : [];
        if (rawOptions.length < 2) {
          errors.push(`Câu ${idx + 1} (4 phương án): Cần ít nhất 2 phương án trong "options".`);
        }
        const parsedCorrect = parseCorrectIndex(
          q.correctIndex !== undefined ? q.correctIndex : q.correctAnswer,
          rawOptions.length
        );
        if (parsedCorrect === null && rawOptions.length >= 2) {
          errors.push(
            `Câu ${idx + 1}: "correctAnswer" / "correctIndex" không hợp lệ (dùng 0..${
              rawOptions.length - 1
            } hoặc A..D).`
          );
        }
        base.options = rawOptions.length >= 2 ? rawOptions : ["", "", "", ""];
        base.correctIndex = parsedCorrect ?? 0;
      } else if (qType === "true_false") {
        const rawSt = Array.isArray(q.statements) ? q.statements : [];
        if (rawSt.length === 0) {
          errors.push(`Câu ${idx + 1} (Đúng/Sai): Cần mảng "statements" gồm các ý a, b, c, d.`);
        }
        const labels = ["a", "b", "c", "d", "e", "f"];
        base.statements = rawSt.map((st, sIdx) => {
          const obj = (st || {}) as Record<string, unknown>;
          return {
            id:
              (typeof obj.id === "string" && obj.id) ||
              `st_${idx}_${sIdx}`,
            label:
              (typeof obj.label === "string" && obj.label) ||
              labels[sIdx] ||
              String(sIdx + 1),
            statement: String(obj.statement || obj.text || "").trim(),
            isCorrect: Boolean(obj.isCorrect),
          } as TrueFalseStatement;
        });
      } else if (qType === "short_answer") {
        const ans = String(q.shortAnswerCorrect ?? q.correctAnswer ?? "").trim();
        if (!ans) {
          errors.push(`Câu ${idx + 1} (Trả lời ngắn): Thiếu "shortAnswerCorrect".`);
        }
        base.shortAnswerCorrect = ans;
        const accepted = Array.isArray(q.shortAnswerAccepted)
          ? q.shortAnswerAccepted.map((a) => String(a).trim()).filter(Boolean)
          : [];
        base.shortAnswerAccepted = accepted.length > 0 ? accepted : ans ? [ans] : [];
      } else if (qType === "essay") {
        base.rubricGuide =
          typeof q.rubricGuide === "string" ? q.rubricGuide.trim() : undefined;
        base.sampleAnswer =
          typeof q.sampleAnswer === "string" ? q.sampleAnswer.trim() : undefined;

        const rawSubParts = Array.isArray(q.subParts)
          ? q.subParts
          : Array.isArray(q.parts)
          ? q.parts
          : Array.isArray(q.subQuestions)
          ? q.subQuestions
          : [];

        if (rawSubParts.length > 0) {
          const labels = ["a", "b", "c", "d", "e", "f"];
          const parsedParts: EssaySubPart[] = rawSubParts
            .map((sp, spIdx) => {
              const obj = (sp || {}) as Record<string, unknown>;
              const promptText = String(
                obj.prompt || obj.content || obj.text || ""
              ).trim();
              if (!promptText) return null;
              const spPts =
                typeof obj.points === "number" && obj.points > 0
                  ? obj.points
                  : typeof obj.maxScore === "number" && obj.maxScore > 0
                  ? obj.maxScore
                  : 0.5;
              const item: EssaySubPart = {
                id:
                  (typeof obj.id === "string" && obj.id.trim()) ||
                  `sp_${idx}_${spIdx}`,
                label:
                  (typeof obj.label === "string" && obj.label.trim()) ||
                  labels[spIdx] ||
                  String(spIdx + 1),
                prompt: promptText,
                points: spPts,
                rubricGuide:
                  typeof obj.rubricGuide === "string" && obj.rubricGuide.trim()
                    ? obj.rubricGuide.trim()
                    : undefined,
                sampleAnswer:
                  typeof obj.sampleAnswer === "string" && obj.sampleAnswer.trim()
                    ? obj.sampleAnswer.trim()
                    : undefined,
              };
              return item;
            })
            .filter((x): x is EssaySubPart => x !== null);

          if (parsedParts.length > 0) {
            base.subParts = parsedParts;
            const subSum = Number(
              parsedParts.reduce((s, p) => s + p.points, 0).toFixed(2)
            );
            if (!base.points || base.points <= 0) {
              base.points = subSum;
            }
          }
        }
      }

      questions.push(base);
    });
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const hasPerQuestionPoints = questions.some((q) => q.points !== undefined);
  const scoringMode: ScoringMode =
    data.scoringMode === "custom" || data.scoringMode === "equal"
      ? data.scoringMode
      : hasPerQuestionPoints
      ? "custom"
      : defaults.scoringMode;

  const customSum = questions.reduce((sum, q) => sum + (q.points || 1), 0);
  const maxScore =
    typeof data.maxScore === "number" && data.maxScore > 0
      ? data.maxScore
      : scoringMode === "custom"
      ? customSum
      : defaults.maxScore;

  const passScore =
    typeof data.passScore === "number"
      ? data.passScore
      : typeof data.passPercentage === "number"
      ? data.passPercentage
      : 50;

  return {
    valid: true,
    errors: [],
    parsedExam: {
      title,
      description:
        typeof data.description === "string" ? data.description.trim() : "",
      thumbnailUrl:
        (typeof data.thumbnailUrl === "string" && data.thumbnailUrl.trim()) ||
        (typeof data.coverImage === "string" && data.coverImage.trim()) ||
        "",
      category: resolveSubjectName(
        (typeof data.category === "string" && data.category) ||
          (typeof data.subject === "string" && data.subject) ||
          (typeof data.subjectId === "string" && data.subjectId) ||
          undefined,
        defaults.category
      ),
      examPeriod:
        typeof data.examPeriod === "string" && data.examPeriod.trim()
          ? data.examPeriod.trim()
          : defaults.examPeriod,
      durationMinutes:
        typeof data.durationMinutes === "number" && data.durationMinutes > 0
          ? data.durationMinutes
          : 45,
      maxScore,
      scoringMode,
      passScore: Math.min(100, Math.max(0, passScore)),
      questions,
    },
  };
}

export function parseRawTextExam(
  rawText: string,
  defaults: {
    category: string;
    examPeriod: string;
    maxScore: number;
    scoringMode: ScoringMode;
    durationMinutes: number;
  }
): ParseResult {
  const text = rawText.trim();
  if (!text) {
    return { valid: false, errors: ["Vui lòng dán nội dung đề thi văn bản."] };
  }

  const lines = text.split(/\r?\n/);
  let title = "Đề thi nhập nhanh";
  const firstNonEmpty = lines.find((l) => l.trim().length > 0)?.trim() || "";
  if (firstNonEmpty && !/^Câu\s+\d+/i.test(firstNonEmpty)) {
    title = firstNonEmpty;
  }

  const blocks = text
    .split(/(?=^Câu\s+\d+\s*[:.])/im)
    .filter((b) => /^Câu\s+\d+\s*[:.]/i.test(b.trim()));

  if (blocks.length === 0) {
    return {
      valid: false,
      errors: [
        'Không tìm thấy câu hỏi nào. Hãy đảm bảo mỗi câu bắt đầu bằng "Câu 1:", "Câu 2:"...',
      ],
    };
  }

  const questions: ExamQuestion[] = [];
  const errors: string[] = [];

  blocks.forEach((block, idx) => {
    const blockLines = block
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const qTextLines: string[] = [];
    const options: string[] = [];
    const statements: TrueFalseStatement[] = [];
    let rawAnswer = "";
    let explanation = "";

    for (const line of blockLines) {
      const optMatch = line.match(/^([A-F])\s*[.)]\s*(.+)$/);
      const tfMatch = line.match(/^([a-f])\s*[.)]\s*(.+)$/);
      const ansMatch = line.match(/^(?:Đáp án|Answer|ĐA)\s*[:\-]\s*(.+)$/i);
      const expMatch = line.match(/^(?:Lời giải|Giải thích|Hướng dẫn)\s*[:\-]\s*(.+)$/i);

      if (ansMatch) {
        rawAnswer = ansMatch[1].trim();
      } else if (expMatch) {
        explanation = expMatch[1].trim();
      } else if (optMatch) {
        options.push(optMatch[2].trim());
      } else if (tfMatch) {
        const body = tfMatch[2].trim();
        const isCorrect = /\(\s*(?:Đúng|True|Đ)\s*\)\s*$/i.test(body);
        const cleanStmt = body
          .replace(/\(\s*(?:Đúng|Sai|True|False|Đ|S)\s*\)\s*$/i, "")
          .trim();
        statements.push({
          id: `st_${idx}_${statements.length}`,
          label: tfMatch[1].toLowerCase(),
          statement: cleanStmt,
          isCorrect,
        });
      } else if (options.length === 0 && statements.length === 0) {
        qTextLines.push(line.replace(/^Câu\s+\d+\s*[:.]\s*/i, ""));
      } else if (explanation) {
        explanation += "\n" + line;
      }
    }

    const questionText = qTextLines.join("\n").trim();
    if (!questionText) {
      errors.push(`Câu ${idx + 1}: Không đọc được nội dung câu hỏi.`);
      return;
    }

    const perPts =
      defaults.scoringMode === "custom"
        ? Number((defaults.maxScore / blocks.length).toFixed(2))
        : undefined;

    if (statements.length > 0) {
      questions.push({
        id: `q_txt_${Date.now()}_${idx}`,
        type: "true_false",
        text: questionText,
        options: [],
        correctIndex: 0,
        statements,
        explanation: explanation || undefined,
        points: perPts,
      });
    } else if (options.length >= 2) {
      const idxLetter = ["A", "B", "C", "D", "E", "F"].indexOf(
        rawAnswer.charAt(0).toUpperCase()
      );
      questions.push({
        id: `q_txt_${Date.now()}_${idx}`,
        type: "multiple_choice",
        text: questionText,
        options,
        correctIndex: idxLetter >= 0 ? Math.min(idxLetter, options.length - 1) : 0,
        explanation: explanation || undefined,
        points: perPts,
      });
    } else if (rawAnswer) {
      questions.push({
        id: `q_txt_${Date.now()}_${idx}`,
        type: "short_answer",
        text: questionText,
        options: [],
        correctIndex: 0,
        shortAnswerCorrect: rawAnswer,
        shortAnswerAccepted: [rawAnswer],
        explanation: explanation || undefined,
        points: perPts,
      });
    } else {
      questions.push({
        id: `q_txt_${Date.now()}_${idx}`,
        type: "essay",
        text: questionText,
        options: [],
        correctIndex: 0,
        sampleAnswer: explanation || undefined,
        points: perPts,
      });
    }
  });

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    parsedExam: {
      title,
      description: `Đề thi ${defaults.category} — ${defaults.examPeriod} (${questions.length} câu hỏi).`,
      thumbnailUrl: "",
      category: defaults.category,
      examPeriod: defaults.examPeriod,
      durationMinutes: defaults.durationMinutes || 45,
      maxScore: defaults.maxScore || 10,
      scoringMode: defaults.scoringMode,
      passScore: 50,
      questions,
    },
  };
}

/**
 * Generates K6T3EXAM-style subject-tailored AI Prompts across 4 distinct groups,
 * while guaranteeing FULL support for all 4 FPREP Study question formats:
 * 1. multiple_choice (Trắc nghiệm 4 phương án)
 * 2. true_false (Trắc nghiệm Đúng / Sai)
 * 3. short_answer (Trả lời ngắn)
 * 4. essay (Tự luận — nhập văn bản hoặc tải ảnh viết tay, FPREP Study tự chấm)
 */
export function buildExamAiPrompt(params: {
  categoryKey: PromptCategory;
  subject: string;
  examPeriod: string;
  questionCount: number;
  durationMinutes: number;
  maxScore: number;
  scoringMode: ScoringMode;
}): string {
  const { categoryKey, subject, examPeriod, questionCount, durationMinutes, maxScore } =
    params;

  // 1. NGỮ VĂN
  if (categoryKey === "literature") {
    return `Bạn là một Chuyên gia khảo thí và Số hóa đề thi môn Ngữ văn cho hệ thống FPREP STUDY.
Nhiệm vụ của bạn: Đọc toàn bộ tài liệu đề thi Ngữ văn (${examPeriod}) từ file PDF, hình ảnh chụp hoặc văn bản tôi gửi kèm và chuyển đổi 100% chính xác thành MỘT KHỐI MÃ JSON DUY NHẤT.
Hệ thống hỗ trợ ĐẦY ĐỦ 4 DẠNG THỨC CÂU HỎI (phân loại đúng theo đề gốc):
- "multiple_choice": Trắc nghiệm 4 phương án (nếu đề có câu trắc nghiệm đọc hiểu/tiếng Việt).
- "true_false": Trắc nghiệm Đúng / Sai (4 mệnh đề a, b, c, d).
- "short_answer": Trả lời ngắn (xác định thể thơ, phương thức biểu đạt, từ ngữ ngắn...).
- "essay": Tự luận (Đọc hiểu mở, Nghị luận xã hội, Nghị luận văn học — học sinh gõ bài hoặc tải ảnh viết tay, FPREP Study tự động chấm theo "rubricGuide" & "sampleAnswer").

{
  "title": "Đề ${examPeriod} Môn Ngữ Văn",
  "description": "Đề thi Ngữ văn chuẩn cấu trúc Đọc hiểu và Viết (hỗ trợ đủ 4 dạng thức)",
  "category": "Ngữ văn",
  "examPeriod": "${examPeriod}",
  "durationMinutes": ${durationMinutes || 120},
  "maxScore": ${maxScore || 10},
  "scoringMode": "custom",
  "passPercentage": 50,
  "questions": [
    {
      "type": "multiple_choice",
      "exerciseInstruction": "Đọc ngữ liệu sau và thực hiện các yêu cầu bên dưới:",
      "passageTitle": "Tên đoạn trích / tác phẩm",
      "passageAuthor": "Tác giả",
      "passage": "Toàn bộ nội dung ngữ liệu đoạn trích thơ hoặc văn xuôi (giữ nguyên xuống dòng và dấu câu)...",
      "content": "Phương thức biểu đạt chính của đoạn trích trên là gì?",
      "options": ["Tự sự", "Biểu cảm", "Nghị luận", "Thuyết minh"],
      "correctAnswer": 1,
      "maxScore": 0.5,
      "explanation": "Đoạn trích chủ yếu bộc lộ cảm xúc trực tiếp của tác giả..."
    },
    {
      "type": "true_false",
      "passageTitle": "Tên đoạn trích / tác phẩm",
      "passage": "Nội dung đoạn trích...",
      "content": "Xét tính đúng/sai của các nhận định sau về đoạn trích:",
      "statements": [
        { "label": "a", "statement": "Đoạn trích sử dụng thể thơ tự do.", "isCorrect": true },
        { "label": "b", "statement": "Biện pháp tu từ nổi bật là nói quá.", "isCorrect": false },
        { "label": "c", "statement": "Nhân vật trữ tình thể hiện tình yêu quê hương sâu sắc.", "isCorrect": true },
        { "label": "d", "statement": "Đoạn trích được viết theo ngôi kể thứ ba.", "isCorrect": false }
      ],
      "maxScore": 1.0,
      "explanation": "Giải thích chi tiết từng ý a, b, c, d..."
    },
    {
      "type": "short_answer",
      "content": "Chỉ ra 01 biện pháp tu từ chính được sử dụng trong câu thơ đầu.",
      "shortAnswerCorrect": "So sánh",
      "shortAnswerAccepted": ["So sánh", "Biện pháp so sánh"],
      "maxScore": 0.5,
      "explanation": "Tác giả sử dụng từ 'như' để so sánh..."
    },
    {
      "type": "essay",
      "content": "Viết đoạn văn nghị luận (khoảng 200 chữ) trình bày suy nghĩ của anh/chị về vấn đề đặt ra trong đoạn trích.",
      "maxScore": 2.0,
      "rubricGuide": "a. Hình thức đoạn văn (0.25đ)\\nb. Xác định đúng vấn đề (0.25đ)\\nc. Triển khai luận điểm & dẫn chứng (1.0đ)\\nd. Chính tả, diễn đạt (0.25đ)\\ne. Sáng tạo (0.25đ).",
      "sampleAnswer": "Bài viết mẫu tham khảo..."
    },
    {
      "type": "essay",
      "exerciseInstruction": "Đọc đoạn trích sau:",
      "passageTitle": "Tên đoạn trích văn học",
      "passage": "Nội dung đoạn trích...",
      "content": "Viết bài văn nghị luận phân tích giá trị nội dung và nghệ thuật của đoạn trích trên.",
      "maxScore": 4.0,
      "rubricGuide": "a. Cấu trúc bài văn (0.25đ)\\nb. Xác định đúng vấn đề (0.5đ)\\nc. Triển khai phân tích chi tiết (2.5đ)\\nd. Chính tả (0.25đ)\\ne. Sáng tạo (0.5đ).",
      "sampleAnswer": "Bài văn mẫu tham khảo..."
    }
  ]
}

QUY TẮC BẮT BUỘC:
1. Trích xuất đủ toàn bộ câu hỏi, không rút gọn hay bỏ sót, phân loại đúng vào 4 dạng thức ("multiple_choice", "true_false", "short_answer", "essay").
2. Giữ nguyên 100% ngữ liệu đoạn trích trong "passage", ghi rõ "passageTitle" và "passageAuthor".
3. Với câu "essay", luôn điền "rubricGuide" và "sampleAnswer" để FPREP Study chấm tự động.
4. Với các câu có hình vẽ/biểu đồ, giữ nguyên nội dung câu hỏi, KHÔNG mô tả hình vẽ (tôi sẽ tự đưa hình vào).
5. Chỉ trả về DUY NHẤT khối mã JSON hợp lệ trong \`\`\`json ... \`\`\`.`;
  }

  // 2. TIẾNG ANH
  if (categoryKey === "english") {
    return `Bạn là một Trợ lý số hóa đề thi Tiếng Anh chuyên nghiệp theo chuẩn mới của Bộ GD&ĐT cho hệ thống FPREP STUDY.
Nhiệm vụ: Chuyển đổi toàn bộ đề thi Tiếng Anh (${examPeriod}) thành MỘT KHỐI MÃ JSON DUY NHẤT.
Hệ thống hỗ trợ ĐẦY ĐỦ 4 DẠNG THỨC CÂU HỎI (phân loại đúng theo đề gốc):
- "multiple_choice": Trắc nghiệm 4 phương án — hỗ trợ đầy đủ 4 dạng bài mới của Bộ GD&ĐT: (1) Đọc điền thông báo/quảng cáo ("passageTitle", "passage"), (2) Sắp xếp câu a-e ("orderedSentences"), (3) Đọc điền Cloze, (4) Đọc hiểu Reading.
- "true_false": Trắc nghiệm Đúng / Sai (True / False statements a, b, c, d theo bài đọc).
- "short_answer": Trả lời ngắn (điền từ đúng dạng Word Form / chia động từ / viết lại câu ngắn).
- "essay": Tự luận (viết lại câu hoàn chỉnh / viết đoạn văn / bài luận tiếng Anh — học sinh nhập văn bản hoặc tải ảnh viết tay, FPREP Study tự động chấm).

{
  "title": "Đề ${examPeriod} Môn Tiếng Anh",
  "description": "Đề thi Tiếng Anh chuẩn mới (hỗ trợ đủ 4 dạng thức: Trắc nghiệm, Đúng/Sai, Trả lời ngắn, Tự luận)",
  "category": "Tiếng Anh",
  "examPeriod": "${examPeriod}",
  "durationMinutes": ${durationMinutes || 50},
  "maxScore": ${maxScore || 10},
  "scoringMode": "custom",
  "passPercentage": 50,
  "questions": [
    {
      "type": "multiple_choice",
      "exerciseInstruction": "Read the following advertisement and mark the letter A, B, C, or D to indicate the correct option.",
      "passageTitle": "ANNOUNCEMENT / ADVERTISEMENT TITLE",
      "passage": "Full announcement text with blanks (1), (2), (3)...",
      "content": "Question 1:",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": 0,
      "maxScore": 0.25,
      "explanation": "Giải thích ngữ pháp / từ vựng chi tiết bằng tiếng Việt..."
    },
    {
      "type": "multiple_choice",
      "exerciseInstruction": "Mark the letter A, B, C, or D to indicate the best arrangement of utterances or sentences.",
      "orderedSentences": [
        { "label": "a", "text": "Sentence a..." },
        { "label": "b", "text": "Sentence b..." },
        { "label": "c", "text": "Sentence c..." },
        { "label": "d", "text": "Sentence d..." },
        { "label": "e", "text": "Sentence e..." }
      ],
      "content": "Choose the correct order:",
      "options": ["b - a - d - c - e", "a - b - c - d - e", "c - a - b - d - e", "e - d - c - b - a"],
      "correctAnswer": 0,
      "maxScore": 0.25,
      "explanation": "Giải thích mạch liên kết logic giữa các câu..."
    },
    {
      "type": "true_false",
      "exerciseInstruction": "Read the passage and decide whether the following statements are True or False.",
      "passageTitle": "READING PASSAGE TITLE",
      "passage": "Full reading passage...",
      "content": "Decide True/False for each statement:",
      "statements": [
        { "label": "a", "statement": "Statement a...", "isCorrect": true },
        { "label": "b", "statement": "Statement b...", "isCorrect": false },
        { "label": "c", "statement": "Statement c...", "isCorrect": true },
        { "label": "d", "statement": "Statement d...", "isCorrect": false }
      ],
      "maxScore": 1.0,
      "explanation": "Giải thích dẫn chứng trong bài đọc cho từng ý a, b, c, d..."
    },
    {
      "type": "short_answer",
      "exerciseInstruction": "Supply the correct form of the word in brackets.",
      "content": "Solar energy is an ________ (ENVIRONMENT) friendly source of power.",
      "shortAnswerCorrect": "environmentally",
      "shortAnswerAccepted": ["environmentally", "Environmentally"],
      "maxScore": 0.5,
      "explanation": "Cần trạng từ bổ nghĩa cho tính từ 'friendly' -> environmentally."
    },
    {
      "type": "essay",
      "content": "Write a paragraph (120–150 words) about the benefits of learning online.",
      "maxScore": 2.0,
      "rubricGuide": "- Task achievement & clear topic sentence (0.5đ)\\n- Coherence, cohesion & supporting ideas (0.75đ)\\n- Vocabulary & grammar accuracy (0.75đ).",
      "sampleAnswer": "Sample paragraph about the benefits of online learning..."
    }
  ]
}

QUY TẮC BẮT BUỘC:
1. Trích xuất đủ toàn bộ câu hỏi, không rút gọn hay bỏ sót, phân loại đúng vào 4 dạng thức ("multiple_choice", "true_false", "short_answer", "essay").
2. Đưa bài đọc / thông báo vào trường "passage", không gộp lộn vào "content".
3. "correctAnswer" là chỉ số (0=A, 1=B, 2=C, 3=D). Không thêm "A.", "B." ở đầu mỗi option.
4. Với câu "essay", luôn điền "rubricGuide" và "sampleAnswer" để FPREP Study chấm tự động.
5. Chỉ trả về DUY NHẤT khối mã JSON hợp lệ trong \`\`\`json ... \`\`\`.
---
Lưu ý:
- Với các câu có hình giữ nguyên nội dung câu hỏi, tôi sẽ tự đưa hình vào, không mô tả hình.
- Điểm phần 1 và phần 2 mỗi câu 0.25đ, phần 3 mỗi câu 1đ (hoặc theo điểm ghi trên đề gốc).`;
  }

  // 3. KHOA HỌC XÃ HỘI (Lịch sử, Địa lý, GDCD / KTPL)
  if (categoryKey === "social_sciences") {
    return `Bạn là một Trợ lý số hóa đề thi các môn Khoa học Xã hội (${subject}) chuẩn cấu trúc Bộ GD&ĐT 2025/2026 cho hệ thống FPREP STUDY.
Nhiệm vụ: Chuyển đổi toàn bộ đề thi môn ${subject} (${examPeriod}) thành MỘT KHỐI MÃ JSON DUY NHẤT.
Hệ thống hỗ trợ ĐẦY ĐỦ 4 DẠNG THỨC CÂU HỎI (phân loại đúng theo đề gốc):
- "multiple_choice": Trắc nghiệm 4 phương án lựa chọn.
- "true_false": Trắc nghiệm Đúng / Sai theo đoạn tư liệu / bảng số liệu (có "passage" + 4 ý a, b, c, d).
- "short_answer": Trả lời ngắn (tính mật độ dân số, GDP, tỉ trọng, năm lịch sử, sự kiện ngắn...).
- "essay": Tự luận (phân tích sự kiện lịch sử, nhận xét biểu đồ/bảng số liệu, xử lý tình huống GDCD/KTPL — học sinh nhập văn bản hoặc tải ảnh viết tay, FPREP Study tự chấm).

{
  "title": "Đề ${examPeriod} Môn ${subject}",
  "description": "Đề thi môn ${subject} chuẩn cấu trúc mới (đủ 4 dạng thức: Trắc nghiệm, Đúng/Sai tư liệu, Trả lời ngắn, Tự luận)",
  "category": "${subject}",
  "examPeriod": "${examPeriod}",
  "durationMinutes": ${durationMinutes || 50},
  "maxScore": ${maxScore || 10},
  "scoringMode": "custom",
  "passPercentage": 50,
  "questions": [
    {
      "type": "multiple_choice",
      "content": "Nội dung câu hỏi trắc nghiệm môn ${subject}...",
      "options": ["Phương án A", "Phương án B", "Phương án C", "Phương án D"],
      "correctAnswer": 0,
      "maxScore": 0.25,
      "explanation": "Giải thích ngắn gọn, chính xác kiến thức SGK..."
    },
    {
      "type": "true_false",
      "exerciseInstruction": "Đọc đoạn tư liệu sau đây và xét tính đúng/sai của các nhận định:",
      "passageTitle": "Tên đoạn tư liệu / bảng số liệu",
      "passage": "Nội dung đoạn tư liệu lịch sử / địa lý / pháp luật...",
      "content": "Xét tính đúng/sai của các nhận định sau:",
      "statements": [
        { "label": "a", "statement": "Nhận định a...", "isCorrect": true },
        { "label": "b", "statement": "Nhận định b...", "isCorrect": false },
        { "label": "c", "statement": "Nhận định c...", "isCorrect": true },
        { "label": "d", "statement": "Nhận định d...", "isCorrect": false }
      ],
      "maxScore": 1.0,
      "explanation": "Giải thích chi tiết từng ý a, b, c, d..."
    },
    {
      "type": "short_answer",
      "content": "Cho diện tích một vùng là $15\\,000\\text{ km}^2$ và dân số là $4\\,500\\,000$ người. Tính mật độ dân số (người/$\\text{km}^2$).",
      "shortAnswerCorrect": "300",
      "shortAnswerAccepted": ["300", "300 người/km2"],
      "maxScore": 0.5,
      "explanation": "Mật độ dân số = Dân số / Diện tích = $4\\,500\\,000 / 15\\,000 = 300$ người/$\\text{km}^2$."
    },
    {
      "type": "essay",
      "content": "Phân tích nguyên nhân thắng lợi và ý nghĩa lịch sử của sự kiện...",
      "maxScore": 2.0,
      "rubricGuide": "- Nêu đúng nguyên nhân chủ quan và khách quan (1.0đ)\\n- Phân tích đầy đủ ý nghĩa trong nước và quốc tế (1.0đ).",
      "sampleAnswer": "Bài giải mẫu chi tiết..."
    }
  ]
}

QUY TẮC BẮT BUỘC:
1. Trích xuất đủ toàn bộ câu hỏi, không rút gọn hay bỏ sót, phân loại đúng vào 4 dạng thức ("multiple_choice", "true_false", "short_answer", "essay").
2. Giữ nguyên văn đoạn tư liệu / bảng số liệu trong "passage".
3. "correctAnswer" là chỉ số (0=A, 1=B, 2=C, 3=D). Không thêm "A.", "B." ở đầu mỗi option.
4. Với câu "essay", luôn điền "rubricGuide" và "sampleAnswer" để FPREP Study chấm tự động.
5. Chỉ trả về DUY NHẤT khối mã JSON hợp lệ trong \`\`\`json ... \`\`\`.
---
Lưu ý:
- Với các câu có hình/biểu đồ giữ nguyên nội dung câu hỏi, tôi sẽ tự đưa hình vào, không mô tả hình.
- Điểm phần 1 và phần 2 mỗi câu 0.25đ, phần 3 mỗi câu 1đ.`;
  }

  // 4. TOÁN & KHOA HỌC TỰ NHIÊN (Toán, Vật lý, Hóa học, Sinh học, Tin học)
  return `Bạn là một Trợ lý số hóa đề thi chuyên nghiệp cho các môn Toán & Khoa học Tự nhiên (${subject}) chuẩn Bộ GD&ĐT 2025/2026 trên hệ thống FPREP STUDY.
Nhiệm vụ của bạn: Đọc kỹ tài liệu đề thi môn ${subject} (${examPeriod}) và chuyển đổi 100% chính xác thành MỘT KHỐI MÃ JSON DUY NHẤT.
Hệ thống hỗ trợ ĐẦY ĐỦ 4 DẠNG THỨC CÂU HỎI (phân loại đúng theo đề gốc):
1. "multiple_choice": Trắc nghiệm 4 phương án lựa chọn.
2. "true_false": Trắc nghiệm Đúng / Sai (4 mệnh đề a, b, c, d).
3. "short_answer": Trả lời ngắn (điền kết quả số/phân số/biểu thức ngắn).
4. "essay": Tự luận (giải toán/chứng minh/lập luận — học sinh nhập văn bản hoặc tải ảnh bài viết tay, FPREP Study tự động chấm theo "rubricGuide" & "sampleAnswer").

{
  "title": "Đề ${examPeriod} Môn ${subject}",
  "description": "Đề thi môn ${subject} chuẩn đủ 4 dạng thức: Trắc nghiệm 4 phương án, Đúng/Sai, Trả lời ngắn và Tự luận",
  "category": "${subject}",
  "examPeriod": "${examPeriod}",
  "durationMinutes": ${durationMinutes || 90},
  "maxScore": ${maxScore || 10},
  "scoringMode": "custom",
  "passPercentage": 50,
  "questions": [
    {
      "type": "multiple_choice",
      "content": "Nội dung câu hỏi (mọi công thức toán/lý/hóa đặt trong dấu $...$ của KaTeX, ví dụ: $\\\\int_0^2 x\\\\,dx$ hoặc $y = x^2$)",
      "options": ["Phương án A", "Phương án B", "Phương án C", "Phương án D"],
      "correctAnswer": 0,
      "maxScore": 0.25,
      "explanation": "Lời giải chi tiết có công thức KaTeX..."
    },
    {
      "type": "true_false",
      "content": "Câu hỏi Đúng / Sai... Xét tính đúng/sai của các mệnh đề sau:",
      "statements": [
        { "label": "a", "statement": "Nội dung mệnh đề a", "isCorrect": true },
        { "label": "b", "statement": "Nội dung mệnh đề b", "isCorrect": false },
        { "label": "c", "statement": "Nội dung mệnh đề c", "isCorrect": true },
        { "label": "d", "statement": "Nội dung mệnh đề d", "isCorrect": false }
      ],
      "maxScore": 1.0,
      "explanation": "Giải thích chi tiết tính đúng/sai từng ý a, b, c, d..."
    },
    {
      "type": "short_answer",
      "content": "Câu hỏi trả lời ngắn / điền kết quả số...",
      "shortAnswerCorrect": "12.5",
      "shortAnswerAccepted": ["12.5", "12,5", "25/2"],
      "maxScore": 0.5,
      "explanation": "Lời giải chi tiết các bước tính..."
    },
    {
      "type": "essay",
      "content": "Câu hỏi tự luận (nếu có nhiều ý nhỏ a, b, c... thì tách vào mảng subParts để set điểm riêng từng ý):",
      "maxScore": 1.0,
      "subParts": [
        {
          "label": "a",
          "prompt": "Nội dung ý a)...",
          "points": 0.5,
          "rubricGuide": "Barem chấm ý a (0.5đ)...",
          "sampleAnswer": "Đáp án mẫu ý a..."
        },
        {
          "label": "b",
          "prompt": "Nội dung ý b)...",
          "points": 0.5,
          "rubricGuide": "Barem chấm ý b (0.5đ)...",
          "sampleAnswer": "Đáp án mẫu ý b..."
        }
      ],
      "rubricGuide": "- Ý a (0.5đ)\\n- Ý b (0.5đ).",
      "sampleAnswer": "Lời giải mẫu chi tiết từng bước có công thức KaTeX..."
    }
  ]
}

QUY TẮC BẮT BUỘC:
1. Trích xuất đủ toàn bộ câu hỏi, không rút gọn hay bỏ sót, phân loại đúng vào 4 dạng thức ("multiple_choice", "true_false", "short_answer", "essay").
2. Mọi công thức Toán/Lý/Hóa/Sinh PHẢI đặt trong dấu $...$ của KaTeX (nhớ escape dấu gạch chéo ngược thành \\\\ trong chuỗi JSON, ví dụ: "$\\\\frac{1}{2}$", "$\\\\sqrt{x+1}$").
3. "correctAnswer" là chỉ số (0=A, 1=B, 2=C, 3=D). Không thêm "A.", "B." ở đầu mỗi option.
4. Với câu "essay", luôn điền "rubricGuide" và "sampleAnswer" để FPREP Study chấm tự động. Nếu câu tự luận có các ý nhỏ a), b), c)... thì tách vào mảng "subParts" kèm điểm riêng "points" cho từng ý.
5. Chỉ trả về DUY NHẤT khối mã JSON hợp lệ trong \`\`\`json ... \`\`\`.
---
Lưu ý:
- Với các câu có hình giữ nguyên nội dung câu hỏi, tôi sẽ tự đưa hình vào, không mô tả.
- Điểm phần 1 và 2 mỗi câu 0.25, phần 3 mỗi câu 1đ.`;
}
