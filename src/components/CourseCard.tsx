"use client";

import React from "react";
import Link from "next/link";
import {
  BookOpen,
  Users,
  Zap,
  ArrowRight,
  GraduationCap,
  KeyRound,
} from "lucide-react";
import type { Course } from "@/types";
import { optimizeImageUrl } from "@/lib/cloudinary";

export function CourseCard({ course }: { course: Course }) {
  const isExamPrep = course.courseType === "exam_prep";

  return (
    <div className="card-anim group bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-soft hover:shadow-lift hover:border-indigo-200 hover:-translate-y-1.5 transition-all duration-300 flex flex-col">
      <Link
        href={`/courses/${course.id}`}
        className="relative aspect-video bg-slate-100 overflow-hidden block"
      >
        {course.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={optimizeImageUrl(course.thumbnailUrl, { width: 720, height: 405, crop: "fill" })}
            alt={course.title}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-indigo-600 via-blue-600 to-sky-500 bg-dot-grid-white flex items-center justify-center text-white">
            <div className="w-16 h-16 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center">
              <GraduationCap className="w-9 h-9" />
            </div>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/35 via-transparent to-transparent" />

        <div className="absolute top-3.5 left-3.5 flex flex-wrap gap-1.5">
          <span
            className={
              isExamPrep
                ? "px-3 py-1 rounded-full text-[11px] font-extrabold bg-amber-500 text-white shadow-sm"
                : "px-3 py-1 rounded-full text-[11px] font-extrabold bg-indigo-600 text-white shadow-sm"
            }
          >
            {isExamPrep ? "Khoá luyện đề" : "Khoá học"}
          </span>
          {course.requireAccessCode ? (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-extrabold bg-amber-100/95 text-amber-900 backdrop-blur-sm shadow-sm">
              <KeyRound className="w-3 h-3 text-amber-700" />
              Cần mã kích hoạt
            </span>
          ) : (
            course.allowGuestAccess && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-extrabold bg-white/95 text-emerald-700 backdrop-blur-sm shadow-sm">
                <Zap className="w-3 h-3 fill-emerald-500 text-emerald-500" />
                Học ngay
              </span>
            )
          )}
        </div>
      </Link>

      <div className="p-5 sm:p-6 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-xs font-bold mb-2.5">
          <span className="text-indigo-700 bg-indigo-50 border border-indigo-100 px-3 py-1 rounded-full">
            {course.category || "Tổng hợp"}
          </span>
          <span className="text-slate-500">{course.level}</span>
        </div>

        <Link href={`/courses/${course.id}`}>
          <h3 className="font-extrabold text-lg text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-2 leading-snug">
            {course.title}
          </h3>
        </Link>

        <p className="text-sm text-slate-600 mt-2 line-clamp-2 flex-1 leading-relaxed">
          {course.shortDescription || course.description}
        </p>

        <div className="flex items-center gap-4 text-xs font-semibold text-slate-500 mt-4 pt-3.5 border-t border-slate-100">
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-indigo-400" />
            {course.lessonCount || 0} bài học
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users className="w-4 h-4 text-indigo-400" />
            {course.enrolledCount || 0} học viên
          </span>
        </div>

        <Link
          href={
            !course.requireAccessCode && course.allowGuestAccess
              ? `/courses/${course.id}/learn`
              : `/courses/${course.id}`
          }
          className="mt-4 w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl font-extrabold text-sm bg-gradient-to-r from-indigo-600 to-blue-600 text-white hover:from-indigo-700 hover:to-blue-700 shadow-sm shadow-indigo-600/20 transition-all"
        >
          <span>
            {course.requireAccessCode
              ? "Nhập mã kích hoạt"
              : course.allowGuestAccess
              ? isExamPrep
                ? "Vào luyện đề ngay"
                : "Học ngay miễn phí"
              : "Xem chi tiết khoá học"}
          </span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </div>
  );
}
