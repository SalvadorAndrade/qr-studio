import { buildTextPayload } from './text'
import { buildUrlPayload } from './url'
import type { PayloadBuildResult } from './types'

export type PayloadValidation =
  | { valid: true; payload: string }
  | { valid: false; message: string }

function toLegacyResult(result: PayloadBuildResult): PayloadValidation {
  return result.valid ? result : { valid: false, message: Object.values(result.errors)[0] ?? 'Check the entered content.' }
}

/** Compatibility helpers keep the original URL/text validation contract available to callers. */
export function validateUrlPayload(value: string): PayloadValidation {
  return toLegacyResult(buildUrlPayload({ url: value }))
}

export function validateTextPayload(value: string): PayloadValidation {
  return toLegacyResult(buildTextPayload({ text: value }))
}
