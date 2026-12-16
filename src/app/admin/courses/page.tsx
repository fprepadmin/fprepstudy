"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Trash2,
  BookOpen,
  ListVideo,
  Zap,
  Eye,
  EyeOff,
  X,
  Loader2,
  Search,
  Users,
  KeyRound,
} from "lucide-react";
import { AdminGuard } from "@/components/AdminGuard";
import { CloudinaryUploadField } from "@/components/CloudinaryUploadField";
import { ShareButton } from "@/components/ShareButton";
import { useAuth } from "@/context/AuthContext";
import {
  listCourses,
  listAllEnrollments,
  createCourse,
  updateCourse,
  deleteCourse,
} from "@/lib/firestore-service";
import { SUBJECT_NAMES } from "@/lib/constants";
import type { Course, CourseLevel, CourseType } from "@/types";

const EMPTY_FORM = {
  title: "",
  shortDescription: "",
  description: "",
  thumbnailUrl: "",
  category: "Toán học",
  level: "Cơ bản" as CourseLevel,
  courseType: "course" as CourseType,
  allowGuestAccess: true,
  requireAccessCode: false,
  isPublished: true,
  instructorName: "FPREP Team",
  tagsText: "",
};

export default function AdminCoursesPage() {
  const { user } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrollmentCounts, setEnrollmentCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadCourses = async () => {
    setLoading(true);
    try {
      const [data, allEnrollments] = await Promise.all([
        listCourses(false),
        listAllEnrollments().catch(() => []),
      ]);
      const counts: Record<string, number> = {};
      allEnrollments.forEach((enr) => {
        counts[enr.courseId] = (counts[enr.courseId] || 0) + 1;
      });
      setCourses(data);
      setEnrollmentCounts(counts);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCourses();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (course: Course) => {
    setEditingId(course.id);
    setForm({
      title: course.title,
      shortDescription: course.shortDescription || "",
      description: course.description || "",
      thumbnailUrl: course.thumbnailUrl || "",
      category: course.category || "Tổng hợp",
      level: course.level || "Cơ bản",
      courseType: course.courseType || "course",
      allowGuestAccess: Boolean(course.allowGuestAccess),
      requireAccessCode: Boolean(course.requireAccessCode),
      isPublished: Boolean(course.isPublished),
      instructorName: course.instructorName || "",
      tagsText: (course.tags || []).join(", "),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        shortDescription: form.shortDescription.trim(),
        description: form.description.trim(),
        thumbnailUrl: form.thumbnailUrl.trim(),
        category: form.category.trim() || "Tổng hợp",
        level: form.level,
        courseType: form.courseType,
        allowGuestAccess: form.requireAccessCode ? false : form.allowGuestAccess,
        requireAccessCode: form.requireAccessCode,
        isPublished: form.isPublished,
        instructorName: form.instructorName.trim() || "FPREP Team",
        tags: form.tagsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        createdBy: user?.uid || "admin",
      };

      if (editingId) {
        await updateCourse(editingId, payload);
      } else {
        await createCourse(payload);
      }
      setModalOpen(false);
      await loadCourses();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Lưu khoá học thất bại");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (course: Course) => {
    if (
      !window.confirm(
        `Xóa khoá học "${course.title}" và toàn bộ bài học bên trong?`
      )
    ) {
      return;
    }
    try {
      await deleteCourse(course.id);
      await loadCourses();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Xóa khoá học thất bại");
    }
  };

  const filtered = courses.filter((c) =>
    c.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AdminGuard>
      <div className="space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Quản lý Khoá học
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Tạo, chỉnh sửa, xuất bản khoá học & khoá luyện đề, quản lý bài học bên trong.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-indigo-600 text-white font-extrabold text-sm hover:bg-indigo-700 shadow-sm cursor-pointer shrink-0"
          >
            <Plus className="w-5 h-5" />
            <span>Tạo khoá học mới</span>
          </button>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên khoá học..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Courses List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-28 rounded-2xl bg-slate-200/70 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-3">
            <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="font-bold text-slate-700">Chưa có khoá học nào</p>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tạo khoá học đầu tiên
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((course) => {
              const shareUrl =
                typeof window !== "undefined"
                  ? `${window.location.origin}/courses/${course.id}`
                  : `/courses/${course.id}`;
              return (
                <div
                  key={course.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-28 aspect-video rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200">
                      {course.thumbnailUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={course.thumbnailUrl}
                          alt={course.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-indigo-100 flex items-center justify-center text-indigo-500">
                          <BookOpen className="w-6 h-6" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={
                            course.courseType === "exam_prep"
                              ? "px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-800"
                              : "px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-100 text-indigo-800"
                          }
                        >
                          {course.courseType === "exam_prep"
                            ? "Khoá luyện đề"
                            : "Khoá học"}
                        </span>
                        {course.requireAccessCode && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-800">
                            <KeyRound className="w-3 h-3" />
                            Cần mã kích hoạt
                          </span>
                        )}
                        {course.allowGuestAccess && !course.requireAccessCode && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-800">
                            <Zap className="w-3 h-3" />
                            Học ngay không cần ĐN
                          </span>
                        )}
                        <span
                          className={
                            course.isPublished
                              ? "inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-blue-50 text-blue-700"
                              : "inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-600"
                          }
                        >
                          {course.isPublished ? (
                            <>
                              <Eye className="w-3 h-3" /> Công khai
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3 h-3" /> Bản nháp
                            </>
                          )}
                        </span>
                      </div>
                      <h3 className="font-bold text-base text-slate-900 truncate">
                        {course.title}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {course.category} • {course.level} • {course.lessonCount || 0} bài học •{" "}
                        {Math.max(course.enrolledCount || 0, enrollmentCounts[course.id] || 0)} học viên
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      href={`/admin/courses/${course.id}/lessons`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-50 text-indigo-700 font-bold text-xs sm:text-sm hover:bg-indigo-100"
                    >
                      <ListVideo className="w-4 h-4" />
                      <span>Bài học ({course.lessonCount || 0})</span>
                    </Link>
                    <Link
                      href={`/admin/courses/${course.id}/students`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 text-emerald-700 font-bold text-xs sm:text-sm hover:bg-emerald-100"
                    >
                      <Users className="w-4 h-4" />
                      <span>
                        Học viên ({enrollmentCounts[course.id] ?? course.enrolledCount ?? 0})
                      </span>
                    </Link>
                    <Link
                      href={`/admin/courses/${course.id}/codes`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-50 text-amber-800 font-bold text-xs sm:text-sm hover:bg-amber-100"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>Mã kích hoạt</span>
                    </Link>
                    <ShareButton title={course.title} url={shareUrl} size="sm" />
                    <button
                      type="button"
                      onClick={() => openEdit(course)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs sm:text-sm hover:bg-slate-200 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                      <span>Sửa</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(course)}
                      className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-rose-50 text-rose-700 font-bold text-xs sm:text-sm hover:bg-rose-100 cursor-pointer"
                      title="Xóa khoá học"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Create / Edit Modal */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200">
              <div className="bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
                <h2 className="text-xl font-extrabold text-slate-900">
                  {editingId ? "Chỉnh sửa khoá học" : "Tạo khoá học mới"}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-slate-700">
                    Tên khoá học *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="VD: Luyện đề Toán THPT Quốc Gia 2026"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-sm font-semibold text-slate-700">
                      Loại khoá học
                    </label>
                    <select
                      value={form.courseType}
                      onChange={(e) => {
                        const nextType = e.target.value as CourseType;
                        setForm({
                          ...form,
                          courseType: nextType,
                          allowGuestAccess:
                            nextType === "exam_prep"
                              ? true
                              : form.allowGuestAccess,
                        });
                      }}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="course">Khoá học bài giảng</option>
                      <option value="exam_prep">Khoá luyện đề</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-sm font-semibold text-slate-700">
                      Trình độ
                    </label>
                    <select
                      value={form.level}
                      onChange={(e) =>
                        setForm({ ...form, level: e.target.value as CourseLevel })
                      }
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="Cơ bản">Cơ bản</option>
                      <option value="Trung bình">Trung bình</option>
                      <option value="Nâng cao">Nâng cao</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-sm font-semibold text-slate-700">
                      Môn học *
                    </label>
                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm({ ...form, category: e.target.value })
                      }
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-indigo-500"
                    >
                      {SUBJECT_NAMES.map((subj) => (
                        <option key={subj} value={subj}>
                          {subj}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-sm font-semibold text-slate-700">
                      Giảng viên
                    </label>
                    <input
                      type="text"
                      value={form.instructorName}
                      onChange={(e) =>
                        setForm({ ...form, instructorName: e.target.value })
                      }
                      placeholder="VD: Thầy Nguyễn Văn A"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <CloudinaryUploadField
                  label="Ảnh Thumbnail (Hiển thị đẹp khi chia sẻ SEO / Facebook / Zalo)"
                  value={form.thumbnailUrl}
                  onChange={(url) => setForm({ ...form, thumbnailUrl: url })}
                  accept="image/*"
                  folder="fprep-study/courses"
                  previewType="image"
                  helperText="Khuyến nghị tỉ lệ 16:9 (1200x630px) để ảnh chia sẻ rõ nét."
                />

                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-slate-700">
                    Mô tả ngắn (hiển thị trên thẻ & SEO)
                  </label>
                  <input
                    type="text"
                    value={form.shortDescription}
                    onChange={(e) =>
                      setForm({ ...form, shortDescription: e.target.value })
                    }
                    placeholder="Tóm tắt 1-2 câu về nội dung khoá học..."
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-slate-700">
                    Mô tả chi tiết
                  </label>
                  <textarea
                    rows={4}
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    placeholder="Chi tiết lộ trình, mục tiêu đạt được..."
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-amber-200 bg-amber-50/60 cursor-pointer sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={form.requireAccessCode}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setForm({
                          ...form,
                          requireAccessCode: checked,
                          allowGuestAccess: checked ? false : form.allowGuestAccess,
                        });
                      }}
                      className="mt-1 w-4 h-4 accent-amber-600"
                    />
                    <div>
                      <span className="block text-sm font-bold text-amber-950">
                        Yêu cầu mã kích hoạt để vào khoá học
                      </span>
                      <span className="block text-xs text-amber-800">
                        Học sinh phải đăng nhập và nhập đúng mã (mã dùng chung hoặc mã 1 lần) để mở khoá. Sau khi lưu, bấm nút &ldquo;Mã kích hoạt&rdquo; để sinh mã tự động.
                      </span>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3.5 rounded-2xl border border-slate-200 bg-emerald-50/50 ${
                      form.requireAccessCode
                        ? "opacity-50 cursor-not-allowed"
                        : "cursor-pointer"
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={form.requireAccessCode}
                      checked={!form.requireAccessCode && form.allowGuestAccess}
                      onChange={(e) =>
                        setForm({ ...form, allowGuestAccess: e.target.checked })
                      }
                      className="mt-1 w-4 h-4 accent-emerald-600"
                    />
                    <div>
                      <span className="block text-sm font-bold text-slate-900">
                        Học ngay không cần đăng nhập
                      </span>
                      <span className="block text-xs text-slate-600">
                        Khách mở link chia sẻ có thể vào học/luyện đề ngay.
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-slate-200 bg-slate-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isPublished}
                      onChange={(e) =>
                        setForm({ ...form, isPublished: e.target.checked })
                      }
                      className="mt-1 w-4 h-4 accent-indigo-600"
                    />
                    <div>
                      <span className="block text-sm font-bold text-slate-900">
                        Xuất bản công khai
                      </span>
                      <span className="block text-xs text-slate-600">
                        Hiển thị khoá học trên trang chủ & danh mục.
                      </span>
                    </div>
                  </label>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-5 py-3 rounded-xl border border-slate-200 font-bold text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 text-white font-extrabold text-sm hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{editingId ? "Lưu thay đổi" : "Tạo khoá học"}</span>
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
