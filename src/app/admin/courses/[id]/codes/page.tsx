"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  KeyRound,
  Copy,
  Check,
  Trash2,
  Download,
  Sparkles,
  Users,
  ListVideo,
  Lock,
  Unlock,
  Plus,
  Loader2,
  ShieldCheck,
  Power,
  ChevronDown,
  ChevronUp,
  Search,
} from "lucide-react";
import { AdminGuard } from "@/components/AdminGuard";
import { FprepLoader } from "@/components/FprepLoader";
import { useAuth } from "@/context/AuthContext";
import {
  getCourseById,
  updateCourse,
  listCourseAccessCodes,
  createCourseAccessCodes,
  toggleCourseAccessCodeActive,
  deleteCourseAccessCode,
  generateRandomAccessCode,
} from "@/lib/firestore-service";
import { formatDateTime, cn } from "@/lib/utils";
import type { Course, CourseAccessCode, CourseAccessCodeType } from "@/types";

type CodeFilter = "all" | "shared" | "single" | "available" | "exhausted";

export default function AdminCourseCodesPage() {
  const params = useParams<{ id: string }>();
  const courseId = params.id;
  const { user } = useAuth();

  const [course, setCourse] = useState<Course | null>(null);
  const [codes, setCodes] = useState<CourseAccessCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [togglingRequire, setTogglingRequire] = useState(false);

  // Generator state
  const [genMode, setGenMode] = useState<CourseAccessCodeType>("single");
  const [prefix, setPrefix] = useState("FPREP");
  const [customCode, setCustomCode] = useState("");
  const [sharedMaxUses, setSharedMaxUses] = useState<number>(0); // 0 = unlimited
  const [singleQuantity, setSingleQuantity] = useState<number>(10);
  const [note, setNote] = useState("");
  const [expiresDate, setExpiresDate] = useState("");
  const [creating, setCreating] = useState(false);
  const [createdBanner, setCreatedBanner] = useState<string | null>(null);

  // List filter & UX
  const [filter, setFilter] = useState<CodeFilter>("all");
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [c, list] = await Promise.all([
        getCourseById(courseId),
        listCourseAccessCodes(courseId),
      ]);
      setCourse(c);
      setCodes(list);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleRequireCode = async () => {
    if (!course) return;
    const nextVal = !course.requireAccessCode;
    setTogglingRequire(true);
    try {
      await updateCourse(course.id, {
        requireAccessCode: nextVal,
        ...(nextVal ? { allowGuestAccess: false } : {}),
      });
      setCourse({
        ...course,
        requireAccessCode: nextVal,
        ...(nextVal ? { allowGuestAccess: false } : {}),
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Cập nhật thất bại");
    } finally {
      setTogglingRequire(false);
    }
  };

  const handleCreateCodes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course || !user) return;
    setCreating(true);
    setCreatedBanner(null);
    try {
      let expiresAt: number | undefined;
      if (expiresDate) {
        const d = new Date(`${expiresDate}T23:59:59`);
        if (!Number.isNaN(d.getTime())) {
          expiresAt = d.getTime();
        }
      }

      const created = await createCourseAccessCodes({
        courseId: course.id,
        type: genMode,
        customCode: genMode === "shared" ? customCode : undefined,
        quantity: genMode === "single" ? singleQuantity : 1,
        prefix,
        maxUses: genMode === "shared" ? sharedMaxUses : 1,
        note,
        expiresAt,
        createdBy: user.uid,
      });

      // Automatically turn on requireAccessCode if it was off
      if (!course.requireAccessCode) {
        await updateCourse(course.id, {
          requireAccessCode: true,
          allowGuestAccess: false,
        });
        setCourse({ ...course, requireAccessCode: true, allowGuestAccess: false });
      }

      setCustomCode("");
      setNote("");
      setCreatedBanner(
        genMode === "shared"
          ? `Đã tạo mã dùng chung "${created[0]?.code || ""}" thành công!`
          : `Đã tạo tự động ${created.length} mã dùng 1 lần thành công!`
      );
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Tạo mã thất bại");
    } finally {
      setCreating(false);
    }
  };

  const isCodeAvailable = (c: CourseAccessCode) => {
    if (!c.isActive) return false;
    if (c.expiresAt && c.expiresAt > 0 && Date.now() > c.expiresAt) return false;
    if (c.maxUses > 0 && (c.usedCount || 0) >= c.maxUses) return false;
    return true;
  };

  const stats = useMemo(() => {
    const total = codes.length;
    const available = codes.filter(isCodeAvailable).length;
    const totalRedemptions = codes.reduce((s, c) => s + (c.usedCount || 0), 0);
    const sharedCount = codes.filter((c) => c.type === "shared").length;
    const singleCount = codes.filter((c) => c.type === "single").length;
    return { total, available, totalRedemptions, sharedCount, singleCount };
  }, [codes]);

  const filtered = useMemo(() => {
    return codes.filter((c) => {
      if (filter === "shared" && c.type !== "shared") return false;
      if (filter === "single" && c.type !== "single") return false;
      if (filter === "available" && !isCodeAvailable(c)) return false;
      if (filter === "exhausted" && isCodeAvailable(c)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          c.code.toLowerCase().includes(q) ||
          (c.note || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [codes, filter, search]);

  const handleCopyOne = async (c: CourseAccessCode) => {
    try {
      await navigator.clipboard.writeText(c.code);
      setCopiedId(c.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleCopyAllAvailable = async () => {
    const availCodes = filtered.filter(isCodeAvailable).map((c) => c.code);
    if (availCodes.length === 0) return;
    try {
      await navigator.clipboard.writeText(availCodes.join("\n"));
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Mã kích hoạt",
      "Loại mã",
      "Đã dùng",
      "Giới hạn lượt",
      "Trạng thái",
      "Ghi chú",
      "Hạn dùng",
      "Ngày tạo",
    ];
    const rows = filtered.map((c) => [
      `"${c.code}"`,
      c.type === "shared" ? '"Dùng chung"' : '"Dùng 1 lần"',
      c.usedCount || 0,
      c.maxUses === 0 ? '"Không giới hạn"' : c.maxUses,
      isCodeAvailable(c) ? '"Còn dùng được"' : '"Hết lượt / Đã khóa"',
      `"${(c.note || "").replace(/"/g, '""')}"`,
      c.expiresAt ? `"${formatDateTime(c.expiresAt)}"` : '"Không giới hạn"',
      `"${formatDateTime(c.createdAt)}"`,
    ]);
    const csv =
      "\uFEFF" +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ma-kich-hoat-${courseId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleToggleActive = async (c: CourseAccessCode) => {
    try {
      await toggleCourseAccessCodeActive(c.id, !c.isActive);
      setCodes((prev) =>
        prev.map((item) =>
          item.id === c.id ? { ...item, isActive: !c.isActive } : item
        )
      );
    } catch (err) {
      alert(err instanceof Error ? err.message : "Cập nhật thất bại");
    }
  };

  const handleDelete = async (c: CourseAccessCode) => {
    if (!window.confirm(`Xóa mã kích hoạt "${c.code}"?`)) return;
    try {
      await deleteCourseAccessCode(c.id);
      setCodes((prev) => prev.filter((item) => item.id !== c.id));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Xóa mã thất bại");
    }
  };

  return (
    <AdminGuard>
      <div className="space-y-6">
        {/* Top Nav */}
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
              href={`/admin/courses/${courseId}/lessons`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-bold text-xs sm:text-sm hover:bg-indigo-100"
            >
              <ListVideo className="w-4 h-4" />
              <span>Bài học</span>
            </Link>
            <Link
              href={`/admin/courses/${courseId}/students`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 font-bold text-xs sm:text-sm hover:bg-emerald-100"
            >
              <Users className="w-4 h-4" />
              <span>Học viên</span>
            </Link>
          </div>
        </div>

        {loading ? (
          <FprepLoader subtext="Đang tải danh sách mã kích hoạt khoá học..." />
        ) : !course ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
            <p className="font-bold text-slate-700">Không tìm thấy khoá học</p>
          </div>
        ) : (
          <>
            {/* Header + Require Code Toggle */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
              <div className="space-y-1 min-w-0">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
                  <KeyRound className="w-3.5 h-3.5" />
                  Quản lý Mã kích hoạt khoá học
                </span>
                <h1 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 truncate">
                  {course.title}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500">
                  Hỗ trợ song song cả <strong>1 mã dùng chung</strong> (nhiều học sinh) và{" "}
                  <strong>nhiều mã dùng 1 lần</strong> (phát riêng từng học sinh).
                </p>
              </div>

              <button
                type="button"
                disabled={togglingRequire}
                onClick={handleToggleRequireCode}
                className={cn(
                  "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl font-extrabold text-xs sm:text-sm transition-all cursor-pointer shrink-0 border-2",
                  course.requireAccessCode
                    ? "bg-amber-50 border-amber-400 text-amber-900 hover:bg-amber-100"
                    : "bg-slate-50 border-slate-200 text-slate-700 hover:border-indigo-300"
                )}
              >
                {togglingRequire ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : course.requireAccessCode ? (
                  <Lock className="w-4 h-4 text-amber-600" />
                ) : (
                  <Unlock className="w-4 h-4 text-slate-500" />
                )}
                <span>
                  {course.requireAccessCode
                    ? "Đang BẬT yêu cầu mã kích hoạt"
                    : "Đang TẮT yêu cầu mã (Bấm để bật)"}
                </span>
              </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <p className="text-xs font-bold uppercase text-slate-500">
                  Tổng mã đã tạo
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1 tabular-nums">
                  {stats.total}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <p className="text-xs font-bold uppercase text-slate-500">
                  Mã còn dùng được
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-emerald-600 mt-1 tabular-nums">
                  {stats.available}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <p className="text-xs font-bold uppercase text-slate-500">
                  Lượt đã kích hoạt
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-indigo-600 mt-1 tabular-nums">
                  {stats.totalRedemptions}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <p className="text-xs font-bold uppercase text-slate-500">
                  Dùng chung / 1 lần
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-amber-600 mt-1 tabular-nums">
                  {stats.sharedCount} / {stats.singleCount}
                </p>
              </div>
            </div>

            {/* Generator Card */}
            <div className="bg-white rounded-3xl border border-indigo-200/80 p-6 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                    <Sparkles className="w-5 h-5" />
                  </span>
                  <div>
                    <h2 className="font-display font-bold text-lg text-slate-900">
                      Tạo mã kích hoạt tự động
                    </h2>
                    <p className="text-xs text-slate-500">
                      Có thể tạo cả mã dùng chung lẫn hàng loạt mã dùng 1 lần trên cùng 1 khoá học
                    </p>
                  </div>
                </div>

                {/* Mode Switcher */}
                <div className="inline-flex rounded-2xl bg-slate-100 p-1 gap-1">
                  <button
                    type="button"
                    onClick={() => setGenMode("single")}
                    className={cn(
                      "px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer",
                      genMode === "single"
                        ? "bg-white text-indigo-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    Nhiều mã (Dùng 1 lần)
                  </button>
                  <button
                    type="button"
                    onClick={() => setGenMode("shared")}
                    className={cn(
                      "px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer",
                      genMode === "shared"
                        ? "bg-white text-amber-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    1 mã dùng chung (Nhiều lượt)
                  </button>
                </div>
              </div>

              {createdBanner && (
                <div className="px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>{createdBanner}</span>
                </div>
              )}

              <form onSubmit={handleCreateCodes} className="space-y-4">
                {genMode === "single" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700">
                        Số lượng mã tạo tự động (1–100)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={singleQuantity}
                        onChange={(e) =>
                          setSingleQuantity(
                            Math.max(1, Math.min(100, Number(e.target.value) || 1))
                          )
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold focus:outline-none focus:border-indigo-500"
                      />
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {[5, 10, 20, 50].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setSingleQuantity(n)}
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer",
                              singleQuantity === n
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                            )}
                          >
                            {n} mã
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700">
                        Tiền tố mã (Prefix)
                      </label>
                      <input
                        type="text"
                        value={prefix}
                        onChange={(e) => setPrefix(e.target.value.toUpperCase())}
                        placeholder="VD: FPREP hoặc TOAN10"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono font-bold uppercase focus:outline-none focus:border-indigo-500"
                      />
                      <p className="text-[11px] text-slate-400">
                        Mẫu sinh ra: {prefix || "FPREP"}-8K2M-9P4Q
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700">
                        Hạn sử dụng (tùy chọn)
                      </label>
                      <input
                        type="date"
                        value={expiresDate}
                        onChange={(e) => setExpiresDate(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                      />
                      <p className="text-[11px] text-slate-400">
                        Để trống = không giới hạn thời gian
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700">
                        Mã dùng chung (để trống để tự sinh)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={customCode}
                          onChange={(e) =>
                            setCustomCode(e.target.value.toUpperCase())
                          }
                          placeholder="VD: FPREP-VIP2026"
                          className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono font-bold uppercase focus:outline-none focus:border-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setCustomCode(generateRandomAccessCode(prefix || "FPREP"))
                          }
                          className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold hover:bg-amber-100 cursor-pointer shrink-0"
                        >
                          Sinh mã
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700">
                        Giới hạn số lượt dùng (0 = Không giới hạn)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        value={sharedMaxUses}
                        onChange={(e) =>
                          setSharedMaxUses(Math.max(0, Number(e.target.value) || 0))
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold focus:outline-none focus:border-indigo-500"
                      />
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {[
                          { v: 0, l: "Không giới hạn" },
                          { v: 30, l: "30 lượt" },
                          { v: 50, l: "50 lượt" },
                          { v: 100, l: "100 lượt" },
                        ].map((opt) => (
                          <button
                            key={opt.v}
                            type="button"
                            onClick={() => setSharedMaxUses(opt.v)}
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer",
                              sharedMaxUses === opt.v
                                ? "bg-amber-600 text-white border-amber-600"
                                : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                            )}
                          >
                            {opt.l}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700">
                        Hạn sử dụng (tùy chọn)
                      </label>
                      <input
                        type="date"
                        value={expiresDate}
                        onChange={(e) => setExpiresDate(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                  <div className="flex-1 space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700">
                      Ghi chú đợt phát mã (tùy chọn)
                    </label>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="VD: Lớp 10A1, Học viên đăng ký tháng 12..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={creating}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-indigo-600 text-white font-extrabold text-sm hover:bg-indigo-700 shadow-sm cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    {creating ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                    <span>
                      {genMode === "single"
                        ? `Tạo ${singleQuantity} mã 1 lần`
                        : "Tạo mã dùng chung"}
                    </span>
                  </button>
                </div>
              </form>
            </div>

            {/* Filter & Bulk Export Bar */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm mã hoặc ghi chú..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { key: "all", label: `Tất cả (${codes.length})` },
                  { key: "shared", label: `Dùng chung (${stats.sharedCount})` },
                  { key: "single", label: `1 lần (${stats.singleCount})` },
                  { key: "available", label: `Còn dùng (${stats.available})` },
                  {
                    key: "exhausted",
                    label: `Hết/Khóa (${codes.length - stats.available})`,
                  },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setFilter(t.key as CodeFilter)}
                    className={cn(
                      "px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer",
                      filter === t.key
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyAllAvailable}
                  disabled={filtered.filter(isCodeAvailable).length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-bold text-xs hover:bg-indigo-100 cursor-pointer disabled:opacity-40"
                >
                  {copiedAll ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedAll ? "Đã copy!" : "Copy mã còn trống"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={filtered.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 cursor-pointer disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Xuất CSV</span>
                </button>
              </div>
            </div>

            {/* Codes List */}
            {filtered.length === 0 ? (
              <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-2">
                <KeyRound className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="font-bold text-slate-700">
                  Chưa có mã kích hoạt nào phù hợp
                </p>
                <p className="text-xs text-slate-500">
                  Sử dụng khung tạo mã tự động phía trên để tạo mã dùng chung hoặc nhiều mã dùng 1 lần.
                </p>
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs divide-y divide-slate-100">
                {filtered.map((c) => {
                  const avail = isCodeAvailable(c);
                  const expanded = expandedId === c.id;
                  const usedList = c.usedBy || [];
                  return (
                    <div key={c.id} className="p-4 sm:p-5 space-y-3">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                          <code className="px-3.5 py-1.5 rounded-xl bg-slate-900 text-amber-300 font-mono font-extrabold text-sm tracking-wider">
                            {c.code}
                          </code>
                          <span
                            className={cn(
                              "px-2.5 py-0.5 rounded-full text-[11px] font-extrabold",
                              c.type === "shared"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-indigo-100 text-indigo-800"
                            )}
                          >
                            {c.type === "shared" ? "Mã dùng chung" : "Dùng 1 lần"}
                          </span>
                          <span
                            className={cn(
                              "px-2.5 py-0.5 rounded-full text-[11px] font-extrabold",
                              avail
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-200 text-slate-600"
                            )}
                          >
                            {!c.isActive
                              ? "Đã khóa"
                              : c.expiresAt && Date.now() > c.expiresAt
                              ? "Hết hạn"
                              : c.maxUses > 0 && c.usedCount >= c.maxUses
                              ? "Đã dùng hết"
                              : "Còn dùng được"}
                          </span>
                          <span className="text-xs font-bold text-slate-600">
                            Đã dùng:{" "}
                            <strong className="text-slate-900">
                              {c.usedCount || 0}
                              {c.maxUses > 0 ? `/${c.maxUses}` : " (∞)"}
                            </strong>
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopyOne(c)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-xs font-bold text-slate-700 cursor-pointer"
                          >
                            {copiedId === c.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedId === c.id ? "Đã copy" : "Copy"}</span>
                          </button>

                          {usedList.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedId(expanded ? null : c.id)
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 cursor-pointer"
                            >
                              <span>Người dùng ({usedList.length})</span>
                              {expanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleToggleActive(c)}
                            className={cn(
                              "inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer",
                              c.isActive
                                ? "bg-amber-50 text-amber-800 hover:bg-amber-100"
                                : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            )}
                            title={c.isActive ? "Vô hiệu hóa mã" : "Kích hoạt lại mã"}
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span>{c.isActive ? "Khóa" : "Mở"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(c)}
                            className="p-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                            title="Xóa mã"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {(c.note || c.expiresAt) && (
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                          {c.note && <span>Ghi chú: {c.note}</span>}
                          {c.expiresAt && c.expiresAt > 0 && (
                            <span>Hạn dùng: {formatDateTime(c.expiresAt)}</span>
                          )}
                          <span>Tạo lúc: {formatDateTime(c.createdAt)}</span>
                        </div>
                      )}

                      {expanded && usedList.length > 0 && (
                        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                            Danh sách học viên đã kích hoạt bằng mã này
                          </p>
                          <div className="divide-y divide-slate-200/70">
                            {usedList.map((u, idx) => (
                              <div
                                key={`${u.userId}_${idx}`}
                                className="py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                              >
                                <div>
                                  <strong className="text-slate-900">
                                    {u.userName}
                                  </strong>{" "}
                                  {u.userEmail && (
                                    <span className="text-slate-500">
                                      ({u.userEmail})
                                    </span>
                                  )}
                                </div>
                                <span className="text-slate-400">
                                  {formatDateTime(u.usedAt)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </AdminGuard>
  );
}
