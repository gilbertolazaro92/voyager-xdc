#!/usr/bin/env node
/**
 * Comprueba la sintaxis de todos los modulos del juego sin navegador.
 * Uso: npm run check
 */
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const list = dir => fs.readdirSync(path.join(ROOT,dir),{withFileTypes:true}).flatMap(e => e.isDirectory() ? list(dir+"/"+e.name) : e.name.endsWith(".js") ? [dir+"/"+e.name] : []);
const FILES = list("src").sort();

let failed = 0;
for (const rel of FILES) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) {
    console.log("  FALTA " + rel);
    failed++;
    continue;
  }
  try {
    execFileSync(process.execPath, ["--input-type=module", "--check"], { input: fs.readFileSync(full), stdio: ["pipe", "pipe", "pipe"] });
    console.log("  OK    " + rel);
  } catch (e) {
    console.log("  ERROR " + rel + "\n" + (e.stderr || "").toString().split("\n").slice(0, 6).join("\n"));
    failed++;
  }
}
console.log(failed === 0 ? "\nsintaxis correcta" : "\n" + failed + " archivos con errores");
process.exit(failed === 0 ? 0 : 1);
