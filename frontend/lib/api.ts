
const USER_API_URL = "http://localhost:8080/api";
const TASK_API_URL = "http://localhost:8086/api";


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

async function apiRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(url, {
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
  const response = await fetch(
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
