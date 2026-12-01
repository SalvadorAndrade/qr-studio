# Portfolio assets — provenance

These assets are isolated under `docs/portfolio/` and are not included in the Vite product bundle.

## Banner

- `hero-en.svg` and `hero-es.svg` are original vector compositions created for the two README languages.
- They use inline SVG geometry, system-font fallbacks, and no remote images, scripts, or font files.
- The abstract orbital artwork is decorative; it does not imitate application UI or represent a QR code.

## Screenshots

The six PNGs were captured from the running production preview at `http://127.0.0.1:4173/` using Playwright and synthetic content. The application code is unchanged from the tested Sprint 005 runtime; comparison to current `main` found documentation-only changes after the tested code commit `813610c87f53dc0219ada813de503c7260e5f7d0`.

| File | Capture | Dimensions | File size |
|---|---|---:|---:|
| `screenshots/01-editor-desktop.png` | Full desktop editor at 1440 CSS px | 1440 × 1632 | 327,179 B |
| `screenshots/02-editor-mobile.png` | Mobile viewport | 390 × 844 | 98,436 B |
| `screenshots/03-preset-gallery.png` | Six generated preset previews; browser device scale factor 2 | 762 × 762 | 114,914 B |
| `screenshots/04-gradient-editor.png` | Text payload, Ocean preset, gradient controls | 1440 × 1632 | 364,725 B |
| `screenshots/05-logo-applied.png` | Synthetic raster logo preview and visible caution | 1440 × 1667 | 358,984 B |
| `screenshots/06-export-verified.png` | PNG export verified locally against the exact payload | 1440 × 1649 | 332,532 B |

PNG files were losslessly re-compressed with metadata stripped. All content is synthetic: the default `https://example.com`, the text “A clear path from idea to code.”, and the existing synthetic WebP logo fixture `tests/fixtures/synthetic-logo.webp`. No personal, customer, or secret data appears in the captures.

The preset gallery renders six actual QR previews from the product's fixed sample string (`QR Studio · Maginova Lab`). The screenshot presents them as application previews, not as claims of universal camera scanability.

## Walkthrough GIF

`qr-studio-demo.gif` is an eight-frame sequence captured from the running application while changing content and appearance, then verifying and initiating a PNG download. ImageMagick assembled and optimized the real browser frames; it is not a mockup or a recording of a physical phone.

- 960 × 615 px; 8 frames; 394,788 B.
- The run uses synthetic text and a local preview only.
- Intermediate frames are not retained in the repository.

## Validation scope

The build used Node.js 24.22.3, and a browser smoke flow confirmed that the local preview rendered a QR, accepted the synthetic interactions, reached the verified-export state, and initiated the download. No test suite, Docker run, or external service was run for these assets. The existing Sprint 005 evidence remains the source for automated test counts and known limitations.
