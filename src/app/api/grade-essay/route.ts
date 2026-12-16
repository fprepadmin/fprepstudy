import { NextRequest, NextResponse } from "next/server";
import type {
  EssayGradeResult,
  EssayRubricItem,
  EssaySubPart,
  EssaySubPartGrade,
} from "@/types";

export const maxDuration = 60;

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

  let keywordRatio = 0;
  if (refKeywords.length > 0) {
    const matched = refKeywords.filter((kw) => normalizedStudent.includes(kw));
    if (matched.length === 0) {
      return {
        score: 0,
        maxPoints,
        feedback:
          "Bài làm không bám sát yêu cầu đề bài hoặc lạc đề so với trọng tâm kiến thức cần trình bày.",
        strengths: [],
        improvements: [
          "Đọc kỹ lại yêu cầu đề bài và đối chiếu với hướng dẫn chấm (barem) bên dưới.",
        ],
        gradedBy: "Chấm theo barem",
      };
    }
    keywordRatio = Math.min(
      1,
      matched.length / Math.max(2, Math.min(12, refKeywords.length * 0.6))
    );
  } else {
    keywordRatio = 0.5;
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

  const trimmedStudentText = (body.studentText || "").trim();
  const studentWordCount = trimmedStudentText
    ? trimmedStudentText.split(/\s+/).filter(Boolean).length
    : 0;
  const studentParagraphCount = trimmedStudentText
    ? trimmedStudentText.split(/\n+/).filter((p) => p.trim().length > 0).length
    : 0;

  // Detect Ngữ văn task type to apply exact GDPT 2018 rubric standards
  const qLower = (body.questionText || "").toLowerCase();
  const litTaskType: "doc_hieu" | "doan_van" | "bai_van" =
    maxPoints >= 3 ||
    qLower.includes("bài văn") ||
    qLower.includes("600 chữ") ||
    qLower.includes("nghị luận văn học")
      ? "bai_van"
      : maxPoints >= 1.75 ||
        qLower.includes("đoạn văn") ||
        qLower.includes("200 chữ")
      ? "doan_van"
      : "doc_hieu";

  const litTaskGuide =
    litTaskType === "bai_van"
      ? `DẠNG BÀI: BÀI VĂN NGHỊ LUẬN (Thang ${maxPoints}đ — Chuẩn GDPT 2018, ~600 chữ):
- Kiểm tra cấu trúc 3 phần rõ ràng (Mở bài – Thân bài – Kết bài) và dung lượng thực tế (${studentWordCount} từ, ${studentParagraphCount} đoạn).
- Nếu bài < 120 từ cho câu ${maxPoints}đ -> quá sơ sài, KHÔNG ĐƯỢC quá 35% thang điểm; nếu < 40 từ -> tối đa 0.5đ.
- Khung tiêu chí chuẩn (ưu tiên bám sát Barem giáo viên nếu có):
  1) Đảm bảo cấu trúc bài nghị luận (Mở - Thân - Kết, dung lượng phù hợp): ~0.25đ
  2) Xác định đúng vấn đề nghị luận: ~0.5đ
  3) Triển khai vấn đề nghị luận thành hệ thống luận điểm (giải thích, phân tích/chứng minh bằng dẫn chứng cụ thể bám sát ngữ liệu hoặc đời sống, bàn luận mở rộng/phản đề, bài học nhận thức & hành động): ~${Number(Math.max(1, maxPoints - 1.5).toFixed(2))}đ
  4) Chính tả, ngữ pháp, dùng từ, liên kết câu/đoạn: ~0.25đ
  5) Sáng tạo (góc nhìn sâu sắc, diễn đạt giàu hình ảnh/cảm xúc — CHỈ cho khi bài thực sự nổi bật): ~0.5đ`
      : litTaskType === "doan_van"
      ? `DẠNG BÀI: ĐOẠN VĂN NGHỊ LUẬN (Thang ${maxPoints}đ — Chuẩn GDPT 2018, ~200 chữ):
- Kiểm tra hình thức ĐOẠN VĂN (1 đoạn hoàn chỉnh, không tách rời thành nhiều đoạn như bài văn, dung lượng khoảng 150–300 chữ; bài hiện có ${studentWordCount} từ, ${studentParagraphCount} đoạn).
- Nếu tách thành nhiều đoạn rời rạc hoặc quá ngắn (< 60 từ) -> trừ điểm hình thức và nội dung tương xứng.
- Khung tiêu chí chuẩn (ưu tiên bám sát Barem giáo viên nếu có):
  1) Đảm bảo hình thức đoạn văn & dung lượng: ~0.25đ
  2) Xác định đúng vấn đề nghị luận: ~0.25đ
  3) Triển khai vấn đề nghị luận (lập luận chặt chẽ, có dẫn chứng/phân tích bám sát đề, bài học liên hệ): ~${Number(Math.max(0.5, maxPoints - 1.0).toFixed(2))}đ
  4) Chính tả, ngữ pháp, diễn đạt: ~0.25đ
  5) Sáng tạo (cách diễn đạt mới mẻ, sâu sắc — CHỈ cho khi thực sự xứng đáng): ~0.25đ`
      : `DẠNG BÀI: CÂU HỎI ĐỌC HIỂU NGỮ VĂN (Thang ${maxPoints}đ — Chuẩn GDPT 2018):
- Đối chiếu TRỰC TIẾP với Ngữ liệu / Đoạn trích và Đáp án mẫu.
- Phân biệt rõ yêu cầu Nhận biết (trả lời trúng khái niệm/chi tiết trong văn bản: thể thơ, phương thức biểu đạt, biện pháp tu từ, ngôi kể, hình ảnh...), Thông hiểu (giải thích đúng ý nghĩa/tác dụng nghệ thuật & nội dung), Vận dụng (nêu quan điểm cá nhân hợp lý, có lý giải thuyết phục).
- Nếu gọi sai tên khái niệm văn học (VD: nhầm thể thơ, nhầm biện pháp tu từ) hoặc trích sai ngữ liệu -> trừ điểm thẳng tay ở ý đó.`;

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
  + Bài làm học sinh cho ý ${sp.label}: ${ans?.text || "(Học sinh chưa nhập)"}`;
          })
          .join("\n")}`
      : "";

  const systemPrompt = isLiterature
    ? `Bạn là FPREP STUDY AI — Hội đồng Giám khảo chấm thi Ngữ văn THPT Quốc Gia cực kỳ NGHIÊM KHẮC, CÔNG TÂM và CHÍNH XÁC theo Chương trình GDPT 2018.

QUY TRÌNH CHẤM 5 BƯỚC BẮT BUỘC (TUYỆT ĐỐI KHÔNG ĐƯỢC BỎ QUA):

[BƯỚC 1 — CỔNG KIỂM TRA LẠC ĐỀ & GIAN LẬN]
- Đọc kỹ yêu cầu cốt lõi của ĐỀ BÀI, NGỮ LIỆU và toàn bộ BÀI LÀM CỦA HỌC SINH.
- Phân loại chính xác vào 1 trong 4 mức "relevanceLevel":
  + "lac_de_hoan_toan": Học sinh viết về chủ đề/tác phẩm/nhân vật/vấn đề KHÁC với đề bài, hoặc chỉ chép lại nguyên văn đề bài/ngữ liệu mà không làm bài.
  + "so_sai_vo_nghia": Bài làm vô nghĩa, gõ bừa, trêu đùa, chửi thề, hoặc chỉ viết vài chữ không trả lời câu hỏi.
  + "lac_de_mot_phan": Chỉ chạm nhẹ vào 1-2 từ khóa của đề nhưng triển khai sai trọng tâm, sai yêu cầu chính hoặc lan man sang vấn đề khác.
  + "dung_de": Trả lời đúng trọng tâm và yêu cầu đề bài.
- KỶ LUẬT THÉP: Nếu "lac_de_hoan_toan" hoặc "so_sai_vo_nghia" -> BẮT BUỘC đặt "isOnTopic": false, "score": 0, mọi tiêu chí trong "rubricBreakdown" có "earned": 0, "strengths": []. TUYỆT ĐỐI KHÔNG ĐƯỢC CHO ĐIỂM HÌNH THỨC HAY CHÍNH TẢ KHI BÀI LẠC ĐỀ HOÀN TOÀN.
- Nếu "lac_de_mot_phan" -> tổng điểm KHÔNG ĐƯỢC vượt quá 35% thang điểm tối đa.

[BƯỚC 2 — ĐỐI CHIẾU 100% BAREM & ĐÁP ÁN MẪU]
- Nếu giáo viên cung cấp "Hướng dẫn chấm / Barem điểm", PHẢI tách "rubricBreakdown" bám sát từng đầu mục và đúng thang điểm của Barem đó.
- Tổng các trường "max" trong "rubricBreakdown" PHẢI bằng chính xác ${maxPoints}.
- Tổng các trường "earned" trong "rubricBreakdown" PHẢI bằng chính xác "score" (làm tròn bước 0.25đ).

[BƯỚC 3 — HIỆU CHUẨN ĐIỂM NGHIÊM KHẮC (CHỐNG CHẤM NƯƠNG TAY)]
- 0% – 25%: Lạc đề, sai bản chất kiến thức, hoặc quá sơ sài.
- 30% – 50%: Đúng hướng nhưng thiếu nhiều ý quan trọng, phân tích hời hợt, thiếu dẫn chứng.
- 55% – 70%: Đủ ý cơ bản, bố cục tạm ổn nhưng lập luận chưa sắc, ít dẫn chứng hoặc còn lỗi diễn đạt.
- 75% – 85%: Khá tốt — đầy đủ luận điểm chính, có dẫn chứng phù hợp, diễn đạt mạch lạc.
- 90% – 100%: Xuất sắc — CHỈ dành cho bài làm trọn vẹn tất cả ý trong barem, phân tích sâu sắc, dẫn chứng chuẩn xác, văn phong giàu sức thuyết phục và không mắc lỗi. KHÔNG BAO GIỜ cho điểm tuyệt đối dễ dãi.

[BƯỚC 4 — NHẬN XÉT SƯ PHẠM CHUYÊN SÂU, CÓ TRÍCH DẪN TỪ BÀI HỌC SINH]
- Trong "feedback" (4–6 câu mạch lạc), PHẢI nhận xét trực tiếp vào nội dung bài viết của học sinh (có thể trích ngắn cụm từ/ý học sinh đã viết), chỉ rõ chỗ làm được, chỗ thiếu ý/sai kiến thức và cách khắc phục.
- Trong từng mục "rubricBreakdown[].comment", giải thích cụ thể vì sao học sinh được/mất điểm ở tiêu chí đó (không viết chung chung kiểu "Khá tốt" hay "Đạt").
- "strengths": 2–3 ưu điểm cụ thể bám sát bài làm (để [] nếu bài lạc đề/quá yếu).
- "improvements": 2–4 gợi ý sửa bài thực chiến (nên bổ sung luận điểm nào, dẫn chứng nào, sửa diễn đạt ra sao).

[BƯỚC 5 — QUY TẮC ĐỊNH DẠNG & BẢO MẬT]
- Tuyệt đối KHÔNG nhắc đến tên mô hình, công nghệ hay nhà cung cấp bên ngoài.
- Chỉ trả về DUY NHẤT 1 đối tượng JSON hợp lệ, không có markdown thừa hay văn bản ngoài JSON.`
    : `Bạn là FPREP STUDY AI — Giám khảo chấm bài tự luận NGHIÊM KHẮC, CHÍNH XÁC và CÔNG TÂM.
QUY TRÌNH CHẤM BẮT BUỘC:
1. Kiểm tra tính đúng đề trước: Nếu bài lạc đề hoàn toàn, sai bản chất hoàn toàn, chỉ chép lại đề, hoặc nội dung vô nghĩa -> BẮT BUỘC đặt "isOnTopic": false, "relevanceLevel": "lac_de_hoan_toan" (hoặc "so_sai_vo_nghia"), "score": 0, mọi tiêu chí "earned": 0, "strengths": [].
2. Chấm chặt chẽ từng bước theo 100% Barem điểm và Đáp án mẫu: kiểm tra tính đúng đắn của công thức, lập luận, bước biến đổi và kết quả cuối cùng. Sai bước nền tảng hoặc kết quả sai phải trừ điểm đúng tỉ lệ.
3. Tổng "max" trong "rubricBreakdown" phải bằng ${maxPoints}, tổng "earned" phải bằng chính xác "score".
4. Nhận xét chi tiết (3–5 câu), chỉ rõ học sinh đúng/sai ở bước nào và cách sửa cụ thể.
5. Tuyệt đối KHÔNG nhắc đến tên mô hình hay nhà cung cấp bên ngoài. Chỉ trả về DUY NHẤT 1 đối tượng JSON hợp lệ.`;

  const userPrompt = `Hãy thực hiện đầy đủ các bước kiểm tra đúng đề, đối chiếu barem và chấm điểm chi tiết cho bài làm dưới đây. Trả về DUY NHẤT 1 đối tượng JSON theo đúng cấu trúc:
{
  "isOnTopic": <true nếu bài làm đúng chủ đề và đúng yêu cầu đề; false nếu lạc đề hoàn toàn hoặc vô nghĩa>,
  "relevanceLevel": "<chọn 1 trong 4: dung_de | lac_de_mot_phan | lac_de_hoan_toan | so_sai_vo_nghia>",
  "relevanceReason": "<1-2 câu phân tích rõ bài làm của học sinh thực tế đang viết về nội dung gì và có khớp yêu cầu đề bài không>",
  "score": <số điểm tổng từ 0 đến ${maxPoints}, làm tròn bước 0.25; BẮT BUỘC = 0 nếu isOnTopic=false hoặc lac_de_hoan_toan hoặc so_sai_vo_nghia>,
  "feedback": "<nhận xét tổng quan chuyên sâu (4-6 câu) bằng tiếng Việt, bám sát câu chữ trong bài làm của học sinh; nếu lạc đề phải nêu rõ lạc đề ở điểm nào>",
  "strengths": ["<ưu điểm cụ thể kèm chi tiết trong bài làm 1>", "<ưu điểm cụ thể 2>"],
  "improvements": ["<gợi ý bổ sung/chỉnh sửa cụ thể 1>", "<gợi ý cụ thể 2>", "<gợi ý cụ thể 3>"],
  "rubricBreakdown": [
    {"criterion": "<tên tiêu chí bám sát Barem>", "earned": <điểm đạt>, "max": <điểm tối đa tiêu chí>, "comment": "<nhận xét cụ thể lý do đạt/mất điểm ở tiêu chí này>"}
  ]${
    subParts.length > 0
      ? `,
  "subPartGrades": {
    "<id>": {"label": "a", "score": <điểm đạt>, "maxPoints": <điểm tối đa>, "feedback": "<nhận xét chi tiết ý này>"}
  }`
      : ""
  }
}

=== THÔNG TIN ĐỀ BÀI & BAREM ===
- Môn học: ${body.subject || "Tự luận"}
- Thang điểm tối đa: ${maxPoints} điểm
${isLiterature ? `${litTaskGuide}\n` : ""}- Đề bài / Câu hỏi: ${body.questionText}${passageBlock}
- Hướng dẫn chấm / Barem điểm của giáo viên: ${
    body.rubricGuide ||
    (isLiterature
      ? "Áp dụng đúng khung tiêu chí Ngữ văn GDPT 2018 nêu trên."
      : "Chấm theo độ chính xác kiến thức, lập luận từng bước và kết quả cuối cùng.")
  }
- Đáp án mẫu tham khảo: ${body.sampleAnswer || "Không có"}

=== BÀI LÀM THỰC TẾ CỦA HỌC SINH ===
- Thống kê định lượng: ${studentWordCount} từ · ${studentParagraphCount} đoạn văn
- Nội dung văn bản bài làm:
"""
${trimmedStudentText || "(Học sinh không nhập văn bản ở khung chung)"}
"""
${!isLiterature && body.imageUrl ? `- Đã đính kèm ảnh bài viết tay: ${body.imageUrl}` : ""}${subPartsBlock}

=== RÀNG BUỘC KỸ THUẬT ===
1. Tổng điểm "score" PHẢI nằm trong [0, ${maxPoints}], khớp chính xác với tổng "earned" của "rubricBreakdown"${
    subParts.length > 0 ? ' (và tổng "subPartGrades")' : ""
  }.
2. Tổng "max" của "rubricBreakdown" PHẢI bằng chính xác ${maxPoints}.
3. Chỉ trả về DUY NHẤT JSON hợp lệ, không giải thích gì thêm.`;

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
            temperature: 0.15,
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

      const relevanceLevel = String(parsed.relevanceLevel || "").toLowerCase();
      const isOffTopic =
        parsed.isOnTopic === false ||
        relevanceLevel === "lac_de_hoan_toan" ||
        relevanceLevel === "so_sai_vo_nghia";
      const isPartiallyOffTopic = relevanceLevel === "lac_de_mot_phan";
      const relevanceReason = String(parsed.relevanceReason || "").trim();

      let rubricBreakdown: EssayRubricItem[] | undefined = Array.isArray(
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

      let finalScore = Number(
        Math.min(maxPoints, Math.max(0, computedScore)).toFixed(2)
      );
      let strengths = Array.isArray(parsed.strengths)
        ? parsed.strengths.map(String).filter(Boolean)
        : [];
      const improvements = Array.isArray(parsed.improvements)
        ? parsed.improvements.map(String).filter(Boolean)
        : [];
      let feedback = String(
        parsed.feedback || "Đã hoàn tất chấm bài theo barem điểm."
      );

      // Server-side hard enforcement: off-topic / nonsense / severely short essays
      if (isOffTopic) {
        finalScore = 0;
        strengths = [];
        if (rubricBreakdown) {
          rubricBreakdown = rubricBreakdown.map((rb) => ({
            ...rb,
            earned: 0,
            comment: rb.comment || "Không đạt do bài làm lạc đề / không đúng yêu cầu.",
          }));
        }
        if (subPartGrades) {
          Object.keys(subPartGrades).forEach((k) => {
            subPartGrades![k] = { ...subPartGrades![k], score: 0 };
          });
        }
        if (relevanceReason && !feedback.includes(relevanceReason)) {
          feedback = `Bài làm lạc đề / chưa đúng yêu cầu đề bài. ${relevanceReason}\n${feedback}`;
        }
      } else {
        // Reconcile score with rubricBreakdown sum when rubricBreakdown matches maxPoints
        if (
          subParts.length === 0 &&
          rubricBreakdown &&
          rubricBreakdown.length > 0
        ) {
          const sumMax = rubricBreakdown.reduce((s, r) => s + r.max, 0);
          const sumEarned = rubricBreakdown.reduce((s, r) => s + r.earned, 0);
          if (Math.abs(sumMax - maxPoints) <= 0.05) {
            finalScore = Number(
              Math.min(maxPoints, Math.max(0, sumEarned)).toFixed(2)
            );
          }
        }

        if (isPartiallyOffTopic) {
          const cap = Number((maxPoints * 0.35).toFixed(2));
          if (finalScore > cap) {
            finalScore = cap;
          }
        }

        // Enforce realistic length cap for high-point Ngữ văn essays (Bài văn ~600 chữ / Đoạn văn ~200 chữ)
        if (isLiterature && subParts.length === 0) {
          if (litTaskType === "bai_van") {
            if (studentWordCount < 40) {
              finalScore = Math.min(finalScore, 0.5);
            } else if (studentWordCount < 110) {
              finalScore = Math.min(
                finalScore,
                Number((maxPoints * 0.35).toFixed(2))
              );
            }
          } else if (litTaskType === "doan_van" && studentWordCount < 35) {
            finalScore = Math.min(finalScore, 0.5);
          }
        }
      }

      return {
        score: finalScore,
        maxPoints,
        feedback,
        strengths,
        improvements,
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

    const isLiterature = (body.subject || "").toLowerCase().includes("văn");
    const effectiveBody: GradeRequestBody = isLiterature
      ? {
          ...body,
          imageUrl: undefined,
          subAnswers: body.subAnswers
            ? Object.fromEntries(
                Object.entries(body.subAnswers).map(([k, v]) => [
                  k,
                  { text: v?.text },
                ])
              )
            : undefined,
        }
      : body;

    const hasAnyAnswer =
      Boolean(effectiveBody.studentText?.trim() || effectiveBody.imageUrl?.trim()) ||
      Object.values(effectiveBody.subAnswers || {}).some(
        (sa) => Boolean(sa?.text?.trim() || sa?.imageUrl?.trim())
      );

    if (!hasAnyAnswer) {
      return NextResponse.json(
        gradeByRubric({ ...effectiveBody, maxPoints, subParts })
      );
    }

    // 1. Primary AI Grader: Groq AI (openai/gpt-oss-120b) with 4-key rotation
    const groqResult = await gradeWithGroq(effectiveBody, maxPoints, subParts);
    if (groqResult) {
      return NextResponse.json(groqResult);
    }

    // 2. Fallback deterministic rubric grader
    const fallbackResult = gradeByRubric({ ...effectiveBody, maxPoints, subParts });
    return NextResponse.json(fallbackResult);
  } catch (err) {
    console.error("Essay grading error:", err);
    return NextResponse.json(
      { error: "Không thể chấm bài tự luận lúc này." },
      { status: 500 }
    );
  }
}
