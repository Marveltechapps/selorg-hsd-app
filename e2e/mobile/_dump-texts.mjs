import fs from "node:fs";
const xml = fs.readFileSync(process.argv[2], "utf8");
const texts = [...xml.matchAll(/text="([^"]*)"/g)].map((m) => m[1]).filter(Boolean);
const desc = [...xml.matchAll(/content-desc="([^"]*)"/g)].map((m) => m[1]).filter(Boolean);
console.log("TEXTS");
console.log(texts.join("\n"));
console.log("DESC");
console.log(desc.join("\n"));
const nodes = [...xml.matchAll(/<node\b([^>]*)\/?>/g)];
for (const n of nodes) {
  const attrs = n[1];
  if (/simulator|sim-fab|Open simulator|received-accept/i.test(attrs)) {
    const text = /text="([^"]*)"/.exec(attrs)?.[1] || "";
    const id = /resource-id="([^"]*)"/.exec(attrs)?.[1] || "";
    const d = /content-desc="([^"]*)"/.exec(attrs)?.[1] || "";
    const b = /bounds="([^"]*)"/.exec(attrs)?.[1] || "";
    const click = /clickable="([^"]*)"/.exec(attrs)?.[1];
    const y1 = Number((/\[(\d+),(\d+)\]/.exec(b) || [])[2] || 0);
    if (/simulator|sim-fab|Open simulator/i.test(attrs)) {
      console.log("NODE", JSON.stringify({ text: text.slice(0, 60), id, d: d.slice(0, 40), b, click }));
    }
  }
}
