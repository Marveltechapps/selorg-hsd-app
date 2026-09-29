import { execFileSync } from "node:child_process";
import { dumpUi, visibleTexts, sleep } from "./adb-driver.mjs";
execFileSync("adb", ["-s", "emulator-5554", "shell", "input", "swipe", "791", "2200", "791", "2200", "400"], { stdio: "ignore" });
await sleep(1000);
const d = dumpUi("swiped");
console.log(visibleTexts(d.nodes).join(" | ").replace(/\s+/g, " ").slice(0, 300));
