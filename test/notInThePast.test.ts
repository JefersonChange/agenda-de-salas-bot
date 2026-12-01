// The not-in-the-past rule: a booking may not start before the app's clock (startApp({ now })).
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { NOW, postJson, startApp, type Running } from "./helpers.ts";

let app: Running;
before(async () => {
  app = await startApp({ now: () => NOW });
});
after(() => app.close());

const HOUR = 60 * 60 * 1000;
const at = (offsetMs: number) => new Date(NOW.getTime() + offsetMs).toISOString();
const bookAt = (room_id: number, startsOffsetMs: number) =>
  postJson(app.base, "/api/bookings", {
    room_id,
    owner: "ana",
    title: "Planejamento",
    starts_at: at(startsOffsetMs),
    ends_at: at(startsOffsetMs + HOUR),
  });

test("starting before now is refused with 422 and a message in Portuguese", async () => {
  const { status, body } = await bookAt(1, -24 * HOUR);
  assert.equal(status, 422);
  assert.equal(body.error, "não é possível reservar uma sala no passado");
});

test("starting one millisecond before now is refused", async () => {
  const { status } = await bookAt(1, -1);
  assert.equal(status, 422);
});

test("starting exactly now is accepted", async () => {
  const { status } = await bookAt(1, 0);
  assert.equal(status, 201);
});

test("starting after now is accepted", async () => {
  const { status } = await bookAt(1, HOUR);
  assert.equal(status, 201);
});

test("a refused booking is not stored", async () => {
  const before = await (await fetch(`${app.base}/api/bookings`)).json();
  await bookAt(2, -2 * HOUR);
  const after = await (await fetch(`${app.base}/api/bookings`)).json();
  assert.equal(after.bookings.length, before.bookings.length);
});

test("the rule uses the app's clock, not the machine's", async () => {
  const future = new Date("2099-01-01T12:00:00.000Z");
  const later = await startApp({ now: () => future });
  try {
    // Real "now" is long before 2099, yet this start is in the past for the app's clock.
    const { status } = await postJson(later.base, "/api/bookings", {
      room_id: 1,
      owner: "ana",
      title: "Planejamento",
      starts_at: "2098-12-31T12:00:00.000Z",
      ends_at: "2098-12-31T13:00:00.000Z",
    });
    assert.equal(status, 422);
  } finally {
    await later.close();
  }
});
