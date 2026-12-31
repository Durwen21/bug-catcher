import { readFile } from "node:fs/promises";
import path from "node:path";
import { BUGS } from "./app/bugs.ts";
import type { Row } from "./prove.ts";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** The results with a photograph of the shop working and broken, taken by `npm run capture`. */
export async function board(rows: Row[], tests: number): Promise<string> {
  const font = (await readFile(path.join(import.meta.dirname, "app/public/inter.woff2"))).toString("base64");
  const caught = rows.filter((r) => r.caughtBy.length).length;
  const happy = rows.filter((r) => r.caughtBy.some((t) => t.startsWith("@happy"))).length;
  const shot = (bug: string, state: "working" | "broken") => `<figure class="${state}"><img src="bugs/${bug}-${state}.jpg" width="390" height="660" loading="lazy" alt="${esc(BUGS[bug as keyof typeof BUGS].title)}: the shop ${state === "working" ? "working properly" : "with the bug on"}"><figcaption>${state === "working" ? "Working" : "With the bug"}</figcaption></figure>`;
  const card = ({ bug, caughtBy }: Row) => `<li><div class="pair">${shot(bug, "working")}${shot(bug, "broken")}</div><h2>${esc(BUGS[bug].title)}</h2><p>${esc(BUGS[bug].cost)}</p>${caughtBy.length ? `<p class="by">Caught by the test \u201c${esc(caughtBy[0].replace("@happy ", ""))}\u201d${caughtBy.length > 1 ? ` and ${caughtBy.length - 1} more` : ""}</p>` : `<p class="by missed">Nothing caught this one</p>`}</li>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Planted bugs: ${caught} of ${rows.length} caught</title><style>
@font-face{font-family:Inter;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:100 900}
:root{color-scheme:light dark;--bg:light-dark(#fff,#000);--ink:light-dark(#1d1d1f,#f5f5f7);--soft:light-dark(#66666b,#a1a1a6);--calm:light-dark(#e8e8ed,#2c2c2e);--hot:#c23d08}
*{box-sizing:border-box}h1,h2,p,ul,figure{margin:0;padding:0}ul{list-style:none}
body{margin:0;padding:clamp(3rem,8vw,7rem) clamp(1rem,5vw,4rem);background:var(--bg);color:var(--ink);font:400 1.0625rem/1.5 Inter,-apple-system,"Segoe UI",sans-serif;font-optical-sizing:auto;-webkit-font-smoothing:antialiased}
header,ul{max-width:80rem;margin:0 auto}header{margin-bottom:clamp(3rem,7vw,6rem)}
h1{max-width:10em;font-size:clamp(2.75rem,8vw,6.5rem);font-weight:600;line-height:.98;letter-spacing:-.055em;text-wrap:balance}
header p{max-width:36em;margin-top:1.75rem;color:var(--soft);font-size:clamp(1.125rem,2vw,1.5rem);line-height:1.4;letter-spacing:-.015em;text-wrap:pretty}
ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(30rem,100%),1fr));gap:clamp(3rem,6vw,5.5rem) clamp(1.5rem,3vw,2.5rem)}
.pair{display:grid;grid-template-columns:1fr 1fr;overflow:hidden;border-radius:24px}
figure{padding:clamp(1rem,2.6vw,2.25rem) clamp(.75rem,2.2vw,1.875rem) 1rem;text-align:center;font-size:.9375rem;font-weight:500}
.working{background:var(--calm)}.broken{background:var(--hot);color:#fff}
img{display:block;width:100%;height:auto;margin-bottom:.875rem;border-radius:14px;box-shadow:0 18px 36px -14px #0007}
li h2{margin-top:1.5rem;font-size:1.75rem;font-weight:600;line-height:1.15;letter-spacing:-.03em}li p{max-width:34em;margin-top:.375rem}.by{color:var(--soft);font-size:.9375rem}.missed{color:var(--hot);font-weight:600}
</style></head><body><header><h1>${caught} of ${rows.length} planted bugs caught.</h1><p>We broke a working shop ${rows.length} ways, one at a time, to see whether ${tests} tests would notice. Two ordinary tests, on their own, would have caught ${happy === 0 ? "none" : happy}.</p></header><main><ul>${rows.map(card).join("")}</ul></main></body></html>`;
}
