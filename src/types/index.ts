export type UserRole = "student" | "admin";

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  createdAt: number;
  updatedAt: number;
}

export type CourseType = "course" | "exam_prep";
export type CourseLevel = "Cơ bản" | "Trung bình" | "Nâng cao";

export interface CoursePartStructure {
  id: string;
  title: string;
  chapters: string[];
}

export interface Course {
  id: string;
  title: string;
  shortDescription: string;
  description: string;
  thumbnailUrl: string;
  /** Môn học (VD: Toán học, Tiếng Anh, Vật lý...) */
  category: string;
  level: CourseLevel;
  courseType: CourseType;
  /** Cấu trúc Phần > Chương thiết lập sẵn cho khoá học */
  curriculumStructure?: CoursePartStructure[];
  /** Cho phép học ngay / luyện đề ngay không cần đăng nhập */
  allowGuestAccess: boolean;
  /** Yêu cầu nhập mã kích hoạt (mã dùng chung hoặc mã 1 lần) để vào khoá học */
  requireAccessCode?: boolean;
  isPublished: boolean;
  instructorName: string;
  tags: string[];
  lessonCount: number;
  enrolledCount: number;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

export type ExamPlayMode = "exam" | "quizizz";

export interface Lesson {
  id: string;
  courseId: string;
  /** Tên Phần (VD: Phần 1: Đại số) */
  partTitle?: string;
  /** Môn học của bài / đề (dùng để phân nhóm khi khoá học có nhiều môn) */
  subject?: string;
  /** Tên Chương (hoặc Nguồn đề / Đề của ai với khoá luyện đề) */
  chapterTitle: string;
  title: string;
  description: string;
  order: number;
  videoUrl?: string;
  documentUrl?: string;
  documentName?: string;
  content?: string;
  durationMinutes: number;
  /** Đề thi gắn trực tiếp vào bài học / đề luyện (tùy chọn) */
  examId?: string;
  /** Chế độ làm đề do Admin cài đặt khi gán vào khoá: "exam" (thi thử) hoặc "quizizz" (ôn tập hiện đáp án ngay) */
  examMode?: ExamPlayMode;
  isFreePreview: boolean;
  createdAt: number;
  updatedAt: number;
}

export type ScoringMode = "equal" | "custom";

export type QuestionType =
  | "multiple_choice"
  | "true_false"
  | "short_answer"
  | "essay";

export interface TrueFalseStatement {
  id: string;
  label: string; // a, b, c, d
  statement: string;
  isCorrect: boolean;
}

export interface OrderedSentenceItem {
  label: string;
  text: string;
}

export interface EssaySubPart {
  id: string;
  label: string; // a, b, c, d...
  prompt: string;
  points: number;
  rubricGuide?: string;
  sampleAnswer?: string;
}

export interface ExamQuestion {
  id: string;
  /** Dạng câu hỏi: mặc định multiple_choice */
  type?: QuestionType;
  text: string;
  imageUrl?: string;
  /** Hướng dẫn / Ngữ liệu đọc hiểu (Ngữ văn, Tiếng Anh, KHXH) */
  exerciseInstruction?: string;
  passageTitle?: string;
  passageAuthor?: string;
  passage?: string;
  /** Dạng sắp xếp câu (Tiếng Anh) */
  orderedSentences?: OrderedSentenceItem[];
  /** Trắc nghiệm 4 phương án */
  options: string[];
  correctIndex: number;
  /** Trắc nghiệm Đúng / Sai (4 ý a, b, c, d) */
  statements?: TrueFalseStatement[];
  /** Trả lời ngắn */
  shortAnswerCorrect?: string;
  shortAnswerAccepted?: string[];
  /** Tự luận */
  rubricGuide?: string;
  sampleAnswer?: string;
  /** Các ý nhỏ tự luận (a, b, c...) có điểm riêng từng ý */
  subParts?: EssaySubPart[];
  explanation?: string;
  /** Điểm riêng cho câu hỏi khi scoringMode === "custom" */
  points?: number;
}

export interface EssaySubPartGrade {
  label: string;
  score: number;
  maxPoints: number;
  feedback: string;
}

export interface EssayRubricItem {
  criterion: string;
  earned: number;
  max: number;
  comment: string;
}

export interface EssayGradeResult {
  score: number;
  maxPoints: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
  gradedBy: "FPREP STUDY AI" | "Chấm theo barem" | "FPREP AI" | "FPREP Rubric";
  rubricBreakdown?: EssayRubricItem[];
  subPartGrades?: Record<string, EssaySubPartGrade>;
}

export interface DetailedQuestionAnswer {
  choiceIndex?: number; // multiple_choice
  tfAnswers?: Record<string, boolean>; // true_false (statementId -> true/false)
  shortText?: string; // short_answer
  essayText?: string; // essay typed text
  essayImageUrl?: string; // essay uploaded image via Cloudinary
  /** Câu trả lời theo từng ý nhỏ a), b) của câu tự luận */
  essaySubAnswers?: Record<string, { text?: string; imageUrl?: string }>;
}

export interface Exam {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  /** Môn học (VD: Toán học, Tiếng Anh, Vật lý...) */
  category: string;
  /** Kì kiểm tra (VD: Giữa kì 1, Cuối kì 2, THPT Quốc Gia...) */
  examPeriod?: string;
  durationMinutes: number;
  /** Thang điểm tối đa (VD: 10, 100, 150, 1200). Mặc định 10 */
  maxScore?: number;
  /** Cách tính điểm: "equal" = chia đều trên maxScore, "custom" = tự set điểm từng câu */
  scoringMode?: ScoringMode;
  /** Điểm đạt yêu cầu (tính theo % từ 0-100 để thống nhất, hoặc hiển thị quy đổi theo thang điểm) */
  passScore: number;
  /** Nếu gán vào khoá học / bài học */
  courseId?: string;
  lessonId?: string;
  /** true = đề thi ngoài độc lập; false = đề gắn trong bài học/khoá học */
  isStandalone: boolean;
  /** Cho phép làm ngay không cần đăng nhập */
  allowGuestAccess: boolean;
  isPublished: boolean;
  questions: ExamQuestion[];
  questionCount: number;
  attemptCount: number;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

export type MaterialFileType = "pdf" | "video" | "doc" | "slide" | "image" | "link";

export interface Material {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  /** Môn học */
  category: string;
  fileType: MaterialFileType;
  fileUrl: string;
  fileName?: string;
  courseId?: string;
  allowGuestAccess: boolean;
  isPublished: boolean;
  downloadCount: number;
  tags: string[];
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

export interface Enrollment {
  id: string;
  userId: string;
  courseId: string;
  enrolledAt: number;
  completedLessonIds: string[];
  lastLessonId?: string;
  progressPercent: number;
  /** Mã kích hoạt đã dùng để mở khoá (nếu khoá yêu cầu mã) */
  activatedCode?: string;
}

export type CourseAccessCodeType = "shared" | "single";

export interface CourseCodeRedemption {
  userId: string;
  userName: string;
  userEmail: string;
  usedAt: number;
}

export interface CourseAccessCode {
  /** Deterministic doc ID: `${courseId}_${NORMALIZED_CODE}` */
  id: string;
  courseId: string;
  /** Mã kích hoạt chuẩn hóa in hoa (VD: FPREP-8K2M-9P4Q) */
  code: string;
  /** "shared": 1 mã dùng chung nhiều lượt (hoặc không giới hạn); "single": mã dùng 1 lần riêng lẻ */
  type: CourseAccessCodeType;
  /** Số lượt tối đa (0 = không giới hạn cho mã dùng chung; 1 cho mã dùng 1 lần) */
  maxUses: number;
  usedCount: number;
  usedBy: CourseCodeRedemption[];
  isActive: boolean;
  /** Ghi chú nội bộ (VD: Lớp 10A1, Đợt 1...) */
  note?: string;
  /** Hạn sử dụng (Unix ms; 0 hoặc undefined = không hết hạn) */
  expiresAt?: number;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

export type AttemptGradingStatus = "auto" | "pending_review" | "graded";

export interface ExamAttempt {
  id: string;
  examId: string;
  examTitle: string;
  userId: string;
  userName: string;
  answers: Record<string, number>;
  /** Câu trả lời chi tiết cho cả 4 dạng câu hỏi */
  detailedAnswers?: Record<string, DetailedQuestionAnswer>;
  /** Kết quả chấm bài tự luận bởi FPREP Study / Giáo viên */
  essayGrades?: Record<string, EssayGradeResult>;
  /** Điểm theo phần trăm (0 - 100) */
  score: number;
  /** Điểm thực tế theo thang điểm đề thi (VD: 8.5 / 10) */
  earnedScore?: number;
  /** Thang điểm tối đa của đề thi (VD: 10) */
  maxScore?: number;
  correctCount: number;
  totalQuestions: number;
  timeSpentSeconds: number;
  passed: boolean;
  submittedAt: number;
  /** Bài làm có chứa câu hỏi tự luận */
  hasEssay?: boolean;
  /** Trạng thái chấm tự luận: auto | pending_review | graded */
  gradingStatus?: AttemptGradingStatus;
  /** Lời phê chung của giáo viên / admin */
  teacherNote?: string;
  /** Thời điểm giáo viên hoàn tất chấm tự luận */
  gradedAt?: number;
  /** Tên giáo viên / admin đã chấm */
  gradedByAdmin?: string;
  /** Học sinh đã xem thông báo kết quả chấm chưa */
  studentSeenGrade?: boolean;
}

// ==========================================
// KHO LUYỆN TẬP TĂNG CƯỜNG (Intensive Practice)
// ==========================================
export interface PracticeTopic {
  id: string;
  chapterTitle: string;
  title: string;
  questions: ExamQuestion[];
}

export interface PracticeBank {
  id: string;
  title: string;
  description: string;
  /** Môn học (Toán học, Vật lý, Hóa học...) */
  category: string;
  /** Khối / nhãn (VD: Lớp 12, THPT Quốc Gia...) */
  gradeLabel?: string;
  allowGuestAccess: boolean;
  isPublished: boolean;
  topics: PracticeTopic[];
  totalQuestions: number;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

export interface PracticeQuestionRecord {
  answeredIndex: number;
  isCorrect: boolean;
  updatedAt: number;
}

export interface PracticeUserProgress {
  id: string; // `${uid}_${bankId}`
  userId: string;
  bankId: string;
  records: Record<string, PracticeQuestionRecord>; // questionId -> record
  bookmarkedIds: string[];
  updatedAt: number;
}

