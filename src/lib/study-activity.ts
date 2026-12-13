import type { Enrollment, ExamAttempt } from "@/types";

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function recordDailyActivity(uid: string, weight = 1): void {
  if (typeof window === "undefined" || !uid) return;
  try {
    const key = `fprep_activity_${uid}`;
    const raw = localStorage.getItem(key);
    const map: Record<string, number> = raw ? JSON.parse(raw) : {};
    const today = toDateKey(new Date());
    map[today] = Math.max(weight, (map[today] || 0) + (map[today] ? 0 : weight));
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export interface StudyStats {
  activityMap: Record<string, number>;
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
  totalActivities: number;
  /** 7 items for Mon..Sun of current week */
  weekDays: { label: string; dateKey: string; active: boolean; isToday: boolean }[];
}

export function buildStudyStats(
  uid: string,
  attempts: ExamAttempt[],
  enrollments: Enrollment[]
): StudyStats {
  const activityMap: Record<string, number> = {};

  // 1. Load local daily check-ins
  if (typeof window !== "undefined" && uid) {
    try {
      const raw = localStorage.getItem(`fprep_activity_${uid}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, number>;
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === "number" && v > 0) {
            activityMap[k] = (activityMap[k] || 0) + v;
          }
        }
      }
    } catch {
      // Ignore
    }
  }

  // 2. Merge Firestore exam attempts (each attempt = +2 activity weight)
  attempts.forEach((a) => {
    if (a.submittedAt) {
      const k = toDateKey(new Date(a.submittedAt));
      activityMap[k] = (activityMap[k] || 0) + 2;
    }
  });

  // 3. Merge Firestore enrollments (enrollment day + completed lessons)
  enrollments.forEach((e) => {
    if (e.enrolledAt) {
      const k = toDateKey(new Date(e.enrolledAt));
      activityMap[k] =
        (activityMap[k] || 0) + 1 + Math.min(3, e.completedLessonIds?.length || 0);
    }
  });

  // Ensure today counts when user is actively logged in on dashboard
  const todayDate = new Date();
  const todayKey = toDateKey(todayDate);
  if (!activityMap[todayKey]) {
    activityMap[todayKey] = 1;
  }

  // Compute current streak (walking backward from today)
  let currentStreak = 0;
  const cursor = new Date(todayDate);
  cursor.setHours(0, 0, 0, 0);
  while (activityMap[toDateKey(cursor)] && activityMap[toDateKey(cursor)] > 0) {
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Compute longest streak across all recorded dates
  const sortedDates = Object.keys(activityMap)
    .filter((k) => activityMap[k] > 0)
    .sort();
  let longestStreak = 0;
  let run = 0;
  let prevTime: number | null = null;
  for (const key of sortedDates) {
    const t = new Date(`${key}T00:00:00`).getTime();
    if (prevTime !== null && Math.round((t - prevTime) / 86400000) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevTime = t;
  }

  // Build Mon..Sun week strip
  const dayOfWeek = todayDate.getDay(); // 0=Sun, 1=Mon..6=Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(todayDate);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(todayDate.getDate() + diffToMonday);

  const dayLabels = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  const weekDays = dayLabels.map((label, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const k = toDateKey(d);
    return {
      label,
      dateKey: k,
      active: Boolean(activityMap[k] && activityMap[k] > 0),
      isToday: k === todayKey,
    };
  });

  const totalActiveDays = sortedDates.length;
  const totalActivities = Object.values(activityMap).reduce((s, v) => s + v, 0);

  return {
    activityMap,
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
    totalActiveDays,
    totalActivities,
    weekDays,
  };
}
