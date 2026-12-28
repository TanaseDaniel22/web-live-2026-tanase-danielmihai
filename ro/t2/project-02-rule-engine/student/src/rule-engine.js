const OPERATORS = ['equals', 'atLeast', 'includes'];
const has = (object, key) => Object.hasOwn(object, key);

export function compileRule(definition) {
  if (definition === null || typeof definition !== 'object' || Array.isArray(definition)) {
    throw new TypeError('regula trebuie să fie un obiect');
  }

  // O regula are exact un tip: frunza SAU all SAU any SAU not.
  const kinds = ['all', 'any', 'not'].filter((key) => has(definition, key));
  const isLeaf = has(definition, 'field') || has(definition, 'operator') || has(definition, 'value');
  if (kinds.length + (isLeaf ? 1 : 0) !== 1) {
    throw new TypeError('regula trebuie să aibă exact un tip: frunză, all, any sau not');
  }

  if (isLeaf) return compileLeaf(definition);

  const kind = kinds[0];
  if (kind === 'not') {
    const child = compileRule(definition.not); // compilat O SINGURA DATA
    return (record) => !child(record); // inchiderea captureaza `child`
  }

  const list = definition[kind];
  if (!Array.isArray(list) || list.length === 0) {
    throw new TypeError(`${kind} trebuie să fie un tablou nevid`);
  }
  const children = list.map(compileRule); // fiii compilati o singura data
  return kind === 'all'
    ? (record) => children.every((child) => child(record)) // se opreste la primul false
    : (record) => children.some((child) => child(record)); // se opreste la primul true
}

function compileLeaf(definition) {
  const { field, operator, value } = definition;
  if (typeof field !== 'string' || field === '' || !has(definition, 'value')) {
    throw new TypeError('regula-frunză cere field (șir), operator și value');
  }
  if (!OPERATORS.includes(operator)) {
    throw new TypeError(`operator neacceptat: ${String(operator)}`);
  }
  if (operator === 'atLeast' && typeof value !== 'number') {
    throw new TypeError('atLeast cere o valoare numerică');
  }

  // Inchiderile captureaza field, operator si value.
  if (operator === 'equals') return (record) => record[field] === value; // strict, fara conversie
  if (operator === 'atLeast') {
    return (record) => typeof record[field] === 'number' && record[field] >= value;
  }
  return (record) => Array.isArray(record[field]) && record[field].includes(value);
}

export function evaluateRecords(records, definition) {
  if (!Array.isArray(records)) {
    throw new TypeError('records trebuie să fie un tablou');
  }
  const predicate = compileRule(definition); // compilare o data, inainte de evaluare

  const matchedIds = [];
  const rejectedIds = [];
  for (const record of records) {
    (predicate(record) ? matchedIds : rejectedIds).push(record.id);
  }
  return { matchedIds, rejectedIds };
}
