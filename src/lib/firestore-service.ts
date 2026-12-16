import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  increment,
} from "firebase/firestore";
import { getFirebaseDb, isFirebaseConfigured } from "./firebase";
import type {
  Course,
  CourseAccessCode,
  CourseAccessCodeType,
  Lesson,
  Exam,
  Material,
  Enrollment,
  ExamAttempt,
  UserProfile,
  UserRole,
  PracticeBank,
  PracticeUserProgress,
} from "@/types";

function deepCleanValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => deepCleanValue(item));
  }
  if (
    value !== null &&
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        cleaned[k] = deepCleanValue(v);
      }
    }
    return cleaned;
  }
  return value;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  return deepCleanValue(obj) as Partial<T>;
}

// ==========================================
// USERS
// ==========================================
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  if (!isFirebaseConfigured) return null;
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return null;
  return snap.data() as UserProfile;
}

export async function upsertUserProfile(profile: UserProfile): Promise<void> {
  const db = getFirebaseDb();
  await setDoc(doc(db, "users", profile.uid), stripUndefined(profile as unknown as Record<string, unknown>), {
    merge: true,
  });
}

export async function listUsers(): Promise<UserProfile[]> {
  if (!isFirebaseConfigured) return [];
  const db = getFirebaseDb();
  const snap = await getDocs(collection(db, "users"));
  return snap.docs
    .map((d) => d.data() as UserProfile)
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function updateUserRole(uid: string, role: UserRole): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "users", uid), {
    role,
    updatedAt: Date.now(),
  });
}

// ==========================================
// COURSES (Full CRUD)
// ==========================================
export async function listCourses(onlyPublished = false): Promise<Course[]> {
  if (!isFirebaseConfigured) return [];
  const db = getFirebaseDb();
  const colRef = collection(db, "courses");
  const q = onlyPublished
    ? query(colRef, where("isPublished", "==", true))
    : colRef;
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<Course, "id">) }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function getCourseById(id: string): Promise<Course | null> {
  if (!isFirebaseConfigured) return null;
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, "courses", id));
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<Course, "id">) };
}

export async function createCourse(
  data: Omit<Course, "id" | "lessonCount" | "enrolledCount" | "createdAt" | "updatedAt">
): Promise<string> {
  const db = getFirebaseDb();
  const now = Date.now();
  const ref = await addDoc(
    collection(db, "courses"),
    stripUndefined({
      ...data,
      lessonCount: 0,
      enrolledCount: 0,
      createdAt: now,
      updatedAt: now,
    })
  );
  return ref.id;
}

export async function updateCourse(
  id: string,
  data: Partial<Omit<Course, "id" | "createdAt">>
): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(
    doc(db, "courses", id),
    stripUndefined({
      ...data,
      updatedAt: Date.now(),
    })
  );
}

export async function deleteCourse(id: string): Promise<void> {
  const db = getFirebaseDb();
  // Delete associated lessons first
  const lessons = await listLessonsByCourse(id);
  await Promise.all(lessons.map((l) => deleteDoc(doc(db, "lessons", l.id))));
  await deleteDoc(doc(db, "courses", id));
}

// ==========================================
// LESSONS (Full CRUD)
// ==========================================
export async function listLessonsByCourse(courseId: string): Promise<Lesson[]> {
  if (!isFirebaseConfigured) return [];
  const db = getFirebaseDb();
  const q = query(collection(db, "lessons"), where("courseId", "==", courseId));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<Lesson, "id">) }))
    .sort((a, b) => (a.order || 0) - (b.order || 0));
}

export async function getLessonById(id: string): Promise<Lesson | null> {
  if (!isFirebaseConfigured) return null;
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, "lessons", id));
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<Lesson, "id">) };
}

export async function createLesson(
  data: Omit<Lesson, "id" | "createdAt" | "updatedAt">
): Promise<string> {
  const db = getFirebaseDb();
  const now = Date.now();
  const ref = await addDoc(
    collection(db, "lessons"),
    stripUndefined({
      ...data,
      createdAt: now,
      updatedAt: now,
    })
  );
  await updateDoc(doc(db, "courses", data.courseId), {
    lessonCount: increment(1),
    updatedAt: now,
  });
  return ref.id;
}

