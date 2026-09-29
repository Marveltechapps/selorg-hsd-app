import { dismissPermissionDialogs, dumpUi, sleep, tap, tapText, visibleTexts } from "./adb-driver.mjs";

function blob(nodes) {
  return visibleTexts(nodes).join(" | ");
}

for (let i = 0; i < 3; i++) {
  try {
    const d = dumpUi("mode");
    if (/Console Warning|Dismiss/i.test(blob(d.nodes))) {
      await dismissPermissionDialogs(d.nodes);
      await sleep(400);
    }
  } catch (err) {
    console.log("dump fail", err.message.slice(0, 120));
    await sleep(800);
  }
}

tap(985, 2043);
await sleep(800);
try {
  const d = dumpUi("panel");
  console.log(blob(d.nodes).slice(0, 300));
  if (/Tap to scan/i.test(blob(d.nodes))) {
    await tapText("Tap to scan", { exact: false, timeoutMs: 8000 });
    await sleep(400);
    console.log("SET_TAP");
  }
} catch (err) {
  console.log("panel fail", err.message.slice(0, 160));
}
try {
  const d = dumpUi("after");
  const b = blob(d.nodes);
  console.log("AFTER", b.slice(0, 220));
  if (/SIMULATOR/i.test(b)) {
    tap(280, 400);
    await sleep(400);
  }
} catch (err) {
  console.log("after fail", err.message.slice(0, 120));
}
