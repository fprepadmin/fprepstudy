import { NextRequest, NextResponse } from "next/server";
import type {
  EssayGradeResult,
  EssayRubricItem,
  EssaySubPart,
  EssaySubPartGrade,
} from "@/types";

interface GradeRequestBody {
  questionText: string;
  subject?: string;
  passageTitle?: string;
  passage?: string;
  rubricGuide?: string;
  sampleAnswer?: string;
  maxPoints: number;
  studentText?: string;
  imageUrl?: string;
  subParts?: EssaySubPart[];
  subAnswers?: Record<string, { text?: string; imageUrl?: string }>;
}

// Round-robin pointer across configured Groq API keys
let groqKeyCursor = 0;

function getGroqKeys(): string[] {
  const raw =
    process.env.GROQ_API_KEYS ||
    process.env.GROQ_API_KEY ||
    "";
  return raw
    .split(/[\n,]+/)
    .map((k) => k.trim())
    .filter(Boolean);
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("Invalid JSON from AI grader");
  }
}

function normalizeVietnamese(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractKeywords(source: string): string[] {
  const stopWords = new Set([
    "cua", "va", "la", "trong", "cho", "cac", "nhung", "mot", "duoc", "voi",
    "nay", "khi", "den", "tu", "theo", "tren", "duoi", "ve", "nhu", "hay",
    "sau", "de", "co", "khong", "da", "se", "dang", "rat", "nhieu", "it",
    "hoc", "sinh", "bai", "lam", "cau", "diem", "dung", "sai",
  ]);
  const words = normalizeVietnamese(source).split(" ");
  const unique = new Set<string>();
  for (const w of words) {
    if (w.length >= 3 && !stopWords.has(w)) {
      unique.add(w);
    }
  }
  return Array.from(unique);
}

/**
 * Fallback deterministic rubric grader if all external AI keys fail.
 */
function gradeSingleByRubric(params: {
  rubricGuide?: string;
  sampleAnswer?: string;
  maxPoints: number;
  studentText?: string;
  imageUrl?: string;
}): EssayGradeResult {
  const maxPoints = Math.max(0.1, Number(params.maxPoints) || 1);
  const studentText = (params.studentText || "").trim();
  const hasImage = Boolean(params.imageUrl && params.imageUrl.trim());

  if (!studentText && !hasImage) {
    return {
      score: 0,
      maxPoints,
      feedback: "Bạn chưa nhập nội dung bài làm hoặc tải ảnh bài viết tay.",
      strengths: [],
      improvements: [
        "Hãy trình bày câu trả lời hoặc tải ảnh bài làm trước khi nộp.",
      ],
      gradedBy: "Chấm theo barem",
    };
  }

  if (!studentText && hasImage) {
    const score = Number((maxPoints * 0.75).toFixed(2));
    return {
      score,
      maxPoints,
      feedback:
        "Đã tiếp nhận ảnh bài làm viết tay của bạn. Điểm tạm tính dựa trên việc hoàn thành bài nộp — hãy đối chiếu thêm với đáp án mẫu và barem chấm bên dưới.",
      strengths: ["Đã hoàn thành bài làm viết tay và nộp ảnh rõ ràng."],
      improvements: [
        "Đối chiếu từng bước lập luận trong ảnh với hướng dẫn chấm (barem) để đảm bảo đủ ý.",
      ],
      gradedBy: "Chấm theo barem",
    };
  }

  const wordCount = studentText.split(/\s+/).filter(Boolean).length;
  const referenceSource = `${params.sampleAnswer || ""} ${params.rubricGuide || ""}`.trim();
  const refKeywords = extractKeywords(referenceSource);
  const normalizedStudent = normalizeVietnamese(studentText);

  let keywordRatio = 0.65;
  if (refKeywords.length > 0) {
    const matched = refKeywords.filter((kw) => normalizedStudent.includes(kw));
    keywordRatio = Math.min(
      1,
      matched.length / Math.max(2, Math.min(12, refKeywords.length * 0.6))
    );
  }

  const lengthFactor =
    wordCount >= 30 ? 1 : wordCount >= 12 ? 0.85 : wordCount >= 5 ? 0.65 : 0.45;

  const combinedRatio = Math.min(
    1,
    Math.max(0.2, keywordRatio * 0.7 + lengthFactor * 0.3 + (hasImage ? 0.1 : 0))
  );

  const step = maxPoints >= 0.5 ? 4 : 20;
  const rawScore = combinedRatio * maxPoints;
  const score = Number(
    Math.min(maxPoints, Math.round(rawScore * step) / step).toFixed(2)
  );

  const strengths: string[] = [];
  const improvements: string[] = [];

  if (keywordRatio >= 0.7) {
    strengths.push("Nắm chắc ý chính và bám sát các từ khóa trọng tâm của barem.");
  } else if (keywordRatio >= 0.4) {
    strengths.push("Đã đề cập được một phần kiến thức trọng tâm.");
    improvements.push("Bổ sung thêm lập luận / dẫn chứng chi tiết theo hướng dẫn chấm.");
  } else {
    improvements.push("Nội dung còn thiếu ý chính so với đáp án mẫu.");
  }

  if (wordCount >= 15) {
    strengths.push(`Trình bày rõ ràng (${wordCount} từ).`);
  } else {
    improvements.push("Nên diễn giải đầy đủ hơn để đảm bảo không bị mất điểm trình bày.");
  }

  const pct = Math.round((score / maxPoints) * 100);
  const feedback =
    pct >= 80
      ? "Rất tốt! Bài làm bám sát yêu cầu trọng tâm của đề."
      : pct >= 50
      ? "Đạt mức khá. Có thể bổ sung thêm lập luận để đạt điểm tối đa."
      : "Bài làm còn sơ sài hoặc chưa bám sát trọng tâm. Hãy đối chiếu đáp án mẫu bên dưới.";

  return {
    score,
    maxPoints,
    feedback,
    strengths,
    improvements,
    gradedBy: "Chấm theo barem",
  };
}

function gradeByRubric(body: GradeRequestBody): EssayGradeResult {
  const subParts = body.subParts || [];
  if (subParts.length === 0) {
    return gradeSingleByRubric({
      rubricGuide: body.rubricGuide,
      sampleAnswer: body.sampleAnswer,
      maxPoints: body.maxPoints,
      studentText: body.studentText,
      imageUrl: body.imageUrl,
    });
  }

  const subPartGrades: Record<string, EssaySubPartGrade> = {};
  let totalScore = 0;
  let totalMax = 0;
  const allStrengths = new Set<string>();
  const allImprovements = new Set<string>();

  for (const sp of subParts) {
    const subAns = body.subAnswers?.[sp.id];
    const spText = subAns?.text?.trim() || "";
    const spImg = subAns?.imageUrl?.trim() || (!spText ? body.imageUrl?.trim() : "");
    const spFallbackText = !spText && !spImg ? body.studentText?.trim() : spText;

    const res = gradeSingleByRubric({
      rubricGuide: sp.rubricGuide || body.rubricGuide,
      sampleAnswer: sp.sampleAnswer || body.sampleAnswer,
      maxPoints: sp.points,
      studentText: spFallbackText,
      imageUrl: spImg,
    });

    subPartGrades[sp.id] = {
      label: sp.label,
      score: res.score,
      maxPoints: sp.points,
      feedback: res.feedback,
    };
    totalScore += res.score;
    totalMax += sp.points;
    res.strengths.forEach((s) => allStrengths.add(`Ý ${sp.label}): ${s}`));
    res.improvements.forEach((im) => allImprovements.add(`Ý ${sp.label}): ${im}`));
  }

  const finalMax = totalMax > 0 ? Number(totalMax.toFixed(2)) : body.maxPoints;
  const finalScore = Number(Math.min(finalMax, totalScore).toFixed(2));
  const pct = finalMax > 0 ? Math.round((finalScore / finalMax) * 100) : 0;

  return {
    score: finalScore,
    maxPoints: finalMax,
    feedback:
      pct >= 80
        ? `Hoàn thành xuất sắc các ý tự luận (${finalScore}/${finalMax} điểm).`
        : pct >= 50
        ? `Hoàn thành mức khá (${finalScore}/${finalMax} điểm). Xem nhận xét chi tiết từng ý bên dưới.`
        : `Cần bổ sung thêm ý giải (${finalScore}/${finalMax} điểm). Hãy xem kỹ barem từng ý bên dưới.`,
    strengths: Array.from(allStrengths).slice(0, 4),
    improvements: Array.from(allImprovements).slice(0, 4),
    gradedBy: "Chấm theo barem",
    subPartGrades,
  };
}

/**
 * Call Groq AI (OpenAI-compatible Chat Completions) using openai/gpt-oss-120b
 * with automatic 4-key round-robin & failover.
 */
async function gradeWithGroq(
  body: GradeRequestBody,
  maxPoints: number,
  subParts: EssaySubPart[]
): Promise<EssayGradeResult | null> {
  const keys = getGroqKeys();
  if (keys.length === 0) return null;

  const model = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
  const isLiterature = (body.subject || "").toLowerCase().includes("văn");

  const passageBlock = body.passage?.trim()
    ? `\n- Ngữ liệu / Đoạn trích${body.passageTitle ? ` (${body.passageTitle})` : ""}:\n"""\n${body.passage.trim()}\n"""`
    : "";

  const subPartsBlock =
    subParts.length > 0
      ? `\nCác ý nhỏ cần chấm điểm RIÊNG:\n${subParts
          .map((sp) => {
            const ans = body.subAnswers?.[sp.id];
            return `- Ý ${sp.label}) [id="${sp.id}", tối đa ${sp.points}đ]: ${sp.prompt}
  + Barem ý ${sp.label}: ${sp.rubricGuide || "Theo chuẩn"}
  + Đáp án mẫu ý ${sp.label}: ${sp.sampleAnswer || "Không có"}
  + Bài làm học sinh cho ý ${sp.label}: ${ans?.text || "(Xem bài chung / ảnh đính kèm)"}`;
          })
          .join("\n")}`
      : "";

  const systemPrompt = isLiterature
    ? `Bạn là FPREP STUDY AI — Giáo viên Ngữ văn giàu kinh nghiệm, chuyên chấm thi THPT Quốc Gia & kiểm tra định kỳ theo chương trình GDPT 2018.
NHIỆM VỤ:
- Đọc thật kỹ đề bài, ngữ liệu đọc hiểu (nếu có), hướng dẫn chấm (barem điểm) và toàn bộ bài viết của học sinh.
- Chấm bài CÔNG TÂM, SÂU SẮC, CHI TIẾT, BÁM SÁT 100% BAREM ĐIỂM (hình thức, xác định đúng vấn đề, hệ thống luận điểm & dẫn chứng từ văn bản, cảm thụ văn học, chính tả - diễn đạt, sáng tạo).
- Nếu học sinh viết lạc đề, trả lời sai bản chất, hoặc quá sơ sài, chấm điểm thấp tương xứng (0 hoặc 0.25) và chỉ rõ vì sao sai/thiếu.
- Nếu học sinh viết tốt, chỉ ra cụ thể câu/ý nào hay, dẫn chứng nào thuyết phục, và gợi ý cách nâng cấp bài viết để đạt điểm tối đa.
- Tuyệt đối KHÔNG nhắc đến tên mô hình hay nhà cung cấp bên ngoài.
- Luôn trả về DUY NHẤT 1 đối tượng JSON hợp lệ, không kèm văn bản giải thích ngoài JSON.`
    : `Bạn là FPREP STUDY AI — giáo viên chấm bài tự luận chuyên nghiệp.
Chấm bài chặt chẽ, bám sát 100% barem điểm và đáp án mẫu. Nếu bài làm sai hoặc quá sơ sài, cho điểm thấp tương xứng và giải thích rõ chỗ thiếu.
Tuyệt đối KHÔNG nhắc đến tên mô hình hay nhà cung cấp bên ngoài.
Luôn trả về DUY NHẤT 1 đối tượng JSON hợp lệ, không kèm văn bản ngoài JSON.`;

  const userPrompt = `Hãy chấm bài làm tự luận của học sinh theo đúng barem điểm dưới đây và trả về DUY NHẤT JSON đúng cấu trúc:
{
  "score": <số điểm tổng từ 0 đến ${maxPoints}, làm tròn bước 0.25>,
  "feedback": "<nhận xét tổng quan chi tiết, sâu sắc bằng tiếng Việt>",
  "strengths": ["<ưu điểm 1>", "<ưu điểm 2>"],
  "improvements": ["<gợi ý cải thiện cụ thể 1>", "<gợi ý cải thiện 2>"],
  "rubricBreakdown": [
    {"criterion": "<tên tiêu chí trong barem>", "earned": <điểm đạt>, "max": <điểm tối đa tiêu chí>, "comment": "<nhận xét ngắn gọn cho tiêu chí này>"}
  ]${
    subParts.length > 0
      ? `,
  "subPartGrades": {
    "<id>": {"label": "a", "score": <điểm đạt>, "maxPoints": <điểm tối đa>, "feedback": "<nhận xét ý này>"}
  }`
      : ""
  }
}

THÔNG TIN ĐỀ BÀI & BAREM:
- Môn học: ${body.subject || "Tự luận"}
- Đề bài / Câu hỏi: ${body.questionText}${passageBlock}
- Tổng thang điểm tối đa: ${maxPoints} điểm
- Hướng dẫn chấm / Barem điểm: ${
    body.rubricGuide ||
    (isLiterature
      ? "Chấm theo chuẩn Ngữ văn GDPT 2018: Đảm bảo hình thức, Xác định đúng vấn đề, Triển khai luận điểm & dẫn chứng thuyết phục, Diễn đạt chính tả, Sáng tạo."
      : "Chấm theo độ chính xác, đầy đủ ý và cách trình bày.")
  }
- Đáp án mẫu: ${body.sampleAnswer || "Không có"}

BÀI LÀM CỦA HỌC SINH:
- Văn bản bài làm: ${
    body.studentText?.trim() || "(Học sinh không nhập văn bản ở khung chung)"
  }
${body.imageUrl ? `- Đã đính kèm ảnh bài viết tay: ${body.imageUrl}` : ""}${subPartsBlock}

QUY TẮC:
1. Tổng điểm "score" phải nằm trong [0, ${maxPoints}] và khớp với tổng các mục trong "rubricBreakdown"${
    subParts.length > 0 ? ' (và tổng "subPartGrades")' : ""
  }.
2. Nếu học sinh bỏ trống hoàn toàn (không chữ, không ảnh), chấm 0 điểm.
3. Chỉ trả về DUY NHẤT JSON hợp lệ.`;

  // Try keys starting from rotating cursor
  const startIdx = groqKeyCursor % keys.length;
  groqKeyCursor = (groqKeyCursor + 1) % keys.length;

  for (let attempt = 0; attempt < keys.length; attempt++) {
    const apiKey = keys[(startIdx + attempt) % keys.length];
    try {
      const res = await fetch(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            temperature: 0.2,
            max_completion_tokens: 4096,
            reasoning_effort: "low",
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
          }),
        }
      );

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        console.warn(
          `Groq key #${((startIdx + attempt) % keys.length) + 1} failed (${res.status}):`,
          errText.slice(0, 200)
        );
        continue;
      }

      const data = await res.json();
      const rawContent = data?.choices?.[0]?.message?.content || "";
      if (!rawContent) continue;

      const parsed = extractJsonObject(rawContent);

      let subPartGrades: Record<string, EssaySubPartGrade> | undefined;
      let computedScore = Number(parsed.score) || 0;

      if (
        subParts.length > 0 &&
        parsed.subPartGrades &&
        typeof parsed.subPartGrades === "object"
      ) {
        const rawMap = parsed.subPartGrades as Record<
          string,
          Record<string, unknown>
        >;
        subPartGrades = {};
        let sum = 0;
        for (const sp of subParts) {
          const g = rawMap[sp.id] || rawMap[sp.label] || {};
          const s = Number(
            Math.min(sp.points, Math.max(0, Number(g.score) || 0)).toFixed(2)
          );
          subPartGrades[sp.id] = {
            label: sp.label,
            score: s,
            maxPoints: sp.points,
            feedback: String(g.feedback || "Đã chấm theo barem."),
          };
          sum += s;
        }
        computedScore = sum;
      }

      const rubricBreakdown: EssayRubricItem[] | undefined = Array.isArray(
        parsed.rubricBreakdown
      )
        ? (parsed.rubricBreakdown as Record<string, unknown>[])
            .map((item) => ({
              criterion: String(item.criterion || "").trim(),
              earned: Number(Math.max(0, Number(item.earned) || 0).toFixed(2)),
              max: Number(Math.max(0, Number(item.max) || 0).toFixed(2)),
              comment: String(item.comment || "").trim(),
            }))
            .filter((x) => x.criterion.length > 0)
        : undefined;

      const finalScore = Number(
        Math.min(maxPoints, Math.max(0, computedScore)).toFixed(2)
      );

      return {
        score: finalScore,
        maxPoints,
        feedback: String(
          parsed.feedback || "Đã hoàn tất chấm bài theo barem điểm."
        ),
        strengths: Array.isArray(parsed.strengths)
          ? parsed.strengths.map(String).filter(Boolean)
          : [],
        improvements: Array.isArray(parsed.improvements)
          ? parsed.improvements.map(String).filter(Boolean)
          : [],
        gradedBy: "FPREP STUDY AI",
        ...(rubricBreakdown && rubricBreakdown.length > 0
          ? { rubricBreakdown }
          : {}),
        ...(subPartGrades ? { subPartGrades } : {}),
      };
    } catch (err) {
      console.warn(
        `Groq key #${((startIdx + attempt) % keys.length) + 1} error:`,
        err
      );
    }
  }

  return null;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as GradeRequestBody;
    const subParts = Array.isArray(body.subParts) ? body.subParts : [];
    const subSum = subParts.reduce((s, p) => s + (Number(p.points) || 0), 0);
    const maxPoints =
      subSum > 0
        ? Number(subSum.toFixed(2))
        : Math.max(0.25, Number(body.maxPoints) || 1);

    const hasAnyAnswer =
      Boolean(body.studentText?.trim() || body.imageUrl?.trim()) ||
      Object.values(body.subAnswers || {}).some(
        (sa) => Boolean(sa?.text?.trim() || sa?.imageUrl?.trim())
      );

    if (!hasAnyAnswer) {
      return NextResponse.json(gradeByRubric({ ...body, maxPoints, subParts }));
    }

    // 1. Primary AI Grader: Groq AI (openai/gpt-oss-120b) with 4-key rotation
    const groqResult = await gradeWithGroq(body, maxPoints, subParts);
    if (groqResult) {
      return NextResponse.json(groqResult);
    }

    // 2. Fallback deterministic rubric grader
    const fallbackResult = gradeByRubric({ ...body, maxPoints, subParts });
    return NextResponse.json(fallbackResult);
  } catch (err) {
    console.error("Essay grading error:", err);
    return NextResponse.json(
      { error: "Không thể chấm bài tự luận lúc này." },
      { status: 500 }
    );
  }
}