export async function updateLesson(
  id: string,
  data: Partial<Omit<Lesson, "id" | "createdAt">>
): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(
    doc(db, "lessons", id),
    stripUndefined({
      ...data,
      updatedAt: Date.now(),
    })
  );
}

export async function deleteLesson(id: string, courseId: string): Promise<void> {
  const db = getFirebaseDb();
  await deleteDoc(doc(db, "lessons", id));
  await updateDoc(doc(db, "courses", courseId), {
    lessonCount: increment(-1),
    updatedAt: Date.now(),
  });
}

// ==========================================
// EXAMS (Full CRUD)
// ==========================================
export async function listExams(onlyPublished = false): Promise<Exam[]> {
  if (!isFirebaseConfigured) return [];
  const db = getFirebaseDb();
  const colRef = collection(db, "exams");
  const q = onlyPublished
    ? query(colRef, where("isPublished", "==", true))
    : colRef;
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<Exam, "id">) }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function getExamById(id: string): Promise<Exam | null> {
  if (!isFirebaseConfigured) return null;
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, "exams", id));
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<Exam, "id">) };
}

export async function createExam(
  data: Omit<Exam, "id" | "questionCount" | "attemptCount" | "createdAt" | "updatedAt">
): Promise<string> {
  const db = getFirebaseDb();
  const now = Date.now();
  const ref = await addDoc(
    collection(db, "exams"),
    stripUndefined({
      ...data,
      questionCount: data.questions.length,
      attemptCount: 0,
      createdAt: now,
      updatedAt: now,
    })
  );
  return ref.id;
}

export async function updateExam(
  id: string,
  data: Partial<Omit<Exam, "id" | "createdAt">>
): Promise<void> {
  const db = getFirebaseDb();
  const payload: Record<string, unknown> = {
    ...data,
    updatedAt: Date.now(),
  };
  if (data.questions) {
    payload.questionCount = data.questions.length;
  }
  await updateDoc(doc(db, "exams", id), stripUndefined(payload));
}

export async function deleteExam(id: string): Promise<void> {
  const db = getFirebaseDb();
  await deleteDoc(doc(db, "exams", id));
}

// ==========================================
// DIGITAL MATERIALS (Học liệu số - Full CRUD)
// ==========================================
export async function listMaterials(onlyPublished = false): Promise<Material[]> {
  if (!isFirebaseConfigured) return [];
  const db = getFirebaseDb();
  const colRef = collection(db, "materials");
  const q = onlyPublished
    ? query(colRef, where("isPublished", "==", true))
    : colRef;
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<Material, "id">) }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function getMaterialById(id: string): Promise<Material | null> {
  if (!isFirebaseConfigured) return null;
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, "materials", id));
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<Material, "id">) };
}

export async function createMaterial(
  data: Omit<Material, "id" | "downloadCount" | "createdAt" | "updatedAt">
): Promise<string> {
  const db = getFirebaseDb();
  const now = Date.now();
  const ref = await addDoc(
    collection(db, "materials"),
    stripUndefined({
      ...data,
      downloadCount: 0,
      createdAt: now,
      updatedAt: now,
    })
  );
  return ref.id;
}

export async function updateMaterial(
  id: string,
  data: Partial<Omit<Material, "id" | "createdAt">>
): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(
    doc(db, "materials", id),
    stripUndefined({
      ...data,
      updatedAt: Date.now(),
    })
  );
}

export async function deleteMaterial(id: string): Promise<void> {
  const db = getFirebaseDb();
  await deleteDoc(doc(db, "materials", id));
}

export async function incrementMaterialDownload(id: string): Promise<void> {
  if (!isFirebaseConfigured) return;
  const db = getFirebaseDb();
  try {
    await updateDoc(doc(db, "materials", id), {
      downloadCount: increment(1),
    });
  } catch {
    // Ignore if unauthenticated user cannot increment counter under strict rules
  }
}

