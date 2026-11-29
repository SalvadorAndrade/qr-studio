# Sprint 002 — QR Content Engine: implementation evidence

## Authorized remediation QR-002-01 to QR-002-04 — 2026-11-28

**Current status:** Four authorized remediations and the full local test suite passed. The remediation working-tree diff passed locally; the full PR diff previously reported one trailing space in the review document, now removed by the architect with PO authorization. A fresh local branch-wide git diff --check has not been executed. The initial Sprint 002 implementation record below is historical; this section is authoritative for the remediated state. The remediation started from the authorized branch HEAD `0a641bdfce66cfe24b83970374ca1ec55a48b838`. No dependency, lockfile, QR engine, or approved DC-008 to DC-013 decision changed.

**Publication:** The remediation and evidence are published on the existing PR #2 branch. Local HEAD, the remote branch ref, and the PR head were verified equal after the final push; the PR remains open. No remote CI, merge, or deployment was performed.

### Findings and regressions

| Finding | Remediation | Executed regression |
|---|---|---|
| QR-002-01 — Wi-Fi password visibility | A WPA/nopass security change resets password visibility, retains the password only in React memory, and closes the sensitive payload inspector. Field and QR-type changes also close the inspector and clear its reveal state. Open networks omit `P:`. | UI unit and Playwright flow: reveal a WPA password, switch to open, confirm the password field is absent and the payload has no `P:`, switch back to WPA, confirm the value remains but is masked until an explicit reveal. |
| QR-002-02 — vCard phone validation | Optional non-empty phone values require digits, enforce the existing 40-character maximum, allow common separators and balanced digit groups, and accept one leading `+` only when followed by digits. The entered value is serialized unchanged. Empty remains optional and omits `TEL`. Phone validation for the standalone Phone QR remains unchanged. | Positive local/international examples and negative punctuation-only, repeated/internal plus, repeated punctuation, and unmatched-parenthesis cases. Exact output verifies no normalization; an empty phone verifies `TEL` is absent. |
| QR-002-03 — serialization and Unicode | Shared UTF-16 validation rejects isolated high or low surrogates with structured field errors in URL, text, email, phone, Wi-Fi, and vCard builders. Valid surrogate pairs, emoji, and other Unicode remain supported. The editor catches an unexpected builder/serialization exception, clears the prior QR, and reports a recoverable serialization error distinct from QR capacity feedback. | Builder tests exercise high and low surrogate code units across the builders and valid emoji/pairs. JSDOM `fireEvent.change` supplies an isolated surrogate for the real form regression; a separate registry spy throws `URIError('URI malformed')` to verify the UI exception boundary and recovery. No malformed code point is silently replaced with U+FFFD. |
| QR-002-04 — six-form responsive/accessibility coverage | The E2E sweep now uses synthetic representative data for all six real forms, including long vCard names and organization, at 360, 768, and 1440 CSS pixels. It checks overflow per type and viewport, native/ARIA labels, Tab reachability, and keyboard activation of the type selector. | Axe runs for each form at 360 and 1440 pixels (12 form/viewport scans). The existing reduced-motion and privacy checks remain enabled. This is automated Axe and keyboard coverage, not a manual screen-reader audit. |

### Current local verification

Environment: Node.js `24.22.3`, npm `11.19.1`, Playwright `1.65.1`, Chromium `159.0.8154.6`; dependency versions remain pinned by the unchanged `package-lock.json`.

