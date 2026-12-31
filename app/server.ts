import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage } from "node:http";
import path from "node:path";
import { BUGS, type Bug } from "./bugs.ts";

const active = (process.env.BUG ?? "") as Bug | "";
if (active && !(active in BUGS)) throw new Error(`There is no bug called "${active}". Choose from: ${Object.keys(BUGS).join(", ")}`);
const bug = (name: Bug) => active === name;

type Order = { id: number; owner: string; name: string; address: string; date: string; note: string; lines: { name: string; quantity: number; centavos: number }[]; total: number; key: string };
type Session = { email: string; cart: Map<number, { quantity: number; centavos: number }>; codes: string[] };
type World = { stock: Map<number, number>; orders: Order[]; sessions: Map<string, Session> };

const PRODUCTS = [
  { id: 1, name: "Claw hammer", centavos: 349_50, stock: 12 },
  { id: 2, name: "Tape measure", centavos: 89_00, stock: 40 },
  { id: 3, name: "Cordless drill", centavos: 1_250_00, stock: 2 },
  { id: 4, name: "Wood screws, box of 50", centavos: 33_35, stock: 200 },
  { id: 5, name: "Spirit level", centavos: 415_00, stock: 9 },
  { id: 6, name: "Work gloves", centavos: 120_00, stock: 0 },
];
const PEOPLE: Record<string, string> = { "ana@example.com": "hammer-time", "ben@example.com": "level-headed" };
const PERCENT_OFF: Record<string, number> = { TEN: 10 };

// Each visitor gets a separate copy of the shop, so tests can run side by side without sharing stock.
const worlds = new Map<string, World>();
function worldFor(id: string): World {
  if (worlds.size > 5000) worlds.clear();
  if (!worlds.has(id)) {
    worlds.set(id, { sessions: new Map(), stock: new Map(PRODUCTS.map((p) => [p.id, p.stock])), orders: [
      { id: 1001, owner: "ben@example.com", name: "Ben Lim", address: "8 Mabini Street, Iloilo City", date: "2027-02-10", note: "", lines: [{ name: "Spirit level", quantity: 1, centavos: 415_00 }], total: 415_00, key: "seed" },
    ] });
  }
  return worlds.get(id)!;
}

function totals(session: Session) {
  const subtotal = [...session.cart.values()].reduce((sum, l) => sum + l.centavos * l.quantity, 0);
  let off = 0;
  for (const code of session.codes) {
    const exact = ((subtotal - off) * PERCENT_OFF[code]) / 100;
    off += bug("lost-centavo") ? Math.floor(exact) : Math.round(exact);
  }
  return { subtotal, discount: off, total: subtotal - off };
}

function cartView(session: Session) {
  return { lines: [...session.cart].map(([id, l]) => ({ id, name: PRODUCTS.find((p) => p.id === id)!.name, ...l })), codes: session.codes, ...totals(session) };
}

