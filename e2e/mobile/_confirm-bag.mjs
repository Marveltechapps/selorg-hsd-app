import { execFileSync } from "node:child_process";
import { dumpUi, visibleTexts, sleep, tap, typeText, clearFocusedField, findEditTexts, dismissPermissionDialogs } from "./adb-driver.mjs";

function blob(nodes) {
  return visibleTexts(nodes).join(" | ").replace(/\s+/g, " ");
}
function adb(args) {
  execFileSync("adb", ["-s", "emulator-5554", ...args], { stdio: "ignore" });
}
async function shown() {
  for (let i = 0; i < 5; i++) {
    const d = dumpUi("c");
    if (/Console Warning/i.test(blob(d.nodes))) {
      await dismissPermissionDialogs(d.nodes);
      await sleep(300);
      continue;
    }
    return d;
  }
  return dumpUi("c2");
}

let d = await shown();
if (!/Enter bag code/i.test(blob(d.nodes))) {
  const btn = d.nodes.find((n) => n.resourceId === "bag-manual");
  if (!btn) throw new Error("no manual " + blob(d.nodes).slice(0, 100));
  tap(btn.bounds.cx, btn.bounds.cy);
  await sleep(900);
  d = await shown();
}
console.log("SHEET", blob(d.nodes).slice(0, 160));
const edits = findEditTexts(d.nodes);
if (!edits.length) throw new Error("no field");
tap(edits[0].bounds.cx, edits[0].bounds.cy);
await sleep(300);
clearFocusedField(40);
typeText("SG-100042-A");
await sleep(400);
adb(["shell", "input", "keyevent", "66"]);
await sleep(3000);
const done = await shown();
console.log("DONE", blob(done.nodes).slice(0, 280));
