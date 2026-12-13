"use client";

import React, { useMemo, useState } from "react";
import { CalendarDays } from "lucide-react";
import { toDateKey } from "@/lib/study-activity";
import { cn } from "@/lib/utils";

interface StudyHeatmapProps {
  activityMap: Record<string, number>;
  totalActiveDays: number;
  totalActivities: number;
  weeks?: number;
}

interface DayCell {
  dateKey: string;
  dateLabel: string;
  count: number;
  monthIndex: number;
  isToday: boolean;
}

const MONTH_NAMES = [
  "Th1",
  "Th2",
  "Th3",
  "Th4",
  "Th5",
  "Th6",
  "Th7",
  "Th8",
  "Th9",
  "Th10",
  "Th11",
  "Th12",
];

function getLevelClass(count: number): string {
  if (count <= 0) return "bg-slate-100 border-slate-200/60";
  if (count === 1) return "bg-emerald-200 border-emerald-300/70";
  if (count <= 3) return "bg-emerald-400 border-emerald-500/50";
  if (count <= 5) return "bg-indigo-500 border-indigo-600/50";
  return "bg-indigo-700 border-indigo-800/60";
}

export function StudyHeatmap({
  activityMap,
  totalActiveDays,
  totalActivities,
  weeks = 18,
}: StudyHeatmapProps) {
  const [hovered, setHovered] = useState<DayCell | null>(null);

  const { columns, monthHeaders } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayKey = toDateKey(today);

    // Align end of grid to Sunday of current week
    const dayOfWeek = today.getDay(); // 0=Sun..6=Sat
    const daysUntilSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;
    const endSunday = new Date(today);
    endSunday.setDate(today.getDate() + daysUntilSunday);

    const totalDays = weeks * 7;
    const startDate = new Date(endSunday);
    startDate.setDate(endSunday.getDate() - totalDays + 1);

    const cols: DayCell[][] = [];
    const months: { colIndex: number; label: string }[] = [];
    let lastMonth = -1;

    for (let w = 0; w < weeks; w++) {
      const col: DayCell[] = [];
      for (let d = 0; d < 7; d++) {
        const cur = new Date(startDate);
        cur.setDate(startDate.getDate() + w * 7 + d);
        const key = toDateKey(cur);
        const isFuture = cur.getTime() > today.getTime();
        const count = isFuture ? -1 : activityMap[key] || 0;

        if (d === 0 && cur.getMonth() !== lastMonth) {
          months.push({ colIndex: w, label: MONTH_NAMES[cur.getMonth()] });
          lastMonth = cur.getMonth();
        }

        col.push({
          dateKey: key,
          dateLabel: `${String(cur.getDate()).padStart(2, "0")}/${String(
            cur.getMonth() + 1
          ).padStart(2, "0")}/${cur.getFullYear()}`,
          count,
          monthIndex: cur.getMonth(),
          isToday: key === todayKey,
        });
      }
      cols.push(col);
    }

    return { columns: cols, monthHeaders: months };
  }, [activityMap, weeks]);

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-soft space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <CalendarDays className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-display font-bold text-base sm:text-lg text-slate-900">
              Biểu đồ nhiệt học tập (Study Heatmap)
            </h2>
            <p className="text-xs font-medium text-slate-500">
              <strong className="text-slate-800">{totalActiveDays} ngày</strong> hoạt động ·{" "}
              <strong className="text-indigo-600">{totalActivities} điểm hoạt động</strong> trong {weeks} tuần gần đây
            </p>
          </div>
        </div>

        {/* Dynamic hover readout */}
        <div className="h-8 px-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center text-xs font-semibold text-slate-600">
          {hovered ? (
            <span>
              Ngày <strong className="text-slate-900">{hovered.dateLabel}</strong>:{" "}
              <strong className="text-indigo-600">
                {hovered.count > 0 ? `${hovered.count} hoạt động` : "Chưa có hoạt động"}
              </strong>
            </span>
          ) : (
            <span>Di chuột vào từng ô để xem chi tiết ngày học</span>
          )}
        </div>
      </div>

      {/* Heatmap Grid */}
      <div className="overflow-x-auto pb-1 scrollbar-none">
        <div className="inline-flex flex-col gap-1.5 min-w-max">
          {/* Month row */}
          <div className="flex items-center pl-8 text-[11px] font-bold text-slate-400 h-4 relative">
            {monthHeaders.map((m) => (
              <span
                key={`${m.colIndex}-${m.label}`}
                style={{ left: `${32 + m.colIndex * 20}px` }}
                className="absolute"
              >
                {m.label}
              </span>
            ))}
          </div>

          <div className="flex gap-1.5">
            {/* Weekday labels */}
            <div className="flex flex-col justify-between py-0.5 pr-1 text-[10.5px] font-bold text-slate-400 w-7">
              <span>T2</span>
              <span>T4</span>
              <span>T6</span>
              <span>CN</span>
            </div>

            {/* Week columns */}
            <div className="flex gap-1">
              {columns.map((col, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-1">
                  {col.map((cell) => {
                    if (cell.count < 0) {
                      return (
                        <div
                          key={cell.dateKey}
                          className="w-4 h-4 rounded-[5px] bg-transparent"
                        />
                      );
                    }
                    return (
                      <button
                        key={cell.dateKey}
                        type="button"
                        onMouseEnter={() => setHovered(cell)}
                        onFocus={() => setHovered(cell)}
                        onMouseLeave={() => setHovered(null)}
                        aria-label={`${cell.dateLabel}: ${cell.count} hoạt động`}
                        className={cn(
                          "w-4 h-4 rounded-[5px] border transition-transform duration-150 hover:scale-125 cursor-pointer",
                          getLevelClass(cell.count),
                          cell.isToday && "ring-2 ring-amber-400 ring-offset-1"
                        )}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] font-semibold text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-[4px] bg-emerald-200 ring-2 ring-amber-400" />
          Hôm nay
        </span>
        <div className="flex items-center gap-1.5">
          <span>Ít</span>
          {[0, 1, 2, 4, 6].map((lvl) => (
            <span
              key={lvl}
              className={cn("w-3.5 h-3.5 rounded-[4px] border", getLevelClass(lvl))}
            />
          ))}
          <span>Nhiều</span>
        </div>
      </div>
    </div>
  );
}
