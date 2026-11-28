import type { ComponentProps } from 'react'

/**
 * Adapted from shadcn/ui Input (New York, Tailwind v4 registry).
 * Source: https://ui.shadcn.com/r/styles/new-york-v4/input.json
 * Copyright (c) 2023 shadcn — MIT. See THIRD_PARTY_NOTICES.md.
 */
export function Input({ className = '', type, ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={`studio-input ${className}`.trim()}
      {...props}
    />
  )
}
