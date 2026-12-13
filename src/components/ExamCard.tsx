"use client";

import React from "react";
import Link from "next/link";
import {
  Clock,
  HelpCircle,
  Zap,
  ArrowRight,
  CalendarDays,
  Award,
} from "lucide-react";
import type { Exam } from "@/types";
import { formatDuration } from "@/lib/utils";
import { getSubjectMeta, formatScoreNumber } from "@/lib/constants";
import { SubjectIcon } from "@/components/SubjectIcon";

export function ExamCard({ exam }: { exam: Exam }) {
  const subjectMeta = getSubjectMeta(exam.category);
  const maxScore = exam.maxScore || 10;

  return (
    <div className="card-anim group bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-soft hover:shadow-lift hover:border-emerald-200 hover:-translate-y-1 transition-all duration-300 flex flex-col">
      {/* Subtle Top Accent Bar */}
      <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500" />

      <div className="p-5 sm:p-6 flex-1 flex flex-col">
        {/* Top Badges Row (No Image Banner) */}
        <div className="flex items-start justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <SubjectIcon subject={exam.category} size="md" />
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${subjectMeta.badgeClass}`}
              >
                {exam.category || "Tổng hợp"}
              </span>
              {exam.examPeriod && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200/80">
                  <CalendarDays className="w-3 h-3" />
                  {exam.examPeriod}
                </span>
              )}
            </div>
          </div>

          {exam.allowGuestAccess && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200/70 shrink-0">
              <Zap className="w-3 h-3 fill-emerald-500 text-emerald-500" />
              Làm ngay
            </span>
          )}
        </div>

        <Link href={`/exams/${exam.id}`}>
          <h3 className="font-display font-bold text-lg text-slate-900 group-hover:text-emerald-600 transition-colors line-clamp-2 leading-snug">
            {exam.title}
          </h3>
        </Link>

        {exam.description && (
          <p className="text-sm text-slate-600 mt-2 line-clamp-2 flex-1 leading-relaxed">
            {exam.description}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs font-semibold text-slate-500 mt-4 pt-3.5 border-t border-slate-100">
          <span className="inline-flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-emerald-500" />
            {exam.questionCount || exam.questions?.length || 0} câu
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-emerald-500" />
            {formatDuration(exam.durationMinutes)}
          </span>
          <span className="inline-flex items-center gap-1 text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full font-bold">
            <Award className="w-3.5 h-3.5" />
            Thang {formatScoreNumber(maxScore)}đ
          </span>
        </div>

        <Link
          href={`/exams/${exam.id}`}
          className="mt-4 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl font-extrabold text-sm bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:from-emerald-700 hover:to-teal-700 shadow-sm shadow-emerald-600/20 transition-all"
        >
          <span>Làm đề ngay</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </div>
  );
}