| Command / check | Result |
|---|---|
| `npm ci` | Pass; 253 packages added, 260 audited, zero vulnerabilities. npm reported the existing optional `fsevents@2.3.3` install script was not approved; all checks completed. |
| `npm run lint` | Pass. |
| `npm run typecheck` | Pass. |
| `npm test` | Pass: 71 tests across 4 files. |
| `npm run build` | Pass with Vite `8.4.0`. |
| `npm run test:e2e` | Pass: 7 Playwright/Chromium tests, including six-form responsive/Axe sweep, Wi-Fi visibility regression, real UI QR round-trips, reduced-motion, local-only behavior, and refreshed desktop/mobile screenshots. |
| `npm audit --audit-level=high` | Pass: 0 vulnerabilities. |
| `git diff --check` | Historical local execution: remediation diff passed; full branch diff reported trailing whitespace in the review document. The architect subsequently removed that exact trailing space with PO authorization. Local full-diff command not rerun. |

The expanded responsive test found no horizontal overflow at 360, 768, or 1440 pixels for any of the six forms. Axe reported zero violations for the tested mobile and desktop state of each type. Tab reached the first form control for each type; the type selector responded to Enter. Browser request monitoring found no external requests, and local/session storage remained empty. The reduced-motion test passed. Tests use synthetic values and `.test` addresses only.

### Updated measured bundle

Measured from the local production Vite build; no size is estimated:

| Output | Minified | Gzip |
|---|---:|---:|
| JavaScript | 417.08 kB | 135.18 kB |
| CSS | 21.10 kB | 5.73 kB |
| HTML | 0.57 kB | 0.35 kB |
| Total reported assets | 438.75 kB | 141.26 kB |

Compared with the initial Sprint 002 build recorded below, JavaScript increased by 1.51 kB minified / 0.35 kB gzip. CSS and HTML measurements were unchanged. The implementation introduced no package or lockfile delta.

### Updated acceptance matrix

| Criterion | Current status | Evidence / qualification |
|---|---|---|
| CA-002-01 | Pass | All six typed builders remain operational; URL/text exact payload regressions pass. |
| CA-002-02 | Pass | Existing RFC 6068 exact payload tests plus malformed-surrogate rejection for recipient/subject/body and valid emoji encoding. |
| CA-002-03 | Pass | Existing canonical `tel:` acceptance/rejection tests pass; standalone Phone behavior was not changed. |
| CA-002-04 | Pass | Existing WPA/open serialization tests plus WPA→nopass→WPA visibility reset, retained in-memory value, closed inspection, and omitted open password. |
| CA-002-05 | Pass | Existing vCard escaping/CRLF/folding checks plus valid and malformed optional phone cases, empty `TEL` omission, and malformed-surrogate rejection. |
| CA-002-06 | Pass | Structured field errors, real preview clearing, builder exception recovery, and successful recovery after correcting input. Capacity remains a distinct UI error. |
| CA-002-07 | Pass with scope limit | The full six-form independent jsQR UI/SVG/PNG exact round-trip suite passed again. This demonstrates byte-level recovery in the test decoder only; it does not prove physical-reader or semantic interoperability. |
| CA-002-08 | Pass | All six types checked at 360/768/1440; axe at 360 and 1440 per type; form labels, Tab reachability, Enter activation, and reduced-motion covered. No manual screen-reader claim. |
| CA-002-09 | Pass | Existing no-external-request and empty-storage checks pass; Wi-Fi and other sensitive payload inspection remains explicit and is reset after changes. |
| CA-002-10 | Pending final diff verification | All listed local checks except the historical branch-wide whitespace check passed. The architect removed the reported whitespace with PO authorization; exact local command not rerun. No remote CI was run. |

### Current limitations and release gates

- Unpaired UTF-16 surrogate code units are now rejected per field. ECI remains absent; exact decoding with jsQR does not establish physical-reader Unicode behavior. Keep the ECI and real-device reader matrix as a future release gate.
- vCard phone validation is syntactic, keeps the original separators, and does not validate assignment or reachability. It intentionally does not impose E.164 on vCard and does not change the separate canonical Phone payload contract.
- Axe and browser keyboard checks are automated; manual screen-reader and physical camera tests were not performed.
- The historical branch-wide whitespace defect was corrected with subsequent PO authorization. A new local full-diff execution is not claimed.
- The QR engine and its Q-level capacity behavior remain unchanged. No new runtime/development dependency was added.
- Screenshots below were refreshed by the passing local Playwright capture test using the synthetic example URL. They show the application at desktop and mobile sizes; the per-form responsive coverage is established by automated tests rather than a screenshot set for every form.

