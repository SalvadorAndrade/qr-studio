import { failure, hasForbiddenControl, hasMalformedUnicode, success, utf8Length } from './shared'
import type { PayloadBuildResult, WifiFields } from './types'

function escapeWifiValue(value: string): string {
  return value.replace(/[\\;,:\x22]/gu, '\\$&')
}

export function buildWifiPayload(fields: WifiFields): PayloadBuildResult {
  const errors: Record<string, string> = {}
  if (hasMalformedUnicode(fields.ssid)) errors.ssid = 'Use valid Unicode characters in the network name.'
  else if (!fields.ssid.trim()) errors.ssid = 'Enter a network name (SSID).'
  else if (utf8Length(fields.ssid) > 32) errors.ssid = 'Keep the network name within 32 UTF-8 bytes.'
  else if (hasForbiddenControl(fields.ssid)) errors.ssid = 'Remove control characters from the network name.'

  if (fields.security === 'WPA' && !fields.password) errors.password = 'Enter the Wi-Fi password for a protected network.'
  if (fields.security === 'WPA' && hasMalformedUnicode(fields.password)) errors.password = 'Use valid Unicode characters in the password.'
  if (fields.security === 'WPA' && hasForbiddenControl(fields.password)) errors.password = 'Remove line breaks and control characters from the password.'
  if (Object.keys(errors).length) return failure(errors)

  const parts = [`T:${fields.security}`, `S:${escapeWifiValue(fields.ssid)}`]
  if (fields.security === 'WPA') parts.push(`P:${escapeWifiValue(fields.password)}`)
  if (fields.hidden) parts.push('H:true')
  return success(`WIFI:${parts.join(';')};;`)
}
