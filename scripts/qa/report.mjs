import { createHash } from 'node:crypto'
import { readFile, readdir, stat, writeFile, mkdir } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { collectPlaywrightTests, evaluateRunContract } from './harness-contract.mjs'

const esc = (value) => String(value ?? '').replace(/[&<>"']/gu, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
const readableStatus = (status) => ({ passed: 'PASS', completed: 'PASS', failed: 'FAIL', blocked: 'BLOCKED', skipped: 'SKIPPED', 'not-run': 'NOT RUN', 'pending-orchestrator': 'PENDING' }[status] ?? String(status ?? 'UNKNOWN').toUpperCase())

async function readJson(file) {
  try { return JSON.parse(await readFile(file, 'utf8')) } catch { return null }
}

async function listFiles(directory, base = directory) {
  let entries
  try { entries = await readdir(directory, { withFileTypes: true }) } catch { return [] }
  const result = []
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) result.push(...await listFiles(path, base))
    else if (entry.isFile()) {
      const info = await stat(path)
      result.push({ path: path.slice(base.length + 1).split('\\').join('/'), bytes: info.size })
    }
  }
  return result
}

function auditSummary(audit) {
  if (!audit) return { status: 'blocked', error: 'Audit evidence absent.', totals: null, licenses: null }
  return {
    schemaVersion: audit.schemaVersion,
    runId: audit.runId,
    commit: audit.commit,
    status: audit.audit?.status ?? 'blocked',
    processExitCode: audit.audit?.processExitCode ?? null,
    error: audit.audit?.error ?? null,
    totals: audit.audit?.totals ?? null,
    dependencyCounts: audit.audit?.dependencyCounts ?? null,
    vulnerabilities: Array.isArray(audit.audit?.vulnerabilities) ? audit.audit.vulnerabilities : null,
    licenses: audit.licenses ? {
      packagesScanned: audit.licenses.packagesScanned,
      packagesWithUndeclaredLicense: audit.licenses.packagesWithUndeclaredLicense,
      byLicense: audit.licenses.byLicense,
      byScope: audit.licenses.byScope,
      limitation: audit.licenses.limitation,
    } : null,
    startedAt: audit.startedAt,
    completedAt: audit.completedAt,
    node: audit.node,
    npmVersion: audit.npmVersion,
    registry: audit.registry,
    lockfileSha256: audit.lockfileSha256,
    mode: audit.mode,
  }
}

function commandRows(run, docker) {
  const rows = []
  for (const step of run.steps ?? []) rows.push({ area: 'QA container', id: step.id, status: step.status, exitCode: step.exitCode, durationMs: step.durationMs, command: step.command, log: step.log ?? null })
  for (const step of run.hostSteps ?? []) rows.push({ area: 'Host orchestration', id: step.id, status: step.status, exitCode: step.exitCode, durationMs: step.durationMs, command: step.command, log: step.log ?? null })
  for (const [id, step] of Object.entries(docker?.steps ?? {})) rows.push({ area: 'Docker Compose', id, status: step?.status, exitCode: step?.exitCode, durationMs: step?.durationMs ?? null, command: step?.command, log: step?.log ?? null })
  return rows
}

