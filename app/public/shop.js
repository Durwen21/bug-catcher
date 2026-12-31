// The planted front-end faults live next to the correct code, so each one can be read side by side.
const bug = (name) => document.documentElement.dataset.bug === name;
const main = document.getElementById("main");
const pesos = (c) => `\u20b1${(c / 100).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k.startsWith("on") ? node.addEventListener(k.slice(2), v) : k in node ? (node[k] = v) : node.setAttribute(k, v);
  node.append(...children);
  return node;
}
async function api(path, body) {
  const res = await fetch(`/api${path}`, body && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: "Something went wrong." }));
  if (!res.ok) throw Object.assign(new Error(data.error), { status: res.status });
  return data;
}
const alertBox = () => el("p", { role: "alert" });

async function drawNav() {
  const { email, items } = await api("/me");
  document.getElementById("nav").replaceChildren(...(email
    ? [el("a", { href: "/basket" }, `Basket (${items})`), el("a", { href: "/orders" }, "Your orders"), el("button", { type: "button", onclick: async () => { await api("/logout", {}); location.href = "/login"; } }, "Sign out")]
    : [el("a", { href: "/login" }, "Sign in")]));
  return email;
}

async function shelf() {
  const products = await api("/products");
  const list = el("ul", { className: "shelf" });
  const status = el("p", { role: "status" });
  const problem = alertBox();
  const add = async (p) => {
    try {
      const { lines } = await api("/cart");
      const had = lines.find((l) => l.id === p.id)?.quantity ?? 0;
      await api("/cart", { id: p.id, quantity: had + 1 });
      problem.textContent = "";
      status.textContent = `${p.name} added to your basket.`;
      await drawNav();
    } catch (e) {
      if (e.status === 401) return (location.href = "/login");
      problem.textContent = e.message;
    }
  };
  const draw = (order) => {
    const sorted = [...products];
    if (order === "price") sorted.sort((a, b) => (bug("sorted-as-text") ? pesos(a.centavos).localeCompare(pesos(b.centavos)) : a.centavos - b.centavos));
    list.replaceChildren(...sorted.map((p) => {
      const label = p.stock ? "Add to basket" : "Sold out";
      const button = bug("mouse-only")
        ? el("div", { className: "button", onclick: () => p.stock && add(p) }, label)
        : el("button", { type: "button", className: "button", disabled: !p.stock, "aria-label": `${label}: ${p.name}`, onclick: () => add(p) }, label);
      return el("li", {}, el("h2", {}, p.name), el("p", { className: "price" }, pesos(p.centavos)), el("p", { className: "stock" }, p.stock ? `${p.stock} in stock` : "None left"), button);
    }));
  };
  draw("shelf");
  main.replaceChildren(el("h1", {}, "Tools and fixings"),
    el("label", {}, "Sort by", el("select", { onchange: (e) => draw(e.target.value) }, el("option", { value: "shelf" }, "Shelf order"), el("option", { value: "price" }, "Cheapest first"))), status, problem, list);
}

function login() {
  const problem = alertBox();
  const email = el("input", { type: "email", autocomplete: "username", required: true });
  const password = el("input", { type: "password", autocomplete: "current-password", required: true });
  main.replaceChildren(el("h1", {}, "Sign in"), el("form", { onsubmit: async (e) => {
    e.preventDefault();
    try { await api("/login", { email: email.value, password: password.value }); location.href = "/"; } catch (error) { problem.textContent = error.message; }
  } }, el("label", {}, "Email", email), el("label", {}, "Password", password), problem, el("button", { className: "button" }, "Sign in")),
  el("p", {}, "Demo account: ana@example.com, password hammer-time"));
}

async function basket() {
  let cart = await api("/cart");
  const problem = alertBox();
  const sums = el("dl", { className: "sums" });
  const rows = el("tbody");
  const attempt = async (work) => { try { cart = await work(); problem.textContent = ""; } catch (e) { problem.textContent = e.message; } draw(); await drawNav(); };
  function draw() {
    rows.replaceChildren(...cart.lines.map((l) => el("tr", {}, el("th", { scope: "row" }, l.name),
      el("td", {}, el("input", { type: "number", value: l.quantity, min: 0, max: 99, "aria-label": `Quantity of ${l.name}`, onchange: (e) => attempt(() => api("/cart", { id: l.id, quantity: Number(e.target.value) })) })),
      el("td", {}, pesos(l.centavos * l.quantity)))));
    sums.replaceChildren(el("dt", {}, "Subtotal"), el("dd", {}, pesos(cart.subtotal)),
      ...(cart.discount ? [el("dt", {}, `Discount (${cart.codes.join(", ")})`), el("dd", {}, `\u2212${pesos(cart.discount)}`)] : []),
      el("dt", { className: "total" }, "Total"), el("dd", { className: "total", "data-testid": "total" }, pesos(cart.total)));
  }
  draw();
  if (!cart.lines.length) return main.replaceChildren(el("h1", {}, "Your basket"), el("p", {}, "It's empty."), el("a", { className: "button", href: "/" }, "Find some tools"));

  const code = el("input", { autocomplete: "off" });
  const applied = el("form", { className: "row", onsubmit: (e) => { e.preventDefault(); attempt(() => api("/codes", { code: code.value })); } }, el("label", {}, "Discount code", code), el("button", { className: "button" }, "Apply code"));

  // One key per checkout. Sending the same one twice can only ever make one order.
  const key = crypto.randomUUID();
  const orderProblem = alertBox();
  const place = el("button", { className: "button" }, "Place order");
  const name = el("input", { name: "name", autocomplete: "name", required: true });
  const address = el("input", { name: "address", autocomplete: "street-address", required: true });
  const checkout = el("form", { onsubmit: async (e) => {
    e.preventDefault();
    if (!bug("double-order")) place.disabled = true;
    const fields = Object.fromEntries(new FormData(checkout));
    try {
      const { id } = await api("/orders", { ...fields, key });
      location.href = `/orders/${id}?new`;
    } catch (error) {
      if (bug("false-thanks")) return main.replaceChildren(el("h1", {}, "Thank you for your order"), el("p", {}, "We'll be in touch."));
      orderProblem.textContent = `${error.status ? error.message : "We couldn't reach the shop."} Your order was not placed. You can try again.`;
      if (bug("lost-form")) checkout.reset();
      place.disabled = false;
    }
  } },
    bug("unlabelled-field") ? el("div", { className: "field" }, el("b", {}, "Your name"), name) : el("label", {}, "Your name", name),
    el("label", {}, "Delivery address", address),
    el("label", {}, "Delivery date", el("input", { name: "date", type: "date", required: true })),
    el("label", {}, "Note for the shop", el("textarea", { name: "note", rows: 3, maxLength: 500 })), orderProblem, place);
  main.replaceChildren(el("h1", {}, "Your basket"), el("table", { className: "basket" }, el("thead", {}, el("tr", {}, ...["Item", "Quantity", "Price"].map((t) => el("th", { scope: "col" }, t)))), rows), applied, problem, sums, el("h2", {}, "Delivery"), checkout);
}

function longDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  // The fault: local midnight in Manila is still the day before in UTC.
  const date = bug("wrong-day") ? new Date(new Date(y, m - 1, d).toISOString().slice(0, 10) + "T00:00") : new Date(y, m - 1, d);
  return date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

async function orders() {
  const list = await api("/orders");
  main.replaceChildren(el("h1", {}, "Your orders"), list.length
    ? el("ul", {}, ...list.map((o) => el("li", {}, el("a", { href: `/orders/${o.id}` }, `Order ${o.id}`), `, ${pesos(o.total)}`)))
    : el("p", {}, "You haven't ordered anything yet."));
}

async function order(id) {
  const o = await api(`/orders/${id}`);
  const note = el("p");
  if (bug("note-runs-code")) note.innerHTML = o.note;
  else note.textContent = o.note;
  main.replaceChildren(el("h1", {}, location.search === "?new" ? "Thank you for your order" : `Order ${o.id}`), el("p", {}, `Order ${o.id} for ${o.name}, ${o.address}`),
    el("p", {}, `Arriving ${longDate(o.date)}`), el("ul", {}, ...o.lines.map((l) => el("li", {}, `${l.quantity} \u00d7 ${l.name}`))),
    ...(o.note ? [el("h2", {}, "Your note"), note] : []), el("dl", { className: "sums" }, el("dt", { className: "total" }, "Total"), el("dd", { className: "total", "data-testid": "total" }, pesos(o.total))));
}

const page = location.pathname;
await drawNav();
try {
  if (page === "/") await shelf();
  else if (page === "/login") login();
  else if (page === "/basket") await basket();
  else if (page === "/orders") await orders();
  else if (/^\/orders\/\d+$/.test(page)) await order(page.split("/").at(-1));
  else main.replaceChildren(el("h1", {}, "We can't find that page"), el("a", { href: "/" }, "Back to the shop"));
} catch (error) {
  if (error.status === 401) location.href = "/login";
  else main.replaceChildren(el("h1", {}, "We can't show that"), el("p", { role: "alert" }, error.message), el("a", { href: "/" }, "Back to the shop"));
}
