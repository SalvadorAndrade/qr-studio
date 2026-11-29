export interface DecodedPayload {
  readonly binaryData: ArrayLike<number>
  readonly data?: string
}

/** Enforce the export contract against both decoder representations when text is present. */
export function payloadMatchesExactly(decoded: DecodedPayload | null, payload: string): boolean {
  if (!decoded) return false

  const expectedBytes = new TextEncoder().encode(payload)
  const binaryData = decoded.binaryData
  const exactBytes = binaryData.length === expectedBytes.length
    && expectedBytes.every((value, index) => binaryData[index] === value)
  const exactText = typeof decoded.data !== 'string' || decoded.data === payload
  return exactBytes && exactText
}
