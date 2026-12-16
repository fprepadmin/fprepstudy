"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Users,
  Zap,
  PlayCircle,
  FileText,
  FileCheck2,
  CheckCircle2,
  Lock,
  Loader2,
  GraduationCap,
  Clock,
  Sparkles,
  Award,
  Infinity as InfinityIcon,
  Smartphone,
  KeyRound,
  AlertCircle,
} from "lucide-react";
import {
  getCourseById,
  listLessonsByCourse,
  getEnrollment,
  enrollInCourse,
  redeemCourseAccessCode,
} from "@/lib/firestore-service";
import { useAuth } from "@/context/AuthContext";
import { ShareButton } from "@/components/ShareButton";
import { FprepLoader } from "@/components/FprepLoader";
import { optimizeImageUrl } from "@/lib/cloudinary";
import { SubjectIcon } from "@/components/SubjectIcon";
import { formatDuration } from "@/lib/utils";
import type { Course, Lesson, Enrollment } from "@/types";

/**
 * Renders structured course descriptions cleanly:
 * - Lines ending with ":" become bold section headers
 * - Lines starting with "-" or "•" become crisp checkmark bullet items
 * - Regular lines render as readable paragraphs
 */
function FormattedDescription({ text }: { text: string }) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return null;

  return (
    <div className="space-y-3">
      {lines.map((line, idx) => {
        if (/^[-•*]\s+/.test(line)) {
          const content = line.replace(/^[-•*]\s+/, "");
          const colonIdx = content.indexOf(":");
          const hasLabel = colonIdx > 0 && colonIdx < 40;
          return (
            <div
              key={idx}
              className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50/90 border border-slate-200/70"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
              <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed">
                {hasLabel ? (
                  <>
                    <strong className="text-slate-900">
                      {content.slice(0, colonIdx + 1)}
                    </strong>
                    {content.slice(colonIdx + 1)}
                  </>
                ) : (
                  content
                )}
              </p>
            </div>
          );
        }

        if (line.endsWith(":") && line.length <= 60) {
          return (
            <h3
              key={idx}
              className="font-display font-bold text-base sm:text-lg text-slate-900 pt-2 flex items-center gap-2"
            >
              <span className="w-1.5 h-5 rounded-full bg-indigo-600 inline-block" />
              {line.slice(0, -1)}
            </h3>
          );
        }

        return (
          <p
            key={idx}
            className="text-sm sm:text-[15px] text-slate-600 leading-relaxed"
          >
            {line}
          </p>
        );
      })}
    </div>
  );
}

