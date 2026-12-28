import { UniqueConstraintError } from "sequelize";
import { BookingExistsError, BookingValidationError, EventNotFoundError, SoldOutError } from "./errors.js";

export async function bookSeats(
  { sequelize, Event, Booking, BookingAudit },
  { eventId, attendeeId, seats, afterBookingCreated = async () => {} },
) {
  // Validare inaintea tranzactiei
  if (!Number.isInteger(seats) || seats <= 0) throw new BookingValidationError();

  try {
    // Tranzactie gestionata: daca callback-ul arunca, Sequelize anuleaza tot automat.
    return await sequelize.transaction(async (transaction) => {
      const event = await Event.findByPk(eventId, { transaction });
      if (!event) throw new EventNotFoundError();
      if (event.availableSeats < seats) throw new SoldOutError();

      const existing = await Booking.findOne({ where: { eventId, attendeeId }, transaction });
      if (existing) throw new BookingExistsError();

      event.availableSeats = event.availableSeats - seats;
      await event.save({ transaction });

      const booking = await Booking.create({ eventId, attendeeId, seats }, { transaction });
      await afterBookingCreated({ booking, transaction });
      await BookingAudit.create(
        { bookingId: booking.id, eventId, attendeeId, seats, action: "created" },
        { transaction },
      );

      // Rezultatul este livrat apelantului abia dupa finalizarea tranzactiei.
      return { booking: booking.get({ plain: true }), event: event.get({ plain: true }) };
    });
  } catch (error) {
    // Doar cursa de unicitate se traduce; restul isi pastreaza identitatea.
    if (error instanceof UniqueConstraintError) throw new BookingExistsError();
    throw error;
  }
}
