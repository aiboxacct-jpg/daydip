import { readFile, rename, writeFile, mkdir } from "node:fs/promises"
import path from "node:path"
import { freshState } from "./paper.ts"
import { normalizeState } from "./normalize.ts"
import type { AppState } from "./types.ts"

export { normalizeState } from "./normalize.ts"

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export async function loadState(file: string): Promise<AppState> {
  try {
    const raw = await readFile(file, "utf8")
    return normalizeState(JSON.parse(raw) as unknown)
  } catch (error) {
    const code = isRecord(error) ? error.code : undefined
    if (code === "ENOENT") return freshState(new Date())
    throw error
  }
}

export async function saveState(file: string, state: AppState): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true })
  const tmp = `${file}.tmp`
  await writeFile(tmp, JSON.stringify(state))
  await rename(tmp, file)
}
