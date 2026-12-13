"use client";

import React from "react";
import {
  Calculator,
  BookOpenText,
  Languages,
  Atom,
  FlaskConical,
  Dna,
  Landmark,
  Globe2,
  Cpu,
  Scale,
  Microscope,
  Layers,
} from "lucide-react";
import { getSubjectMeta } from "@/lib/constants";
import { cn } from "@/lib/utils";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  "Toán học": Calculator,
  "Ngữ văn": BookOpenText,
  "Tiếng Anh": Languages,
  "Vật lý": Atom,
  "Hóa học": FlaskConical,
  "Sinh học": Dna,
  "Lịch sử": Landmark,
  "Địa lý": Globe2,
  "Tin học": Cpu,
  "GDCD / KTPL": Scale,
  KHTN: Microscope,
  "Tổng hợp": Layers,
};

interface SubjectIconProps {
  subject?: string;
  size?: "sm" | "md" | "lg";
  active?: boolean;
  className?: string;
}

export function SubjectIcon({
  subject,
  size = "md",
  active = false,
  className,
}: SubjectIconProps) {
  const meta = getSubjectMeta(subject);
  const Icon = ICON_MAP[meta.name] || Layers;

  const boxSize =
    size === "sm"
      ? "w-8 h-8 rounded-xl"
      : size === "lg"
      ? "w-12 h-12 rounded-2xl"
      : "w-10 h-10 rounded-xl";

  const iconSize =
    size === "sm" ? "w-4 h-4" : size === "lg" ? "w-6 h-6" : "w-5 h-5";

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center border shrink-0 transition-transform",
        boxSize,
        active ? "bg-white/15 border-white/25 text-white" : meta.badgeClass,
        className
      )}
    >
      <Icon className={iconSize} />
    </span>
  );
}
