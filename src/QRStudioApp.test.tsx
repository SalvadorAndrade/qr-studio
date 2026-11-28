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
    expect(screen.getByText('Your preview will appear here')).toBeInTheDocument()

    fireEvent.change(screen.getByTestId('text-input'), { target: { value: 'A local note 🌿' } })
    expect(screen.getByTestId('qr-image')).toBeInTheDocument()
    expect(screen.getByText('Generated locally')).toBeInTheDocument()

    fireEvent.change(screen.getByTestId('text-input'), { target: { value: '  ' } })
    expect(screen.queryByTestId('qr-image')).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Enter some text')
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
