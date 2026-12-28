import { DataTypes, UniqueConstraintError } from "sequelize";
import { ConferenceEntityNotFoundError, RegistrationExistsError } from "./errors.js";

export function defineConferenceModel(sequelize) {
  const Conference = sequelize.define("Conference", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    slug: { type: DataTypes.STRING, allowNull: false, unique: true },
  });

  const Session = sequelize.define("Session", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    title: { type: DataTypes.STRING, allowNull: false },
    startsAt: { type: DataTypes.DATE, allowNull: false },
    conferenceId: { type: DataTypes.INTEGER, allowNull: false },
  });

  const Attendee = sequelize.define("Attendee", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    email: { type: DataTypes.STRING, allowNull: false, unique: true },
  });

  // Model explicit de legatura (through) cu date proprii.
  const Registration = sequelize.define("Registration", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    sessionId: { type: DataTypes.INTEGER, allowNull: false },
    attendeeId: { type: DataTypes.INTEGER, allowNull: false },
    ticketType: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { isIn: [["standard", "student", "speaker"]] },
    },
    registeredAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  }, {
    indexes: [{ unique: true, fields: ["sessionId", "attendeeId"] }], // unicitate compusa
  });

  // 1:N Conference -> Session, stergere cascade
  Conference.hasMany(Session, {
    as: "sessions",
    foreignKey: { name: "conferenceId", allowNull: false },
    onDelete: "CASCADE",
  });
  Session.belongsTo(Conference, {
    as: "conference",
    foreignKey: { name: "conferenceId", allowNull: false },
    onDelete: "CASCADE",
  });

  // N:M Session <-> Attendee prin Registration
  Session.belongsToMany(Attendee, {
    through: Registration,
    as: "attendees",
    foreignKey: "sessionId",
    otherKey: "attendeeId",
    onDelete: "CASCADE",
  });
  Attendee.belongsToMany(Session, {
    through: Registration,
    as: "sessions",
    foreignKey: "attendeeId",
    otherKey: "sessionId",
    onDelete: "CASCADE",
  });

  // Asocieri directe catre modelul de legatura
  Session.hasMany(Registration, {
    as: "registrations",
    foreignKey: { name: "sessionId", allowNull: false },
    onDelete: "CASCADE",
  });
  Attendee.hasMany(Registration, {
    as: "registrations",
    foreignKey: { name: "attendeeId", allowNull: false },
    onDelete: "CASCADE",
  });

  return { Conference, Session, Attendee, Registration };
}

// O singura interogare eager (fara N+1), ordonata determinist.
export async function listSessionsWithRegistrations({ Session, Attendee }, { conferenceId }) {
  return Session.findAll({
    where: { conferenceId },
    attributes: ["id", "title", "startsAt", "conferenceId"],
    include: [{
      model: Attendee,
      as: "attendees",
      attributes: ["id", "email"],
      through: { attributes: ["ticketType", "registeredAt"] },
    }],
    order: [
      ["startsAt", "ASC"],
      ["id", "ASC"],
      [{ model: Attendee, as: "attendees" }, "id", "ASC"],
    ],
  });
}

export async function registerAttendee({ Session, Attendee, Registration }, { sessionId, attendeeId, ticketType }) {
  const session = await Session.findByPk(sessionId);
  if (!session) throw new ConferenceEntityNotFoundError("session");
  const attendee = await Attendee.findByPk(attendeeId);
  if (!attendee) throw new ConferenceEntityNotFoundError("attendee");

  try {
    const registration = await Registration.create({
      sessionId: session.id,
      attendeeId: attendee.id,
      ticketType,
    });
    return registration.get({ plain: true }); // obiect detasat
  } catch (error) {
    if (error instanceof UniqueConstraintError) throw new RegistrationExistsError();
    throw error; // restul erorilor raman neschimbate
  }
}
