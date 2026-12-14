"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  FileCheck2,
  FolderOpen,
  ArrowRight,
  Zap,
  Sparkles,
  CheckCircle2,
  Clock,
  Trophy,
  Share2,
  MousePointerClick,
  BarChart3,
  Plus,
  Flame,
  ShieldCheck,
} from "lucide-react";
import {
  listCourses,
  listExams,
  listMaterials,
} from "@/lib/firestore-service";
import type { Course, Exam, Material } from "@/types";
import { CourseCard } from "@/components/CourseCard";
import { ExamCard } from "@/components/ExamCard";
import { MaterialCard } from "@/components/MaterialCard";
import { SubjectIcon } from "@/components/SubjectIcon";
import { useAuth } from "@/context/AuthContext";
import { SUBJECTS } from "@/lib/constants";
import { cn } from "@/lib/utils";

/* ---------- Small building blocks ---------- */

function SectionHeader({
  eyebrow,
  title,
  href,
  linkLabel,
  accent,
}: {
  eyebrow: string;
  title: string;
  href: string;
  linkLabel: string;
  accent: "indigo" | "emerald" | "sky";
}) {
  const color = {
    indigo: "text-indigo-600",
    emerald: "text-emerald-600",
    sky: "text-sky-600",
  }[accent];
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        <span className={cn("text-xs font-bold uppercase tracking-[0.16em]", color)}>
          {eyebrow}
        </span>
        <h2 className="text-2xl sm:text-[28px] font-bold text-slate-900 mt-1">
          {title}
        </h2>
      </div>
      <Link
        href={href}
        className="group inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-700 shadow-soft hover:border-slate-300 hover:text-slate-900 transition-colors shrink-0"
      >
        <span className="hidden sm:inline">{linkLabel}</span>
        <span className="sm:hidden">Tất cả</span>
        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
      {[1, 2, 3].map((n) => (
        <div
          key={n}
          className="h-[400px] rounded-3xl bg-white border border-slate-200/70 animate-pulse"
        />
      ))}
    </div>
  );
}

function EmptyState({
  icon: Icon,
  title,
  desc,
  actionHref,
  actionLabel,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 p-10 sm:p-14 text-center space-y-3">
      <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
        <Icon className="w-7 h-7" />
      </div>
      <p className="font-display font-bold text-lg text-slate-800">{title}</p>
      <p className="text-sm text-slate-500 max-w-md mx-auto">{desc}</p>
      {actionHref && actionLabel && (
        <Link
          href={actionHref}
          className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-indigo-600 text-white font-bold text-sm shadow-glow hover:bg-indigo-700"
        >
          <Plus className="w-4 h-4" />
          {actionLabel}
        </Link>
      )}
    </div>
  );
}

/* ---------- Hero illustration (pure UI mock) ---------- */

function HeroIllustration() {
  return (
    <div className="relative hidden lg:block h-[420px]">
      {/* blobs */}
      <div className="absolute top-6 right-10 w-64 h-64 rounded-full bg-indigo-400/30 blur-3xl animate-blob" />
      <div
        className="absolute bottom-0 left-6 w-60 h-60 rounded-full bg-sky-300/40 blur-3xl animate-blob"
        style={{ animationDelay: "-6s" }}
      />

      {/* Question card */}
      <div className="absolute top-4 left-4 right-12 rounded-3xl bg-white border border-slate-200/80 p-5 shadow-lift animate-float">
        <div className="flex items-center justify-between">
          <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold">
            Câu 12 / 40
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 text-xs font-bold tabular-nums">
            <Clock className="w-3.5 h-3.5" /> 24:18
          </span>
        </div>
        <p className="mt-4 font-display font-semibold text-slate-900 leading-snug">
          Tập xác định của hàm số y = log₂(x − 3) là:
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {["(3; +∞)", "[3; +∞)", "(−∞; 3)", "ℝ \\ {3}"].map((opt, i) => (
            <div
              key={opt}
              className={cn(
                "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold",
                i === 0
                  ? "border-indigo-500 bg-indigo-50 text-indigo-800"
                  : "border-slate-200 text-slate-600"
              )}
            >
              <span
                className={cn(
                  "w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center",
                  i === 0 ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500"
                )}
              >
                {"ABCD"[i]}
              </span>
              {opt}
            </div>
          ))}
        </div>
      </div>

      {/* Score card */}
      <div
        className="absolute bottom-6 right-0 w-60 rounded-3xl bg-white border border-slate-200/80 p-5 shadow-lift animate-float-slow"
        style={{ animationDelay: "-2s" }}
      >
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
            <Trophy className="w-6 h-6" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Kết quả
            </p>
            <p className="font-display text-2xl font-bold text-slate-900 leading-none mt-0.5">
              9.5<span className="text-base text-slate-400">/10</span>
            </p>
          </div>
        </div>
        <div className="mt-4 h-2 rounded-full bg-slate-100 overflow-hidden">
          <div className="h-full w-[95%] rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600" />
        </div>
        <p className="mt-2 text-xs font-semibold text-emerald-600">38/40 câu đúng · Đạt</p>
      </div>

      {/* Chip */}
      <div
        className="absolute bottom-24 left-0 inline-flex items-center gap-2 rounded-2xl bg-white border border-slate-200/80 px-4 py-3 shadow-lift animate-float"
        style={{ animationDelay: "-3s" }}
      >
        <span className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
          <CheckCircle2 className="w-4 h-4" />
        </span>
        <span className="text-sm font-bold text-slate-800">Chấm điểm tức thì</span>
      </div>
    </div>
  );
}

