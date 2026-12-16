"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  PlayCircle,
  FileText,
  FileCheck2,
  X,
  Loader2,
  FolderTree,
  Save,
  ChevronDown,
  ChevronRight,
  UserCheck,
  Video,
} from "lucide-react";
import { AdminGuard } from "@/components/AdminGuard";
import { CloudinaryUploadField } from "@/components/CloudinaryUploadField";
import { SUBJECT_NAMES } from "@/lib/constants";
import {
  getCourseById,
  updateCourse,
  listLessonsByCourse,
  createLesson,
  updateLesson,
  deleteLesson,
  listExams,
  updateExam,
} from "@/lib/firestore-service";
import type {
  Course,
  CoursePartStructure,
  Lesson,
  Exam,
  ExamPlayMode,
} from "@/types";

const EMPTY_LESSON = {
  partTitle: "",
  subject: "",
  chapterTitle: "",
  title: "",
  description: "",
  order: 1,
  videoUrl: "",
  documentUrl: "",
  documentName: "",
  content: "",
  durationMinutes: 15,
  examId: "",
  examMode: "exam" as ExamPlayMode,
  isFreePreview: false,
};

export default function AdminCourseLessonsPage() {
  const params = useParams<{ id: string }>();
  const courseId = params.id;

  const [course, setCourse] = useState<Course | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);

  // Structure state (Phần > Chương) for standard courses
  const [structure, setStructure] = useState<CoursePartStructure[]>([]);
  const [structureOpen, setStructureOpen] = useState(true);
  const [savingStructure, setSavingStructure] = useState(false);
  const [newPartTitle, setNewPartTitle] = useState("");
  const [newChapterByPart, setNewChapterByPart] = useState<Record<string, string>>({});

  // Lesson modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_LESSON);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [c, l, ex] = await Promise.all([
        getCourseById(courseId),
        listLessonsByCourse(courseId),
        listExams(false),
      ]);
      setCourse(c);
      setLessons(l);
      setExams(ex);
      if (c?.curriculumStructure && c.curriculumStructure.length > 0) {
        setStructure(c.curriculumStructure);
      } else {
        setStructure([]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const isExamPrep = course?.courseType === "exam_prep";

  // Structure helpers
  const persistStructure = async (next: CoursePartStructure[]) => {
    setStructure(next);
    setSavingStructure(true);
    try {
      await updateCourse(courseId, { curriculumStructure: next });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Lưu cấu trúc thất bại");
    } finally {
      setSavingStructure(false);
    }
  };

  const handleAddPart = () => {
    const title = newPartTitle.trim();
    if (!title) return;
    const next: CoursePartStructure[] = [
      ...structure,
      { id: `part_${Date.now()}`, title, chapters: [] },
    ];
    setNewPartTitle("");
    persistStructure(next);
  };

  const handleRemovePart = (partId: string) => {
    if (!window.confirm("Xóa phần này khỏi cấu trúc?")) return;
    persistStructure(structure.filter((p) => p.id !== partId));
  };

  const handleAddChapter = (partId: string) => {
    const ch = (newChapterByPart[partId] || "").trim();
    if (!ch) return;
    const next = structure.map((p) =>
      p.id === partId ? { ...p, chapters: [...p.chapters, ch] } : p
    );
    setNewChapterByPart((prev) => ({ ...prev, [partId]: "" }));
    persistStructure(next);
  };

  const handleRemoveChapter = (partId: string, chIdx: number) => {
    const next = structure.map((p) =>
      p.id === partId
        ? { ...p, chapters: p.chapters.filter((_, i) => i !== chIdx) }
        : p
    );
    persistStructure(next);
  };

  // Chapters available for currently selected part in modal
  const chaptersForSelectedPart = useMemo(() => {
    const part = structure.find((p) => p.title === form.partTitle);
    return part?.chapters || [];
  }, [structure, form.partTitle]);

  const openCreate = () => {
    setEditingId(null);
    const defaultPart = structure[0]?.title || "";
    const defaultChapter = structure[0]?.chapters[0] || "";
    setForm({
      ...EMPTY_LESSON,
      order: lessons.length + 1,
      partTitle: isExamPrep ? "" : defaultPart,
      chapterTitle: isExamPrep ? "" : defaultChapter,
      title: isExamPrep ? `Đề số ${String(lessons.length + 1).padStart(2, "0")}` : "",
    });
    setModalOpen(true);
  };

  const openEdit = (lesson: Lesson) => {
    setEditingId(lesson.id);
    setForm({
      partTitle: lesson.partTitle || "",
      subject: lesson.subject || "",
      chapterTitle: lesson.chapterTitle || "",
      title: lesson.title,
      description: lesson.description || "",
      order: lesson.order || 1,
      videoUrl: lesson.videoUrl || "",
      documentUrl: lesson.documentUrl || "",
      documentName: lesson.documentName || "",
      content: lesson.content || "",
      durationMinutes: lesson.durationMinutes || 0,
      examId: lesson.examId || "",
      examMode: lesson.examMode || "exam",
      isFreePreview: Boolean(lesson.isFreePreview),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const payload = {
        courseId,
        partTitle: isExamPrep ? undefined : form.partTitle.trim() || undefined,
        subject: form.subject.trim() || undefined,
        chapterTitle: isExamPrep
          ? form.chapterTitle.trim() || "Đề luyện tập"
          : form.chapterTitle.trim() || "Nội dung chính",
        title: form.title.trim(),
        description: form.description.trim(),
        order: Number(form.order) || 1,
        videoUrl: form.videoUrl.trim() || undefined,
        documentUrl: form.documentUrl.trim() || undefined,
        documentName: form.documentName.trim() || undefined,
        content: isExamPrep ? undefined : form.content.trim() || undefined,
        durationMinutes: isExamPrep ? 0 : Number(form.durationMinutes) || 0,
        examId: form.examId || undefined,
        examMode: form.examId ? form.examMode : undefined,
        isFreePreview: course?.allowGuestAccess
          ? isExamPrep
            ? true
            : form.isFreePreview
          : false,
      };

      if (editingId) {
        await updateLesson(editingId, payload);
      } else {
        await createLesson(payload);
      }

      // Automatically mark attached exam as belonging to this course & sync guest-access policy
      if (form.examId) {
        try {
          await updateExam(form.examId, {
            isStandalone: false,
            courseId,
            ...(course && !course.allowGuestAccess
              ? { allowGuestAccess: false }
              : {}),
          });
        } catch (syncErr) {
          console.error("Could not sync exam courseId:", syncErr);
        }
      }

      setModalOpen(false);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Lưu thất bại");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (lesson: Lesson) => {
    if (!window.confirm(`Xóa "${lesson.title}"?`)) return;
    try {
      await deleteLesson(lesson.id, courseId);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Xóa thất bại");
    }
  };

  return (
    <AdminGuard>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin/courses"
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-indigo-600"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại Quản lý Khoá học</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/admin/courses/${courseId}/students`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 text-emerald-700 font-bold text-xs sm:text-sm hover:bg-emerald-100"
            >
              <UserCheck className="w-4 h-4" />
              <span>Học viên</span>
            </Link>
            <Link
              href={`/admin/courses/${courseId}/codes`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 text-amber-800 font-bold text-xs sm:text-sm hover:bg-amber-100"
            >
              <span>Mã kích hoạt</span>
            </Link>
          </div>
        </div>

        {/* Header Card */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-soft">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-indigo-600">
              {isExamPrep ? "Khoá luyện đề (Gọn nhẹ)" : "Khoá học bài giảng (Phần > Chương > Bài)"}
            </span>
            <h1 className="text-2xl font-bold text-slate-900 mt-0.5">
              {course?.title || "Đang tải..."}
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {isExamPrep
                ? "Chỉ cần nhập đề số mấy, đề của ai / nguồn đề, gắn đề thi và video chữa (nếu có)."
                : "Thiết lập sẵn Phần > Chương bên dưới, sau đó khi thêm bài học chỉ cần chọn và nhập nội dung."}
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-2xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 shadow-glow cursor-pointer shrink-0"
          >
            <Plus className="w-5 h-5" />
            <span>{isExamPrep ? "Thêm đề luyện mới" : "Thêm bài học mới"}</span>
          </button>
        </div>

        {/* PART > CHAPTER STRUCTURE MANAGER (ONLY FOR STANDARD COURSES) */}
        {!isExamPrep && course && (
          <div className="bg-white rounded-3xl border border-indigo-200/80 overflow-hidden shadow-soft">
            <button
              type="button"
              onClick={() => setStructureOpen((v) => !v)}
              className="w-full px-6 py-4 bg-indigo-50/60 flex items-center justify-between text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <FolderTree className="w-5 h-5 text-indigo-600" />
                <div>
                  <h2 className="font-display font-bold text-base text-slate-900">
                    Cấu trúc Phần &gt; Chương ({structure.length} phần)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Tạo sẵn các Phần và Chương ở đây để chọn nhanh khi thêm bài học.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {savingStructure && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Đang lưu...
                  </span>
                )}
                {structureOpen ? (
                  <ChevronDown className="w-5 h-5 text-slate-400" />
                ) : (
                  <ChevronRight className="w-5 h-5 text-slate-400" />
                )}
              </div>
            </button>

            {structureOpen && (
              <div className="p-5 sm:p-6 space-y-4">
                {/* Add New Part */}
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={newPartTitle}
                    onChange={(e) => setNewPartTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddPart();
                      }
                    }}
                    placeholder="Nhập tên Phần mới (VD: Phần 1: Đại số & Giải tích)..."
                    className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddPart}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    Thêm Phần
                  </button>
                </div>

                {structure.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">
                    Chưa thiết lập Phần nào. Hãy thêm Phần đầu tiên ở ô trên!
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {structure.map((part, pIdx) => (
                      <div
                        key={part.id}
                        className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-bold text-sm text-indigo-900">
                            {pIdx + 1}. {part.title}
                          </h3>
                          <button
                            type="button"
                            onClick={() => handleRemovePart(part.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Xóa phần"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Chapters chips */}
                        <div className="flex flex-wrap gap-1.5">
                          {part.chapters.length === 0 ? (
                            <span className="text-xs text-slate-400">
                              Chưa có chương nào
                            </span>
                          ) : (
                            part.chapters.map((ch, chIdx) => (
                              <span
                                key={`${part.id}_${chIdx}`}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700"
                              >
                                <span>{ch}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveChapter(part.id, chIdx)}
                                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))
                          )}
                        </div>

                        {/* Add Chapter input */}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={newChapterByPart[part.id] || ""}
                            onChange={(e) =>
                              setNewChapterByPart((prev) => ({
                                ...prev,
                                [part.id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddChapter(part.id);
                              }
                            }}
                            placeholder="Thêm Chương (VD: Chương 1: Hàm số)..."
                            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:border-indigo-500"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddChapter(part.id)}
                            className="px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-bold cursor-pointer shrink-0"
                          >
                            + Chương
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* LESSONS / EXAM SETS LIST */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-24 rounded-2xl bg-white animate-pulse" />
            ))}
          </div>
        ) : lessons.length === 0 ? (
          <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-3">
            <PlayCircle className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="font-bold text-slate-700">
              {isExamPrep ? "Chưa có đề luyện nào trong khoá" : "Chưa có bài học nào"}
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {isExamPrep ? "Thêm đề đầu tiên" : "Thêm bài học đầu tiên"}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {lessons.map((lesson) => {
              const linkedExam = exams.find((ex) => ex.id === lesson.examId);
              return (
                <div
                  key={lesson.id}
                  className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-soft"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                      <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700">
                        #{lesson.order}
                      </span>
                      {lesson.subject && (
                        <span className="px-2.5 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200/70">
                          {lesson.subject}
                        </span>
                      )}
                      {isExamPrep ? (
                        lesson.chapterTitle && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-50 text-amber-800">
                            <UserCheck className="w-3.5 h-3.5" />
                            {lesson.chapterTitle}
                          </span>
                        )
                      ) : (
                        <>
                          {lesson.partTitle && (
                            <span className="px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700">
                              {lesson.partTitle}
                            </span>
                          )}
                          <span className="text-slate-600">{lesson.chapterTitle}</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-bold text-base text-slate-900">
                      {lesson.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      {lesson.videoUrl && (
                        <span className="inline-flex items-center gap-1 text-indigo-600 font-semibold">
                          <Video className="w-3.5 h-3.5" />
                          {isExamPrep ? "Có video giải" : "Video bài giảng"}
                        </span>
                      )}
                      {lesson.documentUrl && (
                        <span className="inline-flex items-center gap-1 text-sky-600 font-semibold">
                          <FileText className="w-3.5 h-3.5" />
                          {isExamPrep ? "File đề PDF" : "Tài liệu"}
                        </span>
                      )}
                      {linkedExam && (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                          <FileCheck2 className="w-3.5 h-3.5" /> Đề: {linkedExam.title}
                          <span
                            className={
                              lesson.examMode === "quizizz"
                                ? "ml-1 px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 text-[10px] font-extrabold"
                                : "ml-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-extrabold"
                            }
                          >
                            {lesson.examMode === "quizizz" ? "Quizizz" : "Thi thử"}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(lesson)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs sm:text-sm hover:bg-slate-200 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                      <span>Sửa</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(lesson)}
                      className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-rose-50 text-rose-700 font-bold text-xs sm:text-sm hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* MODAL WITH CLEAN OVERFLOW-HIDDEN ROUNDED SHELL */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200">
              {/* Fixed Modal Header */}
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
                <h2 className="text-xl font-bold text-slate-900">
                  {isExamPrep
                    ? editingId
                      ? "Chỉnh sửa đề luyện"
                      : "Thêm đề luyện mới"
                    : editingId
                    ? "Chỉnh sửa bài học"
                    : "Thêm bài học mới"}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Modal Body */}
              <form
                onSubmit={handleSubmit}
                className="flex-1 overflow-y-auto p-6 space-y-5"
              >
                {isExamPrep ? (
                  /* ================= STREAMLINED EXAM PREP FORM ================= */
                  <>
                    <div className="space-y-1.5">
                      <label className="block text-sm font-semibold text-slate-700">
                        Chọn đề từ kho đề thi (tự động lấy tên đề)
                      </label>
                      <select
                        value={form.examId}
                        onChange={(e) => {
                          const nextExamId = e.target.value;
                          const pickedExam = exams.find(
                            (ex) => ex.id === nextExamId
                          );
                          setForm((prev) => ({
                            ...prev,
                            examId: nextExamId,
                            title: pickedExam ? pickedExam.title : prev.title,
                            subject: pickedExam?.category
                              ? pickedExam.category
                              : prev.subject,
                            durationMinutes: pickedExam?.durationMinutes
                              ? pickedExam.durationMinutes
                              : prev.durationMinutes,
                          }));
                        }}
                        className="w-full px-4 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50/40 text-sm font-semibold text-slate-900 focus:outline-none focus:border-indigo-500"
                      >
                        <option value="">-- Chọn đề từ kho đề thi --</option>
                        {exams.map((ex) => (
                          <option key={ex.id} value={ex.id}>
                            {ex.title} ({ex.questionCount || ex.questions?.length || 0} câu)
                          </option>
                        ))}
                      </select>

                      {form.examId && (
                        <div className="pt-2 space-y-1.5">
                          <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500">
                            Chế độ làm bài (cố định cho học sinh — chọn 1 trong 2)
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                setForm({ ...form, examMode: "exam" })
                              }
                              className={`text-left p-3 rounded-2xl border-2 transition-all cursor-pointer ${
                                form.examMode === "exam"
                                  ? "border-emerald-600 bg-emerald-50/80"
                                  : "border-slate-200 bg-white hover:border-slate-300"
                              }`}
                            >
                              <p className="text-xs sm:text-sm font-extrabold text-slate-900">
                                Thi thử bấm giờ
                              </p>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                Phòng thi tập trung, đủ 4 dạng thức kể cả tự luận.
                              </p>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setForm({ ...form, examMode: "quizizz" })
                              }
                              className={`text-left p-3 rounded-2xl border-2 transition-all cursor-pointer ${
                                form.examMode === "quizizz"
                                  ? "border-violet-600 bg-violet-50/80"
                                  : "border-slate-200 bg-white hover:border-slate-300"
                              }`}
                            >
                              <p className="text-xs sm:text-sm font-extrabold text-slate-900">
                                Ôn tập kiểu Quizizz
                              </p>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                Làm hiện kết quả ngay · Streak · Chỉ 3 dạng (bỏ tự luận).
                              </p>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="sm:col-span-2 space-y-1.5">
                        <label className="block text-sm font-semibold text-slate-700">
                          Tên đề hiển thị *{" "}
                          <span className="text-xs font-normal text-slate-400">
                            (tự điền khi chọn đề, sửa nếu muốn)
                          </span>
                        </label>
                        <input
                          required
                          type="text"
                          value={form.title}
                          onChange={(e) =>
                            setForm({ ...form, title: e.target.value })
                          }
                          placeholder="Chọn đề ở trên hoặc tự nhập tên đề..."
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-sm font-semibold text-slate-700">
                          Thứ tự
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={form.order}
                          onChange={(e) =>
                            setForm({ ...form, order: Number(e.target.value) })
                          }
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-sm font-semibold text-slate-700">
                          Đề của ai / Nguồn đề
                        </label>
                        <input
                          type="text"
                          value={form.chapterTitle}
                          onChange={(e) =>
                            setForm({ ...form, chapterTitle: e.target.value })
                          }
                          placeholder="VD: Sở GD&ĐT Hà Nội, Thầy A..."
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-sm font-semibold text-slate-700">
                          Nhóm theo môn học (nếu khoá nhiều môn)
                        </label>
                        <select
                          value={form.subject}
                          onChange={(e) =>
                            setForm({ ...form, subject: e.target.value })
                          }
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-indigo-500"
                        >
                          <option value="">-- Theo môn chung của khoá --</option>
                          {SUBJECT_NAMES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <CloudinaryUploadField
                      label="Video chữa / giải đề (nếu có)"
                      value={form.videoUrl}
                      onChange={(url) => setForm({ ...form, videoUrl: url })}
                      accept="video/*"
                      folder="fprep-study/videos"
                      previewType="video"
                      placeholder="Dán link YouTube chữa đề hoặc tải video lên..."
                    />

                    <CloudinaryUploadField
                      label="File đề PDF / Đáp án chi tiết (tùy chọn)"
                      value={form.documentUrl}
                      onChange={(url, fileName) =>
                        setForm({
                          ...form,
                          documentUrl: url,
                          documentName: fileName || form.documentName,
                        })
                      }
                      accept=".pdf,.doc,.docx,image/*"
                      folder="fprep-study/documents"
                      previewType="file"
                      placeholder="Dán link PDF hoặc tải tệp lên Cloudinary..."
                    />
                  </>
                ) : (
                  /* ================= STANDARD COURSE FORM (PART > CHAPTER PICKER) ================= */
                  <>
                    <div className="space-y-1.5">
                      <label className="block text-sm font-semibold text-slate-700">
                        Nhóm theo môn học (tùy chọn — dùng khi khoá có nhiều môn)
                      </label>
                      <select
                        value={form.subject}
                        onChange={(e) =>
                          setForm({ ...form, subject: e.target.value })
                        }
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-indigo-500"
                      >
                        <option value="">-- Theo môn chung của khoá --</option>
                        {SUBJECT_NAMES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-sm font-semibold text-slate-700">
                          Chọn Phần
                        </label>
                        {structure.length > 0 ? (
                          <select
                            value={form.partTitle}
                            onChange={(e) => {
                              const nextPart = e.target.value;
                              const matched = structure.find(
                                (p) => p.title === nextPart
                              );
                              setForm({
                                ...form,
                                partTitle: nextPart,
                                chapterTitle: matched?.chapters[0] || "",
                              });
                            }}
                            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-indigo-500"
                          >
                            <option value="">-- Chọn Phần --</option>
                            {structure.map((p) => (
                              <option key={p.id} value={p.title}>
                                {p.title}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={form.partTitle}
                            onChange={(e) =>
                              setForm({ ...form, partTitle: e.target.value })
                            }
                            placeholder="VD: Phần 1: Đại số"
                            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                          />
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-sm font-semibold text-slate-700">
                          Chọn Chương
                        </label>
                        {chaptersForSelectedPart.length > 0 ? (
                          <select
                            value={form.chapterTitle}
                            onChange={(e) =>
                              setForm({ ...form, chapterTitle: e.target.value })
                            }
                            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-indigo-500"
                          >
                            <option value="">-- Chọn Chương --</option>
                            {chaptersForSelectedPart.map((ch) => (
                              <option key={ch} value={ch}>
                                {ch}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={form.chapterTitle}
                            onChange={(e) =>
                              setForm({ ...form, chapterTitle: e.target.value })
                            }
                            placeholder="VD: Chương 1: Hàm số"
                            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                          />
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                      <div className="sm:col-span-2 space-y-1.5">
                        <label className="block text-sm font-semibold text-slate-700">
                          Tiêu đề bài học *
                        </label>
                        <input
                          required
                          type="text"
                          value={form.title}
                          onChange={(e) =>
                            setForm({ ...form, title: e.target.value })
                          }
                          placeholder="VD: Bài 1 — Tính đơn điệu của hàm số"
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-sm font-semibold text-slate-700">
                          Thứ tự
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={form.order}
                          onChange={(e) =>
                            setForm({ ...form, order: Number(e.target.value) })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-sm font-semibold text-slate-700">
                          Phút
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={form.durationMinutes}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              durationMinutes: Number(e.target.value),
                            })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>

                    <CloudinaryUploadField
                      label="Video bài giảng (Link YouTube, Vimeo hoặc tải lên Cloudinary)"
                      value={form.videoUrl}
                      onChange={(url) => setForm({ ...form, videoUrl: url })}
                      accept="video/*"
                      folder="fprep-study/videos"
                      previewType="video"
                      placeholder="https://youtube.com/watch?v=... hoặc tải video lên"
                    />

                    <CloudinaryUploadField
                      label="Tài liệu bài học (PDF, Slide, Docx)"
                      value={form.documentUrl}
                      onChange={(url, fileName) =>
                        setForm({
                          ...form,
                          documentUrl: url,
                          documentName: fileName || form.documentName,
                        })
                      }
                      accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,image/*"
                      folder="fprep-study/documents"
                      previewType="file"
                      placeholder="Dán link tài liệu hoặc tải tệp lên Cloudinary..."
                    />

                    <div className="space-y-1.5">
                      <label className="block text-sm font-semibold text-slate-700">
                        Gán đề kiểm tra bài học (tùy chọn)
                      </label>
                      <select
                        value={form.examId}
                        onChange={(e) => {
                          const nextExamId = e.target.value;
                          const pickedExam = exams.find(
                            (ex) => ex.id === nextExamId
                          );
                          setForm((prev) => ({
                            ...prev,
                            examId: nextExamId,
                            title:
                              !prev.title.trim() && pickedExam
                                ? pickedExam.title
                                : prev.title,
                          }));
                        }}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-indigo-500"
                      >
                        <option value="">-- Không gán đề thi --</option>
                        {exams.map((ex) => (
                          <option key={ex.id} value={ex.id}>
                            {ex.title} ({ex.questionCount || ex.questions?.length || 0} câu)
                          </option>
                        ))}
                      </select>

                      {form.examId && (
                        <div className="pt-2 space-y-1.5">
                          <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500">
                            Chế độ làm bài (cố định cho học sinh — chọn 1 trong 2)
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                setForm({ ...form, examMode: "exam" })
                              }
                              className={`text-left p-3 rounded-2xl border-2 transition-all cursor-pointer ${
                                form.examMode === "exam"
                                  ? "border-emerald-600 bg-emerald-50/80"
                                  : "border-slate-200 bg-white hover:border-slate-300"
                              }`}
                            >
                              <p className="text-xs sm:text-sm font-extrabold text-slate-900">
                                Thi thử bấm giờ
                              </p>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                Phòng thi tập trung, đủ 4 dạng thức kể cả tự luận.
                              </p>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setForm({ ...form, examMode: "quizizz" })
                              }
                              className={`text-left p-3 rounded-2xl border-2 transition-all cursor-pointer ${
                                form.examMode === "quizizz"
                                  ? "border-violet-600 bg-violet-50/80"
                                  : "border-slate-200 bg-white hover:border-slate-300"
                              }`}
                            >
                              <p className="text-xs sm:text-sm font-extrabold text-slate-900">
                                Ôn tập kiểu Quizizz
                              </p>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                Làm hiện kết quả ngay · Streak · Chỉ 3 dạng (bỏ tự luận).
                              </p>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-sm font-semibold text-slate-700">
                        Nội dung / Ghi chú bài học
                      </label>
                      <textarea
                        rows={3}
                        value={form.content}
                        onChange={(e) =>
                          setForm({ ...form, content: e.target.value })
                        }
                        placeholder="Tóm tắt kiến thức trọng tâm..."
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <label className="flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 bg-slate-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.isFreePreview}
                        onChange={(e) =>
                          setForm({ ...form, isFreePreview: e.target.checked })
                        }
                        className="w-4 h-4 accent-emerald-600"
                      />
                      <span className="text-sm font-bold text-slate-800">
                        Cho phép học thử miễn phí
                      </span>
                    </label>
                  </>
                )}

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-5 py-2.5 rounded-xl border border-slate-200 font-bold text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>{editingId ? "Lưu thay đổi" : "Lưu"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AdminGuard>
  );
}
