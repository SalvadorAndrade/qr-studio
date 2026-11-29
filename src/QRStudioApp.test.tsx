import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { QRStudioApp } from './QRStudioApp'
import * as payloadRegistry from './payloads/registry'
import * as qrEngine from './qr/engine'

describe('QR Studio editor shell', () => {
  it('starts with a generated QR for the example URL and exposes local-only status', () => {
    render(<QRStudioApp />)
    expect(screen.getByTestId('qr-image')).toBeInTheDocument()
    expect(screen.getByText('Stays in your browser')).toBeInTheDocument()
  })

  it('switches between URL and text and removes the old preview for invalid content', () => {
    render(<QRStudioApp />)
    fireEvent.click(screen.getByRole('button', { name: /plain text/i }))
    expect(screen.getByTestId('text-input')).toBeInTheDocument()
    expect(screen.getByText('Update your content to continue')).toBeInTheDocument()

    fireEvent.change(screen.getByTestId('text-input'), { target: { value: 'A local note 🌿' } })
    expect(screen.getByTestId('qr-image')).toBeInTheDocument()
    expect(screen.getByText('Generated locally')).toBeInTheDocument()

    fireEvent.change(screen.getByTestId('text-input'), { target: { value: '  ' } })
    expect(screen.queryByTestId('qr-image')).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Enter some text')
  })

  it('retains each type’s fields in memory when switching and gates sensitive payload inspection', () => {
    render(<QRStudioApp />)
    fireEvent.click(screen.getByRole('button', { name: /^Email$/i }))
    fireEvent.change(screen.getByTestId('email-recipient'), { target: { value: 'local@example.test' } })
    fireEvent.click(screen.getByRole('button', { name: /^Wi-Fi$/i }))
    fireEvent.change(screen.getByTestId('wifi-ssid'), { target: { value: 'Private network' } })
    fireEvent.change(screen.getByTestId('wifi-password'), { target: { value: 'synthetic-password' } })
    expect(screen.getByTestId('wifi-password')).toHaveAttribute('type', 'password')
    expect(screen.queryByTestId('encoded-payload')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^Email$/i }))
    expect(screen.getByTestId('email-recipient')).toHaveValue('local@example.test')
    fireEvent.click(screen.getByRole('button', { name: /^Wi-Fi$/i }))
    expect(screen.getByTestId('wifi-ssid')).toHaveValue('Private network')
    expect(screen.getByTestId('wifi-password')).toHaveValue('synthetic-password')

    fireEvent.click(screen.getByText('Inspect encoded content'))
    expect(screen.queryByTestId('encoded-payload')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reveal sensitive payload' }))
    expect(screen.getByTestId('encoded-payload')).toHaveTextContent('synthetic-password')
  })

  it('does not re-encode an unchanged payload when the editor rerenders', () => {
    const encode = vi.spyOn(qrEngine, 'encodeMatrix')
    const { rerender } = render(<QRStudioApp />)
    encode.mockClear()

    rerender(<QRStudioApp />)
    expect(encode).not.toHaveBeenCalled()
    encode.mockRestore()
  })

  it('does not re-encode when only the visual style changes', () => {
    const encode = vi.spyOn(qrEngine, 'encodeMatrix')
    render(<QRStudioApp />)
    encode.mockClear()

    fireEvent.click(screen.getByRole('button', { name: 'Dot' }))

    expect(encode).not.toHaveBeenCalled()
    expect(screen.getByTestId('qr-image')).toBeInTheDocument()
    encode.mockRestore()
  })

  it('rejects malformed Unicode in the form and recovers after a valid edit', () => {
    render(<QRStudioApp />)
    fireEvent.click(screen.getByRole('button', { name: /plain text/i }))
    const input = screen.getByTestId('text-input')
    fireEvent.change(input, { target: { value: `bad\uD800` } })

    expect(screen.queryByTestId('qr-image')).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('valid Unicode')

    fireEvent.change(input, { target: { value: 'valid 🌱 text' } })
    expect(screen.getByTestId('qr-image')).toBeInTheDocument()
  })

  it('shows a recoverable serialization error when a builder throws and recovers on the next edit', () => {
    const buildPayload = vi.spyOn(payloadRegistry, 'buildPayload')
    render(<QRStudioApp />)
    fireEvent.click(screen.getByRole('button', { name: /plain text/i }))
    buildPayload.mockImplementationOnce(() => { throw new URIError('URI malformed') })

    const input = screen.getByTestId('text-input')
    fireEvent.change(input, { target: { value: 'trigger serialization boundary' } })
    expect(screen.queryByTestId('qr-image')).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('could not be serialized')
    expect(screen.getByRole('alert')).not.toHaveTextContent('too long')

    fireEvent.change(input, { target: { value: 'recovered 🌱' } })
    expect(screen.getByTestId('qr-image')).toBeInTheDocument()
    buildPayload.mockRestore()
  })

  it('resets Wi-Fi password visibility and closes sensitive inspection when security changes', () => {
    render(<QRStudioApp />)
    fireEvent.click(screen.getByRole('button', { name: /^Wi-Fi$/i }))
    fireEvent.change(screen.getByTestId('wifi-ssid'), { target: { value: 'Synthetic network' } })
    fireEvent.change(screen.getByTestId('wifi-password'), { target: { value: 'synthetic-secret' } })
    fireEvent.click(screen.getByRole('button', { name: 'Show Wi-Fi password' }))
    expect(screen.getByTestId('wifi-password')).toHaveAttribute('type', 'text')

    const details = screen.getByTestId('payload-details')
    fireEvent.click(screen.getByText('Inspect encoded content'))
    expect(details).toHaveAttribute('open')
    fireEvent.click(screen.getByRole('button', { name: 'Reveal sensitive payload' }))
    expect(screen.getByTestId('encoded-payload')).toHaveTextContent('synthetic-secret')

    fireEvent.change(screen.getByTestId('wifi-security'), { target: { value: 'nopass' } })
    expect(details).not.toHaveAttribute('open')
    expect(screen.queryByTestId('wifi-password')).not.toBeInTheDocument()
    expect(screen.queryByTestId('encoded-payload')).not.toBeInTheDocument()

    fireEvent.click(screen.getByText('Inspect encoded content'))
    fireEvent.click(screen.getByRole('button', { name: 'Reveal sensitive payload' }))
    expect(screen.getByTestId('encoded-payload')).toHaveTextContent('WIFI:T:nopass;S:Synthetic network;;')
    expect(screen.getByTestId('encoded-payload')).not.toHaveTextContent('P:')

    fireEvent.change(screen.getByTestId('wifi-security'), { target: { value: 'WPA' } })
    expect(details).not.toHaveAttribute('open')
    expect(screen.getByTestId('wifi-password')).toHaveValue('synthetic-secret')
    expect(screen.getByTestId('wifi-password')).toHaveAttribute('type', 'password')
    fireEvent.click(screen.getByRole('button', { name: 'Show Wi-Fi password' }))
    expect(screen.getByTestId('wifi-password')).toHaveAttribute('type', 'text')
  })
})
