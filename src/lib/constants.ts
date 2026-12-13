export interface SubjectOption {
  name: string;
  shortName: string;
  badgeClass: string;
  chipActiveClass: string;
  dotColor: string;
}

export const SUBJECTS: SubjectOption[] = [
  {
    name: "Toán học",
    shortName: "Toán",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200/70",
    chipActiveClass: "bg-indigo-600 text-white border-indigo-600",
    dotColor: "bg-indigo-500",
  },
  {
    name: "Ngữ văn",
    shortName: "Văn",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200/70",
    chipActiveClass: "bg-rose-600 text-white border-rose-600",
    dotColor: "bg-rose-500",
  },
  {
    name: "Tiếng Anh",
    shortName: "Anh",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200/70",
    chipActiveClass: "bg-sky-600 text-white border-sky-600",
    dotColor: "bg-sky-500",
  },
  {
    name: "Vật lý",
    shortName: "Lý",
    badgeClass: "bg-violet-50 text-violet-700 border-violet-200/70",
    chipActiveClass: "bg-violet-600 text-white border-violet-600",
    dotColor: "bg-violet-500",
  },
  {
    name: "Hóa học",
    shortName: "Hóa",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200/70",
    chipActiveClass: "bg-emerald-600 text-white border-emerald-600",
    dotColor: "bg-emerald-500",
  },
  {
    name: "Sinh học",
    shortName: "Sinh",
    badgeClass: "bg-lime-50 text-lime-800 border-lime-200/70",
    chipActiveClass: "bg-lime-600 text-white border-lime-600",
    dotColor: "bg-lime-500",
  },
  {
    name: "Lịch sử",
    shortName: "Sử",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200/70",
    chipActiveClass: "bg-amber-600 text-white border-amber-600",
    dotColor: "bg-amber-500",
  },
  {
    name: "Địa lý",
    shortName: "Địa",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-200/70",
    chipActiveClass: "bg-teal-600 text-white border-teal-600",
    dotColor: "bg-teal-500",
  },
  {
    name: "Tin học",
    shortName: "Tin",
    badgeClass: "bg-cyan-50 text-cyan-800 border-cyan-200/70",
    chipActiveClass: "bg-cyan-600 text-white border-cyan-600",
    dotColor: "bg-cyan-500",
  },
  {
    name: "GDCD / KTPL",
    shortName: "GDCD",
    badgeClass: "bg-orange-50 text-orange-800 border-orange-200/70",
    chipActiveClass: "bg-orange-600 text-white border-orange-600",
    dotColor: "bg-orange-500",
  },
  {
    name: "KHTN",
    shortName: "KHTN",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200/70",
    chipActiveClass: "bg-blue-600 text-white border-blue-600",
    dotColor: "bg-blue-500",
  },
  {
    name: "Tổng hợp",
    shortName: "Khác",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200/80",
    chipActiveClass: "bg-slate-800 text-white border-slate-800",
    dotColor: "bg-slate-500",
  },
];

export const SUBJECT_NAMES = SUBJECTS.map((s) => s.name);

export function getSubjectMeta(name?: string): SubjectOption {
  const normalized = (name || "").trim().toLowerCase();
  const found = SUBJECTS.find(
    (s) =>
      s.name.toLowerCase() === normalized ||
      s.shortName.toLowerCase() === normalized
  );
  return found || SUBJECTS[SUBJECTS.length - 1];
}

export const EXAM_PERIODS: string[] = [
  "Kiểm tra 15 phút",
  "Kiểm tra 1 tiết",
  "Giữa kì 1",
  "Cuối kì 1",
  "Giữa kì 2",
  "Cuối kì 2",
  "Tuyển sinh lớp 10",
  "THPT Quốc Gia",
  "Đánh giá năng lực",
  "Học sinh giỏi",
  "Ôn tập chuyên đề",
];

export const SCORE_SCALE_PRESETS: { label: string; value: number }[] = [
  { label: "Thang 10 điểm", value: 10 },
  { label: "Thang 100 điểm", value: 100 },
  { label: "Thang 150 điểm (ĐGNL)", value: 150 },
  { label: "Thang 1200 điểm (ĐGNL HCM)", value: 1200 },
];

export function formatScoreNumber(val: number): string {
  if (!Number.isFinite(val)) return "0";
  return Number(val.toFixed(2)).toString();
}
