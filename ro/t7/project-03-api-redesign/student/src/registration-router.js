import { Router } from "express";
import { InvalidQueryError, JsonRequiredError, RegistrationBodyError } from "./errors.js";

const TICKET_TYPES = ["standard", "student", "speaker"];
const QUERY_KEYS = ["ticketType", "limit", "offset"];
const DECIMAL = /^(0|[1-9][0-9]*)$/; // intreg zecimal, fara zerouri initiale, semn sau punct

// Parseaza limbajul inchis al query-ului; arunca InvalidQueryError la orice abatere.
function parseListQuery(query) {
  const keys = Object.keys(query);
  if (keys.some((key) => !QUERY_KEYS.includes(key))) throw new InvalidQueryError();
  if (keys.some((key) => typeof query[key] !== "string")) throw new InvalidQueryError(); // repetat/structurat

  const readInt = (name, fallback, min, max) => {
    if (!Object.hasOwn(query, name)) return fallback;
    const raw = query[name];
    if (!DECIMAL.test(raw)) throw new InvalidQueryError();
    const value = Number(raw);
    if (value < min || value > max) throw new InvalidQueryError();
    return value;
  };

  const result = {
    limit: readInt("limit", 20, 1, 50),
    offset: readInt("offset", 0, 0, Number.MAX_SAFE_INTEGER),
  };
  if (Object.hasOwn(query, "ticketType")) {
    if (!TICKET_TYPES.includes(query.ticketType)) throw new InvalidQueryError();
    result.ticketType = query.ticketType;
  }
  return result;
}

function parseRegistrationBody(request) {
  if (!request.is("application/json")) throw new JsonRequiredError();
  const body = request.body;
  if (
    body === null || typeof body !== "object" || Array.isArray(body) ||
    Object.keys(body).length !== 1 || !TICKET_TYPES.includes(body.ticketType)
  ) {
    throw new RegistrationBodyError();
  }
  return body.ticketType;
}

// Reprezentarea publica: doar campurile documentate.
const present = ({ sessionId, attendeeId, ticketType, registeredAt }) =>
  ({ sessionId, attendeeId, ticketType, registeredAt });

export function createRegistrationRouter({ service }) {
  const router = Router({ mergeParams: true });

  // GET /api/sessions/:sessionId/registrations
  router.get("/", async (request, response) => {
    const { ticketType, limit, offset } = parseListQuery(request.query);
    const input = { sessionId: request.params.sessionId };
    if (ticketType !== undefined) input.ticketType = ticketType;
    input.limit = limit;
    input.offset = offset;
    const { data, count } = await service.list(input);
    response.json({ data: data.map(present), page: { limit, offset, count } });
  });

  // PUT /api/sessions/:sessionId/registrations/:attendeeId  (idempotent)
  router.put("/:attendeeId", async (request, response) => {
    const ticketType = parseRegistrationBody(request);
    const { sessionId, attendeeId } = request.params; // identitatea vine doar din cale
    const { outcome, registration } = await service.put({ sessionId, attendeeId, ticketType });
    if (outcome === "created") {
      return response
        .status(201)
        .location(`${request.baseUrl}/${attendeeId}`)
        .json({ data: present(registration) });
    }
    return response.status(200).json({ data: present(registration) }); // existing / updated
  });

  // DELETE /api/sessions/:sessionId/registrations/:attendeeId  (idempotent)
  router.delete("/:attendeeId", async (request, response) => {
    const { sessionId, attendeeId } = request.params;
    await service.remove({ sessionId, attendeeId }); // removed sau absent -> acelasi 204
    response.status(204).end();
  });

  return router;
}
