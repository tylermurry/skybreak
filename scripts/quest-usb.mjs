import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { createServer } from "vite";

const binary =
  process.env.ADB ||
  [
    ".tools/platform-tools/adb",
    process.env.ANDROID_HOME &&
      process.env.ANDROID_HOME + "/platform-tools/adb",
    homedir() + "/Library/Android/sdk/platform-tools/adb",
    "../wildline/.tools/platform-tools/adb",
  ].find((path) => path && existsSync(path)) ||
  "adb";
const selector = process.env.ANDROID_SERIAL
  ? ["-s", process.env.ANDROID_SERIAL]
  : ["-d"];
const adb = (...args) =>
  execFileSync(binary, [...selector, ...args], { encoding: "utf8" }).trim();
const port = 5175;
const url =
  "http://127.0.0.1:" +
  port +
  (process.argv.includes("--street")
    ? "/?street"
    : process.argv.includes("--downtown")
      ? "/?downtown"
      : process.argv.includes("--diorama")
        ? "/?diorama"
        : process.argv.includes("--free")
          ? "/?free"
          : process.argv.includes("--block")
            ? "/?block"
            : process.argv.includes("--sunset")
              ? "/?sunset"
              : "/");
const socket = "tcp:" + port;
const mapped = () =>
  adb("reverse", "--list")
    .split("\n")
    .find((line) => line.split(/\s+/)[1] === socket);
let server;
try {
  if (process.argv.includes("--wait")) {
    console.log("Waiting once for the authorized Quest to reconnect over USB.");
    adb("wait-for-usb-device");
  }
  const model = adb("shell", "getprop", "ro.product.model");
  if (!model.startsWith("Quest"))
    throw new Error("Connected USB device is not a Quest");
  console.log("USB device:", model);
  const existing = mapped();
  if (existing && !existing.endsWith(" " + socket))
    throw new Error("Headset port 5175 is already forwarded elsewhere.");
  const page = await fetch(url)
    .then((r) => r.text())
    .catch(() => null);
  if (page === null) {
    server = await createServer({
      server: { host: "127.0.0.1", port, strictPort: true },
    });
    await server.listen();
  } else if (!page.includes("<title>Skybreak · Flight Lab</title>")) {
    throw new Error("Local port 5175 is in use by another app.");
  }
  if (!existing) adb("reverse", "--no-rebind", socket, socket);
  console.log(
    adb(
      "shell",
      "am",
      "start",
      "-a",
      "android.intent.action.VIEW",
      "-d",
      url,
      "-p",
      "com.oculus.browser",
    ),
  );
  console.log("Skybreak via USB", url, "· Select Enter VR in Quest Browser.");
} catch (error) {
  await server?.close();
  console.error(error.message);
  process.exitCode = 1;
}
