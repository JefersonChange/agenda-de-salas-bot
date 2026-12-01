// A booking may not start before now, by the app's clock. Starting exactly now is accepted.
import { HttpError } from "../http.ts";
import type { Rule } from "./index.ts";

export const rule: Rule = {
  on: "create",
  name: "not-in-the-past",
  check({ booking, now }) {
    if (Date.parse(booking.starts_at) < now.getTime()) {
      throw new HttpError(422, "não é possível reservar uma sala no passado");
    }
  },
};
