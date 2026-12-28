const has = (object, key) => Object.hasOwn(object, key);

function isValidEvent(event) {
  if (event === null || typeof event !== 'object') return false;
  // Proprietati PROPRII: valorile mostenite din prototip nu conteaza ca date.
  if (!['id', 'occurredAt', 'active', 'durationMs'].every((key) => has(event, key))) return false;
  // Tipuri exacte, fara conversie ('false' nu e boolean, '3' nu e numar).
  return typeof event.id === 'string'
    && typeof event.occurredAt === 'string'
    && !Number.isNaN(Date.parse(event.occurredAt))
    && typeof event.active === 'boolean'
    && Number.isFinite(event.durationMs); // respinge si Infinity, NaN, '3'
}

export function normalizeEvents(events) {
  if (!Array.isArray(events)) {
    throw new TypeError('events trebuie să fie un tablou');
  }

  // 1. Validam TOT inainte de sortare (nu filtram/ascundem intrarile invalide).
  events.forEach((event, index) => {
    if (!isValidEvent(event)) {
      throw new TypeError(`eveniment invalid la indexul ${index}`);
    }
  });

  return events
    // 2. Obiecte NOI, doar cele 4 campuri (fara aliasuri catre intrare).
    .map((event) => ({
      id: event.id,
      occurredAt: event.occurredAt,
      active: event.active,
      durationMs: event.durationMs,
    }))
    // 3. Sortam copia: dupa timp crescator, apoi dupa id.
    .sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt)
      || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function summarizeEvents(events) {
  return events.reduce(
    (summary, event) => ({
      activeCount: summary.activeCount + (event.active === true ? 1 : 0),
      totalDurationMs: summary.totalDurationMs + event.durationMs,
    }),
    { activeCount: 0, totalDurationMs: 0 },
  );
}
