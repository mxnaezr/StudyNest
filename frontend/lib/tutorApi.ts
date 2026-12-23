import { Platform } from "react-native";

const AI_BASE_URL =
  process.env.EXPO_PUBLIC_AI_BASE_URL ??
  (Platform.OS === "web" ? "http://localhost:8085" : "http://10.0.2.2:8085");

export type TutorStep =
  | "DIAGNOSTIC"
  | "HINT"
  | "CHECK"
  | "REMEDIATION"
  | "MASTERED";

export interface TutorQuestion {
  id: string;
  concept: string;
  prompt: string;
  options: string[];
  hint: string;
  explanation: string;
}

export interface TutorSessionState {
  sessionId: string;
  userId?: number;
  subjectId?: number;
  topic: string;
  currentStep: TutorStep;
  masteryScore: number;
  attemptCount: number;
  currentIndex: number;
  weakConcepts: string[];
  questions: TutorQuestion[];
  lastFeedback: string;
  lastHint?: string | null;
  answerRevealed: boolean;
}

export interface NextActionResponse {
  userId: number;
  subjectId?: number;
  actionType: "REMEDIATE" | "CONTINUE_TUTOR" | "NEXT_TOPIC";
  recommendedTopic: string;
  averageScorePercent: number;
  weakConcepts: string[];
  message: string;
}

export async function startTutorSession(payload: {
  userId?: number;
  subjectId?: number;
  topic: string;
  notes?: string;
}): Promise<TutorSessionState> {
  const res = await fetch(`${AI_BASE_URL}/api/ai/tutor/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Tutor start failed (${res.status})`);
  return res.json();
}

export async function submitTutorStep(payload: {
  sessionId: string;
  questionId: string;
  answer: string;
  explanation?: string;
}): Promise<TutorSessionState> {
  const res = await fetch(`${AI_BASE_URL}/api/ai/tutor/step`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Tutor step failed (${res.status})`);
  return res.json();
}

export async function getNextTutorAction(
  userId: number,
  subjectId?: number
): Promise<NextActionResponse> {
  const params = new URLSearchParams({ userId: String(userId) });
  if (subjectId != null) params.set("subjectId", String(subjectId));
  const res = await fetch(`${AI_BASE_URL}/api/ai/tutor/next-action?${params}`);
  if (!res.ok) throw new Error(`Next action failed (${res.status})`);
  return res.json();
}