function createModel({ run, docker, audit, manifest, playwright, stress, privacy, artifactFiles }) {
  const tests = collectPlaywrightTests(playwright?.suites ?? []) ?? []
  const browsers = Object.fromEntries(['chromium', 'firefox', 'webkit'].map((name) => {
    const engineTests = tests.filter((test) => test.project === name)
    return [name, {
      version: run.browsers?.[name]?.version ?? null,
      availability: run.browsers?.[name]?.status ?? 'blocked',
      total: engineTests.length,
      passed: engineTests.filter((test) => test.status === 'passed').length,
      failed: engineTests.filter((test) => test.status !== 'passed' && test.status !== 'skipped').length,
      skipped: engineTests.filter((test) => test.status === 'skipped').length,
    }]
  }))
  const stressByEngine = Object.fromEntries(['chromium', 'firefox', 'webkit'].map((engine) => [engine, stress[engine] ?? null]))
  const diffCheck = docker?.gitDiffCheck ?? null
  const validation = evaluateRunContract({ run, docker, audit, playwright, stressByEngine, privacy, manifest, diffCheck })
  return {
    schemaVersion: 2,
    generatedAt: new Date().toISOString(),
    run: {
      runId: run.runId ?? null,
      commit: run.commit ?? null,
      status: validation.status,
      startedAt: run.startedAt ?? null,
      endedAt: run.endedAt ?? null,
      fatalError: run.fatalError ?? null,
      environment: run.environment ?? {},
    },
    contract: { status: validation.status, passed: validation.passed, reasons: validation.reasons },
    commands: commandRows(run, docker),
    browsers,
    browserTests: { total: tests.length, tests: tests.map(({ project, title, status, durationMs, resultCount }) => ({ project, title, status, durationMs, resultCount })) },
    bundle: run.bundle ?? null,
    stress: Object.fromEntries(Object.entries(stressByEngine).map(([engine, result]) => [engine, result ? {
      status: result.status,
      runId: result.runId,
      commit: result.commit,
      finishedAt: result.finishedAt,
      repeated4096: result.repeated4096,
      resolutionExports: result.resolutionExports,
      cancelRetry: result.cancelRetry,
      inFlightChanges: result.inFlightChanges,
      denseGuard: result.denseGuard,
      externalRequestCount: result.externalRequestCount,
      errors: result.errors,
      memory: run.memorySessions?.find((item) => item.project === engine) ?? null,
    } : null])),
    security: auditSummary(audit),
    docker: {
      status: docker?.status ?? 'blocked',
      runId: docker?.runId ?? null,
      commit: docker?.commit ?? null,
      projectName: docker?.projectName ?? null,
      dockerServer: docker?.steps?.preflight?.summary ?? 'not queried',
      resources: docker?.steps?.resources?.summary ?? 'not observed',
      composeVersion: docker?.steps?.composeVersion?.summary ?? 'not queried',
      appImage: docker?.images?.app ?? null,
      qaImage: docker?.images?.qa ?? null,
      compose: docker?.compose ?? null,
      blocker: docker?.blocker ?? null,
      reportGeneration: docker?.reportGeneration?.status ?? 'not recorded',
      portableReport: docker?.portableReport?.status ?? 'not recorded',
      notRunRemotely: docker?.notRunRemotely === true,
    },
    gates: validation.gates,
    gateSummary: validation.gateSummary,
    privacy: {
      ...(run.privacy ?? { userContentUploaded: null, externalRequestsInStress: [] }),
      observations: privacy,
    },
    manifest: manifest ? {
      schemaVersion: manifest.schemaVersion,
      runId: manifest.runId,
      commit: manifest.commit,
      baseCommit: manifest.baseCommit,
      startedAt: manifest.startedAt,
      finishedAt: manifest.finishedAt,
      workspace: manifest.workspace,
      packageLockSha256: manifest.packageLockSha256,
      auditSha256: manifest.auditSha256 ?? null,
      projectName: manifest.projectName,
      appImageId: manifest.appImageId,
      qaImageId: manifest.qaImageId,
      appRevision: manifest.appRevision,
      appRunId: manifest.appRunId,
      dist: manifest.dist,
      evidence: manifest.evidence,
    } : null,
    artifacts: artifactFiles,
    limitations: [
      'Automated Playwright and Linux results do not establish physical iPhone or Android compatibility.',
      'Cgroup measurements cover the QA service process tree only; they are not total browser, GPU, VM or phone memory.',
      'qrcode@1.5.4 does not emit an explicit ECI segment; software decoding does not prove physical reader behavior.',
      'License metadata is an inventory, not a legal opinion.',
    ],
  }
}

function number(value, digits = 2) {
  return Number.isFinite(value) ? value.toFixed(digits) : 'not available'
}

function statusClass(status) {
  return String(status ?? 'unknown').toLowerCase().replace(/[^a-z0-9-]/gu, '-')
}

