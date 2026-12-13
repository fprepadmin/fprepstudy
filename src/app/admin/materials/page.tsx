"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Trash2,
  FolderOpen,
  Zap,
  Eye,
  EyeOff,
  X,
  Loader2,
  Search,
  ExternalLink,
} from "lucide-react";
import { AdminGuard } from "@/components/AdminGuard";
import { CloudinaryUploadField } from "@/components/CloudinaryUploadField";
import { ShareButton } from "@/components/ShareButton";
import { useAuth } from "@/context/AuthContext";
import {
  listMaterials,
  createMaterial,
  updateMaterial,
  deleteMaterial,
} from "@/lib/firestore-service";
import { SUBJECT_NAMES } from "@/lib/constants";
import type { Material, MaterialFileType } from "@/types";

const EMPTY_MATERIAL = {
  title: "",
  description: "",
  thumbnailUrl: "",
  category: "Toán học",
  fileType: "pdf" as MaterialFileType,
  fileUrl: "",
  fileName: "",
  allowGuestAccess: true,
  isPublished: true,
  tagsText: "",
};

export default function AdminMaterialsPage() {
  const { user } = useAuth();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_MATERIAL);
  const [saving, setSaving] = useState(false);

  const loadMaterials = async () => {
    setLoading(true);
    try {
      const data = await listMaterials(false);
      setMaterials(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMaterials();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_MATERIAL);
    setModalOpen(true);
  };

  const openEdit = (m: Material) => {
    setEditingId(m.id);
    setForm({
      title: m.title,
      description: m.description || "",
      thumbnailUrl: m.thumbnailUrl || "",
      category: m.category || "Tài liệu ôn tập",
      fileType: m.fileType || "pdf",
      fileUrl: m.fileUrl || "",
      fileName: m.fileName || "",
      allowGuestAccess: Boolean(m.allowGuestAccess),
      isPublished: Boolean(m.isPublished),
      tagsText: (m.tags || []).join(", "),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.fileUrl.trim()) return;
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        thumbnailUrl: form.thumbnailUrl.trim(),
        category: form.category.trim() || "Học liệu số",
        fileType: form.fileType,
        fileUrl: form.fileUrl.trim(),
        fileName: form.fileName.trim() || undefined,
        allowGuestAccess: form.allowGuestAccess,
        isPublished: form.isPublished,
        tags: form.tagsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        createdBy: user?.uid || "admin",
      };

      if (editingId) {
        await updateMaterial(editingId, payload);
      } else {
        await createMaterial(payload);
      }
      setModalOpen(false);
      await loadMaterials();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Lưu học liệu thất bại");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (m: Material) => {
    if (!window.confirm(`Xóa học liệu "${m.title}"?`)) return;
    try {
      await deleteMaterial(m.id);
      await loadMaterials();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Xóa học liệu thất bại");
    }
  };

  const filtered = materials.filter((m) =>
    m.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AdminGuard>
      <div className="space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Quản lý Học liệu số
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Tải PDF, slide, tài liệu, video lên Cloudinary và chia sẻ công khai cho học sinh.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-blue-600 text-white font-extrabold text-sm hover:bg-blue-700 shadow-sm cursor-pointer shrink-0"
          >
            <Plus className="w-5 h-5" />
            <span>Thêm học liệu số</span>
          </button>
        </div>

        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên học liệu..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-blue-500"
          />
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-24 rounded-2xl bg-slate-200/70 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-3">
            <FolderOpen className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="font-bold text-slate-700">Chưa có học liệu số nào</p>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Thêm học liệu đầu tiên
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((m) => {
              const shareUrl =
                typeof window !== "undefined"
                  ? `${window.location.origin}/materials/${m.id}`
                  : `/materials/${m.id}`;
              return (
                <div
                  key={m.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-blue-100 text-blue-800 uppercase">
                        {m.fileType}
                      </span>
                      {m.allowGuestAccess && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-800">
                          <Zap className="w-3 h-3" />
                          Mở không cần ĐN
                        </span>
                      )}
                      <span
                        className={
                          m.isPublished
                            ? "inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700"
                            : "inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-800"
                        }
                      >
                        {m.isPublished ? (
                          <>
                            <Eye className="w-3 h-3" /> Công khai
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3 h-3" /> Ẩn
                          </>
                        )}
                      </span>
                    </div>
                    <h3 className="font-bold text-base text-slate-900 truncate">
                      {m.title}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {m.category} • {m.downloadCount || 0} lượt tải/xem
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      href={`/materials/${m.id}`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-blue-50 text-blue-700 font-bold text-xs sm:text-sm hover:bg-blue-100"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>Xem</span>
                    </Link>
                    <ShareButton title={m.title} url={shareUrl} size="sm" />
                    <button
                      type="button"
                      onClick={() => openEdit(m)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs sm:text-sm hover:bg-slate-200 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                      <span>Sửa</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(m)}
                      className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-rose-50 text-rose-700 font-bold text-xs sm:text-sm hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Material Modal */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200">
              <div className="bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
                <h2 className="text-xl font-extrabold text-slate-900">
                  {editingId ? "Chỉnh sửa học liệu số" : "Thêm học liệu số mới"}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-slate-700">
                    Tiêu đề học liệu *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="VD: Bộ công thức Giải tích 12 đầy đủ (PDF)"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-sm font-semibold text-slate-700">
                      Định dạng
                    </label>
                    <select
                      value={form.fileType}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          fileType: e.target.value as MaterialFileType,
                        })
                      }
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-blue-500"
                    >
                      <option value="pdf">PDF</option>
                      <option value="slide">Slide bài giảng</option>
                      <option value="doc">Tài liệu Word / Docs</option>
                      <option value="video">Video</option>
                      <option value="image">Hình ảnh / Sơ đồ tư duy</option>
                      <option value="link">Liên kết ngoài</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-sm font-semibold text-slate-700">
                      Môn học *
                    </label>
                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm({ ...form, category: e.target.value })
                      }
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-blue-500"
                    >
                      {SUBJECT_NAMES.map((subj) => (
                        <option key={subj} value={subj}>
                          {subj}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <CloudinaryUploadField
                  label="Tệp học liệu / Đường dẫn tài nguyên *"
                  value={form.fileUrl}
                  onChange={(url, fileName) =>
                    setForm({
                      ...form,
                      fileUrl: url,
                      fileName: fileName || form.fileName,
                    })
                  }
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,video/*,image/*"
                  folder="fprep-study/materials"
                  previewType="file"
                  placeholder="Tải tệp lên Cloudinary hoặc dán URL..."
                />

                <CloudinaryUploadField
                  label="Ảnh Thumbnail (cho thẻ hiển thị & SEO khi chia sẻ)"
                  value={form.thumbnailUrl}
                  onChange={(url) => setForm({ ...form, thumbnailUrl: url })}
                  accept="image/*"
                  folder="fprep-study/materials/thumbnails"
                  previewType="image"
                />

                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-slate-700">
                    Mô tả học liệu
                  </label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    placeholder="Tóm tắt nội dung tài liệu..."
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-slate-200 bg-emerald-50/50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.allowGuestAccess}
                      onChange={(e) =>
                        setForm({ ...form, allowGuestAccess: e.target.checked })
                      }
                      className="mt-1 w-4 h-4 accent-emerald-600"
                    />
                    <div>
                      <span className="block text-sm font-bold text-slate-900">
                        Mở ngay không cần đăng nhập
                      </span>
                      <span className="block text-xs text-slate-600">
                        Ai có link cũng xem và tải được ngay.
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-slate-200 bg-slate-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isPublished}
                      onChange={(e) =>
                        setForm({ ...form, isPublished: e.target.checked })
                      }
                      className="mt-1 w-4 h-4 accent-blue-600"
                    />
                    <div>
                      <span className="block text-sm font-bold text-slate-900">
                        Xuất bản công khai
                      </span>
                      <span className="block text-xs text-slate-600">
                        Hiển thị trong Kho học liệu số.
                      </span>
                    </div>
                  </label>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-5 py-3 rounded-xl border border-slate-200 font-bold text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 text-white font-extrabold text-sm hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{editingId ? "Lưu thay đổi" : "Thêm học liệu"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AdminGuard>
  );
}
