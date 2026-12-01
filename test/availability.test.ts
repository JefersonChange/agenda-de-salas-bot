// GET /api/rooms/available: the rooms with no booking in an interval.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { startApp, type Running } from "./helpers.ts";

let app: Running;
before(async () => {
  app = await startApp();
  // Aquário (room 1) is booked from 10:00 to 11:00 UTC.
  app.db
    .prepare(
      "INSERT INTO bookings (room_id, owner, title, starts_at, ends_at) VALUES (1, 'ana', 'Daily', ?, ?)",
    )
    .run("2026-12-01T10:00:00.000Z", "2026-12-01T11:00:00.000Z");
});
after(() => app.close());

async function available(query: string) {
  const res = await fetch(`${app.base}/api/rooms/available${query}`);
  return { status: res.status, body: await res.json() };
}

function names(body: { rooms: { name: string }[] }): string[] {
  return body.rooms.map((r) => r.name);
}

test("a booked room is not available during its booking", async () => {
  const { status, body } = await available(
    "?starts_at=2026-12-01T10:30:00Z&ends_at=2026-12-01T11:30:00Z",
  );
  assert.equal(status, 200);
  assert.deepEqual(names(body), ["Auditório", "Jardim"]);
});

test("a room booked 10:00-11:00 is free 11:00-12:00", async () => {
  const { status, body } = await available(
    "?starts_at=2026-12-01T11:00:00Z&ends_at=2026-12-01T12:00:00Z",
  );
  assert.equal(status, 200);
  assert.deepEqual(names(body), ["Aquário", "Auditório", "Jardim"]);
});

test("a room booked 10:00-11:00 is free 09:00-10:00", async () => {
  const { body } = await available("?starts_at=2026-12-01T09:00:00Z&ends_at=2026-12-01T10:00:00Z");
  assert.deepEqual(names(body), ["Aquário", "Auditório", "Jardim"]);
});

test("the rooms come in the same format as GET /api/rooms", async () => {
  const { body } = await available("?starts_at=2026-12-01T11:00:00Z&ends_at=2026-12-01T12:00:00Z");
  const all = await (await fetch(`${app.base}/api/rooms`)).json();
  assert.deepEqual(body, all);
});

test("a missing starts_at or ends_at answers 400", async () => {
  assert.equal((await available("")).status, 400);
  assert.equal((await available("?ends_at=2026-12-01T12:00:00Z")).status, 400);
  assert.equal((await available("?starts_at=2026-12-01T11:00:00Z")).status, 400);
});

test("an end before the start answers 400", async () => {
  const { status, body } = await available(
    "?starts_at=2026-12-01T12:00:00Z&ends_at=2026-12-01T11:00:00Z",
  );
  assert.equal(status, 400);
  assert.ok(body.error);
});

test("an end equal to the start answers 400", async () => {
  const { status } = await available("?starts_at=2026-12-01T11:00:00Z&ends_at=2026-12-01T11:00:00Z");
  assert.equal(status, 400);
});

test("an invalid date answers 400", async () => {
  const { status } = await available("?starts_at=ontem&ends_at=2026-12-01T11:00:00Z");
  assert.equal(status, 400);
});
