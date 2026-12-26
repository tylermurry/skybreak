import { quay } from "../src/quay.ts";
import { atlasSize } from "../src/bake.ts";
import { writeFileSync, readFileSync, mkdtempSync, rmSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
const data = { patches: [], triangles: [] };
quay({ value: 0 }, data);
const { patches, triangles } = data;
console.log(
  patches.length,
  "patches",
  triangles.length / 9,
  "triangles",
  patches.at(-1).slice(0, 4),
);
const dir = mkdtempSync(join(tmpdir(), "seran-"));
try {
  writeFileSync(
    dir + "/in",
    new Float32Array([
      atlasSize,
      triangles.length / 9,
      patches.length,
      ...triangles,
      ...patches.flat(),
    ]),
  );
  execFileSync("c++", [
    "-O3",
    "-std=c++17",
    "scripts/visibility.cpp",
    "-o",
    dir + "/bake",
  ]);
  execFileSync(dir + "/bake", [], { cwd: dir, stdio: "inherit" });
  const pixels = readFileSync(dir + "/out");
  const uint = (n) => {
    const b = Buffer.alloc(4);
    b.writeUInt32BE(n);
    return b;
  };
  function chunk(name, buf) {
    const bytes = Buffer.concat([Buffer.from(name), buf]);
    return Buffer.concat([uint(buf.length), bytes, uint(crc32(bytes))]);
  }
  writeFileSync(
    "public/block/visibility.png",
    Buffer.concat([
      Buffer.from("89504e470d0a1a0a", "hex"),
      chunk(
        "IHDR",
        Buffer.concat([
          uint(atlasSize),
          uint(atlasSize),
          Buffer.from([8, 2, 0, 0, 0]),
        ]),
      ),
      chunk("IDAT", deflateSync(pixels)),
      chunk("IEND", Buffer.alloc(0)),
    ]),
  );
} finally {
  rmSync(dir, { recursive: true });
}
