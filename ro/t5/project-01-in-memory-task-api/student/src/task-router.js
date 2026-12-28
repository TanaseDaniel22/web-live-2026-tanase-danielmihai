import { Router } from "express";

// Raspunsuri de eroare standard: { error: { code, message } }
const sendError = (response, status, code, message) =>
  response.status(status).json({ error: { code, message } });

const notFound = (response) =>
  sendError(response, 404, "task_not_found", "Sarcina nu a fost găsită");

const validationFailed = (response, message) =>
  sendError(response, 400, "validation_failed", message);

// Middleware: create/update accepta doar application/json (altfel 415).
function requireJson(request, response, next) {
  if (!request.is("application/json")) {
    return sendError(response, 415, "json_required", "Content-Type trebuie să fie application/json");
  }
  return next();
}

// Obiect JSON simplu: nu null, nu tablou, nu alt tip.
const isPlainObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value)
  && Object.getPrototypeOf(value) === Object.prototype;

// Valideaza corpul; intoarce { values } sau { error: mesaj }.
function validateBody(body, { partial }) {
  if (!isPlainObject(body)) return { error: "Corpul trebuie să fie un obiect JSON" };

  const allowed = partial ? ["title", "completed"] : ["title"];
  const keys = Object.keys(body);
  if (keys.some((key) => !allowed.includes(key))) return { error: "Corpul conține câmpuri necunoscute" };
  if (keys.length === 0) return { error: "Trimite cel puțin un câmp" };

  const values = {};
  if ("title" in body) {
    if (typeof body.title !== "string" || body.title.trim() === "") {
      return { error: "title trebuie să fie un șir nevid" };
    }
    values.title = body.title.trim();
  } else if (!partial) {
    return { error: "title este obligatoriu" };
  }
  if ("completed" in body) {
    if (typeof body.completed !== "boolean") return { error: "completed trebuie să fie boolean" };
    values.completed = body.completed;
  }
  return { values };
}

export function createTaskRouter({ repository }) {
  const router = Router();

  // GET /api/tasks -> lista, in ordinea repository-ului
  router.get("/", async (_request, response) => {
    response.json({ data: await repository.list() });
  });

  // GET /api/tasks/:taskId -> o sarcina sau 404
  router.get("/:taskId", async (request, response) => {
    const task = await repository.findById(request.params.taskId);
    if (!task) return notFound(response);
    return response.json({ data: task });
  });

  // POST /api/tasks -> 201 + Location
  router.post("/", requireJson, async (request, response) => {
    const { values, error } = validateBody(request.body, { partial: false });
    if (error) return validationFailed(response, error);
    const task = await repository.create({ title: values.title, completed: false });
    return response.status(201).location(`/api/tasks/${task.id}`).json({ data: task });
  });

  // PATCH /api/tasks/:taskId -> actualizare partiala
  router.patch("/:taskId", requireJson, async (request, response) => {
    const { values, error } = validateBody(request.body, { partial: true });
    if (error) return validationFailed(response, error);
    const task = await repository.update(request.params.taskId, values);
    if (!task) return notFound(response);
    return response.json({ data: task });
  });

  // DELETE /api/tasks/:taskId -> 204 fara corp
  router.delete("/:taskId", async (request, response) => {
    const removed = await repository.remove(request.params.taskId);
    if (!removed) return notFound(response);
    return response.status(204).end();
  });

  // Erorile neasteptate (ex. repository.list arunca) ajung automat, in Express 5,
  // la middleware-ul central de erori din app.js, pentru ca handlerele sunt async.
  return router;
}
