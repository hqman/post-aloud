import assert from "node:assert/strict";
import {existsSync, readFileSync} from "node:fs";
import {test} from "node:test";
import {fileURLToPath} from "node:url";
import {initialize, setVoice, getPhonemes} from "../ai/espeak/src/espeak.mjs";

const root = new URL("../", import.meta.url);

test("all extension entry points are packaged", () => {
  const manifest = JSON.parse(readFileSync(new URL("manifest.json", root), "utf8"));
  const files = [manifest.background.service_worker, ...Object.values(manifest.icons)];
  for (const script of manifest.content_scripts) files.push(...script.js, ...script.css);
  for (const path of files) assert.ok(existsSync(new URL(path, root)), path);
});

test("the packaged dictionary can pronounce US and UK English offline", async () => {
  await initialize(fileURLToPath(new URL("ai/espeak/dist", root)));
  for (const voice of ["en-us", "en-gb-x-rp"]) {
    await setVoice(voice);
    const result = getPhonemes("Listen to the next post.");
    assert.ok(result.some(part => part.phonemes.trim().length > 0), voice);
  }
});
