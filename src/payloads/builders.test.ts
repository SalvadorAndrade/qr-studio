import { describe, expect, it } from 'vitest'
import { buildEmailPayload } from './email'
import { buildPhonePayload } from './phone'
import { buildPayload, payloadDefinitions } from './registry'
import { buildTextPayload } from './text'
import { buildUrlPayload } from './url'
import { buildVCardPayload } from './vcard'
import { buildWifiPayload } from './wifi'
import { createInitialPayloadFields } from './types'

describe('typed payload registry', () => {
  it('registers all six MVP content types', () => {
    expect(payloadDefinitions.map(({ kind }) => kind)).toEqual(['url', 'text', 'email', 'phone', 'wifi', 'vcard'])
  })

  it('routes fields to independent builders without normalizing URL or text bytes', () => {
    const fields = createInitialPayloadFields()
    fields.url.url = 'HTTPS://example.test/menu?a=1&b=2'
    fields.text.text = 'Crème brûlée · 東京 · 🌱\nSecond line'
    expect(buildPayload('url', fields)).toEqual({ valid: true, payload: fields.url.url })
    expect(buildPayload('text', fields)).toEqual({ valid: true, payload: fields.text.text })
  })

  it('rejects oversized paste and UTF-8 payloads before QR encoding without truncating fields', () => {
    const fields = createInitialPayloadFields()
    fields.text.text = 'x'.repeat(10_000)
    expect(buildPayload('text', fields)).toMatchObject({ valid: false, errors: { text: expect.stringContaining('largest QR payload limit') } })
    expect(fields.text.text).toHaveLength(10_000)

    fields.text.text = '界'.repeat(2_364)
    expect(new TextEncoder().encode(fields.text.text)).toHaveLength(7_092)
    expect(buildPayload('text', fields)).toMatchObject({ valid: false, errors: { text: expect.stringContaining('largest QR payload limit') } })
    expect(fields.text.text).toHaveLength(2_364)
  })

  it('bounds expanded serializers while preserving the largest measured numeric input', () => {
    const fields = createInitialPayloadFields()
    fields.text.text = '1'.repeat(7_089)
    expect(buildPayload('text', fields)).toEqual({ valid: true, payload: fields.text.text })

    fields.email.recipient = 'person@example.test'
    fields.email.subject = '%'.repeat(2_400)
    expect(buildPayload('email', fields)).toMatchObject({ valid: false, errors: { subject: expect.stringContaining('largest QR payload limit') } })
  })
})

describe('email payload (RFC 6068)', () => {
  it('percent-encodes UTF-8, reserved characters, plus, and normalized body line breaks', () => {
    expect(buildEmailPayload({
      recipient: 'studio+lab@example.test',
      subject: 'Café & tea? =',
      body: 'Hello, 東京\nLine 2 + &',
    })).toEqual({
      valid: true,
      payload: 'mailto:studio%2Blab@example.test?subject=Caf%C3%A9%20%26%20tea%3F%20%3D&body=Hello%2C%20%E6%9D%B1%E4%BA%AC%0D%0ALine%202%20%2B%20%26',
    })
  })

  it('omits empty optional headers and rejects invalid recipients, multiple recipients, and header injection', () => {
    expect(buildEmailPayload({ recipient: 'person@example.test', subject: '', body: '' })).toEqual({ valid: true, payload: 'mailto:person@example.test' })
    expect(buildEmailPayload({ recipient: 'bad address@example.test', subject: '', body: '' }).valid).toBe(false)
    expect(buildEmailPayload({ recipient: 'a@example.test,b@example.test', subject: '', body: '' }).valid).toBe(false)
    expect(buildEmailPayload({ recipient: 'a@example.test\r\n?bcc=bad@example.test', subject: '', body: '' }).valid).toBe(false)
    expect(buildEmailPayload({ recipient: 'a@example.test', subject: 'Hi\r\nBcc: bad@example.test', body: '' })).toMatchObject({ valid: false, errors: { subject: expect.any(String) } })
    expect(buildEmailPayload({ recipient: 'a@example.test', subject: 'Hi\u0000', body: '' })).toMatchObject({ valid: false, errors: { subject: expect.any(String) } })
    expect(buildEmailPayload({ recipient: 'a@example.test', subject: '', body: 'Hi\u0000' })).toMatchObject({ valid: false, errors: { body: expect.any(String) } })
  })

  it('rejects unpaired UTF-16 surrogates by field and preserves valid emoji', () => {
    const highSurrogate = '\uD800'
    const lowSurrogate = '\uDC00'
    expect(buildEmailPayload({ recipient: 'a@example.test', subject: `bad${highSurrogate}`, body: '' })).toMatchObject({ valid: false, errors: { subject: expect.any(String) } })
    expect(buildEmailPayload({ recipient: 'a@example.test', subject: '', body: `bad${lowSurrogate}` })).toMatchObject({ valid: false, errors: { body: expect.any(String) } })
    expect(buildEmailPayload({ recipient: 'a@example.test', subject: '🌱', body: '' })).toEqual({ valid: true, payload: 'mailto:a@example.test?subject=%F0%9F%8C%B1' })
  })
})