class Refusal extends Error {
  readonly status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

async function api(method: string, route: string, body: Record<string, unknown>, world: World, token: string): Promise<{ data: unknown; cookie?: string }> {
  const session = world.sessions.get(token);
  const signedIn = () => { if (!session) throw new Refusal(401, "Sign in first."); return session; };
  const match = (r: RegExp) => route.match(r)?.[1];

  if (method === "GET" && route === "/products") return { data: PRODUCTS.map((p) => ({ ...p, stock: world.stock.get(p.id) })) };
  if (method === "POST" && route === "/login") {
    const email = String(body.email ?? "").trim().toLowerCase();
    if (!Object.hasOwn(PEOPLE, email) || PEOPLE[email] !== body.password) throw new Refusal(401, "That email and password don't match.");
    const id = randomUUID();
    world.sessions.set(id, { email, cart: new Map(), codes: [] });
    return { data: { email }, cookie: id };
  }
  if (method === "POST" && route === "/logout") {
    if (!bug("still-signed-in")) world.sessions.delete(token);
    return { data: {}, cookie: "" };
  }
  if (method === "GET" && route === "/me") return { data: { email: session?.email ?? null, items: session ? [...session.cart.values()].reduce((n, l) => n + l.quantity, 0) : 0 } };
  if (method === "GET" && route === "/cart") return { data: cartView(signedIn()) };
  if (method === "POST" && route === "/cart") {
    const s = signedIn();
    const product = PRODUCTS.find((p) => p.id === body.id);
    if (!product) throw new Refusal(404, "We don't sell that.");
    const quantity = Number(body.quantity);
    if (!Number.isInteger(quantity) || quantity > 99 || (quantity < 0 && !bug("negative-quantity"))) throw new Refusal(400, "Choose a whole number from 0 to 99.");
    if (quantity === 0) s.cart.delete(product.id);
    else s.cart.set(product.id, { quantity, centavos: bug("price-from-browser") && body.centavos ? Number(body.centavos) : product.centavos });
    return { data: cartView(s) };
  }
  if (method === "POST" && route === "/codes") {
    const s = signedIn();
    const code = String(body.code ?? "").trim().toUpperCase();
    if (!Object.hasOwn(PERCENT_OFF, code)) throw new Refusal(400, "That code isn't valid.");
    if (s.codes.includes(code) && !bug("stacked-discount")) throw new Refusal(400, "That code is already applied.");
    s.codes.push(code);
    return { data: cartView(s) };
  }
  if (method === "GET" && route === "/orders") { const s = signedIn(); return { data: world.orders.filter((o) => o.owner === s.email).map(({ id, date, total }) => ({ id, date, total })) }; }
  if (method === "GET" && match(/^\/orders\/(\d+)$/)) {
    const s = signedIn();
    const order = world.orders.find((o) => o.id === Number(match(/^\/orders\/(\d+)$/)));
    if (!order || (order.owner !== s.email && !bug("someone-elses-order"))) throw new Refusal(404, "There is no such order in your account.");
    return { data: order };
  }
  if (method === "POST" && route === "/orders") {
    const s = signedIn();
    const key = String(body.key ?? "");
    const again = world.orders.find((o) => o.key === key && o.owner === s.email);
    if (key && again && !bug("double-order")) return { data: { id: again.id } };
    if (!s.cart.size && !bug("double-order")) throw new Refusal(400, "Your basket is empty.");
    const [name, address, date] = [body.name, body.address, body.date].map((v) => String(v ?? "").trim());
    if (!name || !address || !/^\d{4}-\d\d-\d\d$/.test(date)) throw new Refusal(400, "Fill in your name, address and delivery date.");
    const lines = cartView(s).lines;
    for (const l of lines) {
      const left = world.stock.get(l.id)!;
      if (l.quantity > left && !bug("oversell")) throw new Refusal(409, `Only ${left} left of ${l.name}.`);
    }
    for (const l of lines) world.stock.set(l.id, world.stock.get(l.id)! - l.quantity);
    const order: Order = { id: 1001 + world.orders.length, owner: s.email, name, address, date, note: String(body.note ?? "").slice(0, 500), lines, total: totals(s).total, key };
    world.orders.push(order);
    if (!bug("double-order")) { s.cart.clear(); s.codes = []; }
    return { data: { id: order.id } };
  }
  throw new Refusal(404, "Not found.");
}

const TYPES: Record<string, string> = { ".woff2": "font/woff2", ".js": "text/javascript", ".css": "text/css" };
const cookies = (req: IncomingMessage) => Object.fromEntries((req.headers.cookie ?? "").split("; ").map((c) => c.split("=", 2) as [string, string]));

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const { world = "main", session = "" } = cookies(req);
  try {
    if (url.pathname.startsWith("/api/")) {
      let raw = "";
      for await (const chunk of req) if ((raw += chunk).length > 20_000) throw new Refusal(413, "Too long.");
      let body = {};
      try { body = raw ? JSON.parse(raw) : {}; } catch { throw new Refusal(400, "That wasn't valid JSON."); }
      const { data, cookie } = await api(req.method!, url.pathname.slice(4), body, worldFor(world), session);
      if (cookie !== undefined) res.setHeader("set-cookie", `session=${cookie}; Path=/; HttpOnly; SameSite=Lax`);
      return res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(data));
    }
    const asset = url.pathname.match(/^\/(\w+)(\.js|\.css|\.woff2)$/);
    if (asset) return res.writeHead(200, { "content-type": `${TYPES[asset[2]]}; charset=utf-8` }).end(await readFile(path.join(import.meta.dirname, "public", asset[1] + asset[2])));
    const page = await readFile(path.join(import.meta.dirname, "public/index.html"), "utf8");
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(page.replace("BUG_HERE", active));
  } catch (error) {
    const status = error instanceof Refusal ? error.status : (error as NodeJS.ErrnoException).code === "ENOENT" ? 404 : 500;
    if (status === 500) console.error(error);
    res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify({ error: status === 500 ? "Something went wrong." : (error as Error).message }));
  }
}).listen(Number(process.env.PORT ?? 4330), "127.0.0.1", () => {
  console.log(`http://localhost:${process.env.PORT ?? 4330}${active ? `  with the bug "${active}" switched on` : ""}`);
});
