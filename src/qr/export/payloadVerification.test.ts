import { describe, expect, it } from 'vitest'
import { payloadMatchesExactly } from './payloadVerification'

describe('payload verification contract', () => {
  const payload = 'QR Studio — café, 東京, 🌱'
  const bytes = Array.from(new TextEncoder().encode(payload))

  it('accepts matching bytes and text', () => {
    expect(payloadMatchesExactly({ binaryData: bytes, data: payload }, payload)).toBe(true)
  })

  it('rejects bytes that differ even when decoded text matches', () => {
    expect(payloadMatchesExactly({ binaryData: [...bytes.slice(0, -1), bytes.at(-1)! ^ 1], data: payload }, payload)).toBe(false)
  })

  it('rejects text that differs even when decoded bytes match', () => {
    expect(payloadMatchesExactly({ binaryData: bytes, data: `${payload}!` }, payload)).toBe(false)
  })

  it('rejects null decoder results', () => {
    expect(payloadMatchesExactly(null, payload)).toBe(false)
  })

  it('allows exact bytes when the decoder does not expose text', () => {
    expect(payloadMatchesExactly({ binaryData: bytes }, payload)).toBe(true)
  })

  it('propagates malformed decoder results so the worker can fail closed', () => {
    const decoded = Object.defineProperty({ binaryData: [] as number[] }, 'binaryData', { get: () => { throw new Error('invalid decoder result') } })
    expect(() => payloadMatchesExactly(decoded, payload)).toThrow('invalid decoder result')
  })
})
