// Launch on an already paired, authorized Wi-Fi transport. No USB forwarding.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir, networkInterfaces } from "node:os";
const binary =
  process.env.ADB ||
  [
    ".tools/platform-tools/adb",
    process.env.ANDROID_HOME + "/platform-tools/adb",
    homedir() + "/Library/Android/sdk/platform-tools/adb",
    "../wildline/.tools/platform-tools/adb",
  ].find(existsSync) ||
  "adb";
const adb = (...args) =>
  execFileSync(binary, args, { encoding: "utf8" }).trim();
const expected = process.env.QUEST_SERIAL;
const list = () =>
  adb("devices", "-l")
    .split("\n")
    .slice(1)
    .filter(
      (line) =>
        /\sdevice\s/.test(line) &&
        !line.includes("usb:") &&
        /:\d+\s|_adb-tls-connect/.test(line),
    );
function select() {
  for (const row of list()) {
    const id = row.split(/\s/)[0];
    const prop = (key) => adb("-s", id, "shell", "getprop", key);
    if (
      !/model:Quest/.test(row) ||
      !prop("ro.product.model").startsWith("Quest")
    )
      continue;
    if (expected && prop("ro.serialno") !== expected) continue;
    return id;
  }
}
let device = select();
if (!device && process.argv.includes("--wait")) {
  console.log("Waiting for the authorized wireless Quest to appear in ADB.");
  while (!device) {
    await new Promise((r) => setTimeout(r, 4000));
    device = select();
  }
}
if (!device) throw Error("No authorized Quest connected over Wi-Fi");
const address = networkInterfaces()[process.env.WIFI_INTERFACE || "en0"]?.find(
  (i) => i.family === "IPv4" && !i.internal,
)?.address;
if (!address) throw Error("Missing Wi-Fi address");
const url = "https://" + address + ":5174/?dogfight";
const page = execFileSync("curl", ["--max-time", "5", "-kfsS", url], {
  encoding: "utf8",
});
if (!page.includes("Skybreak · Flight Lab"))
  throw Error("Skybreak is not running on the Quest HTTPS port");
const result = adb(
  "-s",
  device,
  "shell",
  "am",
  "start",
  "-W",
  "-a",
  "android.intent.action.VIEW",
  "-d",
  url,
  "-p",
  "com.oculus.browser",
);
console.log(result);
if (!result.includes("Status: ok")) process.exitCode = 1;
