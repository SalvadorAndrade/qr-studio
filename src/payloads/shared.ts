import type { FieldErrors, PayloadBuildResult } from './types'

export function success(payload: string): PayloadBuildResult {
  return { valid: true, payload }
}

export function failure(errors: FieldErrors): PayloadBuildResult {
  return { valid: false, errors }
}

export function normalizeCrLf(value: string): string {
  return value.replace(/\r\n|\r|\n/gu, '\r\n')
}

export function hasForbiddenControl(value: string, allowLineBreaks = false): boolean {
  // eslint-disable-next-line no-control-regex
  const pattern = allowLineBreaks ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u : /[\u0000-\u001f\u007f]/u
  return pattern.test(value)
}

export function utf8Length(value: string): number {
  return new TextEncoder().encode(value).length
}

export function isValidEmailAddress(value: string): boolean {
  if (!value || value.length > 254 || /[\r\n\s]/u.test(value)) return false
  const at = value.lastIndexOf('@')
  if (at < 1 || at !== value.indexOf('@') || at > 64) return false

  const local = value.slice(0, at)
  const domain = value.slice(at + 1)
  const atom = "A-Za-z0-9!#$%&'*+/=?^_`{|}~-"
  const localPattern = new RegExp(`^[${atom}]+(?:\\.[${atom}]+)*$`, 'u')
  if (!localPattern.test(local) || !domain || domain.length > 253) return false

  const labels = domain.split('.')
  if (labels.length < 2 || labels.some((label) => label.length < 1 || label.length > 63)) return false
  return labels.every((label) => /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/u.test(label))
}

export function encodeUriComponent(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/gu, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)
}
