import test from "node:test";
import { objects } from "../src/catalog.js";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

test("the static entry point and CSS only reference existing local assets", async () => {
  const html = await readFile(resolve(root, "index.html"), "utf8");
  const css = await readFile(resolve(root, "style.css"), "utf8");
  const { imports } = JSON.parse(html.match(/<script type="importmap">([\s\S]+?)<\/script>/)[1]);
  const paths = [
    ...html.matchAll(/(?:src|href)="(\.\/[^"#]+)"/g),
    ...css.matchAll(/url\(['"](\.\/[^'"]+)['"]\)/g),
  ].map((match) => match[1]);
  assert.ok(paths.length > 5);
  for (const path of [...paths, ...Object.values(imports)]) {
    await access(resolve(root, path.split("?")[0]));
  }
  assert.doesNotMatch(html, /(?:src|href)="https?:\/\//);
  await access(resolve(root, ".nojekyll"));
});

test("browser module imports resolve without a bundler or CDN", async () => {
  const pending = ["app.js"],
    seen = new Set();
  while (pending.length) {
    const path = resolve(root, pending.pop());
    if (seen.has(path)) continue;
    seen.add(path);
    const code = (await readFile(path, "utf8")).replace(/\/\*[\s\S]*?\*\//g, "");
    const imports = code.matchAll(
      /(?:^\s*(?:import|export)\s+(?:[^;'"]*?\sfrom\s*)?|\bimport\s*\(\s*)['"]([^'"]+)['"]/gm,
    );
    for (const [, specifier] of imports) {
      if (specifier === "three") pending.push("vendor/three.module.js");
      else {
        assert.ok(specifier.startsWith("."), `Unmapped dependency: ${specifier}`);
        pending.push(resolve(dirname(path), specifier));
      }
    }
  }
  assert.ok(seen.has(resolve(root, "vendor/three.core.js")));
  assert.ok(seen.has(resolve(root, "src/models.js")));
});

test("map markers and the self-contained ship are available offline", async () => {
  for (const { id } of objects) await access(resolve(root, "assets", id + ".webp"));
  for (const name of ["deep.webp", "milky-way.webp", "strizh.png"])
    await access(resolve(root, "assets", name));

  const bytes = await readFile(resolve(root, "assets/strizh.glb"));
  assert.equal(bytes.toString("ascii", 0, 4), "glTF");
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const gltf = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
  assert.ok(gltf.meshes.length && gltf.images.length);
  assert.ok(gltf.images.every((image) => Number.isInteger(image.bufferView)));
  assert.ok(gltf.buffers.every((buffer) => !buffer.uri));
});