describe('phone payload (canonical international form)', () => {
  it('produces a tel URI without changing the entered canonical number', () => {
    expect(buildPhonePayload({ phone: '+14155550123' })).toEqual({ valid: true, payload: 'tel:+14155550123' })
  })

  it.each(['', '+1', '+012345678', '4155550123', '+1 415 555 0123', '+14155550123;ext=9', '+1234567890123456'])('rejects phone number outside the approved canonical form: %j', (phone) => {
    expect(buildPhonePayload({ phone }).valid).toBe(false)
  })

  it('returns a field error instead of serializing malformed UTF-16', () => {
    expect(buildPhonePayload({ phone: '+1415\uD80050123' })).toMatchObject({ valid: false, errors: { phone: expect.any(String) } })
  })
})

describe('Wi-Fi payload (ZXing conventional syntax)', () => {
  it('escapes delimiters and includes hidden-network metadata', () => {
    expect(buildWifiPayload({
      ssid: 'Studio, 東京;Lab',
      security: 'WPA',
      password: 'café;sun:20,48"\\',
      hidden: true,
    })).toEqual({
      valid: true,
      payload: 'WIFI:T:WPA;S:Studio\\, 東京\\;Lab;P:café\\;sun\\:20\\,48\\"\\\\;H:true;;',
    })
  })

  it('omits passwords for open networks and rejects empty/oversized/control-character values', () => {
    expect(buildWifiPayload({ ssid: 'Cafe guest', security: 'nopass', password: 'must not leak', hidden: false })).toEqual({ valid: true, payload: 'WIFI:T:nopass;S:Cafe guest;;' })
    expect(buildWifiPayload({ ssid: 'Studio', security: 'WPA', password: '', hidden: false })).toMatchObject({ valid: false, errors: { password: expect.any(String) } })
    expect(buildWifiPayload({ ssid: '東京'.repeat(6), security: 'nopass', password: '', hidden: false }).valid).toBe(false)
    expect(buildWifiPayload({ ssid: 'Studio\nHidden', security: 'nopass', password: '', hidden: false }).valid).toBe(false)
    expect(buildWifiPayload({ ssid: 'Studio', security: 'WPA', password: 'split\nline', hidden: false }).valid).toBe(false)
  })

  it('rejects malformed Unicode in the SSID and WPA password while preserving valid pairs', () => {
    expect(buildWifiPayload({ ssid: 'Cafe\uD800', security: 'nopass', password: '', hidden: false })).toMatchObject({ valid: false, errors: { ssid: expect.any(String) } })
    expect(buildWifiPayload({ ssid: 'Cafe', security: 'WPA', password: 'bad\uDC00', hidden: false })).toMatchObject({ valid: false, errors: { password: expect.any(String) } })
    expect(buildWifiPayload({ ssid: 'Cafe 🌱', security: 'WPA', password: 'café 🔐', hidden: false })).toEqual({ valid: true, payload: 'WIFI:T:WPA;S:Cafe 🌱;P:café 🔐;;' })
  })
})

