"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Loader2,
  Layers,
  CheckCircle2,
  FileCode,
  ExternalLink,
  Eye,
  EyeOff,
  Zap,
} from "lucide-react";
import { AdminGuard } from "@/components/AdminGuard";
import { SubjectIcon } from "@/components/SubjectIcon";
import { useAuth } from "@/context/AuthContext";
import {
  listPracticeBanks,
  createPracticeBank,
  updatePracticeBank,
  deletePracticeBank,
} from "@/lib/firestore-service";
import { SUBJECT_NAMES } from "@/lib/constants";
import type { ExamQuestion, PracticeBank, PracticeTopic } from "@/types";

function makeBlankTopic(): PracticeTopic {
  return {
    id: `topic_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    chapterTitle: "Chương 1",
    title: "",
    questions: [
      {
        id: `pq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        text: "",
        options: ["", "", "", ""],
        correctIndex: 0,
        explanation: "",
      },
    ],
  };
}

const EMPTY_FORM = {
  title: "",
  description: "",
  category: "Toán học",
  gradeLabel: "Lớp 12",
  allowGuestAccess: true,
  isPublished: true,
  topics: [makeBlankTopic()] as PracticeTopic[],
};

const LETTERS = ["A", "B", "C", "D"];

export default function AdminPracticeBanksPage() {
  const { user } = useAuth();
  const [banks, setBanks] = useState<PracticeBank[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Quick JSON bulk import into a topic
  const [jsonTopicIdx, setJsonTopicIdx] = useState<number | null>(null);
  const [jsonText, setJsonText] = useState("");

  const loadBanks = async () => {
    setLoading(true);
    try {
      const data = await listPracticeBanks(false);
      setBanks(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBanks();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, topics: [makeBlankTopic()] });
    setModalOpen(true);
  };

  const openEdit = (bank: PracticeBank) => {
    setEditingId(bank.id);
    setForm({
      title: bank.title,
      description: bank.description || "",
      category: bank.category || "Toán học",
      gradeLabel: bank.gradeLabel || "Lớp 12",
      allowGuestAccess: Boolean(bank.allowGuestAccess),
      isPublished: Boolean(bank.isPublished),
      topics:
        bank.topics && bank.topics.length > 0
          ? bank.topics
          : [makeBlankTopic()],
    });
    setModalOpen(true);
  };

  const updateTopic = (tIdx: number, patch: Partial<PracticeTopic>) => {
    setForm((prev) => {
      const next = [...prev.topics];
      next[tIdx] = { ...next[tIdx], ...patch };
      return { ...prev, topics: next };
    });
  };

  const addQuestionToTopic = (tIdx: number) => {
    setForm((prev) => {
      const next = [...prev.topics];
      const q: ExamQuestion = {
        id: `pq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        text: "",
        options: ["", "", "", ""],
        correctIndex: 0,
        explanation: "",
      };
      next[tIdx] = { ...next[tIdx], questions: [...next[tIdx].questions, q] };
      return { ...prev, topics: next };
    });
  };

  const updateTopicQuestion = (
    tIdx: number,
    qIdx: number,
    patch: Partial<ExamQuestion>
  ) => {
    setForm((prev) => {
      const next = [...prev.topics];
      const qs = [...next[tIdx].questions];
      qs[qIdx] = { ...qs[qIdx], ...patch };
      next[tIdx] = { ...next[tIdx], questions: qs };
      return { ...prev, topics: next };
    });
  };

  const handleBulkJsonToTopic = () => {
    if (jsonTopicIdx === null) return;
    try {
      const cleaned = jsonText
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "");
      const parsed = JSON.parse(cleaned);
      const arr = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.questions)
        ? parsed.questions
        : null;
      if (!arr || arr.length === 0) {
        alert("JSON phải là mảng câu hỏi [...] hoặc object có trường questions.");
        return;
      }

      const imported: ExamQuestion[] = arr.map(
        (item: Record<string, unknown>, i: number) => {
          const rawAns =
            item.correctIndex !== undefined
              ? item.correctIndex
              : item.correctAnswer;
          let correctIndex = 0;
          if (typeof rawAns === "number") correctIndex = rawAns;
          else if (typeof rawAns === "string") {
            const idx = ["A", "B", "C", "D"].indexOf(rawAns.trim().toUpperCase());
            if (idx >= 0) correctIndex = idx;
          }
          return {
            id: `pq_${Date.now()}_${i}`,
            text: String(item.text || item.content || "").trim(),
            options: Array.isArray(item.options)
              ? item.options.map((o) => String(o))
              : ["", "", "", ""],
            correctIndex,
            explanation: item.explanation ? String(item.explanation) : undefined,
          };
        }
      );

      setForm((prev) => {
        const next = [...prev.topics];
        const existingValid = next[jsonTopicIdx].questions.filter((q) =>
          q.text.trim()
        );
        next[jsonTopicIdx] = {
          ...next[jsonTopicIdx],
          questions: [...existingValid, ...imported],
        };
        return { ...prev, topics: next };
      });
      setJsonTopicIdx(null);
      setJsonText("");
    } catch (err) {
      alert(
        `JSON không hợp lệ: ${err instanceof Error ? err.message : "Lỗi cú pháp"}`
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const cleanTopics: PracticeTopic[] = form.topics
        .filter((t) => t.title.trim())
        .map((t) => ({
          id: t.id,
          chapterTitle: t.chapterTitle.trim() || "Chuyên đề chung",
          title: t.title.trim(),
          questions: t.questions
            .filter((q) => q.text.trim())
            .map((q) => ({
              id: q.id,
              text: q.text.trim(),
              options: q.options.map((o) => o.trim()),
              correctIndex: q.correctIndex,
              explanation: q.explanation?.trim() || undefined,
            })),
        }));

      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        gradeLabel: form.gradeLabel.trim() || undefined,
        allowGuestAccess: form.allowGuestAccess,
        isPublished: form.isPublished,
        topics: cleanTopics,
        createdBy: user?.uid || "admin",
      };

      if (editingId) {
        await updatePracticeBank(editingId, payload);
      } else {
        await createPracticeBank(payload);
      }
      setModalOpen(false);
      await loadBanks();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Lưu kho luyện tập thất bại");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (bank: PracticeBank) => {
    if (!window.confirm(`Xóa kho luyện tập "${bank.title}"?`)) return;
    try {
      await deletePracticeBank(bank.id);
      await loadBanks();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Xóa thất bại");
    }
  };

  return (
    <AdminGuard>
      <div className="space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-soft">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Quản lý Kho Luyện Tập Tăng Cường
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Tạo kho bài tập theo từng môn, chia theo chương/chuyên đề và nhập câu hỏi nhanh bằng JSON.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-2xl bg-indigo-600 text-white font-bold text-sm shadow-glow hover:bg-indigo-700 cursor-pointer shrink-0"
          >
            <Plus className="w-5 h-5" />
            <span>Tạo kho luyện tập</span>
          </button>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-24 rounded-2xl bg-white animate-pulse" />
            ))}
          </div>
        ) : banks.length === 0 ? (
          <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-3">
            <Layers className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="font-bold text-slate-700">Chưa có kho luyện tập nào</p>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tạo kho đầu tiên
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {banks.map((bank) => (
              <div
                key={bank.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-soft"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <SubjectIcon subject={bank.category} size="lg" />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold">
                        {bank.gradeLabel ? `${bank.gradeLabel} · ` : ""}
                        {bank.category}
                      </span>
                      {bank.allowGuestAccess && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">
                          <Zap className="w-3 h-3" /> Free
                        </span>
                      )}
                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">
                        {bank.isPublished ? (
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
                      {bank.title}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {bank.topics?.length || 0} chuyên đề ·{" "}
                      {bank.totalQuestions || 0} câu hỏi
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href="/practice"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-bold text-xs hover:bg-indigo-100"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Xem
                  </Link>
                  <button
                    type="button"
                    onClick={() => openEdit(bank)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs hover:bg-slate-200 cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                    Sửa
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(bank)}
                    className="p-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Create / Edit Modal */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[92vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200">
              <div className="bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
                <h2 className="text-xl font-bold text-slate-900">
                  {editingId ? "Chỉnh sửa kho luyện tập" : "Tạo kho luyện tập tăng cường"}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="block text-sm font-semibold text-slate-700">
                      Tên kho luyện tập *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      placeholder="VD: Kho Luyện đề Toán 12 — Nền tảng & Vận dụng"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-sm font-semibold text-slate-700">
                      Môn học (tự gắn icon)
                    </label>
                    <div className="flex items-center gap-2.5">
                      <SubjectIcon subject={form.category} size="md" />
                      <select
                        value={form.category}
                        onChange={(e) =>
                          setForm({ ...form, category: e.target.value })
                        }
                        className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-indigo-500"
                      >
                        {SUBJECT_NAMES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-sm font-semibold text-slate-700">
                      Khối / Nhãn
                    </label>
                    <input
                      type="text"
                      value={form.gradeLabel}
                      onChange={(e) =>
                        setForm({ ...form, gradeLabel: e.target.value })
                      }
                      placeholder="VD: Lớp 12, THPT Quốc Gia..."
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 text-sm font-semibold text-slate-700">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.allowGuestAccess}
                      onChange={(e) =>
                        setForm({ ...form, allowGuestAccess: e.target.checked })
                      }
                      className="w-4 h-4 accent-emerald-600"
                    />
                    <span>Mở miễn phí (Free)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isPublished}
                      onChange={(e) =>
                        setForm({ ...form, isPublished: e.target.checked })
                      }
                      className="w-4 h-4 accent-indigo-600"
                    />
                    <span>Xuất bản công khai</span>
                  </label>
                </div>

                {/* Topics & Questions Builder */}
                <div className="space-y-4 pt-4 border-t border-slate-200">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-bold text-base text-slate-900">
                      Các chuyên đề ({form.topics.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          topics: [...prev.topics, makeBlankTopic()],
                        }))
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-bold text-xs hover:bg-indigo-100 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Thêm chuyên đề
                    </button>
                  </div>

                  {form.topics.map((topic, tIdx) => (
                    <div
                      key={topic.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-4"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={topic.chapterTitle}
                          onChange={(e) =>
                            updateTopic(tIdx, { chapterTitle: e.target.value })
                          }
                          placeholder="Tên chương (VD: Mệnh đề và tập hợp)"
                          className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold"
                        />
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={topic.title}
                            onChange={(e) =>
                              updateTopic(tIdx, { title: e.target.value })
                            }
                            placeholder="Tên chủ đề (VD: Tập hợp và các phép toán)"
                            className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold"
                          />
                          {form.topics.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  topics: prev.topics.filter((_, i) => i !== tIdx),
                                }))
                              }
                              className="p-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-600">
                          Câu hỏi trong chủ đề này ({topic.questions.length} câu)
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setJsonTopicIdx(tIdx);
                              setJsonText("");
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold hover:bg-amber-100 cursor-pointer"
                          >
                            <FileCode className="w-3.5 h-3.5" />
                            Dán JSON câu hỏi
                          </button>
                          <button
                            type="button"
                            onClick={() => addQuestionToTopic(tIdx)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-indigo-700 text-xs font-bold hover:bg-indigo-50 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Thêm câu
                          </button>
                        </div>
                      </div>

                      <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                        {topic.questions.map((q, qIdx) => (
                          <div
                            key={q.id}
                            className="p-3 rounded-xl bg-white border border-slate-200 space-y-2.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-extrabold text-indigo-600">
                                Câu {qIdx + 1}
                              </span>
                              {topic.questions.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateTopic(tIdx, {
                                      questions: topic.questions.filter(
                                        (_, i) => i !== qIdx
                                      ),
                                    })
                                  }
                                  className="text-[11px] font-bold text-rose-500 cursor-pointer"
                                >
                                  Xóa
                                </button>
                              )}
                            </div>
                            <input
                              type="text"
                              value={q.text}
                              onChange={(e) =>
                                updateTopicQuestion(tIdx, qIdx, {
                                  text: e.target.value,
                                })
                              }
                              placeholder="Nội dung câu hỏi..."
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              {q.options.map((opt, optIdx) => (
                                <div
                                  key={optIdx}
                                  className="flex items-center gap-1.5"
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateTopicQuestion(tIdx, qIdx, {
                                        correctIndex: optIdx,
                                      })
                                    }
                                    className={
                                      q.correctIndex === optIdx
                                        ? "w-6 h-6 rounded-md bg-emerald-600 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0 cursor-pointer"
                                        : "w-6 h-6 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold flex items-center justify-center shrink-0 cursor-pointer"
                                    }
                                  >
                                    {q.correctIndex === optIdx ? (
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                    ) : (
                                      LETTERS[optIdx]
                                    )}
                                  </button>
                                  <input
                                    type="text"
                                    value={opt}
                                    onChange={(e) => {
                                      const opts = [...q.options];
                                      opts[optIdx] = e.target.value;
                                      updateTopicQuestion(tIdx, qIdx, {
                                        options: opts,
                                      });
                                    }}
                                    placeholder={`Đáp án ${LETTERS[optIdx]}`}
                                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-5 py-2.5 rounded-xl border border-slate-200 font-bold text-sm text-slate-700 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{editingId ? "Lưu thay đổi" : "Tạo kho luyện tập"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* JSON Quick Import Dialog */}
        {jsonTopicIdx !== null && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <div className="bg-white rounded-3xl w-full max-w-xl p-6 space-y-4 shadow-2xl border border-slate-200">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-lg text-slate-900">
                  Dán JSON câu hỏi vào chuyên đề
                </h3>
                <button
                  type="button"
                  onClick={() => setJsonTopicIdx(null)}
                  className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-xs text-slate-500">
                Dán mảng JSON <code className="font-mono">[&#123;&quot;text&quot;: &quot;...&quot;, &quot;options&quot;: [...], &quot;correctIndex&quot;: 0, &quot;explanation&quot;: &quot;...&quot;&#125;]</code>
              </p>
              <textarea
                rows={10}
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                placeholder='[{"text": "1 + 1 = ?", "options": ["1", "2", "3", "4"], "correctIndex": 1}]'
                className="w-full p-3.5 rounded-2xl bg-slate-900 text-emerald-100 font-mono text-xs focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setJsonTopicIdx(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleBulkJsonToTopic}
                  className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
                >
                  Nạp câu hỏi
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminGuard>
  );
}
