import { dismissPermissionDialogs, dumpUi, sleep, tap, visibleTexts } from "./adb-driver.mjs";

for (let i = 0; i < 4; i++) {
  const d = dumpUi("nudge");
  const blob = visibleTexts(d.nodes).join(" | ");
  console.log("SCREEN", blob.slice(0, 180).replace(/\n/g, " "));
  if (/Scan the bag|PULL TRIGGER/i.test(blob)) {
    console.log("ON_BAG");
    process.exit(0);
  }
  if (/Console Warning|Dismiss/i.test(blob)) {
    await dismissPermissionDialogs(d.nodes);
    await sleep(400);
    continue;
  }
  const btn = d.nodes.find((n) => n.resourceId === "received-accept" || /ACCEPT & START/i.test(n.desc || n.text || ""));
  if (btn) {
    console.log("TAP", btn.bounds);
    tap(btn.bounds.cx, Math.min(btn.bounds.cy, btn.bounds.y1 + 24));
    await sleep(1200);
    continue;
  }
  console.log("NO_BUTTON");
  process.exit(2);
}
console.log("STUCK");
process.exit(1);
