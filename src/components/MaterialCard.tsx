"use client";

import React from "react";
import Link from "next/link";
import {
  FileText,
  Video,
  Presentation,
  Image as ImageIcon,
  ExternalLink,
  Download,
  ArrowRight,
  Zap,
} from "lucide-react";
import type { Material, MaterialFileType } from "@/types";
import { optimizeImageUrl } from "@/lib/cloudinary";

const TYPE_META: Record<
  MaterialFileType,
  { label: string; color: string; icon: React.ComponentType<{ className?: string }> }
> = {
  pdf: { label: "PDF", color: "bg-rose-500 text-white", icon: FileText },
  video: { label: "Video", color: "bg-purple-600 text-white", icon: Video },
  doc: { label: "Tài liệu", color: "bg-blue-600 text-white", icon: FileText },
  slide: { label: "Slide", color: "bg-amber-500 text-white", icon: Presentation },
  image: { label: "Hình ảnh", color: "bg-teal-600 text-white", icon: ImageIcon },
  link: { label: "Liên kết", color: "bg-slate-800 text-white", icon: ExternalLink },
};

export function MaterialCard({ material }: { material: Material }) {
  const meta = TYPE_META[material.fileType] || TYPE_META.doc;
  const Icon = meta.icon;

  return (
    <div className="card-anim group bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-soft hover:shadow-lift hover:border-sky-200 hover:-translate-y-1.5 transition-all duration-300 flex flex-col">
      <Link
        href={`/materials/${material.id}`}
        className="relative aspect-video bg-slate-100 overflow-hidden block"
      >
        {material.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={optimizeImageUrl(material.thumbnailUrl, { width: 720, height: 405, crop: "fill" })}
            alt={material.title}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 bg-dot-grid-white flex items-center justify-center text-white">
            <div className="w-16 h-16 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center">
              <Icon className="w-9 h-9" />
            </div>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/35 via-transparent to-transparent" />

        <div className="absolute top-3.5 left-3.5 flex flex-wrap gap-1.5">
          <span className={`px-3 py-1 rounded-full text-[11px] font-extrabold shadow-sm ${meta.color}`}>
            {meta.label}
          </span>
          {material.allowGuestAccess && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-extrabold bg-white/95 text-emerald-700 backdrop-blur-sm shadow-sm">
              <Zap className="w-3 h-3 fill-emerald-500 text-emerald-500" />
              Mở miễn phí
            </span>
          )}
        </div>
      </Link>

      <div className="p-5 sm:p-6 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-xs font-bold mb-2.5">
          <span className="text-sky-700 bg-sky-50 border border-sky-100 px-3 py-1 rounded-full">
            {material.category || "Học liệu số"}
          </span>
          <span className="inline-flex items-center gap-1 text-slate-500">
            <Download className="w-3.5 h-3.5 text-sky-500" />
            {material.downloadCount || 0}
          </span>
        </div>

        <Link href={`/materials/${material.id}`}>
          <h3 className="font-extrabold text-lg text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-2 leading-snug">
            {material.title}
          </h3>
        </Link>

        <p className="text-sm text-slate-600 mt-2 line-clamp-2 flex-1 leading-relaxed">
          {material.description}
        </p>

        <Link
          href={`/materials/${material.id}`}
          className="mt-4 w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl font-extrabold text-sm bg-gradient-to-r from-sky-600 to-blue-600 text-white hover:from-sky-700 hover:to-blue-700 shadow-sm shadow-blue-600/20 transition-all"
        >
          <span>Xem & Tải học liệu</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </div>
  );
}