/* ---------- Page ---------- */

export default function HomePage() {
  const { isAdmin, user } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mountedRef = true;
    Promise.all([listCourses(true), listExams(true), listMaterials(true)])
      .then(([c, e, m]) => {
        if (!mountedRef) return;
        setCourses(c);
        // Only show standalone exams on public homepage (hide course-attached exams)
        setExams(e.filter((item) => item.isStandalone !== false && !item.courseId));
        setMaterials(m);
      })
      .catch((err) => console.error("Failed to load homepage data:", err))
      .finally(() => mountedRef && setLoading(false));
    return () => {
      mountedRef = false;
    };
  }, []);

  const subjectCounts = useMemo(() => {
    const map: Record<string, number> = {};
    [...courses, ...exams, ...materials].forEach((item) => {
      const key = item.category || "Tổng hợp";
      map[key] = (map[key] || 0) + 1;
    });
    return map;
  }, [courses, exams, materials]);

  const bySubject = <T extends { category: string }>(list: T[]) =>
    (selectedSubject === "all"
      ? list
      : list.filter((i) => (i.category || "Tổng hợp") === selectedSubject)
    ).slice(0, 6);

  const visibleCourses = bySubject(courses);
  const visibleExams = bySubject(exams);
  const visibleMaterials = bySubject(materials);

  const stats = [
    { label: "Khoá học", value: courses.length, icon: BookOpen, color: "text-indigo-600 bg-indigo-50" },
    { label: "Đề thi", value: exams.length, icon: FileCheck2, color: "text-emerald-600 bg-emerald-50" },
    { label: "Học liệu", value: materials.length, icon: FolderOpen, color: "text-sky-600 bg-sky-50" },
  ];

  return (
    <div className="space-y-16 sm:space-y-20">
      {/* ================= HERO ================= */}
      <section className="relative overflow-hidden rounded-[2rem] bg-white border border-slate-200/70 shadow-soft">
        <div className="pointer-events-none absolute inset-0 bg-dot-grid opacity-50 [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_70%)]" />
        <div className="relative grid grid-cols-1 lg:grid-cols-2 gap-10 p-7 sm:p-10 lg:p-14 items-center">
          <div className="space-y-7">
            <div
              className="inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-100 text-xs sm:text-sm font-bold text-indigo-700 animate-fade-up"
            >
              <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10.5px] font-extrabold uppercase">
                FPREP
              </span>
              Nền tảng Học trực tuyến &amp; Luyện đề thế hệ mới
            </div>

            <h1
              className="text-[34px] leading-[1.12] sm:text-5xl lg:text-[56px] font-bold text-slate-900 animate-fade-up"
              style={{ animationDelay: "0.08s" }}
            >
              Học bài bản.
              <br />
              <span className="text-gradient">Luyện đề thông minh.</span>
            </h1>

            <p
              className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl animate-fade-up"
              style={{ animationDelay: "0.16s" }}
            >
              Khoá học video theo lộ trình, đề thi chấm điểm tự động theo đúng thang
              điểm từng kì kiểm tra, và kho học liệu số — mở link là học ngay, không
              cần đăng nhập.
            </p>

            <div
              className="flex flex-wrap gap-3 animate-fade-up"
              style={{ animationDelay: "0.24s" }}
            >
              {user ? (
                isAdmin ? (
                  <Link
                    href="/admin"
                    className="shine group inline-flex items-center gap-2.5 h-14 px-7 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-bold text-base shadow-glow hover:brightness-110 transition-all"
                  >
                    <ShieldCheck className="w-5 h-5" />
                    Vào trang Quản trị
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                ) : (
                  <Link
                    href="/chuc-nang/dashboard"
                    className="shine group inline-flex items-center gap-2.5 h-14 px-7 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-bold text-base shadow-glow hover:brightness-110 transition-all"
                  >
                    <Flame className="w-5 h-5 fill-amber-300 text-amber-300" />
                    Vào Dashboard &amp; Streak
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                )
              ) : (
                <Link
                  href="/chuc-nang/luyen-de"
                  className="shine group inline-flex items-center gap-2.5 h-14 px-7 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-bold text-base shadow-glow hover:brightness-110 transition-all"
                >
                  <Zap className="w-5 h-5 fill-white" />
                  Luyện đề miễn phí
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </Link>
              )}
              <Link
                href="/chuc-nang/khoa-hoc"
                className="inline-flex items-center gap-2.5 h-14 px-7 rounded-2xl bg-white border-2 border-slate-200 text-slate-800 font-bold text-base hover:border-indigo-300 hover:text-indigo-700 transition-colors"
              >
                <BookOpen className="w-5 h-5" />
                Xem khoá học
              </Link>
            </div>

            <div
              className="flex flex-wrap items-center gap-3 pt-2 animate-fade-up"
              style={{ animationDelay: "0.32s" }}
            >
              {stats.map((s) => {
                const Icon = s.icon;
                return (
                  <div
                    key={s.label}
                    className="flex items-center gap-2.5 rounded-2xl bg-slate-50 border border-slate-200/70 pl-2 pr-4 py-2"
                  >
                    <span className={cn("w-9 h-9 rounded-xl flex items-center justify-center", s.color)}>
                      <Icon className="w-[18px] h-[18px]" />
                    </span>
                    <div className="leading-tight">
                      <p className="font-display font-bold text-lg text-slate-900 tabular-nums">
                        {loading ? "—" : s.value}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-500">{s.label}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <HeroIllustration />
        </div>
      </section>

      {/* ================= SUBJECTS ================= */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">
              Theo môn học
            </span>
            <h2 className="text-2xl sm:text-[28px] font-bold text-slate-900 mt-1">
              Bạn muốn ôn môn nào hôm nay?
            </h2>
          </div>
          {selectedSubject !== "all" && (
            <button
              type="button"
              onClick={() => setSelectedSubject("all")}
              className="h-9 px-3.5 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer animate-scale-in"
            >
              Bỏ lọc: {selectedSubject} ✕
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {SUBJECTS.map((s, i) => {
            const active = selectedSubject === s.name;
            const count = subjectCounts[s.name] || 0;
            return (
              <button
                key={s.name}
                type="button"
                onClick={() => setSelectedSubject(active ? "all" : s.name)}
                style={{ animationDelay: `${i * 0.03}s` }}
                className={cn(
                  "group relative flex flex-col items-start gap-3 rounded-2xl border p-3.5 sm:p-4 text-left transition-all duration-300 cursor-pointer animate-fade-up",
                  active
                    ? "bg-slate-900 border-slate-900 text-white shadow-lift -translate-y-1"
                    : "bg-white border-slate-200/80 hover:-translate-y-1 hover:shadow-soft hover:border-slate-300"
                )}
              >
                <SubjectIcon
                  subject={s.name}
                  active={active}
                  className="transition-transform duration-300 group-hover:scale-110 group-hover:rotate-[-4deg]"
                />
                <div className="min-w-0 w-full">
                  <p className={cn("text-[13px] sm:text-sm font-bold truncate", active ? "text-white" : "text-slate-800")}>
                    {s.name}
                  </p>
                  <p className={cn("text-[11px] font-semibold", active ? "text-slate-300" : "text-slate-400")}>
                    {count > 0 ? `${count} nội dung` : "Sắp có"}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ================= EXAMS ================= */}
      <section className="space-y-6">
        <SectionHeader
          eyebrow="Thi thử trực tuyến"
          title="Đề thi mới nhất"
          href={selectedSubject === "all" ? "/exams" : `/exams?subject=${encodeURIComponent(selectedSubject)}`}
          linkLabel="Xem tất cả đề thi"
          accent="emerald"
        />
        {loading ? (
          <SkeletonGrid />
        ) : visibleExams.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {visibleExams.map((exam) => (
              <ExamCard key={exam.id} exam={exam} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={FileCheck2}
            title="Chưa có đề thi nào"
            desc="Các đề kiểm tra 15 phút, giữa kì, cuối kì, THPT Quốc Gia sẽ xuất hiện tại đây."
            actionHref={isAdmin ? "/admin/exams/import" : undefined}
            actionLabel={isAdmin ? "Nhập đề bằng JSON" : undefined}
          />
        )}
      </section>

      {/* ================= HOW IT WORKS ================= */}
      <section className="rounded-[2rem] bg-slate-900 text-white p-7 sm:p-10 lg:p-12 relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-dot-grid-white opacity-30" />
        <div className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-indigo-600/40 blur-3xl animate-blob" />
        <div className="relative space-y-8">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-300">
              Chỉ 3 bước
            </span>
            <h2 className="text-2xl sm:text-[32px] font-bold mt-1">
              Từ đường link chia sẻ đến bảng điểm chi tiết
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                icon: Share2,
                title: "Mở link chia sẻ",
                desc: "Giáo viên gửi link đề hoặc khoá học — ảnh thumbnail hiển thị đẹp trên Zalo, Facebook.",
              },
              {
                icon: MousePointerClick,
                title: "Làm bài ngay",
                desc: "Không cần tài khoản. Đồng hồ đếm ngược, bảng câu hỏi, đánh dấu xem lại như phòng thi thật.",
              },
              {
                icon: BarChart3,
                title: "Xem điểm & lời giải",
                desc: "Chấm theo thang điểm của kì kiểm tra, xem đáp án và giải thích chi tiết từng câu.",
              },
            ].map((step, i) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
                  className="rounded-3xl bg-white/[0.06] border border-white/10 p-6 hover:bg-white/[0.09] transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-500 flex items-center justify-center shadow-glow">
                      <Icon className="w-6 h-6" />
                    </span>
                    <span className="font-display text-4xl font-bold text-white/10">
                      0{i + 1}
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-bold">{step.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================= COURSES ================= */}
      <section className="space-y-6">
        <SectionHeader
          eyebrow="Chương trình đào tạo"
          title="Khoá học nổi bật"
          href={selectedSubject === "all" ? "/courses" : `/courses?subject=${encodeURIComponent(selectedSubject)}`}
          linkLabel="Xem tất cả khoá học"
          accent="indigo"
        />
        {loading ? (
          <SkeletonGrid />
        ) : visibleCourses.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {visibleCourses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={BookOpen}
            title="Chưa có khoá học nào"
            desc="Khoá học bài giảng và khoá luyện đề sẽ hiển thị tại đây khi được xuất bản."
            actionHref={isAdmin ? "/admin/courses" : undefined}
            actionLabel={isAdmin ? "Tạo khoá học" : undefined}
          />
        )}
      </section>

      {/* ================= MATERIALS ================= */}
      <section className="space-y-6">
        <SectionHeader
          eyebrow="Tài nguyên học tập"
          title="Học liệu số mới nhất"
          href={selectedSubject === "all" ? "/materials" : `/materials?subject=${encodeURIComponent(selectedSubject)}`}
          linkLabel="Vào kho học liệu"
          accent="sky"
        />
        {loading ? (
          <SkeletonGrid />
        ) : visibleMaterials.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {visibleMaterials.map((m) => (
              <MaterialCard key={m.id} material={m} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={FolderOpen}
            title="Chưa có học liệu số"
            desc="PDF, slide bài giảng, sơ đồ tư duy sẽ có mặt tại đây."
            actionHref={isAdmin ? "/admin/materials" : undefined}
            actionLabel={isAdmin ? "Thêm học liệu" : undefined}
          />
        )}
      </section>

      {/* ================= CTA ================= */}
      {!user && (
        <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-indigo-600 via-indigo-600 to-blue-600 p-8 sm:p-12 text-white">
          <div className="pointer-events-none absolute inset-0 bg-dot-grid-white opacity-40" />
          <div className="pointer-events-none absolute -bottom-20 -left-10 w-72 h-72 rounded-full bg-sky-400/40 blur-3xl animate-blob" />
          <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-xl space-y-2">
              <h2 className="text-2xl sm:text-[32px] font-bold leading-tight">
                Lưu lại mọi tiến bộ của bạn
              </h2>
              <p className="text-indigo-100">
                Đăng nhập bằng Google để đăng ký khoá học, theo dõi tiến độ và xem lại lịch sử điểm thi.
              </p>
            </div>
            <Link
              href="/login"
              className="group inline-flex items-center justify-center gap-2 h-14 px-7 rounded-2xl bg-white text-indigo-700 font-bold text-base shadow-xl hover:bg-indigo-50 transition-colors shrink-0"
            >
              <Sparkles className="w-5 h-5" />
              Bắt đầu miễn phí
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
