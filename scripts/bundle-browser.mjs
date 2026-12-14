import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { spawnSync } from "node:child_process"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { stripTypeScriptTypes } from "node:module"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const outRoot = path.join(root, "public", "lib")

const files = [
  "src/defaults.ts",
  "src/money.ts",
  "src/stables.ts",
  "src/tradingDay.ts",
  "src/rank.ts",
  "src/strategyText.ts",
  "src/exchange/router.ts",
  "src/settings.ts",
  "src/paper.ts",
  "src/view.ts",
  "src/normalize.ts",
  "src/clientAccount.ts",
]

const emitWarning = process.emitWarning.bind(process)
process.emitWarning = (warning, ...args) => {
  const text = typeof warning === "string" ? warning : warning?.message ?? ""
  if (String(text).includes("stripTypeScriptTypes") || warning?.name === "ExperimentalWarning") return
  return emitWarning(warning, ...args)
}

function strip(source) {
  try {
    return stripTypeScriptTypes(source, { mode: "strip" })
  } catch {
    return stripTypeScriptTypes(source, { mode: "transform" })
  }
}

function rewriteImports(code) {
  return code.replaceAll(/from\s+(["'])(\.[^"']+?)\.ts\1/g, "from $1$2.js$1")
}

for (const rel of files) {
  const source = readFileSync(path.join(root, rel), "utf8")
  let code = rewriteImports(strip(source))
  if (code.includes("node:") || code.includes("node:fs")) {
    throw new Error(`${rel} pulled a Node built-in into the browser bundle`)
  }
  const destRel = rel.slice("src/".length).replace(/\.ts$/, ".js")
  const dest = path.join(outRoot, destRel)
  mkdirSync(path.dirname(dest), { recursive: true })
  const banner = `// Generated from ${rel} by scripts/bundle-browser.mjs. Do not edit.\n`
  writeFileSync(dest, banner + code)
  const check = spawnSync(process.execPath, ["--check", dest], { encoding: "utf8" })
  if (check.status !== 0) {
    throw new Error(`${destRel} failed to parse\n${check.stderr}`)
  }
}

const entry = pathToFileURL(path.join(outRoot, "clientAccount.js")).href
await import(entry)
console.log(`[day-dip] browser bundle in ${path.relative(root, outRoot)}`)
