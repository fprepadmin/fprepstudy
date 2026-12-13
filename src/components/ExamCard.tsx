"use client";

import React from "react";
import Link from "next/link";
import {
  Clock,
  HelpCircle,
  Zap,
  ArrowRight,
  FileCheck2,
  CalendarDays,
  Award,
} from "lucide-react";
import type { Exam } from "@/types";
import { formatDuration } from "@/lib/utils";
import { getSubjectMeta, formatScoreNumber } from "@/lib/constants";

export function ExamCard({ exam }: { exam: Exam }) {
  const subjectMeta = getSubjectMeta(exam.category);
  const maxScore = exam.maxScore || 10;

  return (
    <div className="card-anim group bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-soft hover:shadow-lift hover:border-emerald-200 hover:-translate-y-1.5 transition-all duration-300 flex flex-col">
      <Link
        href={`/exams/${exam.id}`}
        className="relative aspect-video bg-slate-100 overflow-hidden block"
      >
        {exam.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={exam.thumbnailUrl}
            alt={exam.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-500 bg-dot-grid-white flex items-center justify-center text-white">
            <div className="w-16 h-16 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center">
              <FileCheck2 className="w-9 h-9" />
            </div>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/35 via-transparent to-transparent" />

        <div className="absolute top-3.5 left-3.5 flex flex-wrap gap-1.5">
          {exam.examPeriod ? (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-extrabold bg-amber-500 text-white shadow-sm">
              <CalendarDays className="w-3 h-3" />
              {exam.examPeriod}
            </span>
          ) : (
            <span className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-slate-900/75 text-white backdrop-blur-sm">
              {exam.isStandalone ? "Đề thi ngoài" : "Đề theo bài học"}
            </span>
          )}
          {exam.allowGuestAccess && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-extrabold bg-white/95 text-emerald-700 backdrop-blur-sm shadow-sm">
              <Zap className="w-3 h-3 fill-emerald-500 text-emerald-500" />
              Làm ngay
            </span>
          )}
        </div>
      </Link>

      <div className="p-5 sm:p-6 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-xs font-bold mb-2.5">
          <span
            className={`px-3 py-1 rounded-full border ${subjectMeta.badgeClass}`}
          >
            {exam.category || "Tổng hợp"}
          </span>
          <span className="inline-flex items-center gap-1 text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
            <Award className="w-3.5 h-3.5 text-indigo-500" />
            Thang {formatScoreNumber(maxScore)}đ
          </span>
        </div>

        <Link href={`/exams/${exam.id}`}>
          <h3 className="font-extrabold text-lg text-slate-900 group-hover:text-emerald-600 transition-colors line-clamp-2 leading-snug">
            {exam.title}
          </h3>
        </Link>

        <p className="text-sm text-slate-600 mt-2 line-clamp-2 flex-1 leading-relaxed">
          {exam.description}
        </p>

        <div className="flex flex-wrap items-center gap-3.5 text-xs font-semibold text-slate-500 mt-4 pt-3.5 border-t border-slate-100">
          <span className="inline-flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-emerald-500" />
            {exam.questionCount || exam.questions?.length || 0} câu
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-emerald-500" />
            {formatDuration(exam.durationMinutes)}
          </span>
          <span className="text-slate-400">
            • {exam.isStandalone ? "Đề ngoài" : "Theo bài học"}
          </span>
        </div>

        <Link
          href={`/exams/${exam.id}`}
          className="mt-4 w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl font-extrabold text-sm bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:from-emerald-700 hover:to-teal-700 shadow-sm shadow-emerald-600/20 transition-all"
        >
          <span>Làm đề ngay</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </div>
  );
}
