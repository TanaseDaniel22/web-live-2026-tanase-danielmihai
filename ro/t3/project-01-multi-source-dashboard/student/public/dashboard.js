const SOURCES = ["/data/profile.json", "/data/tasks.json", "/data/notices.json"];

// O singura cerere: verifica statusul, apoi parseaza JSON-ul.
async function fetchJson(fetchImpl, path) {
  const response = await fetchImpl(path);
  if (!response.ok) {
    throw new Error(`request failed: ${path} (${response.status})`);
  }
  return response.json();
}

export async function loadDashboard({ fetchImpl = fetch, render }) {
  // 1. Starea de loading se randeaza prima, inainte de orice await.
  render({ state: "loading" });

  let model;
  try {
    // 2. Pornim toate cele 3 cereri ACUM (map), apoi le asteptam impreuna.
    const [profile, tasks, notices] = await Promise.all(
      SOURCES.map((path) => fetchJson(fetchImpl, path)),
    );
    model = {
      state: "success",
      profile,
      openTaskCount: tasks.filter((task) => task.status === "open").length,
      totalTaskCount: tasks.length,
      notices,
    };
  } catch (error) {
    // 3. Orice eroare HTTP sau de parsare devine stare vizibila de eroare.
    model = { state: "error", message: error.message };
  }

  render(model);
  return model;
}