// ==========================================
// ENROLLMENTS & PROGRESS
// ==========================================
export async function getEnrollment(
  userId: string,
  courseId: string
): Promise<Enrollment | null> {
  if (!isFirebaseConfigured) return null;
  const db = getFirebaseDb();
  const id = `${userId}_${courseId}`;
  const snap = await getDoc(doc(db, "enrollments", id));
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<Enrollment, "id">) };
}

export async function listUserEnrollments(userId: string): Promise<Enrollment[]> {
  if (!isFirebaseConfigured) return [];
  const db = getFirebaseDb();
  const q = query(collection(db, "enrollments"), where("userId", "==", userId));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<Enrollment, "id">) }))
    .sort((a, b) => (b.enrolledAt || 0) - (a.enrolledAt || 0));
}

export async function listCourseEnrollments(
  courseId: string
): Promise<Enrollment[]> {
  if (!isFirebaseConfigured) return [];
  const db = getFirebaseDb();
  const q = query(
    collection(db, "enrollments"),
    where("courseId", "==", courseId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<Enrollment, "id">) }))
    .sort((a, b) => (b.enrolledAt || 0) - (a.enrolledAt || 0));
}

export async function enrollInCourse(
  userId: string,
  courseId: string,
  activatedCode?: string
): Promise<Enrollment> {
  const db = getFirebaseDb();
  const id = `${userId}_${courseId}`;
  const existing = await getEnrollment(userId, courseId);
  if (existing) return existing;

  const enrollment: Enrollment = {
    id,
    userId,
    courseId,
    enrolledAt: Date.now(),
    completedLessonIds: [],
    progressPercent: 0,
    ...(activatedCode ? { activatedCode } : {}),
  };
  await setDoc(
    doc(db, "enrollments", id),
    stripUndefined(enrollment as unknown as Record<string, unknown>)
  );
  try {
    await updateDoc(doc(db, "courses", courseId), {
      enrolledCount: increment(1),
    });
  } catch {
    // Ignore if course count increment is restricted
  }
  return enrollment;
}

export async function toggleLessonCompletion(
  userId: string,
  courseId: string,
  lessonId: string,
  totalLessons: number
): Promise<Enrollment> {
  const db = getFirebaseDb();
  const id = `${userId}_${courseId}`;
  let current = await getEnrollment(userId, courseId);
  if (!current) {
    current = await enrollInCourse(userId, courseId);
  }

  const completedSet = new Set(current.completedLessonIds || []);
  if (completedSet.has(lessonId)) {
    completedSet.delete(lessonId);
  } else {
    completedSet.add(lessonId);
  }
  const completedLessonIds = Array.from(completedSet);
  const progressPercent =
    totalLessons > 0
      ? Math.min(100, Math.round((completedLessonIds.length / totalLessons) * 100))
      : 0;

  const updated: Enrollment = {
    ...current,
    completedLessonIds,
    lastLessonId: lessonId,
    progressPercent,
  };

  await updateDoc(doc(db, "enrollments", id), {
    completedLessonIds,
    lastLessonId: lessonId,
    progressPercent,
  });

  return updated;
}

/**
 * Idempotently mark a lesson as completed (never unchecks an already completed lesson).
 * Used for automatic completion (e.g. submitting an exam in exam_prep or studying >5m).
 */
export async function markLessonCompleted(
  userId: string,
  courseId: string,
  lessonId: string,
  totalLessons: number
): Promise<Enrollment> {
  const db = getFirebaseDb();
  const id = `${userId}_${courseId}`;
  let current = await getEnrollment(userId, courseId);
  if (!current) {
    current = await enrollInCourse(userId, courseId);
  }

  const completedSet = new Set(current.completedLessonIds || []);
  const alreadyDone = completedSet.has(lessonId);
  completedSet.add(lessonId);
  const completedLessonIds = Array.from(completedSet);
  const denom = Math.max(totalLessons, completedLessonIds.length);
  const progressPercent =
    denom > 0
      ? Math.min(100, Math.round((completedLessonIds.length / denom) * 100))
      : 100;

  if (alreadyDone && current.lastLessonId === lessonId) {
    return current;
  }

  const updated: Enrollment = {
    ...current,
    completedLessonIds,
    lastLessonId: lessonId,
    progressPercent,
  };

  await updateDoc(doc(db, "enrollments", id), {
    completedLessonIds,
    lastLessonId: lessonId,
    progressPercent,
  });

  return updated;
}

