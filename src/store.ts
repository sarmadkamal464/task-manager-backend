import { v4 as uuidv4 } from 'uuid';
import { Task, AuditLog, TaskStatus } from './types';

export const STATUS_ORDER: TaskStatus[] = ['to_do', 'pending', 'in_progress', 'done'];

export const ACTORS = ['john.doe', 'jane.smith', 'bob.wilson', 'alice.johnson', 'charlie.brown'];

// In-memory store
const tasks: Map<string, Task> = new Map();
const auditLogs: Map<string, AuditLog[]> = new Map(); // taskId -> logs[]

// Seed with a couple of example tasks
const seedTaskId1 = uuidv4();
const seedTaskId2 = uuidv4();
const seedTaskId3 = uuidv4();

const now = new Date();
const past1 = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString();
const past2 = new Date(now.getTime() - 1 * 60 * 60 * 1000).toISOString();

tasks.set(seedTaskId1, {
  id: seedTaskId1,
  title: 'Prepare Invoice',
  description: 'Prepare Q4 invoice for client',
  status: 'in_progress',
  createdAt: past1,
  updatedAt: past2,
});

tasks.set(seedTaskId2, {
  id: seedTaskId2,
  title: 'Update Documentation',
  description: 'Update API docs with new endpoints',
  status: 'pending',
  createdAt: past1,
  updatedAt: past1,
});

tasks.set(seedTaskId3, {
  id: seedTaskId3,
  title: 'Fix Login Bug',
  description: 'Users cannot login with SSO',
  status: 'to_do',
  createdAt: past2,
  updatedAt: past2,
});

// Seed audit logs for task 1
auditLogs.set(seedTaskId1, [
  {
    id: uuidv4(),
    taskId: seedTaskId1,
    taskTitle: 'Prepare Invoice',
    actor: 'john.doe',
    fromStatus: 'to_do',
    toStatus: 'pending',
    timestamp: new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: uuidv4(),
    taskId: seedTaskId1,
    taskTitle: 'Prepare Invoice',
    actor: 'jane.smith',
    fromStatus: 'pending',
    toStatus: 'in_progress',
    timestamp: past2,
  },
]);

auditLogs.set(seedTaskId2, [
  {
    id: uuidv4(),
    taskId: seedTaskId2,
    taskTitle: 'Update Documentation',
    actor: 'bob.wilson',
    fromStatus: 'to_do',
    toStatus: 'pending',
    timestamp: past1,
  },
]);

auditLogs.set(seedTaskId3, []);

export function getAllTasks(): Task[] {
  return Array.from(tasks.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function getTaskById(id: string): Task | undefined {
  return tasks.get(id);
}

export function createTask(title: string, description?: string): Task {
  const id = uuidv4();
  const now = new Date().toISOString();
  const task: Task = {
    id,
    title: title.trim(),
    description: description?.trim(),
    status: 'to_do',
    createdAt: now,
    updatedAt: now,
  };
  tasks.set(id, task);
  auditLogs.set(id, []);
  return task;
}

export function deleteTask(id: string): boolean {
  if (!tasks.has(id)) return false;
  tasks.delete(id);
  auditLogs.delete(id);
  return true;
}

export interface StatusUpdateResult {
  task: Task;
  log: AuditLog | null;
  message: string;
}

export function updateTaskStatus(
  id: string,
  newStatus: TaskStatus,
  actor: string
): StatusUpdateResult | { error: string; code: number } {
  const task = tasks.get(id);
  if (!task) return { error: 'Task not found', code: 404 };

  if (!ACTORS.includes(actor)) {
    return { error: `Unknown actor. Valid actors: ${ACTORS.join(', ')}`, code: 400 };
  }

  const currentIdx = STATUS_ORDER.indexOf(task.status);
  const newIdx = STATUS_ORDER.indexOf(newStatus);

  if (newIdx === -1) {
    return { error: `Invalid status "${newStatus}"`, code: 400 };
  }

  // Idempotent: same status, no change, no log
  if (task.status === newStatus) {
    return { task, log: null, message: 'Status unchanged — no audit log created.' };
  }

  // Must be exactly one step forward
  if (newIdx !== currentIdx + 1) {
    const next = STATUS_ORDER[currentIdx + 1];
    return {
      error: `Invalid transition: "${task.status}" → "${newStatus}". Expected next status: "${next ?? 'none (already done)'}"`,
      code: 422,
    };
  }

  const oldStatus = task.status;
  const timestamp = new Date().toISOString();

  // Update task
  task.status = newStatus;
  task.updatedAt = timestamp;
  tasks.set(id, task);

  // Create immutable audit log entry
  const log: AuditLog = {
    id: uuidv4(),
    taskId: id,
    taskTitle: task.title,
    actor,
    fromStatus: oldStatus,
    toStatus: newStatus,
    timestamp,
  };

  const logs = auditLogs.get(id) ?? [];
  logs.push(log);
  auditLogs.set(id, logs);

  return { task, log, message: 'Status updated.' };
}

export function getAuditLogs(taskId: string): AuditLog[] | null {
  if (!tasks.has(taskId)) return null;
  const logs = auditLogs.get(taskId) ?? [];
  // Return in chronological order (oldest first)
  return [...logs].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
}
