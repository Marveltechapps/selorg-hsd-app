/**
 * Continue the live operator chain on the already bag-linked order.
 * Manual entry + keyboard submit. Does not change app source.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  dumpUi,
  visibleTexts,
  sleep,
  tap,
  typeText,
  clearFocusedField,
  findEditTexts,
  screenshot,
  pressBack,
} from "./adb-driver.mjs";
import { fetchOrderTruth } from "./fetch-otp.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, "../../test-results/hsd-e2e-finish.json");
const ORDER = "ORD-20260921-00042";
const RACK = "Rack-C4-Slot21 (HSD Operator)";
const steps = [];

function blob(nodes) {
  return visibleTexts(nodes).join(" | ").replace(/\s+/g, " ");
}
function adb(args) {
  execFileSync("adb", ["-s", "emulator-5554", ...args], { stdio: "ignore" });
}
function save() {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ orderId: ORDER, steps }, null, 2));
}
function record(id, status, detail) {
  const row = { id, status, detail: String(detail).slice(0, 500) };
  steps.push(row);
  console.log(status, id, row.detail.slice(0, 180));
  save();
}
function byId(nodes, id) {
  return nodes.find((n) => n.resourceId === id || (n.resourceId || "").endsWith(`/${id}`));
}
function byText(nodes, re) {
  return nodes.find((n) => re.test(n.text || "") || re.test(n.desc || ""));
}
function tapNode(n) {
  const y = n.bounds.y2 > 2000 ? n.bounds.y1 + 22 : n.bounds.cy;
  tap(n.bounds.cx, y);
}

async function shown(label) {
  for (let i = 0; i < 10; i++) {
    let d;
    try {
      d = dumpUi(label || "ui");
    } catch (e) {
      console.log("DUMP_FAIL", String(e.message || e).slice(0, 140));
      await sleep(600);
      continue;
    }
    const text = blob(d.nodes);
    if (/Console Warning|Log \d+ of \d+/i.test(text)) {
      const dismiss = byText(d.nodes, /^Dismiss$/);
      if (dismiss) {
        tap(dismiss.bounds.cx, dismiss.bounds.cy);
        await sleep(350);
        continue;
      }
    }
    return { d, text };
  }
  throw new Error(`could not read UI (${label})`);
}

async function tapMatch(re, id, label) {
  const { d, text } = await shown(label);
  const n = (id && byId(d.nodes, id)) || byText(d.nodes, re);
  if (!n) {
    screenshot(label);
    return { ok: false, text };
  }
  tapNode(n);
  await sleep(700);
  return { ok: true, text };
}

async function openManual(kindRe) {
  let view = await shown("before-manual");
  if (kindRe.test(view.text)) return view;
  const menu = byId(view.d.nodes, "pick-menu");
  if (menu) {
    tapNode(menu);
    await sleep(700);
    view = await shown("menu");
  }
  const manual =
    byText(view.d.nodes, /MANUAL ENTRY|MANUAL/i) || byId(view.d.nodes, "rack-manual");
  if (!manual) {
    screenshot("manual-missing");
    return view;
  }
  tapNode(manual);
  await sleep(800);
  return shown("manual-sheet");
}

async function submitCode(code) {
  const view = await shown("sheet");
  if (!/Enter (item barcode|bag code|rack code)/i.test(view.text)) {
    return view.text;
  }
  const edits = findEditTexts(view.d.nodes);
  if (!edits.length) return view.text;
  tap(edits[0].bounds.cx, edits[0].bounds.cy);
  await sleep(250);
  clearFocusedField(48);
  if (code) typeText(code);
  await sleep(250);
  adb(["shell", "input", "keyevent", "66"]);
  await sleep(code ? 2200 : 900);
  const done = await shown("after-code");
  return done.text;
}

async function main() {
  let view = await shown("start");
  screenshot("finish-start");
  record("UI-START", /BAG LINKED|START PICKING/i.test(view.text) ? "PASS" : "FAIL", view.text.slice(0, 240));

  const started = await tapMatch(/START PICKING/i, "overview-start", "start-picking");
  await sleep(1500);
  view = await shown("pick");
  const onPick = /SCAN ITEM|NOT FOUND|Papaya|Robusta/i.test(view.text);
  record("PICK-START", onPick ? "PASS" : "FAIL", view.text.slice(0, 240));
  if (!onPick) return;

  pressBack();
  await sleep(900);
  view = await shown("after-back");
  const backOk = /START PICKING|BAG LINKED/i.test(view.text);
  record("MOBILE-BACK", backOk ? "PASS" : "FAIL", view.text.slice(0, 200));
  if (backOk) {
    await tapMatch(/START PICKING/i, "overview-start", "start-again");
    await sleep(1500);
    view = await shown("pick2");
  }

  view = await openManual(/Report pick issue/);
  if (!/Pick actions|REPORT PICK ISSUE/i.test(view.text)) {
    const menu = byId(view.d.nodes, "pick-menu");
    if (menu) {
      tapNode(menu);
      await sleep(600);
      view = await shown("menu2");
    }
  }
  const report = byText(view.d.nodes, /REPORT PICK ISSUE/i);
  if (report) {
    tapNode(report);
    await sleep(800);
    view = await shown("issue");
    const submit = byText(view.d.nodes, /SUBMIT ISSUE/i) || byId(view.d.nodes, "issue-submit");
    if (submit) {
      tapNode(submit);
      await sleep(600);
      view = await shown("issue-after");
      const binBlocked = /Bin is required/i.test(view.text);
      record(
        "SHORT-UI",
        binBlocked ? "PASS" : "FAIL",
        binBlocked
          ? "Empty bin blocked issue submit client-side: Bin is required."
          : view.text.slice(0, 240),
      );
    } else {
      record("SHORT-UI", "FAIL", "Issue sheet did not show SUBMIT ISSUE. " + view.text.slice(0, 180));
    }
    const cancel = byText((await shown("issue-cancel")).d.nodes, /^CANCEL$/);
    if (cancel) {
      tapNode(cancel);
      await sleep(500);
    }
  } else {
    record("SHORT-UI", "BLOCKED", "Report issue not reachable. " + view.text.slice(0, 180));
  }

  view = await openManual(/Enter item barcode/);
  if (!/Enter item barcode/i.test(view.text)) {
    record("SCAN-EMPTY", "FAIL", "Manual sheet did not open. " + view.text.slice(0, 200));
    record("SCAN-UNKNOWN", "BLOCKED", "Manual sheet missing");
    record("SCAN-ITEMS", "BLOCKED", "Manual sheet missing");
    return;
  }
  let after = await submitCode("");
  record(
    "SCAN-EMPTY",
    /Code is required|Enter a valid code/i.test(after) ? "PASS" : "FAIL",
    after.slice(0, 220),
  );
  const cancelManual = byText((await shown("cancel-manual")).d.nodes, /^CANCEL$/);
  if (cancelManual) {
    tapNode(cancelManual);
    await sleep(500);
  }

  view = await openManual(/Enter item barcode/);
  after = await submitCode("NOT-A-SKU");
  const unknownOk = /reject|unknown|not found|invalid|does not match|Wrong/i.test(after);
  record("SCAN-UNKNOWN", unknownOk ? "PASS" : "FAIL", after.slice(0, 240));
  if (/Enter item barcode/i.test(after)) {
    const c = byText((await shown("close-unknown")).d.nodes, /^CANCEL$/);
    if (c) {
      tapNode(c);
      await sleep(400);
    }
  } else if (/RETRY/i.test(after)) {
    pressBack();
    await sleep(400);
  }

  let truth = await fetchOrderTruth(ORDER);
  record(
    "SCAN-UNKNOWN-DB",
    truth.items.every((i) => (i.scannedQuantity || 0) === 0) ? "PASS" : "FAIL",
    JSON.stringify(truth.items),
  );

  const scans = [
    ["S10", "SCAN-S10"],
    ["S10", "SCAN-S10-DUP"],
    ["S258", "SCAN-S258-1"],
    ["S258", "SCAN-S258-2"],
  ];
  for (const [code, id] of scans) {
    view = await shown("before-" + code);
    if (/ALL ITEMS PICKED/i.test(view.text)) {
      record(id, "SKIPPED", "Already on completion");
      continue;
    }
    view = await openManual(/Enter item barcode/);
    if (!/Enter item barcode/i.test(view.text)) {
      record(id, "FAIL", "No manual sheet. " + view.text.slice(0, 180));
      break;
    }
    after = await submitCode(code);
    const scanOk = /Scan confirmed|duplicate|already|ALL ITEMS PICKED|of \d/i.test(after);
    record(id, scanOk ? "PASS" : "FAIL", after.slice(0, 220));
    await sleep(1200);
  }

  truth = await fetchOrderTruth(ORDER);
  const papaya = truth.items.find((i) => i.itemCode === "S10");
  const banana = truth.items.find((i) => i.itemCode === "S258");
  const qtyOk = papaya?.scannedQuantity === 1 && banana?.scannedQuantity === 2;
  record(
    "QTY-DB",
    qtyOk ? "PASS" : "FAIL",
    `S10 ${papaya?.scannedQuantity}/${papaya?.quantity} ${papaya?.status}; S258 ${banana?.scannedQuantity}/${banana?.quantity} ${banana?.status}; order ${truth.hhd?.status}`,
  );

  view = await shown("completion");
  const onDone = /ALL ITEMS PICKED|CONFIRM/i.test(view.text);
  record("PICK-COMPLETE-UI", onDone ? "PASS" : "FAIL", view.text.slice(0, 220));
  if (!qtyOk || !onDone) return;

  const confirmed = await tapMatch(/CONFIRM/i, "completion-confirm", "confirm-pick");
  await sleep(1800);
  view = await shown("photo");
  const onPhoto = /Photo verification|Capture photo|CAPTURE/i.test(view.text);
  truth = await fetchOrderTruth(ORDER);
  record(
    "PICK-CONFIRM",
    onPhoto ? "PASS" : "FAIL",
    `ui=${view.text.slice(0, 160)} hhd=${truth.hhd?.status} tap=${confirmed.ok}`,
  );
  if (!onPhoto) return;

  const shutter = await tapMatch(/Capture photo/i, "photo-capture", "shutter");
  await sleep(2000);
  view = await shown("photo-after");
  const captured = /VERIFY & CONTINUE|RETAKE|UPLOADING/i.test(view.text);
  record(
    "PHOTO-CAPTURE",
    captured ? "PASS" : "FAIL",
    (shutter.ok ? "" : "shutter not found. ") + view.text.slice(0, 220),
  );
  if (!captured) {
    screenshot("photo-fail");
    record("RACK-SCAN", "BLOCKED", "Photo was not captured, so rack placement was not attempted.");
    return;
  }

  await tapMatch(/VERIFY|CONTINUE/i, "photo-continue", "photo-continue");
  await sleep(2500);
  view = await shown("rack");
  const onRack = /rack|SCAN RACK/i.test(view.text);
  record("PHOTO-VERIFY", onRack ? "PASS" : "FAIL", view.text.slice(0, 220));
  if (!onRack) {
    record("RACK-SCAN", "BLOCKED", "Did not reach rack scan.");
    return;
  }

  view = await openManual(/Enter rack code/);
  after = await submitCode("NOT-A-RACK");
  truth = await fetchOrderTruth(ORDER);
  const invalidKept =
    !truth.hhd?.rackLocation && truth.hhd?.status !== "completed" && truth.hhd?.status !== "handed_off";
  record(
    "RACK-INVALID",
    invalidKept ? "PASS" : "FAIL",
    `ui=${after.slice(0, 160)} rack=${truth.hhd?.rackLocation} status=${truth.hhd?.status}`,
  );
  if (/Enter rack code/i.test(after)) {
    const c = byText((await shown("close-rack")).d.nodes, /^CANCEL$/);
    if (c) {
      tapNode(c);
      await sleep(400);
    }
  }

  view = await openManual(/Enter rack code/);
  after = await submitCode(RACK);
  await sleep(1500);
  view = await shown("complete");
  truth = await fetchOrderTruth(ORDER);
  const placed =
    truth.hhd?.rackLocation &&
    /C4/i.test(String(truth.hhd.rackLocation)) &&
    truth.hhd?.bagId === "SG-100042-A" &&
    (truth.hhd?.status === "completed" || truth.hhd?.status === "handed_off" || truth.hhd?.status === "rack_assigned");
  record(
    "RACK-PLACE",
    placed ? "PASS" : "FAIL",
    `ui=${view.text.slice(0, 180)} hhd=${JSON.stringify(truth.hhd)} customer=${JSON.stringify(truth.customer)}`,
  );
  screenshot("rack-result");
}

main()
  .catch((err) => {
    record("HARNESS", "FAIL", err?.stack || err?.message || String(err));
  })
  .finally(() => {
    console.log("WROTE", OUT);
  });