export function renderHtml(model, { portable = false, screenshots = [] } = {}) {
  const rowLog = (command) => portable ? 'omitted from portable package' : command.log ? `<a href="../${esc(command.log)}">log</a>` : 'not recorded'
  const commandRowsHtml = model.commands.map((command) => `<tr><td>${esc(command.area)}</td><th scope="row">${esc(command.id)}</th><td><span class="badge ${statusClass(command.status)}">${esc(readableStatus(command.status))}</span></td><td>${esc(command.exitCode ?? '—')}</td><td><code>${esc(Array.isArray(command.command) ? command.command.join(' ') : command.command ?? 'not recorded')}</code></td><td>${rowLog(command)}</td></tr>`).join('')
  const browserRows = Object.entries(model.browsers).map(([name, item]) => `<tr><th scope="row">${esc(name)}</th><td>${esc(item.version ?? 'unavailable')}</td><td>${esc(readableStatus(item.availability))}</td><td>${item.passed}</td><td>${item.failed}</td><td>${item.skipped}</td><td>${item.total}</td></tr>`).join('')
  const bundleRows = model.bundle ? `
    <tr><th scope="row">Initial entry (Vite)</th><td>${number(model.bundle.initial.entryViteGzipKB)} kB</td><td>informational entry value</td></tr>
    <tr><th scope="row">Initial graph (Vite gzip)</th><td>${number(model.bundle.initial.graphViteGzipKB)} kB</td><td><span class="badge ${statusClass(model.bundle.budgets.initial.status)}">${esc(readableStatus(model.bundle.budgets.initial.status))}</span> · max ${model.bundle.budgets.initial.limitKB} kB</td></tr>
    <tr><th scope="row">Initial graph zlib level 9</th><td>${model.bundle.initial.zlibLevel9InformationalBytes ?? 'not available'} B</td><td>informational only</td></tr>
    <tr><th scope="row">Deferred JS zlib level 9</th><td>${model.bundle.deferred.gzipLevel9Bytes ?? 'not available'} B</td><td><span class="badge ${statusClass(model.bundle.budgets.deferred.status)}">${esc(readableStatus(model.bundle.budgets.deferred.status))}</span> · max 75,000 B</td></tr>` : '<tr><td colspan="3">Build or bundle evidence is absent.</td></tr>'
  const stressRows = Object.entries(model.stress).map(([engine, value]) => {
    const memory = value?.memory
    const observed = memory?.observed?.cgroupPeakBytes ?? memory?.observed?.sampledCurrentPeakBytes
    const repeats = value?.repeated4096?.filter((entry) => entry?.artifact?.decodedExactly).length ?? 0
    const cancels = value?.cancelRetry?.filter((entry) => entry?.canceled && entry?.retry?.artifact?.decodedExactly).length ?? 0
    const changes = value?.inFlightChanges?.filter((entry) => entry?.canceled && entry?.retry?.artifact?.decodedExactly).length ?? 0
    return `<tr><th scope="row">${esc(engine)}</th><td>${esc(readableStatus(value?.status ?? 'blocked'))}</td><td>${repeats}/10</td><td>${cancels}/5</td><td>${changes}/5</td><td>${Number.isFinite(observed) ? `${(observed / 1048576).toFixed(1)} MiB` : 'not observed'}</td><td>${memory?.observed?.sampleCount ?? 0}</td><td>${esc(JSON.stringify(memory?.afterRecovery?.events ?? {}))}</td></tr>`
  }).join('')
  const gateRows = model.gates.map((gate) => `<tr><th scope="row">${esc(gate.criterion)}</th><td><span class="badge ${statusClass(gate.status)}">${esc(gate.status)}</span></td><td>${esc(gate.owner)}</td><td>${esc(gate.date ?? 'not recorded')}</td><td><code>${esc(gate.referenceCommit ?? 'not recorded')}</code></td><td>${esc(gate.environment)}</td><td>${esc(gate.evidence)}</td><td>${esc(gate.limitations)}</td><td>${esc(gate.pending ?? 'none')}</td></tr>`).join('')
  const audit = model.security
  const screenshotSection = portable
    ? screenshots.length ? `<div class="screenshots">${screenshots.map((item) => `<figure><img alt="${esc(item.alt)}" src="${item.dataUri}"><figcaption>${esc(item.alt)} · fixture sintético</figcaption></figure>`).join('')}</div>` : '<p>No se incluyeron capturas.</p>'
    : `<ul>${(model.artifacts ?? []).filter((item) => item.path.startsWith('screenshots/')).map((item) => `<li><a href="../${esc(item.path)}">${esc(basename(item.path))}</a> — ${item.bytes} B · SHA-256 ${esc(item.sha256)}</li>`).join('')}</ul>`
  const artifactNotes = portable
    ? '<p>Esta copia no contiene logs completos, videos, traces ni rutas de artifacts omitidos. La evidencia pesada permanece en la ubicación local original.</p>'
    : `<ul>${(model.manifest?.evidence ?? []).map((item) => `<li><code>${esc(item.path)}</code> — ${item.bytes} B · SHA-256 <code>${esc(item.sha256)}</code></li>`).join('')}</ul>`
  const commandRows = commandRowsHtml || '<tr><td colspan="6">No se registraron comandos.</td></tr>'
  const styles = `:root{color-scheme:light;--ink:#18302d;--muted:#5c706c;--line:#d8e2df;--paper:#f6f9f7;--surface:#fff;--pass:#176b4d;--pass-bg:#e7f5ed;--fail:#a32929;--fail-bg:#fceaea;--blocked:#79591b;--blocked-bg:#fff4d6}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.55 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}header,main,footer{max-width:1200px;margin:auto;padding:24px}header{padding-top:36px}h1{font-size:clamp(1.8rem,4vw,2.7rem);line-height:1.15}h2{font-size:1.35rem;line-height:1.2}section{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:22px;margin:18px 0;overflow:hidden}nav{display:flex;gap:12px;flex-wrap:wrap}a{color:#116654}a:focus-visible{outline:3px solid #b15a22;outline-offset:3px}.muted,small{color:var(--muted)}.badge{display:inline-block;border-radius:999px;padding:3px 9px;font-size:.78rem;font-weight:750;white-space:nowrap}.passed,.pass{color:var(--pass);background:var(--pass-bg)}.failed,.fail{color:var(--fail);background:var(--fail-bg)}.blocked,.pending-orchestrator,.unknown{color:var(--blocked);background:var(--blocked-bg)}table{display:block;width:100%;overflow-x:auto;border-collapse:collapse;margin:12px 0}th,td{padding:9px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}thead th{font-size:.84rem;color:var(--muted)}tbody th{min-width:115px}code{overflow-wrap:anywhere}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}.metric{border:1px solid var(--line);border-radius:10px;padding:12px}.metric strong{display:block;font-size:1.1rem}.screenshots{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}.screenshots figure{margin:0}.screenshots img{display:block;width:100%;height:auto;border:1px solid var(--line);border-radius:10px}.screenshots figcaption{font-size:.9rem;color:var(--muted)}footer{color:var(--muted);font-size:.9rem}@media(max-width:600px){header,main,footer{padding:16px}section{padding:15px}}`
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QR Studio QA — ${esc(model.run.runId ?? 'run')}</title><style>${styles}</style></head><body>
<header><p class="muted">QR Studio · Sprint 005 · ${portable ? 'Portable offline QA review' : 'Containerized Quality Engineering'}</p><h1>QA Harness Hardening</h1><p>Run <code>${esc(model.run.runId ?? 'unknown')}</code> · commit <code>${esc(model.run.commit ?? 'unknown')}</code></p><p><span class="badge ${statusClass(model.contract.status)}">${esc(readableStatus(model.contract.status))}</span> · ${esc(model.run.startedAt ?? 'start unknown')} → ${esc(model.run.endedAt ?? 'end unknown')}</p>
<nav aria-label="Secciones del reporte"><a href="#environment">Entorno</a><a href="#commands">Comandos</a><a href="#browsers">Navegadores</a><a href="#bundle">Bundle</a><a href="#stress">Estrés y memoria</a><a href="#security">Seguridad</a><a href="#gates">Gates</a><a href="#artifacts">Evidencias</a></nav></header><main>
<section id="environment"><h2>Identidad y entorno</h2><div class="grid"><div class="metric"><strong>${esc(model.run.environment?.containerOsRelease ?? model.run.environment?.host?.platform ?? 'unknown')}</strong><span>OS</span></div><div class="metric"><strong>${esc(model.run.environment?.node ?? 'unknown')} · npm ${esc(model.run.environment?.npm ?? 'unknown')}</strong><span>Node / npm</span></div><div class="metric"><strong>${esc(model.run.environment?.playwright ?? 'unknown')}</strong><span>Playwright</span></div><div class="metric"><strong>${esc(model.run.environment?.host?.architecture ?? 'unknown')}</strong><span>Arquitectura QA</span></div></div>
<p>Checkout limpio al inicio: <code>${esc(String(model.manifest?.workspace?.clean ?? 'unknown'))}</code>; lockfile SHA-256: <code>${esc(model.manifest?.packageLockSha256 ?? 'missing')}</code>; base: <code>${esc(model.manifest?.baseCommit ?? 'missing')}</code>.</p><p>Docker: <code>${esc(model.docker.dockerServer)}</code>; Compose <code>${esc(model.docker.composeVersion)}</code>; recursos <code>${esc(model.docker.resources)}</code>.</p><p>Run ID del app: <code>${esc(model.manifest?.appRunId ?? 'missing')}</code>; revisión: <code>${esc(model.manifest?.appRevision ?? 'missing')}</code>; dist app / QA SHA-256: <code>${esc(model.manifest?.dist?.appSha256 ?? 'missing')}</code> / <code>${esc(model.manifest?.dist?.qaSha256 ?? 'missing')}</code>.</p><p>Imágenes: app <code>${esc(model.docker.appImage?.id ?? 'missing')}</code>; QA <code>${esc(model.docker.qaImage?.id ?? 'missing')}</code>. Red privada: <code>${esc(String(model.docker.compose?.privateNetworkConfigured ?? 'unknown'))}</code>; puertos publicados: <code>${esc(String(model.docker.compose?.publishedPortsConfigured ?? 'unknown'))}</code>; recursos restantes: <code>${esc(String(model.docker.compose?.resourcesStillRunning ?? 'unknown'))}</code>.</p></section>
<section id="commands"><h2>Comandos y resultados</h2><table><caption>Los estados corresponden solo a procesos observados en este Run ID.</caption><thead><tr><th>Área</th><th>Comando</th><th>Estado</th><th>Exit</th><th>Invocación</th><th>Log</th></tr></thead><tbody>${commandRows}</tbody></table>${model.contract.reasons.length ? `<h3>Razones de bloqueo o fallo</h3><ul>${model.contract.reasons.map((reason) => `<li><span class="badge ${statusClass(reason.status)}">${esc(readableStatus(reason.status))}</span> ${esc(reason.reason)}</li>`).join('')}</ul>` : '<p>Las condiciones automatizadas registradas pasaron.</p>'}</section>
<section id="browsers"><h2>Matriz Playwright</h2><table><thead><tr><th>Motor</th><th>Versión</th><th>Disponibilidad</th><th>Pass</th><th>Fail/Unknown</th><th>Skip</th><th>Total</th></tr></thead><tbody>${browserRows || '<tr><td colspan="7">Sin resultados de navegadores.</td></tr>'}</tbody></table><p>Los únicos skips permitidos son las capturas de revisión duplicadas en Firefox y WebKit. El reporte muestra los skips observados, incluso si no están autorizados.</p></section>
<section id="bundle"><h2>Presupuestos de JavaScript</h2><table><thead><tr><th>Grupo</th><th>Métrica</th><th>Gate</th></tr></thead><tbody>${bundleRows}</tbody></table>${model.bundle ? `<p>Método inicial: ${esc(model.bundle.method)}.</p><p>Archivos iniciales: <code>${esc((model.bundle.initial.files ?? []).map((item) => item.path).join(', ') || 'none')}</code>. Lazy files: <code>${esc((model.bundle.deferred.files ?? []).map((item) => item.path).join(', ') || 'none')}</code>.</p>` : ''}</section>
<section id="stress"><h2>Estrés y observación cgroup</h2><table><thead><tr><th>Motor</th><th>Estado</th><th>4096 px</th><th>Cancel/retry</th><th>Cambios en vuelo</th><th>Pico (alcance QA)</th><th>Muestras</th><th>OOM al recuperar</th></tr></thead><tbody>${stressRows || '<tr><td colspan="8">Sin sesiones de estrés.</td></tr>'}</tbody></table><p>El cgroup incluye el proceso del contenedor QA; no representa memoria exclusiva de pestaña ni memoria total del navegador, GPU, VM o teléfono. El muestreo puede perder picos entre intervalos. Los gates físicos permanecen bloqueados.</p></section>
<section id="security"><h2>Auditoría y privacidad</h2><div class="grid"><div class="metric"><strong>${esc(readableStatus(audit.status))}</strong><span>npm audit</span></div><div class="metric"><strong>${esc(audit.totals?.total ?? 'unknown')}</strong><span>Vulnerabilidades totales</span></div><div class="metric"><strong>${esc(audit.licenses?.packagesScanned ?? 'unknown')}</strong><span>Metadata de licencias revisada</span></div><div class="metric"><strong>${esc(model.privacy?.userContentUploaded === false ? 'No observado' : 'No verificado')}</strong><span>Contenido QR enviado</span></div></div><p>Registro <code>${esc(audit.registry ?? 'unknown')}</code>; fecha <code>${esc(audit.completedAt ?? 'unknown')}</code>; npm <code>${esc(audit.npmVersion ?? 'unknown')}</code>; lockfile SHA-256 <code>${esc(audit.lockfileSha256 ?? 'missing')}</code>; proceso exit <code>${esc(audit.processExitCode ?? 'unknown')}</code>.</p><p>Severidades: <code>${esc(JSON.stringify(audit.totals ?? {}))}</code>. Errores audit: <code>${esc(audit.error ?? 'ninguno')}</code>. La metadata de licencia no es un dictamen legal.</p><p>Observaciones de privacidad por motor: <code>${esc(JSON.stringify(model.privacy?.externalRequestsInStress ?? []))}</code>; almacenamiento persistente revisado en los tres motores.</p></section>
<section id="gates"><h2>Matriz de aceptación</h2><table><thead><tr><th>Criterio</th><th>Estado</th><th>Responsable</th><th>Fecha</th><th>Commit</th><th>Entorno</th><th>Evidencia</th><th>Limitación</th><th>Pendiente</th></tr></thead><tbody>${gateRows}</tbody></table><p>${model.gateSummary.pass} PASS · ${model.gateSummary.fail} FAIL · ${model.gateSummary.blocked} BLOCKED · ${model.gateSummary.waiverApproved} waivers.</p><p>CA-005-02/03/04/06/07/10 siguen BLOCKED hasta evidencia física/manual; este reporte no concede waivers.</p></section>
<section id="artifacts"><h2>Evidencias</h2>${screenshotSection}<p>Artefactos principales y SHA-256:</p>${artifactNotes}<p>Limitaciones:</p><ul>${model.limitations.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>${portable ? '<p>Reporte autónomo: estilos y capturas embebidos; sin CDN, scripts externos, logs, traces o enlaces rotos.</p>' : `<p>Reportes relacionados: <a href="report.json">JSON</a> · <a href="summary.md">Markdown</a>. Logs y trazas completos se mantienen bajo el directorio local de esta corrida.</p>`}</section>
</main><footer>Generado desde una única validación de evidencias del Run ID mostrado. Los hashes permiten verificar integridad de archivos; no constituyen firma ni prueba independiente de ejecución.</footer></body></html>`
}

export function renderSummary(model) {
  const lines = [
    '# QR Studio — Containerized QA run', '',
    `- Run ID: \`${model.run.runId ?? 'unknown'}\``,
    `- Commit: \`${model.run.commit ?? 'unknown'}\``,
    `- Estado automatizado: **${readableStatus(model.contract.status)}**`,
    `- Docker Compose: **${readableStatus(model.docker.status)}**`,
    `- npm audit: **${readableStatus(model.security.status)}** (${model.security.totals?.total ?? 'unknown'} findings)`,
    `- Gates: ${model.gateSummary.pass} PASS, ${model.gateSummary.fail} FAIL, ${model.gateSummary.blocked} BLOCKED, ${model.gateSummary.waiverApproved} waivers.`,
    '', '## Pruebas por motor', '', '| Motor | Versión | Pass | Fail | Skip | Total |', '|---|---|---:|---:|---:|---:|',
    ...Object.entries(model.browsers).map(([engine, result]) => `| ${engine} | ${result.version ?? 'unknown'} | ${result.passed} | ${result.failed} | ${result.skipped} | ${result.total} |`),
    '', '## Presupuestos', '', `- Inicial Vite: ${model.bundle?.initial?.graphViteGzipKB ?? 'missing'} kB; límite ${model.bundle?.budgets?.initial?.limitKB ?? 154.85} kB; estado ${readableStatus(model.bundle?.budgets?.initial?.status)}.`,
    `- JavaScript diferido zlib nivel 9: ${model.bundle?.deferred?.gzipLevel9Bytes ?? 'missing'} B; límite 75000 B; estado ${readableStatus(model.bundle?.budgets?.deferred?.status)}.`,
    '', '## Gates', '', '| Criterio | Estado |', '|---|---|',
    ...model.gates.map((gate) => `| ${gate.criterion} | ${gate.status} |`),
    '', 'CA-005-02/03/04/06/07/10 requieren evidencia física/manual y permanecen bloqueados.',
  ]
  return `${lines.join('\n')}\n`
}

