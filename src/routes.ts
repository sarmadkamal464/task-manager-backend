import { Router, Request, Response } from 'express';
import {
  getAllTasks,
  getTaskById,
  createTask,
  deleteTask,
  updateTaskStatus,
  getAuditLogs,
  ACTORS,
  STATUS_ORDER,
} from './store';
import { CreateTaskBody, UpdateStatusBody, TaskStatus } from './types';

const router = Router();

// GET /tasks - list all tasks
router.get('/tasks', (_req: Request, res: Response) => {
  res.json(getAllTasks());
});

// POST /tasks - create a new task
router.post('/tasks', (req: Request<{}, {}, CreateTaskBody>, res: Response) => {
  const { title, description } = req.body;
  if (!title || typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'title is required and must be a non-empty string.' });
  }
  const task = createTask(title, description);
  return res.status(201).json(task);
});

// DELETE /tasks/:id
router.delete('/tasks/:id', (req: Request, res: Response) => {
  const deleted = deleteTask(req.params.id);
  if (!deleted) return res.status(404).json({ error: 'Task not found.' });
  return res.status(200).json({ message: 'Task deleted.' });
});

// PUT /tasks/:id/status - advance task status
router.put('/tasks/:id/status', (req: Request<{ id: string }, {}, UpdateStatusBody>, res: Response) => {
  const { status, actor } = req.body;

  if (!status || !actor) {
    return res.status(400).json({ error: '"status" and "actor" are required.' });
  }

  if (!STATUS_ORDER.includes(status as TaskStatus)) {
    return res.status(400).json({ error: `Invalid status. Must be one of: ${STATUS_ORDER.join(', ')}` });
  }

  const result = updateTaskStatus(req.params.id, status as TaskStatus, actor);

  if ('error' in result) {
    return res.status(result.code).json({ error: result.error });
  }

  return res.json(result);
});

// GET /tasks/:id/audit-logs - get audit history for a task
router.get('/tasks/:id/audit-logs', (req: Request, res: Response) => {
  const logs = getAuditLogs(req.params.id);
  if (logs === null) return res.status(404).json({ error: 'Task not found.' });
  return res.json(logs);
});

// GET /tasks/:id - get a single task
router.get('/tasks/:id', (req: Request, res: Response) => {
  const task = getTaskById(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found.' });
  return res.json(task);
});

// GET /meta - actors + status order (for frontend dropdowns)
router.get('/meta', (_req: Request, res: Response) => {
  res.json({ actors: ACTORS, statusOrder: STATUS_ORDER });
});

export default router;
