# Third-party component notices

QR Studio uses selected source components, adapted to its own tokens and UI behavior. Component source files remain in the named library folders, and the applicable license texts are kept in [`third-party-licenses/`](third-party-licenses/).

| Source | Component | Local file | License and use |
|---|---|---|---|
| [shadcn/ui Input](https://ui.shadcn.com/docs/components/input) · [registry source](https://ui.shadcn.com/r/styles/new-york-v4/input.json) | Input | `src/components/ui/Input.tsx` | MIT. Adapted spacing, focus, border, and error styles use QR Studio tokens. |
| [Amicro Fade Up](https://github.com/Subhan-code/Amicro--Micro-transitions-/blob/main/registry/ui/entrance/fade-up.tsx) | FadeUp | `src/components/amicro/FadeUp.tsx` | MIT. Kept the source pattern, switched the import from `framer-motion` to `motion/react` (same engine family), and added reduced-motion handling. |
| [React Bits Glare Hover](https://reactbits.dev/c/animations) · [registry source](https://reactbits.dev/r/GlareHover-TS-CSS.json) | GlareHover | `src/components/react-bits/GlareHover.tsx` and `.css` | MIT + Commons Clause. Integrated as a subtle preview-card hover sheen; not sold or redistributed as a standalone component. The source includes a reduced-motion check. |

## Aceternity UI review

The required catalog was reviewed at [Aceternity UI components](https://ui.aceternity.com/components), including the official [Spotlight](https://ui.aceternity.com/components/spotlight) component. The registry exposed copyable source, while the published site terms prohibit redistribution of site material/source and the available license text did not provide a clear grant for publishing that component source in this public repository. The product owner directed us to seek alternatives and said an exception was not necessary. No Aceternity source was copied into this repository. This leaves the four-catalog integration requirement partially unmet; see the Sprint 001 CA-02 evidence.

The Amicro catalog's primary `amicro.dev` address returned HTTP 429 in this environment. The component was verified from the project's official GitHub repository and public registry instead.