describe('vCard 3.0 payload (RFC 2426)', () => {
  it('serializes required and optional fields with CRLF and property-specific escaping', () => {
    expect(buildVCardPayload({
      fullName: 'Ana, María',
      firstName: 'Ada',
      lastName: 'Lovelace',
      organization: 'Studio; Norte',
      phone: '+1 415 555 0123',
      email: 'ada@example.test',
      url: 'https://example.test/profile',
    })).toEqual({
      valid: true,
      payload: 'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Ana\\, María\r\nN:Lovelace;Ada;;;\r\nORG:Studio\\; Norte\r\nTEL;TYPE=CELL:+1 415 555 0123\r\nEMAIL;TYPE=INTERNET:ada@example.test\r\nURL:https://example.test/profile\r\nEND:VCARD\r\n',
    })
  })

  it('escapes CRLF as text so it cannot inject a new property', () => {
    const result = buildVCardPayload({ fullName: 'Ada\r\nEMAIL:attacker@example.test', firstName: '', lastName: '', organization: '', phone: '', email: '', url: '' })
    expect(result.valid).toBe(true)
    if (result.valid) {
      expect(result.payload).toContain('FN:Ada\\nEMAIL:attacker@example.test\r\n')
      expect(result.payload).not.toContain('FN:Ada\r\nEMAIL:attacker@example.test')
    }
  })

  it('folds on UTF-8 character boundaries within 75 octets and rejects invalid optional properties', () => {
    const longName = '東京é'.repeat(30)
    const result = buildVCardPayload({ fullName: longName, firstName: '', lastName: '', organization: '', phone: '', email: '', url: '' })
    expect(result.valid).toBe(true)
    if (result.valid) {
      const physicalLines = result.payload.replace(/\r\n$/u, '').split('\r\n')
      expect(physicalLines.every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true)
      expect(physicalLines.slice(1).filter((line) => line.startsWith(' ')).length).toBeGreaterThan(0)
      expect(result.payload.replace(/\r\n /gu, '')).toContain(`FN:${longName}`)
      expect(result.payload.endsWith('END:VCARD\r\n')).toBe(true)
    }

    expect(buildVCardPayload({ fullName: '  ', firstName: '', lastName: '', organization: '', phone: '', email: '', url: '' }).valid).toBe(false)
    expect(buildVCardPayload({ fullName: 'Ada', firstName: '', lastName: '', organization: '', phone: '123;EMAIL:bad', email: '', url: '' }).valid).toBe(false)
    expect(buildVCardPayload({ fullName: 'Ada', firstName: '', lastName: '', organization: '', phone: '', email: 'bad@example', url: '' }).valid).toBe(false)
    expect(buildVCardPayload({ fullName: 'Ada', firstName: '', lastName: '', organization: '', phone: '', email: '', url: 'javascript:alert(1)' }).valid).toBe(false)
  })

  it.each(['415-555-0123', '(415) 555-0123', '+1 (415) 555.0123', '555 0123'])('accepts common phone separators without normalization: %s', (phone) => {
    const result = buildVCardPayload({ fullName: 'Ada', firstName: '', lastName: '', organization: '', phone, email: '', url: '' })
    expect(result.valid).toBe(true)
    if (result.valid) expect(result.payload).toContain(`TEL;TYPE=CELL:${phone}\r\n`)
  })

  it.each(['+++', '()', '---', '   ', '415+555', '++1415', '+ 1415', '+(415)555', '415--555', '(415', '415)', '415 555 -- 0123', '(415-555)'])('rejects malformed optional phone punctuation: %j', (phone) => {
    expect(buildVCardPayload({ fullName: 'Ada', firstName: '', lastName: '', organization: '', phone, email: '', url: '' })).toMatchObject({ valid: false, errors: { phone: expect.any(String) } })
  })

  it('omits TEL when the optional phone is empty and rejects unpaired surrogates by field', () => {
    const emptyPhone = buildVCardPayload({ fullName: 'Ada', firstName: '', lastName: '', organization: '', phone: '', email: '', url: '' })
    expect(emptyPhone.valid).toBe(true)
    if (emptyPhone.valid) expect(emptyPhone.payload).not.toContain('\r\nTEL;TYPE=CELL:')

    expect(buildVCardPayload({ fullName: 'Ada\uD800', firstName: '', lastName: '', organization: '', phone: '', email: '', url: '' })).toMatchObject({ valid: false, errors: { fullName: expect.any(String) } })
    expect(buildVCardPayload({ fullName: 'Ada', firstName: 'A\uDC00', lastName: '', organization: '', phone: '', email: '', url: '' })).toMatchObject({ valid: false, errors: { firstName: expect.any(String) } })
    expect(buildVCardPayload({ fullName: 'Ada 🌱', firstName: 'Ada', lastName: '', organization: 'Studio 🌿', phone: '', email: '', url: '' })).toMatchObject({ valid: true })
  })
})

describe('URL and text payloads', () => {
  it('retains strict HTTP(S) validation and exact text content', () => {
    expect(buildUrlPayload({ url: 'https://example.test/a?b=2&c=3' })).toEqual({ valid: true, payload: 'https://example.test/a?b=2&c=3' })
    expect(buildUrlPayload({ url: 'javascript:alert(1)' }).valid).toBe(false)
    expect(buildTextPayload({ text: '  note\n東京  ' })).toEqual({ valid: true, payload: '  note\n東京  ' })
    expect(buildTextPayload({ text: ' \n  ' }).valid).toBe(false)
  })

  it('rejects isolated high and low surrogates without replacing them', () => {
    expect(buildUrlPayload({ url: `https://example.test/${'\uD800'}` })).toMatchObject({ valid: false, errors: { url: expect.any(String) } })
    expect(buildTextPayload({ text: `bad${'\uD800'}` })).toMatchObject({ valid: false, errors: { text: expect.any(String) } })
    expect(buildTextPayload({ text: `bad${'\uDC00'}` })).toMatchObject({ valid: false, errors: { text: expect.any(String) } })
    expect(buildTextPayload({ text: '🌱 café 東京' })).toEqual({ valid: true, payload: '🌱 café 東京' })
  })
})
