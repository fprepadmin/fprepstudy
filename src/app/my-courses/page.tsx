"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  GraduationCap,
  PlayCircle,
  BookOpen,
  ArrowRight,
  LogIn,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { listUserEnrollments, getCourseById } from "@/lib/firestore-service";
import type { Course, Enrollment } from "@/types";

interface EnrolledCourseItem {
  enrollment: Enrollment;
  course: Course;
}

export default function MyCoursesPage() {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<EnrolledCourseItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }

    let mounted = true;
    async function load() {
      try {
        const enrollments = await listUserEnrollments(user!.uid);
        const resolved = await Promise.all(
          enrollments.map(async (enr) => {
            const c = await getCourseById(enr.courseId);
            return c ? { enrollment: enr, course: c } : null;
          })
        );
        if (mounted) {
          setItems(resolved.filter(Boolean) as EnrolledCourseItem[]);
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
  }, [user, authLoading]);

  if (!authLoading && !user) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4 max-w-xl mx-auto">
        <GraduationCap className="w-12 h-12 text-indigo-500 mx-auto" />
        <h1 className="text-2xl font-extrabold text-slate-900">
          Khoá học của tôi
        </h1>
        <p className="text-slate-600">
          Đăng nhập bằng Google để xem các khoá học bạn đã đăng ký và tiếp tục tiến độ học tập.
        </p>
        <Link
          href="/login"
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-indigo-600 text-white font-bold text-base hover:bg-indigo-700"
        >
          <LogIn className="w-5 h-5" />
          <span>Đăng nhập Google</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Khoá học của tôi
          </h1>
          <p className="text-slate-600 mt-1">
            Theo dõi tiến độ và tiếp tục học các khoá bạn đã đăng ký.
          </p>
        </div>
        <Link
          href="/courses"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-50 text-indigo-700 font-bold text-sm hover:bg-indigo-100 shrink-0"
        >
          <BookOpen className="w-4 h-4" />
          <span>Tìm thêm khoá học</span>
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-72 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-4">
          <GraduationCap className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-lg font-bold text-slate-800">
            Bạn chưa đăng ký khoá học nào
          </h3>
          <p className="text-sm text-slate-500">
            Khám phá ngay các khoá học bài bản và khoá luyện đề trên FPREP STUDY.
          </p>
          <Link
            href="/courses"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700"
          >
            <span>Khám phá khoá học</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {items.map(({ enrollment, course }) => (
            <div
              key={enrollment.id}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col"
            >
              <div className="aspect-video bg-slate-100 overflow-hidden">
                {course.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={course.thumbnailUrl}
                    alt={course.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center text-white">
                    <GraduationCap className="w-12 h-12 opacity-80" />
                  </div>
                )}
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full">
                    {course.category || "Khoá học"}
                  </span>
                  <h3 className="font-bold text-lg text-slate-900 mt-2 line-clamp-2">
                    {course.title}
                  </h3>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                      <span>Tiến độ hoàn thành</span>
                      <span className="text-emerald-700">
                        {enrollment.progressPercent || 0}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${enrollment.progressPercent || 0}%` }}
                      />
                    </div>
                  </div>

                  <Link
                    href={`/courses/${course.id}/learn${
                      enrollment.lastLessonId
                        ? `?lessonId=${enrollment.lastLessonId}`
                        : ""
                    }`}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 transition-colors"
                  >
                    <PlayCircle className="w-4 h-4" />
                    <span>Tiếp tục học</span>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