export async function generateReport({ runPath, artifactRoot, manifestPath, dockerPath } = {}) {
  const runFile = resolve(runPath ?? join(artifactRoot ?? '.qa-artifacts/runs', 'run.json'))
  const root = resolve(artifactRoot ?? runFile.replace(/[/\\]run\.json$/u, ''))
  const run = await readJson(runFile)
  if (!run) throw new Error('QA run record is missing or invalid; report generation fails closed.')
  const manifest = await readJson(manifestPath ?? join(root, 'run-manifest.json'))
  const docker = await readJson(dockerPath ?? join(root, 'docker-execution.json')) ?? run.docker ?? {}
  const audit = await readJson(join(root, 'audit.json'))
  const playwright = await readJson(join(root, 'playwright-results.json'))
  const stress = {}
  const privacy = {}
  for (const engine of ['chromium', 'firefox', 'webkit']) {
    stress[engine] = await readJson(join(root, 'stress', `${engine}.json`))
    privacy[engine] = await readJson(join(root, 'privacy', `${engine}.json`))
  }
  const artifactHashes = new Map((manifest?.evidence ?? []).map((item) => [item.path, item.sha256]))
  const artifacts = (await listFiles(root)).map((item) => ({ ...item, sha256: artifactHashes.get(item.path) ?? null }))
  const model = createModel({ run, docker, audit, manifest, playwright, stress, privacy, artifactFiles: artifacts })
  const outputDirectory = join(root, 'reports')
  await mkdir(outputDirectory, { recursive: true })
  const json = join(outputDirectory, 'report.json')
  const markdown = join(outputDirectory, 'summary.md')
  const html = join(outputDirectory, 'index.html')
  await writeFile(json, `${JSON.stringify(model, null, 2)}\n`)
  await writeFile(markdown, renderSummary(model))
  await writeFile(html, renderHtml(model))
  const outputs = []
  for (const name of ['index.html', 'report.json', 'summary.md']) {
    const path = join(outputDirectory, name)
    const info = await stat(path)
    const bytes = await readFile(path)
    outputs.push({ name, bytes: info.size, sha256: createHash('sha256').update(bytes).digest('hex') })
  }
  return { model, outputs, html, json, markdown }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [runPath, artifactRoot, repoRoot, manifestPath, dockerPath] = process.argv.slice(2)
  const result = await generateReport({ runPath, artifactRoot, repoRoot, manifestPath, dockerPath })
  process.stdout.write(JSON.stringify({ runId: result.model.run.runId, status: result.model.contract.status, outputs: result.outputs }) + '\n')
  if (result.model.contract.status !== 'passed') process.exitCode = 1
}

export { createModel }
