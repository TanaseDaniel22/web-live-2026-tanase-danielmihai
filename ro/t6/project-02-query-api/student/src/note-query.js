import { Op, col, fn, where } from "sequelize";

export class QueryValidationError extends Error {
  constructor(parameter) {
    super(`Parametru de interogare invalid: ${parameter}`);
    this.name = "QueryValidationError";
    this.code = "invalid_query";
  }
}

const PARAMETERS = new Set(["owner", "archived", "search", "sort", "fields"]);
const FIELDS = new Set(["title", "owner", "archived", "updatedAt"]);
const SORTS = {
  updated_desc: ["updatedAt", "DESC"],
  updated_asc: ["updatedAt", "ASC"],
  title_asc: ["title", "ASC"],
};

// Valoarea trebuie sa fie un singur sir (nu tablou/obiect din parametri repetati).
function readString(query, name) {
  const value = query[name];
  if (typeof value !== "string") throw new QueryValidationError(name);
  return value;
}

function readNonBlank(query, name) {
  const value = readString(query, name).trim();
  if (value === "") throw new QueryValidationError(name);
  return value;
}

export function buildNoteQuery(query = {}) {
  for (const name of Object.keys(query)) {
    if (!PARAMETERS.has(name)) throw new QueryValidationError(name);
  }
  const has = (name) => Object.hasOwn(query, name);
  const conditions = [];

  if (has("owner")) {
    conditions.push({ owner: readNonBlank(query, "owner") });
  }

  if (has("archived")) {
    const value = readString(query, "archived");
    if (value !== "true" && value !== "false") throw new QueryValidationError("archived");
    conditions.push({ archived: value === "true" });
  }

  if (has("search")) {
    const term = readNonBlank(query, "search").toLowerCase();
    // instr(lower(title), term) > 0: subsir literal, fara wildcard-uri, valoarea este escapata de Sequelize
    conditions.push(where(fn("instr", fn("lower", col("title")), term), Op.gt, 0));
  }

  let primary = SORTS.updated_desc;
  if (has("sort")) {
    const value = readString(query, "sort");
    if (!Object.hasOwn(SORTS, value)) throw new QueryValidationError("sort");
    primary = SORTS[value];
  }

  const options = { order: [[...primary], ["id", "ASC"]] };

  if (conditions.length > 0) {
    options.where = { [Op.and]: conditions }; // semantica AND
  }

  if (has("fields")) {
    const names = readString(query, "fields").split(",").map((name) => name.trim());
    const seen = new Set();
    for (const name of names) {
      if (name === "" || !FIELDS.has(name) || seen.has(name)) throw new QueryValidationError("fields");
      seen.add(name);
    }
    options.attributes = ["id", ...names];
  }

  return options;
}
