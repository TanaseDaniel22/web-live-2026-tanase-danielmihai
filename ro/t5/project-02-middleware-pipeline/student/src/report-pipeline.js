const SEVERITIES = ["low", "medium", "high"];

const isPlainObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value)
  && Object.getPrototypeOf(value) === Object.prototype;

const sendError = (request, response, status, code, message) =>
  response.status(status).json({ error: { code, message, requestId: request.requestId } });

export function createReportPipeline({ clock, createRequestId, logger }) {
  // 1) Identitate + timp + un singur log de finalizare.
  function observe(request, response, next) {
    const received = request.get("x-request-id")?.trim();
    const requestId = received ? received : createRequestId(); // factory apelat cel mult o data
    request.requestId = requestId;
    response.setHeader("X-Request-Id", requestId);

    const startedAt = clock.now(); // inainte de validare si handler
    let durationMs;
    const capture = () => {
      if (durationMs === undefined) durationMs = Math.max(0, clock.now() - startedAt);
      return durationMs;
    };

    // Durata se captureaza imediat inainte de trimiterea antetelor (fara a atinge response.end).
    const originalWriteHead = response.writeHead;
    response.writeHead = function writeHead(...args) {
      if (!this.headersSent) this.setHeader("X-Response-Time-Ms", String(capture()));
      return originalWriteHead.apply(this, args);
    };

    let logged = false;
    const log = (outcome) => {
      if (logged) return;
      logged = true;
      response.off("finish", onFinish);
      response.off("close", onClose);
      logger.info({
        requestId,
        method: request.method,
        path: request.path,
        status: response.statusCode,
        durationMs: capture(), // reutilizeaza valoarea capturata la antete
        outcome,
      });
    };
    const onFinish = () => log("completed");
    const onClose = () => log(response.writableFinished ? "completed" : "aborted");

    // Listenerele se inregistreaza inainte de next.
    response.on("finish", onFinish);
    response.on("close", onClose);
    next();
  }

  // 2) Tip media: doar application/json.
  function requireJson(request, response, next) {
    if (!request.is("application/json")) {
      return sendError(request, response, 415, "json_required", "Content-Type trebuie să fie application/json");
    }
    return next();
  }

  // 3) Validare + normalizare; body devine obiect inghetat.
  function validateReport(request, response, next) {
    const body = request.body;
    if (!isPlainObject(body)) {
      return sendError(request, response, 400, "validation_failed", "Corpul trebuie să fie un obiect JSON");
    }
    const keys = Object.keys(body);
    if (keys.length !== 2 || !keys.includes("summary") || !keys.includes("severity")) {
      return sendError(request, response, 400, "validation_failed", "Corpul trebuie să conțină exact summary și severity");
    }
    if (typeof body.summary !== "string" || body.summary.trim() === "") {
      return sendError(request, response, 400, "validation_failed", "summary trebuie să fie un șir nevid");
    }
    if (!SEVERITIES.includes(body.severity)) {
      return sendError(request, response, 400, "validation_failed", "severity trebuie să fie low, medium sau high");
    }
    request.body = Object.freeze({ summary: body.summary.trim(), severity: body.severity });
    return next();
  }

  // Ordine explicita: observare -> tip media -> validare. Erorile sincrone
  // aruncate aici ajung automat la middleware-ul central de erori (Express).
  return [observe, requireJson, validateReport];
}