export function CourseDetailClient({ courseId }: { courseId: string }) {
  const router = useRouter();
  const { user, profile, isAdmin } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [accessCodeInput, setAccessCodeInput] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [c, l] = await Promise.all([
          getCourseById(courseId),
          listLessonsByCourse(courseId),
        ]);
        if (!mounted) return;
        setCourse(c);
        setLessons(l);

        if (user && c) {
          const enr = await getEnrollment(user.uid, c.id);
          if (mounted) setEnrollment(enr);
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [courseId, user]);

  const availableSubjects = useMemo(() => {
    const counts = new Map<string, number>();
    lessons.forEach((l) => {
      if (l.subject?.trim()) {
        const s = l.subject.trim();
        counts.set(s, (counts.get(s) || 0) + 1);
      }
    });
    return Array.from(counts.entries());
  }, [lessons]);

  const filteredLessons = useMemo(() => {
    if (selectedSubject === "all") return lessons;
    return lessons.filter((l) => l.subject?.trim() === selectedSubject);
  }, [lessons, selectedSubject]);

  const groupedChapters = useMemo(() => {
    const map = new Map<string, Lesson[]>();
    filteredLessons.forEach((lesson) => {
      const partPrefix = lesson.partTitle?.trim()
        ? `${lesson.partTitle.trim()} › `
        : "";
      const ch = `${partPrefix}${lesson.chapterTitle?.trim() || "Nội dung khoá học"}`;
      if (!map.has(ch)) map.set(ch, []);
      map.get(ch)!.push(lesson);
    });
    return Array.from(map.entries());
  }, [filteredLessons]);

  const totalMinutes = useMemo(
    () => lessons.reduce((acc, l) => acc + (l.durationMinutes || 0), 0),
    [lessons]
  );

  const canLearnImmediately = Boolean(
    (!course?.requireAccessCode && course?.allowGuestAccess) ||
      enrollment ||
      isAdmin
  );

  const handleEnroll = async () => {
    if (!course) return;
    if (!user) {
      router.push("/login");
      return;
    }
    if (course.requireAccessCode && !isAdmin) {
      setCodeError("Khoá học này yêu cầu nhập mã kích hoạt.");
      return;
    }
    setEnrolling(true);
    try {
      const enr = await enrollInCourse(user.uid, course.id);
      setEnrollment(enr);
      setCourse((prev) =>
        prev ? { ...prev, enrolledCount: (prev.enrolledCount || 0) + 1 } : prev
      );
      router.push(`/courses/${course.id}/learn`);
    } catch (err) {
      console.error(err);
    } finally {
      setEnrolling(false);
    }
  };

  const handleActivateWithCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course) return;
    if (!user) {
      router.push("/login");
      return;
    }
    setCodeError(null);
    setEnrolling(true);
    try {
      const enr = await redeemCourseAccessCode({
        courseId: course.id,
        rawCode: accessCodeInput,
        userId: user.uid,
        userName: profile?.displayName || user.displayName || "Học sinh",
        userEmail: profile?.email || user.email || "",
      });
      setEnrollment(enr);
      setCourse((prev) =>
        prev ? { ...prev, enrolledCount: (prev.enrolledCount || 0) + 1 } : prev
      );
      router.push(`/courses/${course.id}/learn`);
    } catch (err) {
      setCodeError(
        err instanceof Error ? err.message : "Kích hoạt mã thất bại. Vui lòng thử lại."
      );
    } finally {
      setEnrolling(false);
    }
  };

  if (loading) {
    return (
      <FprepLoader
        fullscreen
        subtext="Đang mở nội dung khoá học cho bạn nè..."
      />
    );
  }

  if (!course) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4">
        <GraduationCap className="w-12 h-12 text-slate-300 mx-auto" />
        <h1 className="text-xl font-bold text-slate-900">Không tìm thấy khoá học</h1>
        <Link
          href="/chuc-nang/khoa-hoc"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại danh sách khoá học
        </Link>
      </div>
    );
  }

  const isExamPrep = course.courseType === "exam_prep";
  const summaryText =
    course.shortDescription?.trim() ||
    course.description?.split(/\r?\n/)[0] ||
    "";

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb */}
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/chuc-nang/khoa-hoc"
          className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Tất cả khoá học</span>
        </Link>
        <ShareButton
          title={course.title}
          text={course.shortDescription || course.description}
        />
      </div>

      {/* BALANCED HERO CARD (ZERO EMPTY WHITESPACE) */}
      <div className="relative overflow-hidden bg-white rounded-[2rem] border border-slate-200/80 shadow-soft p-6 sm:p-8">
        <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-indigo-500/[0.06] blur-3xl" />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-center">
          {/* Left: Info + Stats + Primary CTAs (7 cols) */}
          <div className="lg:col-span-7 space-y-5 order-2 lg:order-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={
                  isExamPrep
                    ? "px-3 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-800"
                    : "px-3 py-1 rounded-full text-xs font-extrabold bg-indigo-100 text-indigo-800"
                }
              >
                {isExamPrep ? "Khoá luyện đề" : "Khoá học bài giảng"}
              </span>
              <span className="inline-flex items-center gap-1.5 pl-1 pr-3 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                <SubjectIcon subject={course.category} size="sm" className="w-5 h-5 rounded-full border-0" />
                {course.category || "Tổng hợp"}
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                {course.level}
              </span>
              {course.requireAccessCode ? (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-900">
                  <KeyRound className="w-3.5 h-3.5 text-amber-700" />
                  Cần mã kích hoạt
                </span>
              ) : (
                course.allowGuestAccess && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800">
                    <Zap className="w-3.5 h-3.5 fill-emerald-600 text-emerald-600" />
                    Học ngay không cần đăng nhập
                  </span>
                )
              )}
            </div>

            <div className="space-y-2.5">
              <h1 className="font-display text-2xl sm:text-3xl lg:text-[34px] font-bold text-slate-900 leading-tight">
                {course.title}
              </h1>
              {summaryText && (
                <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
                  {summaryText}
                </p>
              )}
            </div>

            {/* Clean Meta Pills */}
            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <BookOpen className="w-4 h-4 text-indigo-600" />
                {lessons.length} {isExamPrep ? "đề luyện" : "bài học"}
              </span>
              {totalMinutes > 0 && !isExamPrep && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <Clock className="w-4 h-4 text-indigo-600" />
                  {formatDuration(totalMinutes)}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <Users className="w-4 h-4 text-indigo-600" />
                {course.enrolledCount || 0} học viên
              </span>
              {course.instructorName && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <Award className="w-4 h-4 text-amber-500" />
                  {course.instructorName}
                </span>
              )}
            </div>

            {/* Enrollment Progress */}
            {enrollment && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between text-sm font-bold text-emerald-800">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Bạn đã đăng ký khoá học này
                  </span>
                  <span>{enrollment.progressPercent || 0}%</span>
                </div>
                <div className="w-full h-2.5 bg-emerald-200/70 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all"
                    style={{ width: `${enrollment.progressPercent || 0}%` }}
                  />
                </div>
              </div>
            )}

            {/* Primary Action Buttons OR Access Code Activation Form */}
            {course.requireAccessCode && !canLearnImmediately ? (
              <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-3">
                <div className="flex items-center gap-2 text-amber-950 font-extrabold text-sm">
                  <KeyRound className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Khoá học này yêu cầu mã kích hoạt để mở khoá</span>
                </div>
                {user ? (
                  <form
                    onSubmit={handleActivateWithCode}
                    className="flex flex-col sm:flex-row gap-2.5"
                  >
                    <input
                      type="text"
                      required
                      value={accessCodeInput}
                      onChange={(e) => {
                        setAccessCodeInput(e.target.value.toUpperCase());
                        if (codeError) setCodeError(null);
                      }}
                      placeholder="Nhập mã kích hoạt (VD: FPREP-XXXX-XXXX)"
                      className="flex-1 px-4 py-3 rounded-xl border-2 border-amber-300 bg-white text-sm font-mono font-extrabold uppercase tracking-wider text-slate-900 placeholder:font-sans placeholder:font-medium placeholder:tracking-normal placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      type="submit"
                      disabled={enrolling || !accessCodeInput.trim()}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 text-white font-extrabold text-sm hover:brightness-110 shadow-sm cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {enrolling ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <KeyRound className="w-4 h-4" />
                      )}
                      <span>Kích hoạt ngay</span>
                    </button>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      href="/login"
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 text-white font-extrabold text-sm hover:bg-indigo-700 shadow-sm"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>Đăng nhập Google để nhập mã kích hoạt</span>
                    </Link>
                  </div>
                )}
                {codeError && (
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{codeError}</span>
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {canLearnImmediately ? (
                  <Link
                    href={`/courses/${course.id}/learn`}
                    className="shine flex-1 sm:flex-none inline-flex items-center justify-center gap-2 h-13 px-7 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-bold text-base hover:brightness-110 shadow-glow transition-all"
                  >
                    <PlayCircle className="w-5 h-5" />
                    <span>
                      {enrollment
                        ? "Tiếp tục học ngay"
                        : isExamPrep
                        ? "Vào luyện đề ngay"
                        : "Học ngay miễn phí"}
                    </span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={enrolling}
                    onClick={handleEnroll}
                    className="shine flex-1 sm:flex-none inline-flex items-center justify-center gap-2 h-13 px-7 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-bold text-base hover:brightness-110 shadow-glow transition-all disabled:opacity-60 cursor-pointer"
                  >
                    {enrolling ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <GraduationCap className="w-5 h-5" />
                    )}
                    <span>
                      {user ? "Đăng ký khoá học ngay" : "Đăng nhập Google để đăng ký"}
                    </span>
                  </button>
                )}

                {!course.requireAccessCode &&
                  course.allowGuestAccess &&
                  !enrollment &&
                  user && (
                    <button
                      type="button"
                      disabled={enrolling}
                      onClick={handleEnroll}
                      className="inline-flex items-center justify-center gap-2 h-13 px-5 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-sm hover:bg-emerald-100 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Lưu vào Khoá học của tôi</span>
                    </button>
                  )}

                <ShareButton
                  title={course.title}
                  text={course.shortDescription}
                  size="lg"
                />
              </div>
            )}
          </div>

          {/* Right: Strict 16:9 Thumbnail + Quick Perks Strip (5 cols) */}
          <div className="lg:col-span-5 space-y-3 order-1 lg:order-2">
            <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-slate-100 border border-slate-200/80 shadow-lift">
              {course.thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={optimizeImageUrl(course.thumbnailUrl, { width: 960, height: 540, crop: "fill" })}
                  alt={course.title}
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center text-white">
                  <GraduationCap className="w-16 h-16 opacity-80" />
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 py-2.5 px-2">
                <InfinityIcon className="w-4 h-4 text-indigo-600 mx-auto mb-1" />
                <p className="text-[11px] font-bold text-slate-700">Học không giới hạn</p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 py-2.5 px-2">
                <Sparkles className="w-4 h-4 text-emerald-600 mx-auto mb-1" />
                <p className="text-[11px] font-bold text-slate-700">Chấm điểm tức thì</p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 py-2.5 px-2">
                <Smartphone className="w-4 h-4 text-sky-600 mx-auto mb-1" />
                <p className="text-[11px] font-bold text-slate-700">Mọi thiết bị</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* STRUCTURED DESCRIPTION CARD */}
      {course.description && (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-soft space-y-4">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
            Giới thiệu chi tiết
          </h2>
          <FormattedDescription text={course.description} />
        </div>
      )}

      {/* CURRICULUM / EXAM SETS LIST */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 space-y-6 shadow-soft">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
            {isExamPrep
              ? `Danh sách đề luyện (${lessons.length} đề)`
              : `Nội dung chương trình học (${lessons.length} bài)`}
          </h2>
        </div>

        {availableSubjects.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedSubject("all")}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                selectedSubject === "all"
                  ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              Tất cả môn ({lessons.length})
            </button>
            {availableSubjects.map(([subj, count]) => (
              <button
                key={subj}
                type="button"
                onClick={() => setSelectedSubject(subj)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                  selectedSubject === subj
                    ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                    : "bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40"
                }`}
              >
                {subj} ({count})
              </button>
            ))}
          </div>
        )}

        {filteredLessons.length === 0 ? (
          <p className="text-slate-500 text-sm py-6 text-center">
            {isExamPrep
              ? "Khoá luyện đề đang được cập nhật đề mới."
              : "Khoá học đang được cập nhật bài học."}
          </p>
        ) : isExamPrep ? (
          <div className="space-y-3">
            {filteredLessons.map((item, idx) => {
              // Strict login gate: if course requires login, NEVER allow guest preview or exam start
              const isUnlocked = course.allowGuestAccess
                ? Boolean(canLearnImmediately || item.isFreePreview)
                : Boolean(user && (enrollment || isAdmin));
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-indigo-200 hover:bg-indigo-50/20 transition-all"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-extrabold">
                        Đề {idx + 1}
                      </span>
                      {item.subject && (
                        <span className="px-2.5 py-0.5 rounded-lg bg-sky-50 text-sky-700 border border-sky-200/70 text-xs font-extrabold">
                          {item.subject}
                        </span>
                      )}
                      {item.chapterTitle && (
                        <span className="px-2.5 py-0.5 rounded-lg bg-amber-50 text-amber-800 text-xs font-bold">
                          {item.chapterTitle}
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-base text-slate-900">
                      {item.title}
                    </h3>
                  </div>

                  {isUnlocked ? (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {item.examId && (
                        <Link
                          href={
                            item.examMode === "quizizz"
                              ? `/exams/${item.examId}?mode=quizizz&courseId=${course.id}&lessonId=${item.id}`
                              : `/exams/${item.examId}?courseId=${course.id}&lessonId=${item.id}`
                          }
                          className={
                            item.examMode === "quizizz"
                              ? "inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-violet-600 text-white font-bold text-xs sm:text-sm hover:bg-violet-700 transition-colors"
                              : "inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs sm:text-sm hover:bg-emerald-700 transition-colors"
                          }
                        >
                          <FileCheck2 className="w-4 h-4" />
                          {item.examMode === "quizizz"
                            ? "Ôn tập Quizizz"
                            : "Làm đề ngay"}
                        </Link>
                      )}
                      {(item.videoUrl || item.documentUrl) && (
                        <Link
                          href={`/courses/${course.id}/learn?lessonId=${item.id}`}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-50 text-indigo-700 font-bold text-xs sm:text-sm hover:bg-indigo-100 transition-colors"
                        >
                          <PlayCircle className="w-4 h-4" />
                          {item.videoUrl ? "Xem video giải" : "Xem đề PDF"}
                        </Link>
                      )}
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 text-slate-500 text-xs font-bold shrink-0">
                      <Lock className="w-3.5 h-3.5" />
                      {user ? "Đăng ký khoá để mở" : "Đăng nhập để làm đề"}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-5">
            {groupedChapters.map(([chapter, chapterLessons]) => (
              <div
                key={chapter}
                className="rounded-2xl border border-slate-200 overflow-hidden"
              >
                <div className="bg-slate-50 px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="font-bold text-slate-800">{chapter}</h3>
                  <span className="text-xs font-semibold text-slate-500">
                    {chapterLessons.length} bài học
                  </span>
                </div>
                <div className="divide-y divide-slate-100">
                  {chapterLessons.map((lesson, idx) => {
                    const isCompleted = enrollment?.completedLessonIds?.includes(
                      lesson.id
                    );
                    const isUnlocked = course.allowGuestAccess
                      ? Boolean(canLearnImmediately || lesson.isFreePreview)
                      : Boolean(user && (enrollment || isAdmin));

                    return (
                      <div
                        key={lesson.id}
                        className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div className="mt-0.5 shrink-0">
                            {isCompleted ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                            ) : isUnlocked ? (
                              <PlayCircle className="w-5 h-5 text-indigo-600" />
                            ) : (
                              <Lock className="w-5 h-5 text-slate-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 text-sm sm:text-base">
                              Bài {idx + 1}: {lesson.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-2.5 mt-1 text-xs text-slate-500">
                              {lesson.durationMinutes > 0 && (
                                <span>{formatDuration(lesson.durationMinutes)}</span>
                              )}
                              {lesson.documentUrl && (
                                <span className="inline-flex items-center gap-1 text-blue-600 font-semibold">
                                  <FileText className="w-3.5 h-3.5" />
                                  Tài liệu
                                </span>
                              )}
                              {lesson.examId && (
                                <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                                  <FileCheck2 className="w-3.5 h-3.5" />
                                  Có đề kiểm tra
                                </span>
                              )}
                              {lesson.isFreePreview && !canLearnImmediately && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold">
                                  Học thử miễn phí
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {isUnlocked && (
                          <Link
                            href={`/courses/${course.id}/learn?lessonId=${lesson.id}`}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-bold text-xs sm:text-sm hover:bg-indigo-100 transition-colors shrink-0"
                          >
                            Vào học
                          </Link>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
