export interface StudySessionRecord {
  id: string | number;
  title: string;
  subjectName?: string;
  mode: 'LIGHT' | 'ENFORCED_QUIZ' | 'OVERRIDE';
  durationMinutes: number;
  completedAt: string;
  quizScorePct?: number;
}

const SESSION_BASE_URL = 'http://localhost:8083/session-service/api/sessions';

export async function fetchUserSessions(userId = 1): Promise<StudySessionRecord[]> {
  try {
    const res = await fetch(`${SESSION_BASE_URL}?userId=${userId}`);
    if (!res.ok) return [];
    const data = await res.json();
    const list = Array.isArray(data) ? data : Array.isArray(data?.sessions) ? data.sessions : [];
    return list.map((item: any, idx: number) => ({
      id: item.id ?? idx,
      title: item.title ?? item.taskTitle ?? 'Study session',
      subjectName: item.subjectName ?? item.subject,
      mode:
        item.mode === 'OVERRIDE'
          ? 'OVERRIDE'
          : item.quizPassed || item.mode === 'ENFORCED_QUIZ'
            ? 'ENFORCED_QUIZ'
            : 'LIGHT',
      durationMinutes: Number(item.durationMinutes ?? item.minutes ?? 25),
      completedAt: item.completedAt ?? item.createdAt ?? '',
      quizScorePct:
        typeof item.quizScorePct === 'number' ? item.quizScorePct : undefined,
    }));
  } catch {
    return [];
  }
}

export async function recordStudySession(payload: {
  userId?: number;
  title: string;
  subjectName?: string;
  mode: 'LIGHT' | 'ENFORCED_QUIZ' | 'OVERRIDE';
  durationMinutes: number;
  quizScorePct?: number;
  overrideReason?: string;
}): Promise<boolean> {
  try {
    const res = await fetch(SESSION_BASE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 1, ...payload }),
    });
    return res.ok;
  } catch {
    return false;
  }
}