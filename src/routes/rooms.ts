// Rooms. The pattern for new routes: one exported handler per endpoint, parameterised SQL,
// a JSON answer through sendJson, and errors as HttpError (the app turns them into JSON).
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Db } from "../db.ts";
import { HttpError, sendJson } from "../http.ts";

export type Room = { id: number; name: string; capacity: number };

/** GET /api/rooms: every room, by name. */
export function listRooms(db: Db, _req: IncomingMessage, res: ServerResponse): void {
  const rooms = db.prepare("SELECT id, name, capacity FROM rooms ORDER BY name").all() as Room[];
  sendJson(res, 200, { rooms });
}

/** The room with this id, or undefined. */
export function findRoom(db: Db, id: number): Room | undefined {
  return db.prepare("SELECT id, name, capacity FROM rooms WHERE id = ?").get(id) as
    | Room
    | undefined;
}

/** The query parameter as an ISO instant; a 400 when it is missing or not a date. */
function instantParam(url: URL, field: string): string {
  const value = url.searchParams.get(field)?.trim();
  if (!value) throw new HttpError(400, `parâmetro obrigatório: ${field}`);
  const time = Date.parse(value);
  if (Number.isNaN(time)) throw new HttpError(400, `data inválida em ${field}`);
  return new Date(time).toISOString();
}

/**
 * GET /api/rooms/available?starts_at=…&ends_at=…: the rooms with no booking in the interval,
 * by name. Intervals are half-open, so a booking that ends when the interval starts (or starts
 * when it ends) does not block the room.
 */
export function listAvailableRooms(db: Db, req: IncomingMessage, res: ServerResponse): void {
  const url = new URL(req.url ?? "/", "http://localhost");
  const startsAt = instantParam(url, "starts_at");
  const endsAt = instantParam(url, "ends_at");
  if (endsAt <= startsAt) throw new HttpError(400, "ends_at deve ser depois de starts_at");
  const rooms = db
    .prepare(
      `SELECT id, name, capacity FROM rooms
       WHERE NOT EXISTS (
         SELECT 1 FROM bookings
         WHERE bookings.room_id = rooms.id AND bookings.starts_at < ? AND bookings.ends_at > ?
       )
       ORDER BY name`,
    )
    .all(endsAt, startsAt) as Room[];
  sendJson(res, 200, { rooms });
}