// ==========================================
// EXAM ATTEMPTS
// ==========================================
export async function saveExamAttempt(
  attempt: Omit<ExamAttempt, "id">
): Promise<string> {
  const db = getFirebaseDb();
  const cleaned = stripUndefined(attempt as unknown as Record<string, unknown>);
  let ref;
  try {
    ref = await addDoc(collection(db, "examAttempts"), cleaned);
  } catch (err) {
    // Graceful fallback if deployed Firestore rules haven't enabled newest optional grading metadata yet
    console.warn("saveExamAttempt primary write failed, retrying core fields:", err);
    const {
      hasEssay: _h,
      gradingStatus: _gs,
      teacherNote: _tn,
      gradedAt: _ga,
      gradedByAdmin: _gba,
      studentSeenGrade: _ssg,
      ...coreAttempt
    } = cleaned as Record<string, unknown>;
    void _h; void _gs; void _tn; void _ga; void _gba; void _ssg;
    ref = await addDoc(collection(db, "examAttempts"), coreAttempt);
  }
  try {
    await updateDoc(doc(db, "exams", attempt.examId), {
      attemptCount: increment(1),
    });
  } catch {
    // Ignore if restricted
  }
  return ref.id;
}

export async function getExamAttemptById(id: string): Promise<ExamAttempt | null> {
  if (!isFirebaseConfigured) return null;
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, "examAttempts", id));
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<ExamAttempt, "id">) };
}

export async function listUserExamAttempts(userId: string): Promise<ExamAttempt[]> {
  if (!isFirebaseConfigured) return [];
  const db = getFirebaseDb();
  const q = query(collection(db, "examAttempts"), where("userId", "==", userId));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<ExamAttempt, "id">) }))
    .sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
}

export async function listAllExamAttempts(): Promise<ExamAttempt[]> {
  if (!isFirebaseConfigured) return [];
  const db = getFirebaseDb();
  const snap = await getDocs(collection(db, "examAttempts"));
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<ExamAttempt, "id">) }))
    .sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
}

export async function deleteExamAttempt(id: string): Promise<void> {
  const db = getFirebaseDb();
  await deleteDoc(doc(db, "examAttempts", id));
}

export async function updateExamAttemptGrade(
  id: string,
  patch: Partial<
    Pick<
      ExamAttempt,
      | "essayGrades"
      | "earnedScore"
      | "score"
      | "correctCount"
      | "passed"
      | "gradingStatus"
      | "teacherNote"
      | "gradedAt"
      | "gradedByAdmin"
      | "studentSeenGrade"
    >
  >
): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(
    doc(db, "examAttempts", id),
    stripUndefined(patch as unknown as Record<string, unknown>)
  );
}

export async function markAttemptGradeSeen(id: string): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "examAttempts", id), {
    studentSeenGrade: true,
  });
}

export async function listAllEnrollments(): Promise<Enrollment[]> {
  if (!isFirebaseConfigured) return [];
  const db = getFirebaseDb();
  const snap = await getDocs(collection(db, "enrollments"));
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<Enrollment, "id">) }))
    .sort((a, b) => (b.enrolledAt || 0) - (a.enrolledAt || 0));
}

