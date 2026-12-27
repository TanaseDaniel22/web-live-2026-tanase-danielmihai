export function normalizeContract(operation, legacyResult) {
  // Listare: datele sunt corecte, doar Content-Type e gresit -> il corectam.
  if (operation === 'list') {
    return {
      ...legacyResult,
      headers: { ...legacyResult.headers, 'content-type': 'application/json; charset=utf-8' },
    };
  }

  // Resursa lipsa: legacy raspunde 200 cu alt corp -> 404 + anvelopa de eroare.
  if (operation === 'missing') {
    return {
      status: 404,
      headers: {},
      body: { error: { code: 'clue_not_found', message: 'Indiciul nu a fost găsit' } },
    };
  }

  // Creare reusita: deja corecta.
  return legacyResult;
}
