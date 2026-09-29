import { dismissPermissionDialogs, dumpUi, sleep, tap, typeText, clearFocusedField, hideKeyboard, tapTestId, visibleTexts, findEditTexts } from "./adb-driver.mjs";

function blob(nodes) {
  return visibleTexts(nodes).join(" | ").replace(/\s+/g, " ");
}

async function stableDump(label) {
  for (let i = 0; i < 5; i++) {
    const d = dumpUi(label);
    if (/Console Warning|Dismiss/i.test(blob(d.nodes))) {
      await dismissPermissionDialogs(d.nodes);
      await sleep(400);
      continue;
    }
    return d;
  }
  return dumpUi(label);
}

let d = await stableDump("m");
console.log("NOW", blob(d.nodes).slice(0, 180));
if (!/Enter bag code/i.test(blob(d.nodes))) {
  const btn = d.nodes.find((n) => n.resourceId === "bag-manual");
  if (!btn) {
    console.log("NO_MANUAL");
    process.exit(2);
  }
  tap(btn.bounds.cx, btn.bounds.y1 + 16);
  await sleep(700);
  d = await stableDump("sheet");
}
console.log("SHEET", blob(d.nodes).slice(0, 200));
const edits = findEditTexts(d.nodes);
if (!edits.length) process.exit(3);
tap(edits[0].bounds.cx, edits[0].bounds.cy);
await sleep(250);
clearFocusedField(40);
typeText("SG-100042-A");
hideKeyboard();
await sleep(300);
await tapTestId("manual-confirm", { timeoutMs: 8000, afterMs: 800 });
await sleep(1500);
const done = await stableDump("done");
console.log("DONE", blob(done.nodes).slice(0, 240));
