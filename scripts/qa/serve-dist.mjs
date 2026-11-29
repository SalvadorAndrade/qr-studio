import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'

const root = resolve(process.cwd(), 'dist')
const port = Number.parseInt(process.env.PORT ?? '4173', 10)
const sourceCommit = process.env.GIT_COMMIT ?? 'unknown'
const sourceRunId = process.env.QA_RUN_ID ?? 'unassigned'
const distManifest = JSON.parse(await readFile(resolve(process.cwd(), 'qa-dist-manifest.json'), 'utf8'))
const contentTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.ico', 'image/x-icon'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.webp', 'image/webp'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
])

const securityHeaders = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-QRStudio-Revision': sourceCommit,
  'X-QRStudio-Run-ID': sourceRunId,
}

const server = createServer(async (request, response) => {
  for (const [name, value] of Object.entries(securityHeaders)) response.setHeader(name, value)

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }

  if (request.url === '/__qa/manifest' && request.method === 'GET') {
    response.setHeader('Content-Type', 'application/json; charset=utf-8')
    response.setHeader('Cache-Control', 'no-store')
    response.writeHead(200)
    response.end(JSON.stringify({ ...distManifest, runId: sourceRunId, commit: sourceCommit }))
    return
  }

  let pathname
  try {
    pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://app.invalid').pathname)
  } catch {
    response.writeHead(400).end()
    return
  }

  if (pathname.includes('\0') || pathname.includes('\\')) {
    response.writeHead(400).end()
    return
  }

  const relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/u, '')
  let candidate = resolve(root, relativePath)
  if (candidate !== root && !candidate.startsWith(root + sep)) {
    response.writeHead(403).end()
    return
  }

  try {
    const metadata = await stat(candidate)
    if (metadata.isDirectory()) candidate = resolve(candidate, 'index.html')
  } catch {
    // Vite's SPA fallback serves index.html for routes without an asset extension.
    if (extname(candidate)) {
      response.writeHead(404).end()
      return
    }
    candidate = resolve(root, 'index.html')
  }

  try {
    const body = await readFile(candidate)
    const extension = extname(candidate)
    response.setHeader('Content-Type', contentTypes.get(extension) ?? 'application/octet-stream')
    response.setHeader('Content-Length', String(body.byteLength))
    response.setHeader('Cache-Control', candidate.endsWith(sep + 'index.html') || candidate === resolve(root, 'index.html')
      ? 'no-cache'
      : 'public, max-age=31536000, immutable')
    response.writeHead(200)
    if (request.method === 'HEAD') response.end()
    else response.end(body)
  } catch {
    response.writeHead(404).end()
  }
})

server.listen(port, '0.0.0.0', () => {
  process.stdout.write('QR Studio QA app serving dist on 0.0.0.0:' + port + '; revision=' + sourceCommit + '\n')
})
