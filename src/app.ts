// The HTTP app: the API under /api and the page under /.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { readFileSync } from "node:fs";
import type { Db } from "./db.ts";
import { HttpError, sendJson } from "./http.ts";
import { listAvailableRooms, listRooms } from "./routes/rooms.ts";
import { cancelBooking, createBooking, listBookings } from "./routes/bookings.ts";

const PUBLIC = new URL("../public/", import.meta.url);
const STATIC: Record<string, string> = {
  "/": "index.html",
  "/app.js": "app.js",
  "/style.css": "style.css",
};
const TYPES: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
};

function serveStatic(res: ServerResponse, file: string): void {
  const body = readFileSync(new URL(file, PUBLIC));
  const type = TYPES[file.split(".").pop() ?? ""] ?? "application/octet-stream";
  res.writeHead(200, { "content-type": type, "content-length": body.length });
  res.end(body);
}

export type AppOptions = {
  /** The clock the rules use; tests pass a fixed one. */
  now?: () => Date;
};

async function route(
  db: Db,
  clock: () => Date,
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const { pathname } = new URL(req.url ?? "/", "http://localhost");
  const method = req.method ?? "GET";
  if (method === "GET" && pathname in STATIC) return serveStatic(res, STATIC[pathname]);
  if (method === "GET" && pathname === "/api/rooms") return listRooms(db, req, res);
  if (method === "GET" && pathname === "/api/rooms/available") {
    return listAvailableRooms(db, req, res);
  }
  if (method === "GET" && pathname === "/api/bookings") return listBookings(db, req, res);
  if (method === "POST" && pathname === "/api/bookings") {
    return createBooking(db, req, res, clock());
  }
  const cancel = /^\/api\/bookings\/(\d+)$/.exec(pathname);
  if (method === "DELETE" && cancel) {
    return cancelBooking(db, req, res, Number(cancel[1]), clock());
  }
  throw new HttpError(404, "rota não encontrada");
}

export function createApp(db: Db, options: AppOptions = {}): Server {
  const clock = options.now ?? (() => new Date());
  return createServer((req, res) => {
    route(db, clock, req, res).catch((error: unknown) => {
      if (error instanceof HttpError) return sendJson(res, error.status, { error: error.message });
      console.error(error);
      sendJson(res, 500, { error: "erro interno" });
    });
  });
}
