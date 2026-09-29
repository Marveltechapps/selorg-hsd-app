import { dumpUi, visibleTexts, sleep, tap } from "./adb-driver.mjs";
import { fetchOrderTruth } from "./fetch-otp.mjs";

function blob(nodes) {
  return visibleTexts(nodes).join(" | ").replace(/\s+/g, " ");
}
function byText(nodes, re) {
  return nodes.find((n) => re.test(n.text || "") || re.test(n.desc || ""));
}
function byId(nodes, id) {
  return nodes.find((n) => n.resourceId === id);
}
async function shown(label) {
  for (let i = 0; i < 8; i++) {
    const d = dumpUi(label);
    const text = blob(d.nodes);
    if (/Console Warning|Log \d+ of \d+/i.test(text)) {
      const dismiss = byText(d.nodes, /^Dismiss$/);
      if (dismiss) {
        tap(dismiss.bounds.cx, dismiss.bounds.cy);
        await sleep(400);
        continue;
      }
    }
    return { d, text };
  }
  throw new Error("no ui");
}

const before = await shown("after-complete");
console.log("NOW", before.text.slice(0, 280));
const next = byId(before.d.nodes, "complete-next") || byText(before.d.nodes, /READY FOR NEXT/i);
if (next) {
  const y = next.bounds.y2 > 2000 ? next.bounds.y1 + 18 : next.bounds.cy;
  tap(next.bounds.cx, y);
  await sleep(2500);
}
const after = await shown("home-after-complete");
const text = after.text;
const stillAccept = /ACCEPT ORD-20260921-00042/i.test(text);
const continueThis = /CONTINUE PICKING/i.test(text) && /ORD-20260921-00042/.test(text);
console.log("HOME", text.slice(0, 400));
console.log("STILL_ACCEPT", stillAccept, "CONTINUE_SAME", continueThis);
const t = await fetchOrderTruth("ORD-20260921-00042");
console.log(JSON.stringify({ hhd: t.hhd, customer: t.customer, items: t.items }));
