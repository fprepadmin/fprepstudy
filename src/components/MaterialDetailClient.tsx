"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  ExternalLink,
  FolderOpen,
  Lock,
  Zap,
  Calendar,
} from "lucide-react";
import {
  getMaterialById,
  incrementMaterialDownload,
} from "@/lib/firestore-service";
import { useAuth } from "@/context/AuthContext";
import { ShareButton } from "@/components/ShareButton";
import { formatDate, getEmbedVideoUrl } from "@/lib/utils";
import type { Material } from "@/types";

export function MaterialDetailClient({ materialId }: { materialId: string }) {
  const { user, isAdmin } = useAuth();
  const [material, setMaterial] = useState<Material | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMaterialById(materialId)
      .then(setMaterial)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [materialId]);

  const handleOpenOrDownload = () => {
    if (!material) return;
    incrementMaterialDownload(material.id);
  };

  if (loading) {
    return <div className="h-80 rounded-3xl bg-slate-200 animate-pulse" />;
  }

  if (!material) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4">
        <FolderOpen className="w-12 h-12 text-slate-300 mx-auto" />
        <h1 className="text-xl font-bold text-slate-900">
          Không tìm thấy học liệu này
        </h1>
        <Link
          href="/materials"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 text-white font-bold text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại kho học liệu
        </Link>
      </div>
    );
  }

  const canAccess = Boolean(material.allowGuestAccess || user || isAdmin);
  const embedVideo =
    material.fileType === "video" ? getEmbedVideoUrl(material.fileUrl) : null;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/materials"
          className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-blue-600"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kho học liệu số</span>
        </Link>
        <ShareButton title={material.title} text={material.description} />
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-9 space-y-6 shadow-xs">
        <div className="flex flex-wrap gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 uppercase">
            {material.fileType}
          </span>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
            {material.category || "Học liệu số"}
          </span>
          {material.allowGuestAccess && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
              <Zap className="w-3.5 h-3.5" />
              Mở ngay không cần đăng nhập
            </span>
          )}
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            {material.title}
          </h1>
          <p className="text-slate-600 leading-relaxed whitespace-pre-line">
            {material.description}
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2 text-xs font-semibold text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Download className="w-4 h-4" />
              {material.downloadCount || 0} lượt tải / xem
            </span>
            {material.createdAt && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4" />
                Cập nhật {formatDate(material.updatedAt || material.createdAt)}
              </span>
            )}
          </div>
        </div>

        {!canAccess ? (
          <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-4">
            <Lock className="w-10 h-10 text-slate-400 mx-auto" />
            <p className="font-bold text-slate-900">
              Học liệu này yêu cầu đăng nhập để xem và tải về
            </p>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700"
            >
              Đăng nhập Google
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Action Buttons */}
            <div className="flex flex-wrap gap-3">
              <a
                href={material.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleOpenOrDownload}
                className="inline-flex items-center justify-center gap-2 px-7 py-4 rounded-2xl bg-blue-600 text-white font-extrabold text-base hover:bg-blue-700 shadow-md shadow-blue-600/20 transition-all"
              >
                <ExternalLink className="w-5 h-5" />
                <span>Mở tài liệu toàn màn hình</span>
              </a>
              <a
                href={material.fileUrl}
                download={material.fileName || true}
                onClick={handleOpenOrDownload}
                className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-base hover:bg-emerald-100 transition-colors"
              >
                <Download className="w-5 h-5" />
                <span>Tải về máy</span>
              </a>
              <ShareButton title={material.title} size="lg" />
            </div>

            {/* Inline Preview */}
            {material.fileUrl && (
              <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                {material.fileType === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={material.fileUrl}
                    alt={material.title}
                    className="w-full h-auto max-h-[700px] object-contain mx-auto"
                  />
                ) : material.fileType === "video" ? (
                  <div className="aspect-video bg-black">
                    {embedVideo ? (
                      <iframe
                        src={embedVideo}
                        title={material.title}
                        className="w-full h-full"
                        allowFullScreen
                      />
                    ) : (
                      <video
                        src={material.fileUrl}
                        controls
                        className="w-full h-full"
                      />
                    )}
                  </div>
                ) : material.fileType === "pdf" ? (
                  <iframe
                    src={material.fileUrl}
                    title={material.title}
                    className="w-full h-[650px]"
                  />
                ) : null}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
