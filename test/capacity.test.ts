// The room-capacity rule: `attendees` may not exceed the room's capacity.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { postJson, startApp, type Running } from "./helpers.ts";

let app: Running;
before(async () => {
  app = await startApp();
});
after(() => app.close());

// Room 1 is the Aquário, with capacity 6.
const meeting = {
  room_id: 1,
  owner: "ana",
  title: "Planejamento",
  starts_at: "2026-12-01T13:00:00.000Z",
  ends_at: "2026-12-01T14:00:00.000Z",
};

test("more attendees than the capacity is refused with 422 and the capacity", async () => {
  const { status, body } = await postJson(app.base, "/api/bookings", { ...meeting, attendees: 7 });
  assert.equal(status, 422);
  assert.equal(body.error, "a sala comporta no máximo 6 pessoas");
});

test("attendees equal to the capacity is accepted", async () => {
  const { status } = await postJson(app.base, "/api/bookings", { ...meeting, attendees: 6 });
  assert.equal(status, 201);
});

test("a booking without attendees is accepted as before", async () => {
  const { status } = await postJson(app.base, "/api/bookings", {
    ...meeting,
    starts_at: "2026-12-02T13:00:00.000Z",
    ends_at: "2026-12-02T14:00:00.000Z",
  });
  assert.equal(status, 201);
});

test("a null attendees is treated as absent", async () => {
  const { status } = await postJson(app.base, "/api/bookings", {
    ...meeting,
    starts_at: "2026-12-03T13:00:00.000Z",
    ends_at: "2026-12-03T14:00:00.000Z",
    attendees: null,
  });
  assert.equal(status, 201);
});

for (const [name, attendees] of [
  ["zero", 0],
  ["negative", -3],
  ["a decimal", 2.5],
  ["a string", "4"],
  ["a boolean", true],
] as const) {
  test(`attendees as ${name} answers 400`, async () => {
    const { status, body } = await postJson(app.base, "/api/bookings", { ...meeting, attendees });
    assert.equal(status, 400);
    assert.ok(body.error);
  });
}

test("a refused booking is not stored", async () => {
  const before = await (await fetch(`${app.base}/api/bookings`)).json();
  await postJson(app.base, "/api/bookings", {
    ...meeting,
    starts_at: "2026-12-04T13:00:00.000Z",
    ends_at: "2026-12-04T14:00:00.000Z",
    attendees: 99,
  });
  const after = await (await fetch(`${app.base}/api/bookings`)).json();
  assert.equal(after.bookings.length, before.bookings.length);
});
