import type { ExamAttempt } from "@/types";

export interface ExamAttemptSummary {
  attemptCount: number;
  bestAttempt: ExamAttempt;
  latestAttempt: ExamAttempt;
  bestEarnedScore: number;
  bestMaxScore: number;
  bestPercent: number;
  latestEarnedScore: number;
  latestMaxScore: number;
  latestPercent: number;
  latestSubmittedAt: number;
}

/**
 * Load guest attempts saved in browser localStorage (when user is not signed in).
 */
export function readGuestExamAttempts(): ExamAttempt[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem("fprep_guest_attempts");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ExamAttempt[]) : [];
  } catch {
    return [];
  }
}

/**
 * Group an array of ExamAttempts by examId, computing highest score & most recent score.
 */
export function buildExamAttemptSummaryMap(
  attempts: ExamAttempt[]
): Map<string, ExamAttemptSummary> {
  const byExam = new Map<string, ExamAttempt[]>();
  for (const att of attempts) {
    if (!att.examId) continue;
    const list = byExam.get(att.examId) || [];
    list.push(att);
    byExam.set(att.examId, list);
  }

  const summaryMap = new Map<string, ExamAttemptSummary>();
  byExam.forEach((list, examId) => {
    const sortedByTime = [...list].sort(
      (a, b) => (b.submittedAt || 0) - (a.submittedAt || 0)
    );
    const latestAttempt = sortedByTime[0];

    let bestAttempt = latestAttempt;
    for (const item of sortedByTime) {
      const itemMetric =
        item.earnedScore !== undefined && item.maxScore
          ? item.earnedScore / item.maxScore
          : (item.score || 0) / 100;
      const bestMetric =
        bestAttempt.earnedScore !== undefined && bestAttempt.maxScore
          ? bestAttempt.earnedScore / bestAttempt.maxScore
          : (bestAttempt.score || 0) / 100;
      if (itemMetric > bestMetric) {
        bestAttempt = item;
      }
    }

    const bestMax = bestAttempt.maxScore || 10;
    const bestEarned =
      bestAttempt.earnedScore !== undefined
        ? bestAttempt.earnedScore
        : Number((((bestAttempt.score || 0) / 100) * bestMax).toFixed(2));

    const latestMax = latestAttempt.maxScore || 10;
    const latestEarned =
      latestAttempt.earnedScore !== undefined
        ? latestAttempt.earnedScore
        : Number((((latestAttempt.score || 0) / 100) * latestMax).toFixed(2));

    summaryMap.set(examId, {
      attemptCount: list.length,
      bestAttempt,
      latestAttempt,
      bestEarnedScore: bestEarned,
      bestMaxScore: bestMax,
      bestPercent: bestAttempt.score || 0,
      latestEarnedScore: latestEarned,
      latestMaxScore: latestMax,
      latestPercent: latestAttempt.score || 0,
      latestSubmittedAt: latestAttempt.submittedAt || 0,
    });
  });

  return summaryMap;
}
