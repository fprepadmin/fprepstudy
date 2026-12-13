"use client";

import React, { useRef, useState } from "react";
import { Upload, Loader2, CheckCircle2, AlertCircle, Link as LinkIcon, X } from "lucide-react";
import { uploadToCloudinary } from "@/lib/cloudinary";

interface CloudinaryUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string, fileName?: string) => void;
  accept?: string;
  folder?: string;
  placeholder?: string;
  previewType?: "image" | "video" | "file";
  helperText?: string;
}

export function CloudinaryUploadField({
  label,
  value,
  onChange,
  accept = "image/*",
  folder = "fprep-study",
  placeholder = "Dán đường dẫn URL hoặc tải tệp lên Cloudinary...",
  previewType = "image",
  helperText,
}: CloudinaryUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await uploadToCloudinary(file, folder);
      onChange(res.url, res.originalFilename || file.name);
      setSuccessMsg(`Đã tải lên: ${file.name}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tải tệp thất bại");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold text-slate-700">
        {label}
      </label>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <LinkIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
          {value && (
            <button
              type="button"
              onClick={() => {
                onChange("");
                setSuccessMsg(null);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              title="Xóa URL"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={accept}
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 disabled:opacity-60 transition-colors cursor-pointer shrink-0"
        >
          {uploading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Đang tải...</span>
            </>
          ) : (
            <>
              <Upload className="w-4 h-4" />
              <span>Tải lên Cloudinary</span>
            </>
          )}
        </button>
      </div>

      {helperText && (
        <p className="text-xs text-slate-500">{helperText}</p>
      )}

      {error && (
        <div className="flex items-center gap-2 text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && !error && (
        <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {value && previewType === "image" && (
        <div className="mt-2 relative w-full max-w-xs aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt="Xem trước ảnh"
            className="w-full h-full object-cover"
          />
        </div>
      )}
    </div>
  );
}
