import { describe, expect, it } from 'vitest'
import { validateTextPayload, validateUrlPayload } from './validate'

describe('URL payload validation', () => {
  it.each([
    'https://example.test/catalog?item=tea&campaign=spring',
    'http://127.0.0.1:8080/path#section',
  ])('accepts explicit web URL and preserves it exactly: %s', (value) => {
    expect(validateUrlPayload(value)).toEqual({ valid: true, payload: value })
  })

  it.each([
    '',
    'example.test',
    'ftp://example.test',
    'https:example.test',
    'http:example.test/path',
    'https:///example.test',
    'https://?query=1',
    'https://user:pass@example.test',
    'https://example.test/path with space',
    'https://example.test\\path',
    'https://example.test\n',
  ])('rejects invalid URL: %j', (value) => {
    expect(validateUrlPayload(value).valid).toBe(false)
  })

  it('accepts an explicit authority while preserving scheme case and input bytes', () => {
    const value = 'HTTPS://example.test/path?x=1'
    expect(validateUrlPayload(value)).toEqual({ valid: true, payload: value })
  })
})

describe('plain text payload validation', () => {
  it('preserves accents, non-Latin characters, emoji, and line breaks byte-for-byte', () => {
    const value = 'Señal café — 東京 🌱\nSecond line'
    expect(validateTextPayload(value)).toEqual({ valid: true, payload: value })
  })

  it('rejects empty and whitespace-only values', () => {
    expect(validateTextPayload('').valid).toBe(false)
    expect(validateTextPayload(' \n\t ').valid).toBe(false)
  })
})
