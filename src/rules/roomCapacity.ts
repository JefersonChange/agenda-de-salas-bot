// The pattern for a rule: one file, one exported `rule`, a pure check on the context, and a
// refusal as HttpError with the status and a message in Portuguese.
import { HttpError } from "../http.ts";
import { findRoom } from "../routes/rooms.ts";
import type { Rule } from "./index.ts";

export const rule: Rule = {
  on: "create",
  name: "room-capacity",
  check({ db, booking, body }) {
    const attendees = body.attendees;
    if (attendees === undefined || attendees === null) return;
    if (typeof attendees !== "number" || !Number.isInteger(attendees) || attendees < 1) {
      throw new HttpError(400, "attendees deve ser um número inteiro maior que zero");
    }
    const room = findRoom(db, booking.room_id);
    if (room !== undefined && attendees > room.capacity) {
      throw new HttpError(422, `a sala comporta no máximo ${room.capacity} pessoas`);
    }
  },
};