// ==========================================
// PRACTICE BANKS (Kho luyện tập tăng cường)
// ==========================================
export async function listPracticeBanks(
  onlyPublished = false
): Promise<PracticeBank[]> {
  if (!isFirebaseConfigured) return [];
  const db = getFirebaseDb();
  const colRef = collection(db, "practiceBanks");
  const q = onlyPublished
    ? query(colRef, where("isPublished", "==", true))
    : colRef;
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<PracticeBank, "id">) }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function createPracticeBank(
  data: Omit<PracticeBank, "id" | "totalQuestions" | "createdAt" | "updatedAt">
): Promise<string> {
  const db = getFirebaseDb();
  const now = Date.now();
  const totalQuestions = data.topics.reduce(
    (sum, t) => sum + (t.questions?.length || 0),
    0
  );
  const ref = await addDoc(
    collection(db, "practiceBanks"),
    stripUndefined({
      ...data,
      totalQuestions,
      createdAt: now,
      updatedAt: now,
    })
  );
  return ref.id;
}

export async function updatePracticeBank(
  id: string,
  data: Partial<Omit<PracticeBank, "id" | "createdAt">>
): Promise<void> {
  const db = getFirebaseDb();
  const payload: Record<string, unknown> = {
    ...data,
    updatedAt: Date.now(),
  };
  if (data.topics) {
    payload.totalQuestions = data.topics.reduce(
      (sum, t) => sum + (t.questions?.length || 0),
      0
    );
  }
  await updateDoc(doc(db, "practiceBanks", id), stripUndefined(payload));
}

export async function deletePracticeBank(id: string): Promise<void> {
  const db = getFirebaseDb();
  await deleteDoc(doc(db, "practiceBanks", id));
}

// ==========================================
// PRACTICE USER PROGRESS
// ==========================================
export async function listUserPracticeProgress(
  userId: string
): Promise<PracticeUserProgress[]> {
  if (!isFirebaseConfigured) return [];
  const db = getFirebaseDb();
  const q = query(
    collection(db, "practiceProgress"),
    where("userId", "==", userId)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<PracticeUserProgress, "id">),
  }));
}

export async function savePracticeUserProgress(
  progress: PracticeUserProgress
): Promise<void> {
  if (!isFirebaseConfigured) return;
  const db = getFirebaseDb();
  await setDoc(doc(db, "practiceProgress", progress.id), progress, {
    merge: true,
  });
}

// ==========================================
// COURSE ACCESS CODES (Mã kích hoạt khoá học)
// Supports both Shared (1 code, many uses) and Single-use (many unique codes)
// simultaneously on the same course.
// ==========================================
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function normalizeAccessCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "-")
    .replace(/[^A-Z0-9_-]/g, "");
}

