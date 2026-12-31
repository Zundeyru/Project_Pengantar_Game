const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { buildWeb } = require("../tools/build-web");

const root = path.join(__dirname, "..");

test("build web: index di akar, semua path relatif dan ada filenya, tanpa file server", async (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "web-"));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5 }));
  const outDir = path.join(folder, "dist");
  const { sizes, zipSize, zipFile } = await buildWeb({
    outDir, zipFile: path.join(folder, "web.zip"), serverUrl: "https://game.test/", encodeMusic: false
  });
  assert.equal(fs.statSync(zipFile).size, zipSize);
  assert.ok(zipSize < 35e6);
  const names = [...sizes.keys()];
  assert.ok(names.includes("index.html") && names.includes("socket.io/socket.io.js"));
  assert.deepEqual(names.filter((name) => /\.(mp3|webm|png|map|db)$|pratinjau-map|karakter-pemain|manifest/.test(name)), []);
  assert.match(fs.readFileSync(path.join(outDir, "js/build-info.js"), "utf8"),
    /"serverUrl":"https:\/\/game\.test".*"testMode":false,"allowBots":false/);

  for (const name of names.filter((entry) => /\.(html|css|js)$/.test(entry))) {
    const text = fs.readFileSync(path.join(outDir, name), "utf8");
    assert.doesNotMatch(text, /["'`(]\/(assets|css|js|socket\.io)\//, name);
    const links = name.endsWith(".html") ? text.matchAll(/(?:src|href)="([^"]+)"/g)
      : name.endsWith(".css") ? text.matchAll(/url\("(?!data:)([^"]+)"\)/g) : [];
    for (const [, link] of links) {
      assert.ok(fs.existsSync(path.join(outDir, path.dirname(name), link)), `${name}: ${link}`);
    }
  }
});

test("SERVER_URL dan ALLOWED_ORIGINS yang salah ditolak", async () => {
  for (const serverUrl of ["game.test", "ws://game.test", "https://game.test/sub", "*"]) {
    await assert.rejects(buildWeb({ serverUrl }), /SERVER_URL/);
  }
  for (const ALLOWED_ORIGINS of ["*", "null", "https://*.game.test", "https://a.test,b.test", "https://a.test/sub"]) {
    assert.throws(() => execFileSync(process.execPath, ["server/index.js"], {
      cwd: root, env: { ...process.env, NODE_ENV: "", ALLOWED_ORIGINS, DB_PATH: ":memory:", PORT: "0" }, stdio: "pipe", timeout: 5000
    }), /ALLOWED_ORIGINS berisi/);
  }
});
