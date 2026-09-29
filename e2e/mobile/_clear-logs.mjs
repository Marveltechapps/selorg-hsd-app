import { dumpUi, visibleTexts, sleep, tap, typeText, clearFocusedField, hideKeyboard, tapTestId, findEditTexts, findByText } from "./adb-driver.mjs";

function blob(nodes) {
  return visibleTexts(nodes).join(" | ").replace(/\s+/g, " ");
}

for (let i = 0; i < 8; i++) {
  const d = dumpUi(`clr-${i}`);
  const b = blob(d.nodes);
  console.log("STEP", i, b.slice(0, 100));
  if (/Console Warning/i.test(b)) {
    const dismiss = findByText(d.nodes, "Dismiss", { exact: true });
    if (dismiss.length) {
      tap(dismiss[0].bounds.cx, dismiss[0].bounds.cy);
      await sleep(400);
      continue;
    }
  }
  const badge = d.nodes.find((n) => n.text === "4" || n.text === "3" || n.text === "2" || n.text === "1");
  if (badge && badge.bounds.y1 > 1800) {
    tap(badge.bounds.cx, badge.bounds.cy);
    await sleep(500);
    continue;
  }
  console.log("CLEAR", b.slice(0, 180));
  const btn = d.nodes.find((n) => n.resourceId === "bag-manual");
  if (!btn) {
    console.log("NO_BAG_BUTTON");
    process.exit(2);
  }
  tap(btn.bounds.cx, btn.bounds.cy);
  await sleep(800);
  break;
}

const sheet = dumpUi("sheet");
console.log("SHEET", blob(sheet.nodes).slice(0, 220));
const edits = findEditTexts(sheet.nodes);
if (!edits.length) process.exit(3);
tap(edits[0].bounds.cx, edits[0].bounds.cy);
clearFocusedField(30);
typeText("SG-100042-A");
hideKeyboard();
await tapTestId("manual-confirm", { timeoutMs: 8000 });
await sleep(2000);
const done = dumpUi("done");
console.log("DONE", blob(done.nodes).slice(0, 240));
