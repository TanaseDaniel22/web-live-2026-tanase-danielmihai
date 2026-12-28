import { DataTypes } from "sequelize";

// Normalizare: elimina spatiile marginale pentru siruri.
const trimmed = (field) => function set(value) {
  this.setDataValue(field, typeof value === "string" ? value.trim() : value);
};

export function defineReservation(sequelize) {
  return sequelize.define("Reservation", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    code: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: { is: /^[A-Z0-9-]{4,16}$/ },
      set: trimmed("code"),
    },
    guestName: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { notEmpty: true },
      set: trimmed("guestName"),
    },
    seats: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { isInt: true, min: 1, max: 8 },
    },
  });
}
