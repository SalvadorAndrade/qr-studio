# Synthetic test fixtures

`synthetic-logo.webp` is a 48 × 40 px white image with a centered indigo rectangle. It was generated locally from procedural pixels with `pngjs` and encoded losslessly with `cwebp 1.6.0` / libwebp 1.6.0. It contains no third-party artwork, metadata, brand mark, or user data. The binary exists so WebKit tests use a real WebP input even when that browser cannot encode WebP via `canvas.toDataURL()`.

`sprint-005-physical-fixtures.json` contains synthetic sample fields and deterministic repeat recipes. `.test` domains and the NANP 555-0123 example are non-production placeholders. Its WPA value is not a real network password. Do not replace fixture values with live data.
