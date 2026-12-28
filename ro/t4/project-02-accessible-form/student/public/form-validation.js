const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; // forma simplificata local@domain.tld
const TRACKS = ["frontend", "backend"];

// Elimina spatiile; valorile lipsa (null/undefined) devin sir gol.
const clean = (value) => (typeof value === "string" ? value.trim() : "");

export function validateEnrollment(input = {}) {
  // Valori NOI; obiectul primit ramane neschimbat.
  const values = {
    name: clean(input.name),
    email: clean(input.email),
    track: input.track,
    terms: input.terms,
  };

  // Ordinea adaugarii = ordinea erorilor: name, email, track, terms.
  const errors = {};
  if (!values.name) errors.name = "Enter your name";
  if (!EMAIL_PATTERN.test(values.email)) errors.email = "Enter a valid email address";
  if (!TRACKS.includes(values.track)) errors.track = "Choose a learning track";
  if (values.terms !== true) errors.terms = "Accept the lab rules";

  return { values, errors };
}

export function handleSubmission(input, ui) {
  const { values, errors } = validateEnrollment(input);

  if (Object.keys(errors).length > 0) {
    ui.setErrors(errors); // afiseaza erorile (inline + sumar)
    ui.focusSummary(); // muta focusul pe sumar, doar la esec
    return { ok: false, errors };
  }

  ui.setErrors({}); // curata erorile vechi
  ui.submit(values); // un singur submit
  return { ok: true, values };
}
