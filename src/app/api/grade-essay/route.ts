import { NextRequest, NextResponse } from "next/server";
import type {
  EssayGradeResult,
  EssaySubPart,
  EssaySubPartGrade,
} from "@/types";

interface GradeRequestBody {
  questionText: string;
  rubricGuide?: string;
  sampleAnswer?: string;
  maxPoints: number;
  studentText?: string;
  imageUrl?: string;
  subParts?: EssaySubPart[];
  subAnswers?: Record<string, { text?: string; imageUrl?: string }>;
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
 * Fallback deterministic rubric grader for a single essay or a single sub-part.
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
      improvements: ["Hãy trình bày câu trả lời hoặc tải ảnh bài làm để FPREP Study chấm điểm."],
      gradedBy: "FPREP Rubric",
    };
  }

  if (!studentText && hasImage) {
    const score = Number((maxPoints * 0.75).toFixed(2));
    return {
      score,
      maxPoints,
      feedback:
        "FPREP Study đã tiếp nhận ảnh bài làm viết tay của bạn. Điểm tạm tính dựa trên việc hoàn thành bài nộp — hãy đối chiếu thêm với đáp án mẫu và barem chấm bên dưới.",
      strengths: ["Đã hoàn thành bài làm viết tay và nộp ảnh rõ ràng."],
      improvements: [
        "Đối chiếu từng bước lập luận trong ảnh với hướng dẫn chấm (barem) để đảm bảo đủ ý.",
      ],
      gradedBy: "FPREP Rubric",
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

  // Round to nearest 0.25 if maxPoints >= 0.5, else 0.05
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
    improvements.push("Bổ sung thêm bước giải / lập luận chi tiết theo hướng dẫn chấm.");
  } else {
    improvements.push("Nội dung còn thiếu ý chính so với đáp án mẫu.");
  }

  if (wordCount >= 15) {
    strengths.push(`Trình bày rõ ràng (${wordCount} từ).`);
  } else {
    improvements.push("Nên diễn giải đầy đủ hơn để đảm bảo không bị mất điểm trình bày.");
  }

  if (hasImage) {
    strengths.push("Có đính kèm ảnh minh chứng bài làm viết tay.");
  }

  const pct = Math.round((score / maxPoints) * 100);
  const feedback =
    pct >= 80
      ? "Rất tốt! Bài làm bám sát yêu cầu trọng tâm của đề."
      : pct >= 50
      ? "Đạt mức khá. Có thể bổ sung thêm bước lập luận để đạt điểm tối đa."
      : "Bài làm còn sơ sài hoặc chưa bám sát trọng tâm. Hãy đối chiếu đáp án mẫu bên dưới.";

  return {
    score,
    maxPoints,
    feedback,
    strengths,
    improvements,
    gradedBy: "FPREP Rubric",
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
    // If student uploaded a single overall photo for the whole question, count it for parts without individual input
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
    gradedBy: "FPREP Rubric",
    subPartGrades,
  };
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
    const geminiKey = process.env.GEMINI_API_KEY;

    const hasAnyAnswer =
      Boolean(body.studentText?.trim() || body.imageUrl?.trim()) ||
      Object.values(body.subAnswers || {}).some(
        (sa) => Boolean(sa?.text?.trim() || sa?.imageUrl?.trim())
      );

    // Optional AI grading via Gemini if GEMINI_API_KEY is configured
    if (geminiKey && hasAnyAnswer) {
      try {
        const subPartsBlock =
          subParts.length > 0
            ? `\nCác ý nhỏ cần chấm điểm RIÊNG:\n${subParts
                .map((sp) => {
                  const ans = body.subAnswers?.[sp.id];
                  return `- Ý ${sp.label}) [id="${sp.id}", tối đa ${sp.points}đ]: ${sp.prompt}
  + Barem ý ${sp.label}: ${sp.rubricGuide || "Theo chuẩn"}
  + Đáp án mẫu ý ${sp.label}: ${sp.sampleAnswer || "Không có"}
  + Bài làm học sinh cho ý ${sp.label}: ${ans?.text || "(Xem bài chung / ảnh đính kèm)"} ${ans?.imageUrl ? `[Ảnh: ${ans.imageUrl}]` : ""}`;
                })
                .join("\n")}`
            : "";

        const prompt = `Bạn là giáo viên chấm bài tự luận trên nền tảng FPREP STUDY.
Hãy chấm bài làm của học sinh dựa trên thông tin sau và trả về DUY NHẤT JSON hợp lệ theo mẫu:
${
  subParts.length > 0
    ? `{"score": number, "feedback": "nhận xét chung", "strengths": ["điểm mạnh"], "improvements": ["cần cải thiện"], "subPartGrades": {"<id>": {"label": "a", "score": number, "maxPoints": number, "feedback": "nhận xét ý này"}}}`
    : `{"score": number, "feedback": "nhận xét ngắn gọn", "strengths": ["điểm mạnh"], "improvements": ["cần cải thiện"]}`
}

- Câu hỏi chung: ${body.questionText}
- Tổng thang điểm tối đa: ${maxPoints}
- Hướng dẫn chấm / Barem chung: ${body.rubricGuide || "Chấm theo độ chính xác, đầy đủ ý và cách trình bày."}
- Đáp án mẫu chung: ${body.sampleAnswer || "Không có"}
- Bài làm văn bản chung của học sinh: ${body.studentText || "(Không nhập ở khung chung)"}
${body.imageUrl ? `- Ảnh bài làm đính kèm: ${body.imageUrl}` : ""}${subPartsBlock}

Lưu ý: "score" nằm trong khoảng 0 đến ${maxPoints} (nếu có subPartGrades thì score = tổng điểm các ý). Chỉ trả về JSON.`;

        const aiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.2,
                responseMimeType: "application/json",
              },
            }),
          }
        );

        if (aiRes.ok) {
          const aiData = await aiRes.json();
          const rawText =
            aiData?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          const parsed = JSON.parse(rawText);

          let subPartGrades: Record<string, EssaySubPartGrade> | undefined;
          let computedScore = Number(parsed.score) || 0;

          if (subParts.length > 0 && parsed.subPartGrades && typeof parsed.subPartGrades === "object") {
            subPartGrades = {};
            let sum = 0;
            for (const sp of subParts) {
              const g = parsed.subPartGrades[sp.id] || {};
              const s = Number(
                Math.min(sp.points, Math.max(0, Number(g.score) || 0)).toFixed(2)
              );
              subPartGrades[sp.id] = {
                label: sp.label,
                score: s,
                maxPoints: sp.points,
                feedback: String(g.feedback || "Đã chấm."),
              };
              sum += s;
            }
            computedScore = sum;
          }

          const aiScore = Number(
            Math.min(maxPoints, Math.max(0, computedScore)).toFixed(2)
          );
          const result: EssayGradeResult = {
            score: aiScore,
            maxPoints,
            feedback: String(parsed.feedback || "Đã hoàn tất chấm bài."),
            strengths: Array.isArray(parsed.strengths)
              ? parsed.strengths.map(String)
              : [],
            improvements: Array.isArray(parsed.improvements)
              ? parsed.improvements.map(String)
              : [],
            gradedBy: "FPREP AI",
            ...(subPartGrades ? { subPartGrades } : {}),
          };
          return NextResponse.json(result);
        }
      } catch (aiErr) {
        console.error("AI essay grading fallback:", aiErr);
      }
    }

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