export function generateRandomAccessCode(prefix = "FPREP"): string {
  const cleanPrefix = normalizeAccessCode(prefix || "FPREP").slice(0, 12);
  const seg = (len: number) => {
    let out = "";
    for (let i = 0; i < len; i++) {
      out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    return out;
  };
  return cleanPrefix ? `${cleanPrefix}-${seg(4)}-${seg(4)}` : `${seg(4)}-${seg(4)}`;
}

export async function listCourseAccessCodes(
  courseId: string
): Promise<CourseAccessCode[]> {
  if (!isFirebaseConfigured) return [];
  const db = getFirebaseDb();
  const q = query(
    collection(db, "courseCodes"),
    where("courseId", "==", courseId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<CourseAccessCode, "id">) }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function createCourseAccessCodes(params: {
  courseId: string;
  type: CourseAccessCodeType;
  /** For type === "shared": optional custom code; auto-generated if empty */
  customCode?: string;
  /** For type === "single": number of unique codes to auto-generate (1..100) */
  quantity?: number;
  /** Prefix for auto-generated codes (default "FPREP") */
  prefix?: string;
  /** For type === "shared": 0 = unlimited, >0 = max redemptions. Ignored for "single" (always 1) */
  maxUses?: number;
  note?: string;
  expiresAt?: number;
  createdBy: string;
}): Promise<CourseAccessCode[]> {
  const db = getFirebaseDb();
  const now = Date.now();
  const count =
    params.type === "shared"
      ? 1
      : Math.min(100, Math.max(1, Math.floor(params.quantity || 1)));
  const maxUses =
    params.type === "single"
      ? 1
      : Math.max(0, Math.floor(params.maxUses || 0));

  const codesToCreate: string[] = [];
  if (params.type === "shared" && params.customCode?.trim()) {
    const normalized = normalizeAccessCode(params.customCode);
    if (normalized.length < 3) {
      throw new Error("Mã kích hoạt phải có ít nhất 3 ký tự (chữ/số).");
    }
    codesToCreate.push(normalized);
  } else {
    const used = new Set<string>();
    while (codesToCreate.length < count) {
      const candidate = generateRandomAccessCode(params.prefix || "FPREP");
      if (!used.has(candidate)) {
        used.add(candidate);
        codesToCreate.push(candidate);
      }
    }
  }

  const created: CourseAccessCode[] = [];
  for (const code of codesToCreate) {
    const id = `${params.courseId}_${code}`;
    const existing = await getDoc(doc(db, "courseCodes", id));
    if (existing.exists()) {
      if (params.type === "shared" && params.customCode?.trim()) {
        throw new Error(`Mã "${code}" đã tồn tại trong khoá học này.`);
      }
      continue;
    }

    const record: CourseAccessCode = {
      id,
      courseId: params.courseId,
      code,
      type: params.type,
      maxUses,
      usedCount: 0,
      usedBy: [],
      isActive: true,
      ...(params.note?.trim() ? { note: params.note.trim() } : {}),
      ...(params.expiresAt && params.expiresAt > 0
        ? { expiresAt: params.expiresAt }
        : {}),
      createdBy: params.createdBy,
      createdAt: now,
      updatedAt: now,
    };

    await setDoc(
      doc(db, "courseCodes", id),
      stripUndefined(record as unknown as Record<string, unknown>)
    );
    created.push(record);
  }

  return created;
}

export async function toggleCourseAccessCodeActive(
  id: string,
  isActive: boolean
): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "courseCodes", id), {
    isActive,
    updatedAt: Date.now(),
  });
}

export async function deleteCourseAccessCode(id: string): Promise<void> {
  const db = getFirebaseDb();
  await deleteDoc(doc(db, "courseCodes", id));
}

export async function redeemCourseAccessCode(params: {
  courseId: string;
  rawCode: string;
  userId: string;
  userName: string;
  userEmail: string;
}): Promise<Enrollment> {
  const db = getFirebaseDb();
  const normalized = normalizeAccessCode(params.rawCode);
  if (normalized.length < 3) {
    throw new Error("Vui lòng nhập mã kích hoạt hợp lệ.");
  }

  // If already enrolled, return immediately without burning a code
  const existingEnrollment = await getEnrollment(params.userId, params.courseId);
  if (existingEnrollment) return existingEnrollment;

  const codeId = `${params.courseId}_${normalized}`;
  const codeRef = doc(db, "courseCodes", codeId);
  const snap = await getDoc(codeRef);

  if (!snap.exists()) {
    throw new Error("Mã kích hoạt không đúng cho khoá học này.");
  }

  const data = snap.data() as CourseAccessCode;
  if (!data.isActive) {
    throw new Error("Mã kích hoạt này đã bị vô hiệu hóa.");
  }
  if (data.expiresAt && data.expiresAt > 0 && Date.now() > data.expiresAt) {
    throw new Error("Mã kích hoạt này đã hết hạn sử dụng.");
  }
  if (data.maxUses > 0 && (data.usedCount || 0) >= data.maxUses) {
    throw new Error("Mã kích hoạt này đã được sử dụng hết lượt.");
  }

  const now = Date.now();
  const nextUsedBy = [
    ...(data.usedBy || []),
    {
      userId: params.userId,
      userName: params.userName || "Học sinh",
      userEmail: params.userEmail || "",
      usedAt: now,
    },
  ];

  await updateDoc(codeRef, {
    usedCount: (data.usedCount || 0) + 1,
    usedBy: nextUsedBy,
    updatedAt: now,
  });

  return enrollInCourse(params.userId, params.courseId, normalized);
}

