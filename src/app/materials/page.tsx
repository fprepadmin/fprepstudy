"use client";

import React, { useEffect, useMemo, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, FolderOpen, Plus, Sparkles } from "lucide-react";
import { listMaterials } from "@/lib/firestore-service";
import type { Material, MaterialFileType } from "@/types";
import { MaterialCard } from "@/components/MaterialCard";
import { SubjectFilterBar } from "@/components/SubjectFilterBar";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

type TypeFilter = "all" | MaterialFileType;

const FILTERS: { key: TypeFilter; label: string }[] = [
  { key: "all", label: "Tất cả định dạng" },
  { key: "pdf", label: "PDF" },
  { key: "slide", label: "Slide" },
  { key: "doc", label: "Tài liệu" },
  { key: "video", label: "Video" },
  { key: "image", label: "Hình ảnh" },
  { key: "link", label: "Liên kết" },
];

function MaterialsPageInner() {
  const searchParams = useSearchParams();
  const initialSubject = searchParams.get("subject") || "all";

  const { isAdmin } = useAuth();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [subject, setSubject] = useState(initialSubject);

  useEffect(() => {
    listMaterials(true)
      .then(setMaterials)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const subjectCounts = useMemo(() => {
    const map: Record<string, number> = {};
    materials.forEach((m) => {
      const key = m.category || "Tổng hợp";
      map[key] = (map[key] || 0) + 1;
    });
    return map;
  }, [materials]);

  const filtered = useMemo(() => {
    return materials.filter((m) => {
      if (typeFilter !== "all" && m.fileType !== typeFilter) return false;
      if (subject !== "all" && (m.category || "Tổng hợp") !== subject) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          m.title.toLowerCase().includes(q) ||
          m.description?.toLowerCase().includes(q) ||
          m.category?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [materials, typeFilter, subject, search]);

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-sky-600 via-blue-600 to-indigo-600 text-white p-6 sm:p-8 shadow-[0_18px_44px_-16px_rgba(2,132,199,0.38)]">
        <div className="pointer-events-none absolute inset-0 bg-dot-grid-white opacity-35" />
        <div className="pointer-events-none absolute -right-16 -top-16 w-64 h-64 rounded-full bg-white/15 blur-3xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 text-xs font-bold">
              <FolderOpen className="w-3.5 h-3.5 text-amber-200" />
              <span>PDF • Slide • Đề cương • Sơ đồ tư duy theo từng môn</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">
              Kho Học Liệu Số Miễn Phí
            </h1>
            <p className="text-sky-50 text-sm sm:text-base leading-relaxed">
              Xem trực tiếp trên trình duyệt hoặc tải về máy chỉ với một chạm — phân loại khoa học theo từng môn học.
            </p>
          </div>

          <div className="w-full lg:w-96 space-y-2.5">
            <div className="relative">
              <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm kiếm học liệu, chuyên đề..."
                className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-white text-slate-900 placeholder:text-slate-400 text-sm font-medium shadow-lg shadow-blue-950/15 focus:outline-none focus:ring-4 focus:ring-white/30"
              />
            </div>
            {isAdmin && (
              <Link
                href="/admin/materials"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/20 hover:bg-white/30 border border-white/30 text-white font-bold text-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm học liệu mới (Admin)</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="space-y-2">
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
            Lọc theo môn học
          </p>
          <SubjectFilterBar
            selected={subject}
            onSelect={setSubject}
            counts={subjectCounts}
          />
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setTypeFilter(f.key)}
              className={cn(
                "px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer",
                typeFilter === f.key
                  ? "bg-gradient-to-r from-sky-600 to-blue-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-88 rounded-3xl bg-white border border-slate-200/80 animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map((m) => (
            <MaterialCard key={m.id} material={m} />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-4 shadow-xs">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-sky-50 to-blue-50 border border-sky-100 text-sky-500 flex items-center justify-center mx-auto">
            <Sparkles className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xl font-extrabold text-slate-900">
              Không tìm thấy học liệu số
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Thử chọn môn học khác hoặc đặt lại bộ lọc.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MaterialsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
      }
    >
      <MaterialsPageInner />
    </Suspense>
  );
}
