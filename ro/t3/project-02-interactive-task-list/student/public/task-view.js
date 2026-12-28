export function renderTasks(tasks, { document, list }) {
  list.replaceChildren(); // golim lista

  if (tasks.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = "Nu există sarcini.";
    list.append(empty);
    return;
  }

  for (const task of tasks) {
    const row = document.createElement("li");
    row.dataset.taskId = task.id;
    if (task.completed) row.classList.add("completed");

    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.checked = task.completed;
    toggle.dataset.action = "toggle";
    toggle.setAttribute("aria-label", "Comută finalizarea");

    const title = document.createElement("span");
    title.textContent = task.title; // text, nu HTML -> sigur fata de XSS

    const remove = document.createElement("button");
    remove.type = "button";
    remove.dataset.action = "delete";
    remove.textContent = "Șterge";

    row.append(toggle, title, remove);
    list.append(row);
  }
}

export function bindTaskEvents({ form, list, onAdd, onToggle, onDelete }) {
  const handleSubmit = (event) => {
    event.preventDefault(); // fara reincarcarea paginii
    const title = form.elements.title.value.trim();
    if (!title) return;
    onAdd(title);
    form.reset();
  };

  // Un singur ascultator pe lista (delegare): cautam elementul cu data-action
  // si randul care il contine, pornind de la tinta reala a clickului.
  const handleClick = (event) => {
    const actionElement = event.target.closest("[data-action]");
    const row = event.target.closest("[data-task-id]");
    if (!actionElement || !row) return;
    const id = row.dataset.taskId;
    if (actionElement.dataset.action === "toggle") onToggle(id);
    if (actionElement.dataset.action === "delete") onDelete(id);
  };

  form.addEventListener("submit", handleSubmit);
  list.addEventListener("click", handleClick);

  // Curatare: aceleasi referinte de functie ca la inregistrare.
  return () => {
    form.removeEventListener("submit", handleSubmit);
    list.removeEventListener("click", handleClick);
  };
}
