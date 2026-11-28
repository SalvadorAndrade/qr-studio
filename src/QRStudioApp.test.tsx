import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { QRStudioApp } from './QRStudioApp'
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
    const encode = vi.spyOn(qrEngine, 'createQrArtifact')
    const { rerender } = render(<QRStudioApp />)
    expect(encode).toHaveBeenCalledTimes(1)

    rerender(<QRStudioApp />)
    expect(encode).toHaveBeenCalledTimes(1)
    encode.mockRestore()
  })
})
