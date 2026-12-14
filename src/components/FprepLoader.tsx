"use client";

import React, { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const CUTE_MESSAGES = [
  "Bạn ơi chờ xíu nhaaa ✨",
  "FPREP đang chuẩn bị bài học siêu hay cho bạn nè 📚",
  "Đợi tẹo thôi, sắp xong rồiii 🚀",
  "Đang pha một ly kiến thức nóng hổi cho bạn ☕",
  "Đang nạp năng lượng 10 điểm cho bạn đây 🎯",
  "Hít thở sâu nào, hôm nay chiến hết mình nhé! 💪",
];

interface FprepLoaderProps {
  /** Full viewport centered vs inline section card */
  fullscreen?: boolean;
  /** Optional fixed message (overrides rotating cute messages) */
  message?: string;
  /** Optional secondary helper text */
  subtext?: string;
  className?: string;
}

export function FprepLoader({
  fullscreen = false,
  message,
  subtext,
  className,
}: FprepLoaderProps) {
  // Always start at index 0 for deterministic SSR/client hydration
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    if (message) return;
    const timer = setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % CUTE_MESSAGES.length);
    }, 2200);
    return () => clearInterval(timer);
  }, [message]);

  const activeMessage = message || CUTE_MESSAGES[msgIndex];

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center select-none",
        fullscreen
          ? "min-h-[75vh] w-full px-6 py-12"
          : "w-full rounded-3xl bg-white/85 backdrop-blur-sm border border-slate-200/80 px-6 py-14 shadow-soft",
        className
      )}
    >
      {/* Animated Brand Logo Halo */}
      <div className="relative flex items-center justify-center mb-6">
        {/* Soft pulsing outer glow */}
        <div className="absolute w-32 h-32 rounded-full bg-gradient-to-tr from-indigo-500/20 via-violet-400/20 to-amber-400/25 blur-xl animate-pulse" />

        {/* Spinning gradient ring */}
        <div
          className="w-24 h-24 rounded-full p-[3px] animate-spin"
          style={{
            background:
              "conic-gradient(from 0deg, #4f46e5, #8b5cf6, #f97316, transparent 70%)",
            animationDuration: "1.6s",
          }}
        >
          <div className="w-full h-full rounded-full bg-white" />
        </div>

        {/* Floating Logo inside */}
        <div className="absolute inset-0 flex items-center justify-center animate-float">
          <div className="w-[78px] h-[78px] rounded-full bg-white shadow-sm flex items-center justify-center p-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-icon.png"
              alt="FPREP STUDY"
              className="w-full h-full object-contain"
            />
          </div>
        </div>
      </div>

      {/* Brand Wordmark */}
      <div className="mb-3 fprep-brand-pill inline-flex items-center justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo.png"
          alt="FPREP STUDY"
          className="fprep-brand-logo h-8 w-auto mx-auto object-contain"
        />
      </div>

      {/* Cute Rotating Message */}
      <p
        key={activeMessage}
        className="font-display text-sm sm:text-base font-bold text-slate-800 max-w-md animate-fade-up"
      >
        {activeMessage}
      </p>

      {subtext && (
        <p className="text-xs text-slate-500 mt-1.5 max-w-sm">{subtext}</p>
      )}

      {/* Bouncing 3-dot indicator */}
      <div className="flex items-center gap-1.5 mt-4">
        <span
          className="w-2 h-2 rounded-full bg-indigo-600 animate-bounce"
          style={{ animationDelay: "0ms" }}
        />
        <span
          className="w-2 h-2 rounded-full bg-violet-500 animate-bounce"
          style={{ animationDelay: "140ms" }}
        />
        <span
          className="w-2 h-2 rounded-full bg-orange-500 animate-bounce"
          style={{ animationDelay: "280ms" }}
        />
      </div>
    </div>
  );
}
