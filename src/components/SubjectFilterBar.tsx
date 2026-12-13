"use client";

import React from "react";
import { SUBJECTS } from "@/lib/constants";
import { SubjectIcon } from "@/components/SubjectIcon";
import { cn } from "@/lib/utils";

interface SubjectFilterBarProps {
  selected: string;
  onSelect: (subject: string) => void;
  counts?: Record<string, number>;
  showOnlyNonEmpty?: boolean;
}

export function SubjectFilterBar({
  selected,
  onSelect,
  counts,
  showOnlyNonEmpty = false,
}: SubjectFilterBarProps) {
  const items = showOnlyNonEmpty && counts
    ? SUBJECTS.filter((s) => (counts[s.name] || 0) > 0)
    : SUBJECTS;

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
      <button
        type="button"
        onClick={() => onSelect("all")}
        className={cn(
          "inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-bold border whitespace-nowrap transition-all cursor-pointer shrink-0",
          selected === "all"
            ? "bg-slate-900 text-white border-slate-900 shadow-xs"
            : "bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50"
        )}
      >
        <span>Tất cả môn</span>
        {counts && (
          <span
            className={cn(
              "px-1.5 py-0.5 rounded-full text-[11px] font-extrabold",
              selected === "all"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-600"
            )}
          >
            {Object.values(counts).reduce((a, b) => a + b, 0)}
          </span>
        )}
      </button>

      {items.map((subj) => {
        const active = selected === subj.name;
        const count = counts?.[subj.name];
        return (
          <button
            key={subj.name}
            type="button"
            onClick={() => onSelect(subj.name)}
            className={cn(
              "inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs sm:text-sm font-bold border whitespace-nowrap transition-all cursor-pointer shrink-0",
              active
                ? `${subj.chipActiveClass} shadow-xs`
                : "bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50"
            )}
          >
            <SubjectIcon
              subject={subj.name}
              size="sm"
              active={active}
              className="w-6 h-6 rounded-lg"
            />
            <span>{subj.name}</span>
            {count !== undefined && count > 0 && (
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded-full text-[11px] font-extrabold",
                  active
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-600"
                )}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
