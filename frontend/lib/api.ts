import Constants from "expo-constants";
import { Platform } from "react-native";

// Laptop Mobile Hotspot IPv4 from `ipconfig` (Wireless LAN adapter Local Area Connection* 10)
const HOTSPOT_IP = "192.168.137.1";
const REQUEST_TIMEOUT_MS = 10000;

function getExpoDevHost(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (
      Constants as unknown as {
        manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } };
      }
    ).manifest2?.extra?.expoGo?.debuggerHost;

  if (!hostUri) return null;
  return hostUri.split(":")[0] || null;
}

function getApiHost(): string {
  // 1. Explicit override (e.g. .env -> EXPO_PUBLIC_API_HOST=192.168.137.1 or production domain)
  if (process.env.EXPO_PUBLIC_API_HOST) {
    return process.env.EXPO_PUBLIC_API_HOST;
  }

  // 2. Web browser runs on the same machine as localhost services
  if (Platform.OS === "web") {
    return "localhost";
  }

  // 3. Expo dev host when connected over LAN/Expo Go
  const devHost = getExpoDevHost();
  if (devHost && devHost !== "localhost" && devHost !== "127.0.0.1") {
    return devHost;
  }

  // 4. Android emulator loopback to host PC
  if (Platform.OS === "android" && Constants.isDevice === false) {
    return "10.0.2.2";
  }

  // 5. Physical phone connected to laptop hotspot / LAN
  return HOTSPOT_IP;
}

const API_HOST = getApiHost();

export const USER_API_URL = `http://${API_HOST}:8080/api`;
export const TASK_API_URL = `http://${API_HOST}:8081/api`;
export const SUBJECT_API_URL = `http://${API_HOST}:8082/subject-service/api`;
export const SESSION_API_URL = `http://${API_HOST}:8083/session-service/api`;
export const AI_API_URL = `http://${API_HOST}:8085/ai-service/api`; // update port/context path if Ai-Services differs

// USER TYPES

export interface User {
  id: number;
  name: string;
  email: string;
}

// TASK TYPES

export interface Task {
  id: number;
  userId: number;
  title: string;
  description?: string;
  subject?: string;
  dueDate?: string | null;
  completed: boolean;
  createdAt: string;
}

export interface TaskInput {
  title: string;
  description?: string;
  subject?: string;
  dueDate?: string | null;
}

export interface TaskStatistics {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
}

// SHARED API HELPER

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`Request timed out connecting to ${url}`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function apiRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetchWithTimeout(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.message || data?.error || `Request failed (${response.status})`
    );
  }

  return data as T;
}

// LOGIN

export async function loginUser(
  email: string,
  password: string
): Promise<User> {
  return apiRequest<User>(`${USER_API_URL}/users/login`, {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

// REGISTER

export async function registerUser(
  name: string,
  email: string,
  password: string
): Promise<User> {
  return apiRequest<User>(`${USER_API_URL}/users/register`, {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  });
}

// FORGOT PASSWORD

export async function forgotPassword(email: string) {
  return apiRequest(`${USER_API_URL}/users/forgot-password`, {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

// RESET PASSWORD

export async function resetPassword(
  token: string,
  newPassword: string
) {
  return apiRequest(`${USER_API_URL}/users/reset-password`, {
    method: "POST",
    body: JSON.stringify({ token, newPassword }),
  });
}

// TASK SERVICE

// CREATE TASK

export async function createTask(
  userId: number,
  task: TaskInput
): Promise<Task> {
  return apiRequest<Task>(
    `${TASK_API_URL}/tasks/user/${userId}`,
    {
      method: "POST",
      body: JSON.stringify(task),
    }
  );
}

// GET ALL TASKS

export async function getTasks(
  userId: number
): Promise<Task[]> {
  return apiRequest<Task[]>(
    `${TASK_API_URL}/tasks/user/${userId}`
  );
}

// GET ONE TASK

export async function getTask(
  userId: number,
  taskId: number
): Promise<Task> {
  return apiRequest<Task>(
    `${TASK_API_URL}/tasks/${taskId}/user/${userId}`
  );
}

// UPDATE TASK

export async function updateTask(
  userId: number,
  taskId: number,
  task: TaskInput & { completed?: boolean }
): Promise<Task> {
  return apiRequest<Task>(
    `${TASK_API_URL}/tasks/${taskId}/user/${userId}`,
    {
      method: "PUT",
      body: JSON.stringify(task),
    }
  );
}

// MARK TASK COMPLETED / INCOMPLETE

export async function toggleTask(
  userId: number,
  taskId: number,
  completed: boolean
): Promise<Task> {
  return apiRequest<Task>(
    `${TASK_API_URL}/tasks/${taskId}/user/${userId}/completion`,
    {
      method: "PATCH",
      body: JSON.stringify({ completed }),
    }
  );
}

// DELETE TASK

export async function deleteTask(
  userId: number,
  taskId: number
): Promise<void> {
  const response = await fetchWithTimeout(
    `${TASK_API_URL}/tasks/${taskId}/user/${userId}`,
    {
      method: "DELETE",
    }
  );

  if (!response.ok) {
    throw new Error("Unable to delete task.");
  }
}

// GET TASK STATISTICS

export async function getTaskStatistics(
  userId: number
): Promise<TaskStatistics> {
  return apiRequest<TaskStatistics>(
    `${TASK_API_URL}/tasks/user/${userId}/statistics`
  );
}