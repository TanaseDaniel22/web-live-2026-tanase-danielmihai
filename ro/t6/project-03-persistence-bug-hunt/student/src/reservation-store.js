import { UniqueConstraintError, ValidationError } from "sequelize";
import { PersistenceConflictError, PersistenceValidationError } from "./errors.js";

export async function createReservation(Reservation, input) {
  try {
    // await: respingerea ajunge in catch; abia apoi raportam succesul
    const reservation = await Reservation.create(input);
    return reservation.get({ plain: true }); // obiect simplu, independent de ORM
  } catch (error) {
    // UniqueConstraintError extinde ValidationError, deci se verifica primul
    if (error instanceof UniqueConstraintError) throw new PersistenceConflictError();
    if (error instanceof ValidationError) throw new PersistenceValidationError();
    throw error; // erorile neasteptate isi pastreaza identitatea
  }
}
