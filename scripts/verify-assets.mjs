import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { extname } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const revision = process.env.GITHUB_SHA ?? "local";
const types = {
  ".html": /^text\/html$/,
  ".css": /^text\/css$/,
  ".js": /^(text|application)\/javascript$/,
  ".jpg": /^image\/jpeg$/,
  ".png": /^image\/png$/,
  ".wasm": /^application\/wasm$/,
  ".mp3": /^audio\/(mpeg|mp3)$/,
  ".json": /^application\/json$/,
};
const manifest = "skybreak-build.json";
const target = process.argv[2];
if (!target) {
  const hashes = {};
  const files = await readdir("dist", { recursive: true, withFileTypes: true });
  for (const file of files) {
    if (!file.isFile() || file.name === manifest) continue;
    const path = file.parentPath + "/" + file.name;
    const data = await readFile(path);
    assert(
      data.length && types[extname(path)],
      "Unexpected or empty file " + path,
    );
    hashes[path.slice("dist/".length)] = digest(data);
  }
  const html = await readFile("dist/index.html", "utf8");
  for (const extension of ["js", "css"]) {
    const path = html.match(
      new RegExp('(?:src|href)="/skybreak/(assets/[^"]+\\.' + extension + ')"'),
    )?.[1];
    assert(
      path && hashes[path],
      "Missing /skybreak/ entry asset for " + extension,
    );
  }
  for (const file of await readdir("public", {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!file.isFile()) continue;
    const path = file.parentPath + "/" + file.name;
    assert.equal(
      hashes[path.slice("public/".length)],
      digest(await readFile(path)),
      path,
    );
  }
  await writeFile("dist/" + manifest, JSON.stringify({ revision, hashes }));
  console.log("Checked", Object.keys(hashes).length, "build files");
} else {
  const base = new URL(target);
  assert.equal(base.pathname, "/skybreak/");
  async function verify(file, expected) {
    const url = new URL(file === "index.html" ? "" : file, base);
    assert(url.href.startsWith(base.href));
    for (let attempt = 0; ; attempt++) {
      try {
        url.searchParams.set("verify", revision + "-" + attempt);
        const response = await fetch(url, {
          signal: AbortSignal.timeout(30000),
        });
        assert.equal(response.status, 200, url.href);
        assert.match(
          response.headers.get("content-type")?.split(";")[0] ?? "",
          types[extname(file)],
          file,
        );
        const bytes = Buffer.from(await response.arrayBuffer());
        if (file === manifest) {
          const build = JSON.parse(bytes);
          assert.equal(build.revision, revision);
          return build.hashes;
        }
        assert.equal(digest(bytes), expected, file);
        return;
      } catch (error) {
        if (attempt >= 5) throw error;
        await delay(3000);
      }
    }
  }
  const hashes = await verify(manifest);
  assert(hashes["index.html"]);
  const files = Object.keys(hashes);
  for (let i = 0; i < files.length; i += 5)
    await Promise.all(
      files.slice(i, i + 5).map((file) => verify(file, hashes[file])),
    );
  console.log("Verified", files.length, "deployed files at", base.href);
}
