import { DataTypes, Sequelize } from "sequelize";

export function createUnavailableStore() {
  const unavailable = async () => {
    throw new Error("depozitul de notițe nu este implementat");
  };
  return {
    initialize: unavailable,
    list: unavailable,
    findById: unavailable,
    create: unavailable,
    update: unavailable,
    remove: unavailable,
    close: async () => {},
  };
}

// Instanta Sequelize -> obiect simplu, detasat de ORM.
const toPlain = (note) => (note ? note.get({ plain: true }) : null);

export function createNoteStore({ storage, logging = false }) {
  const sequelize = new Sequelize({ dialect: "sqlite", storage, logging });

  const Note = sequelize.define("Note", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { notEmpty: true }, // titlul gol dupa trim este respins
      set(value) {
        // normalizare: curatam spatiile inainte de validare/persistenta
        this.setDataValue("title", typeof value === "string" ? value.trim() : value);
      },
    },
    body: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    archived: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  }); // timestamps: true implicit (createdAt, updatedAt)

  async function insertSeed(seed = []) {
    if (seed.length > 0) {
      await Note.bulkCreate(seed.map((note) => ({ ...note })), { validate: true });
    }
  }

  return {
    Note,

    async initialize({ reset = false, seed = [] } = {}) {
      if (reset) {
        await sequelize.sync({ force: true }); // recreeaza schema doar la reset explicit
        await insertSeed(seed);
        return;
      }
      await sequelize.sync(); // creeaza doar ce lipseste, nu sterge randuri
      if ((await Note.count()) === 0) await insertSeed(seed);
    },

    async list() {
      const notes = await Note.findAll({ order: [["id", "ASC"]] });
      return notes.map(toPlain);
    },

    async findById(id) {
      return toPlain(await Note.findByPk(id));
    },

    async create({ title, body = "", archived = false }) {
      return toPlain(await Note.create({ title, body, archived }));
    },

    async update(id, changes) {
      const note = await Note.findByPk(id);
      if (!note) return null;
      const values = {};
      for (const key of ["title", "body", "archived"]) {
        if (Object.hasOwn(changes, key)) values[key] = changes[key];
      }
      note.set(values);
      await note.save();
      return toPlain(note);
    },

    async remove(id) {
      const deleted = await Note.destroy({ where: { id } });
      return deleted > 0;
    },

    async close() {
      await sequelize.close();
    },
  };
}
