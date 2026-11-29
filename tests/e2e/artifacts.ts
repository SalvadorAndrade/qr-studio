import { mkdirSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

/**
 * Keep review screenshots in docs locally, but route container-run artifacts
 * to the mounted QA output directory so the source checkout stays untouched.
 */
export function qaScreenshotPath(documentedPath: string): string {
  const outputDirectory = process.env.QA_ARTIFACTS_DIR
  const path = outputDirectory
    ? join(outputDirectory, 'screenshots', basename(documentedPath))
    : documentedPath
  mkdirSync(dirname(path), { recursive: true })
  return path
}

export function expectedAppOrigin(): string {
  return new URL(process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4173').origin
}
