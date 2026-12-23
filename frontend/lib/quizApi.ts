import { Platform } from 'react-native';

const HOTSPOT_IP = '192.168.137.1';
const API_HOST = Platform.OS === 'web' ? 'localhost' : HOTSPOT_IP;

export const SUBJECT_API_URL = `http://${API_HOST}:8082/subject-service/api`;
export const AI_API_URL = `http://${API_HOST}:8085/ai-service/api`;

export type QuestionType = 'mcq' | 'true_false' | 'short_answer';
export type QuizDifficulty = 'easy' | 'medium' | 'hard';

export interface BackendSubject {
  subjectId: number;
  userId: number;
  subjectName: string;
  description: string | null;
}

export interface DocumentSummary {
  id: number;
  subjectId: number;
  fileName: string;
}

export interface QuizQuestion {
  id: string;
  type: QuestionType | string;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface GenerateQuizResponse {
  quizId: string;
  subjectId: number;
  subjectName: string;
  questions: QuizQuestion[];
}

export interface GenerateQuizRequest {
  userId: number;
  subjectId: number;
  subjectName: string;
  documentIds: number[];
  notesText?: string;
  count: number;
  types: QuestionType[];
  difficulty: QuizDifficulty;
}

export interface SaveAttemptRequest {
  userId: number;
  subjectId: number;
  subjectName: string;
  difficulty: QuizDifficulty;
  score: number;
  totalQuestions: number;
}

async function parseJson<T>(res: Response, label: string): Promise<T> {
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`${label} failed (${res.status}): ${body || res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchSubjects(userId: number): Promise<BackendSubject[]> {
  const res = await fetch(`${SUBJECT_API_URL}/subjects?userId=${userId}`);
  return parseJson<BackendSubject[]>(res, 'Fetch subjects');
}

export async function fetchSubjectDocuments(subjectId: number): Promise<DocumentSummary[]> {
  const res = await fetch(`${AI_API_URL}/subjects/${subjectId}/documents`);
  return parseJson<DocumentSummary[]>(res, 'Fetch documents');
}

export async function uploadSubjectDocument(
  subjectId: number,
  userId: number,
  file: { uri: string; name: string; mimeType?: string } | File
): Promise<DocumentSummary> {
  const formData = new FormData();
  formData.append('userId', String(userId));

  if (Platform.OS === 'web' && file instanceof File) {
    formData.append('file', file, file.name);
  } else {
    const asset = file as { uri: string; name: string; mimeType?: string };
    formData.append('file', {
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType || 'text/plain',
    } as any);
  }

  const res = await fetch(`${AI_API_URL}/subjects/${subjectId}/documents`, {
    method: 'POST',
    body: formData,
  });
  return parseJson<DocumentSummary>(res, 'Upload document');
}

export async function generateQuiz(payload: GenerateQuizRequest): Promise<GenerateQuizResponse> {
  const res = await fetch(`${AI_API_URL}/quizzes/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJson<GenerateQuizResponse>(res, 'Generate quiz');
}

export async function saveQuizAttempt(payload: SaveAttemptRequest): Promise<void> {
  const res = await fetch(`${AI_API_URL}/quizzes/attempts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await parseJson(res, 'Save attempt');
}