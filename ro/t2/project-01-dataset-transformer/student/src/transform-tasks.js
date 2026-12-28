export function transformTasks(tasks, options = {}) {
  if (!Array.isArray(tasks)) {
    throw new TypeError('tasks trebuie să fie un tablou');
  }
  const { owner = null, minimumEstimate = 0 } = options;

  const selected = tasks
    // 1. filter: doar sarcinile open, cu estimare suficienta si owner potrivit
    .filter((task) => task.status === 'open'
      && task.estimate >= minimumEstimate
      && (owner === null || task.owner === owner))
    // 2. map: obiecte NOI, doar campurile cerute (intrarea ramane neatinsa)
    .map((task) => ({
      id: task.id,
      title: task.title.trim(),
      owner: task.owner,
      estimate: task.estimate,
    }))
    // 3. sort pe copiile noi: estimare descrescator, apoi id crescator
    .sort((a, b) => b.estimate - a.estimate || a.id.localeCompare(b.id));

  return {
    tasks: selected,
    count: selected.length,
    // 4. reduce: suma estimarilor
    totalEstimate: selected.reduce((sum, task) => sum + task.estimate, 0),
    // proprietari unici, in ordine alfabetica
    owners: [...new Set(selected.map((task) => task.owner))].sort(),
  };
}
