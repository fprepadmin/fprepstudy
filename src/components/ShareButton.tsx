"use client";

import React, { useState } from "react";
import { Share2, Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface ShareButtonProps {
  title: string;
  text?: string;
  url?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function ShareButton({
  title,
  text,
  url,
  className,
  size = "md",
}: ShareButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const targetUrl =
      url || (typeof window !== "undefined" ? window.location.href : "");

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: text || title, url: targetUrl });
        return;
      } catch {
        // Fallback to copy
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const padding =
    size === "sm"
      ? "px-3.5 py-2 text-sm"
      : size === "lg"
      ? "px-6 py-3.5 text-base"
      : "px-4 py-2.5 text-sm";

  return (
    <button
      type="button"
      onClick={handleShare}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 transition-colors shadow-xs cursor-pointer",
        padding,
        className
      )}
    >
      {copied ? (
        <>
          <Check className="w-4 h-4 text-emerald-600" />
          <span className="text-emerald-700">Đã sao chép link</span>
        </>
      ) : (
        <>
          <Share2 className="w-4 h-4" />
          <span>Chia sẻ</span>
        </>
      )}
    </button>
  );
}
