# Task Manager — Backend

Node.js + Express + TypeScript REST API. Handles task management, status transitions, and an immutable audit log.

---

## Stack

- **Runtime:** Node.js
- **Framework:** Express
- **Language:** TypeScript
- **Storage:** In-memory (`Map`) — no database required

---

## Setup

```bash
npm install
npm run dev        # ts-node (development)
npm run build && npm start   # compiled JS (production)
```

Runs on **http://localhost:3001**

---

## API

| Method | Endpoint | Body | Description |
|--------|----------|------|-------------|
| `GET` | `/api/tasks` | — | List all tasks |
| `POST` | `/api/tasks` | `{ title, description? }` | Create a task |
| `DELETE` | `/api/tasks/:id` | — | Delete a task |
| `PUT` | `/api/tasks/:id/status` | `{ status, actor }` | Advance status |
| `GET` | `/api/tasks/:id/audit-logs` | — | Get audit history |
| `GET` | `/api/meta` | — | Actors list + status order |

---

## Status Transitions

```
to_do → pending → in_progress → done
```

- One step forward only — no skipping, no reversing.
- Violating the order returns `422` with the expected next status.
- Setting status to the current value returns `200` but writes **no** audit log entry (idempotent).

---

## Audit Log Rules

- Every valid status change appends one immutable log entry.
- Logs are never edited or deleted.
- Returned in chronological order (oldest first).

---

## Project Structure

```
backend/
├── src/
│   ├── index.ts      — Server entry point
│   ├── routes.ts     — Route handlers (thin, delegates to store)
│   ├── store.ts      — Business logic: transitions, idempotency, audit log
│   └── types.ts      — Shared TypeScript types
├── package.json
└── tsconfig.json
```

---

## Key Design Decisions

**Status + audit log are one atomic write** — both happen inside `updateTaskStatus()` in `store.ts`. Splitting them risks drift if one write fails.

**Transition rules live in `store.ts`, not routes** — keeps the invariant in one place regardless of how the API is called.

**In-memory store** — no setup friction. To swap in a real DB, replace `store.ts`. In production, wrap the status update + log insert in a transaction.