---

## Historical baseline — initial implementation before remediation

The sections below preserve the original 46-unit-test / 7-E2E baseline and 415.57 kB JavaScript measurement for comparison only. They do not describe current acceptance, current diff status, or final build metrics. The current section above supersedes them.

**Initial implementation status at the prior evidence commit:** READY FOR REVIEW at that time. This historical status predates the authorized remediation above. No merge, remote CI, or deployment was performed for that earlier delivery.
**Repository:** `SalvadorAndrade/qr-studio`
**Branch:** `sprint/002-content-engine`
**Base:** `df26b0f13ef75e31932213b0340c004dbfd4e6f9`
**Pull request:** [#2 — Sprint 002 — QR Content Engine](https://github.com/SalvadorAndrade/qr-studio/pull/2), open toward `main`.
**Verified remote HEAD before this final evidence update:** `2f2386536e4daa3dbf40c3388179ce938bbb0306` (matched local HEAD and PR #2 head at verification).
**Fixtures:** Synthetic values using reserved `.test` domains; no real contact data or network credentials.

## Executive result

The six approved payload types now use typed form state and independent pure builders. URL/text behavior remains exact. Email, phone, Wi-Fi, and vCard payloads are validated and serialized before the existing `qrcode@1.5.4` adapter creates a local SVG preview. Sensitive payload inspection for email, phone, Wi-Fi, and vCard requires a separate reveal action; the Wi-Fi password control is masked by default. Switching content type preserves each form's values in React memory only.

The existing engine in ADR-0004 is unchanged. No dependencies were added, no production generation service or backend was introduced, and no download or advanced styling controls were added. Independent `jsqr@1.4.0` tests decoded the real preview flow and technical SVG/PNG artifacts for each of the six forms. These round-trips establish exact data recovery with the test decoder; they do not establish how every camera or device interprets each payload type.

## Implementation map

| Responsibility | Files | Verified behavior |
|---|---|---|
| Typed payload contracts and in-memory defaults | `src/payloads/types.ts` | Six-kind discriminated data map; no persistence adapter |
| Registry / dispatch | `src/payloads/registry.ts` | Typed registry associates each content kind and builder |
| Shared validation and encoding helpers | `src/payloads/shared.ts` | UTF-8 byte length, conservative email syntax, CRLF normalization, URI percent encoding |
| URL and text compatibility | `src/payloads/url.ts`, `src/payloads/text.ts`, `src/payloads/validate.ts` | HTTP(S)-only URLs and exact text preservation; legacy helper return shape remains available |
| Email / phone | `src/payloads/email.ts`, `src/payloads/phone.ts` | RFC 6068 `mailto:` and strict canonical `tel:` payloads |
| Wi-Fi / vCard | `src/payloads/wifi.ts`, `src/payloads/vcard.ts` | Conventional Wi-Fi escaping; vCard 3.0 escaping, CRLF and UTF-8-safe line folding |
| Forms, type switching, privacy gates and preview | `src/QRStudioApp.tsx` | Six operational forms, field-level errors, invalid-preview clearing, temporary state, deliberate reveal |
| Responsive and control states | `src/index.css` | Light design tokens, type selector, password control, checkbox, responsive layouts and reduced motion |
| Builder regression tests | `src/payloads/builders.test.ts`, `src/QRStudioApp.test.tsx` | Exact payload strings, validation, Unicode, injection handling and state retention |
| UI integration, decoding and privacy tests | `tests/e2e/editor.spec.ts` | Form-driven QR generation, independent decode, local-only checks, accessibility, responsive and screenshots |

## Payload contracts and researched specifications

| Type | Implemented format and rules | Validation / limitation |
|---|---|---|
| Website URL | Original input string is encoded unchanged. | Requires a complete `http://` or `https://` URL, hostname, no credentials, spaces, controls, or backslashes. |
| Plain text | Original text, including whitespace, line endings, reserved characters and Unicode, is encoded unchanged. | Empty or whitespace-only input is rejected. |
| Email | `mailto:<recipient>[?subject=<encoded>&body=<encoded>]`. UTF-8 percent encoding is used for values; body line endings normalize to `%0D%0A`. Empty optional headers are omitted. | One conservative ASCII dot-atom mailbox only; rejects malformed/multiple recipients and CR/LF in the recipient or subject. No cc, bcc, attachments, quoted local-parts, or SMTPUTF8 local-parts. Subject/body can contain Unicode. This is syntactically checked, not mailbox verification. |
| Phone | `tel:+<digits>`. | Canonical international form only: `+`, first digit 1–9, then 1–14 additional digits. No spaces, punctuation, extensions or country inference. Syntax does not prove assignment or reachability. |
| Wi-Fi | `WIFI:T:WPA;S:<ssid>;P:<password>[;H:true];;` or `WIFI:T:nopass;S:<ssid>[;H:true];;`. | SSID is required and limited to 32 UTF-8 bytes. WPA password is required and never serialized for open networks. Backslash, semicolon, comma, colon and double quote are escaped. Only WPA/WPA2 Personal and open networks; WEP, WPA3-exclusive, Enterprise/EAP are excluded. This is the widely used ZXing-described convention, not a universal Wi-Fi QR standard. |
| vCard | vCard `3.0`, `BEGIN:VCARD` / `END:VCARD`, required `FN` and structured `N`, optional `ORG`, `TEL;TYPE=CELL`, `EMAIL;TYPE=INTERNET`, `URL`; CRLF endings. Text escapes backslash, comma, semicolon and newlines. Long lines fold at no more than 75 UTF-8 octets without splitting a Unicode code point. | Full name required. Optional email, phone and URL are validated; raw control characters are rejected. QR engine capacity is the effective limit; no extra per-field product limit was introduced. When structured first/last names are empty, the full name is serialized as the `N` given-name component. Photos and addresses are excluded. |

Specification references checked during implementation:

- [RFC 6068 — The `mailto` URI Scheme](https://www.rfc-editor.org/rfc/rfc6068): UTF-8 percent encoding, reserved characters, subject/body and CRLF body line breaks.
- [RFC 5322 — Internet Message Format](https://www.rfc-editor.org/rfc/rfc5322): `addr-spec` structure; the UI intentionally implements a conservative subset.
- [RFC 3966 — The `tel` URI](https://www.rfc-editor.org/rfc/rfc3966): global-number URI syntax.
- [ITU-T E.164](https://www.itu.int/rec/T-REC-E.164-202602-I): maximum 15 digits for international geographic numbers; QR Studio applies the stricter canonical input contract approved in DC-010.
- [RFC 2426 — vCard MIME Directory Profile 3.0](https://www.rfc-editor.org/rfc/rfc2426): required properties, CRLF, text escaping and content-line handling.
- [RFC 2425 — MIME Content-Type for Directory Information](https://www.rfc-editor.org/rfc/rfc2425): folding/unfolding conventions used by vCard 3.0.
- [ZXing — Barcode Contents](https://github.com/zxing/zxing/wiki/Barcode-Contents): reference for the conventional `WIFI:` payload and escaped delimiters. This is implementation guidance, not an IETF/ITU Wi-Fi QR standard.

## Engine and dependency record

ADR-0004 remains accepted without change:

- Production encoder / matrix / SVG preview: `qrcode@1.5.4`, MIT, behind `src/qr/engine.ts`; error correction `Q`, automatic version, four-module quiet zone.
- Independent test decoder: `jsqr@1.4.0`, development-only; no decoder is shipped for runtime.
- PNG test rasterization uses the existing browser Canvas utility in `src/qr/engine.ts`; PNG is not exposed as a download in this sprint.
- UI remains on existing React, TypeScript, Vite, Motion, Tailwind 4, Lucide, shadcn/ui, Amicro and React Bits dependencies. No dependency or lockfile change was made for Sprint 002.
- `npm ci` completed with Node `24.22.3` and npm `11.19.1`. `npm audit --audit-level=high` reported **0 vulnerabilities**.

### Unicode and ECI limitation

The engine encodes strings as UTF-8 bytes but does not emit an explicit ECI assignment. The independent `jsqr` test decoder recovered the exact Unicode payloads exercised here, including accented text, Japanese characters and emoji. Physical readers may infer character encoding differently. Unicode reader interoperability and whether explicit ECI is needed remain a release gate; no broader compatibility claim is made.

## Executed verification

All commands below ran locally using Node `24.22.3`, npm `11.19.1`, Chromium `159.0.8154.6`, and the pinned packages in `package-lock.json`.

| Command / check | Result |
|---|---|
| `npm ci` | Pass; lockfile install completed, 253 packages added and 260 audited; zero vulnerabilities reported. npm emitted a non-blocking warning that the optional `fsevents@2.3.3` install script was not approved; local dev and all checks still ran successfully. |
| `npm run lint` | Pass. |
| `npm run typecheck` | Pass. |
| `npm test` | Pass: 46 tests across 4 files. |
| `npm run build` | Pass with Vite `8.4.0`. |
| `npm run test:e2e` | Pass: 7 Playwright/Chromium tests. |
| `npm audit --audit-level=high` | Pass: 0 vulnerabilities. |
| `git diff --check origin/main...HEAD` | Pass; clean diff against the authorized base. No credential-pattern matches found in the source diff. |

The main round-trip E2E test enters each of the six real forms, inspects the generated payload (using the explicit reveal action for personal/sensitive types), rasterizes the visible SVG preview and independently decodes it with jsQR. It also generates technical SVG and 512×512 PNG artifacts from the decoded form payload and checks exact recovery. Unit tests assert expected serialization strings independently of the builders.

Additional executed checks:

- Capacity overflow from the text form clears the previous preview and shows recoverable feedback.
- Invalid URL, email and phone fields are associated with errors; invalid content does not retain a stale QR.
- Switching between email and phone preserves their values in component memory.
- Axe scan reported no violations; keyboard flow reached the brand link and native controls remain operable.
- No horizontal overflow at 360, 768 and 1440 CSS pixels.
- Reduced-motion preference was exercised; the editor remains visible and the glare animation does not move.
- Browser request monitoring across all six content forms observed no requests to external hosts. `localStorage` and `sessionStorage` remained empty.
- A separate UI check exercises the open Wi-Fi option, verifies the password field is absent, and confirms the encoded payload omits `P:`.
- Wi-Fi password input defaults to `type=password`; inspection of email, phone, Wi-Fi and vCard payloads requires a separate explicit reveal action.
- Decoder equality proves byte-level recovery with the selected test decoder only; physical camera behavior and semantic handling of `mailto:`, `tel:`, `WIFI:` and vCard remain untested.

## Build measurement

Measured from the production Vite output, not estimated:

| Output | Minified | Gzip |
|---|---:|---:|
| JavaScript | 415.57 kB | 134.83 kB |
| CSS | 21.10 kB | 5.73 kB |
| HTML | 0.57 kB | 0.35 kB |
| Total of reported assets | 437.24 kB | 140.91 kB |

The preceding Sprint 001 build recorded 402.86 kB JavaScript / 131.09 kB gzip and 19.13 kB CSS / 5.34 kB gzip. Sprint 002 increased the measured JavaScript by 12.71 kB minified / 3.74 kB gzip and CSS by 1.97 kB / 0.39 kB gzip. This is the full app build delta, not a per-feature isolated bundle measurement.

## Visual evidence

Screenshots were captured by the passing Playwright test from the running local app with the synthetic URL `https://example.com`. Desktop is 1440×1010; mobile is 390×1420 full-page. The QR preview is visible in both. Screenshots contain no private data.

![QR Studio desktop screenshot](sprint-002-desktop.png)

![QR Studio mobile screenshot](sprint-002-mobile.png)

## Acceptance matrix

| Criterion | Status | Evidence / qualification |
|---|---|---|
| CA-002-01 | Pass | Typed six-kind registry, pure builders and decoupled engine; URL/text regression tests. |
| CA-002-02 | Pass | Exact `mailto:` tests cover UTF-8, reserved delimiters, plus sign, CRLF body and recipient/subject injection rejection. |
| CA-002-03 | Pass | Strict canonical phone tests verify accepted and rejected forms; emits `tel:` without country inference. |
| CA-002-04 | Pass | WPA/open, hidden SSID, escaping, byte limit, default password masking, omitted open-network password and explicit payload reveal verified. |
| CA-002-05 | Pass | vCard 3.0 exact expected strings, CRLF, escaping, injection handling and Unicode-safe folding verified. |
| CA-002-06 | Pass | Real-time preview, invalidation, recoverable capacity error, per-field errors and in-memory type switching verified. |
| CA-002-07 | Pass with scope limit | Independent jsQR exact round-trip from each UI preview and technical SVG/PNG. This is not physical-reader semantic interoperability; see ECI note. |
| CA-002-08 | Pass | 360/768/1440 layout, keyboard, Axe, reduced-motion checks pass; desktop/mobile screenshots captured. |
| CA-002-09 | Pass | No external host requests observed across six forms; browser storage empty; sensitive payload display gated. |
| CA-002-10 | Pass | npm ci, lint, typecheck, unit, build, E2E, audit and diff check pass; PR #2 is open and remote HEAD, evidence report, checkpoint and screenshots were verified on the published branch. |

## Risks and pending gates

- **Unicode/ECI:** exact recovery in jsQR does not prove physical-reader agreement. Keep the Sprint 005 reader matrix and ECI decision as release gates.
- **Semantic interoperability:** no physical iOS/Android cameras were tested; `WIFI:` is a common ecosystem convention, and QR readers vary in how they dispatch `mailto:`, `tel:`, Wi-Fi and contact payloads.
- **Payload size/performance:** the existing library rejects content beyond the chosen Q-level QR capacity and the UI clears stale output. No product-level character cap or worker-based encoding was approved; unusually large synchronous text may still use significant main-thread time.
- **Validation scope:** email accepts a conservative ASCII mailbox subset and does not validate mailbox existence. Phone input validates canonical shape only. Wi-Fi credentials are escaped but not checked against an actual access point or password policy.
- **vCard contact semantics:** round-trip equality checks bytes, not address-book field mapping on every device. Full-name-only contacts place that value in `N`'s given-name component as the current fallback.
- **Design scope:** no colors, logos, custom shapes, templates or UI downloads are added; the current engine still emits the ADR-approved high-contrast SVG.
- **Automation:** only local quality checks ran. No GitHub Actions workflow was triggered; remote CI, merge and deployment remain unauthorized.

## Handoff state

- Executed: implementation, local package installation, unit/E2E/a11y/responsive/privacy/decoder checks, build, npm audit, and screenshots.
- Verified locally: all listed test and build results, exact output payloads, empty browser storage, and local-only request behavior.
- Reported as package output: build sizes and npm audit count.
- Verified on GitHub: branch ref and PR #2 point to the same head at verification; the report, checkpoint, desktop screenshot and mobile screenshot are present on the remote branch. The subsequent commit updates only this final verification record.
