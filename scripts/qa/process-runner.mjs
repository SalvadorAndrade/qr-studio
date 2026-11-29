import { spawn as nodeSpawn } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'

export async function runProcess(command, args, {
  cwd = process.cwd(),
  env = process.env,
  timeoutMs = 10 * 60 * 1000,
  signal,
  logPath,
  spawnImpl = nodeSpawn,
  maxCapturedBytes = 1024 * 1024,
} = {}) {
  const startedAt = Date.now()
  let log = null
  let logError = null
  if (logPath) {
    try {
      await mkdir(dirname(logPath), { recursive: true })
      log = createWriteStream(logPath, { flags: 'wx' })
      await new Promise((resolve, reject) => {
        log.once('open', resolve)
        log.once('error', reject)
      })
      log.on('error', (error) => { logError = error })
    } catch (error) {
      log?.destroy()
      return { command: [command, ...args], status: 'failed', exitCode: null, signal: null, timedOut: false, aborted: false, error: error?.code ?? error?.name ?? 'log-open-failed', output: '', logPath }
    }
  }

  return new Promise((resolve) => {
    let child
    let timeout = null
    let abortGrace = null
    let outputBytes = 0
    let output = ''
    let spawnError = null
    let timedOut = false
    let aborted = false
    let settled = false

    const append = (chunk) => {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk))
      const remaining = maxCapturedBytes - outputBytes
      if (remaining > 0) {
        output += bytes.subarray(0, remaining).toString('utf8')
        outputBytes += Math.min(bytes.byteLength, remaining)
      }
      log?.write(bytes)
    }

    const finish = async (code, closeSignal, fallbackError = null) => {
      if (settled) return
      settled = true
      clearTimeout(timeout)
      clearTimeout(abortGrace)
      signal?.removeEventListener('abort', onAbort)
      if (log) await new Promise((resolveLog) => log.end(resolveLog))
      const error = spawnError ?? logError ?? fallbackError
      const status = timedOut ? 'timed-out'
        : aborted ? 'aborted'
          : error?.code === 'ENOENT' ? 'blocked'
            : error ? 'failed'
              : code === 0 ? 'passed' : 'failed'
      resolve({ command: [command, ...args], status, exitCode: Number.isInteger(code) ? code : null, signal: closeSignal ?? null, timedOut, aborted, error: error?.code ?? error?.name ?? null, output, logPath: logPath ?? null, durationMs: Date.now() - startedAt })
    }

    const kill = () => {
      if (!child || child.killed) return
      child.kill('SIGTERM')
      abortGrace = setTimeout(() => child.kill('SIGKILL'), 3000)
      abortGrace.unref?.()
    }
    const onAbort = () => { aborted = true; kill() }

    if (signal?.aborted) {
      aborted = true
      void finish(null, null)
      return
    }

    try {
      child = spawnImpl(command, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
      child.stdout?.on('data', append)
      child.stderr?.on('data', append)
      child.once('error', (error) => { spawnError = error; void finish(null, null, error) })
      child.once('close', (code, closeSignal) => { void finish(code, closeSignal) })
      signal?.addEventListener('abort', onAbort, { once: true })
      if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
        timeout = setTimeout(() => { timedOut = true; kill() }, timeoutMs)
        timeout.unref?.()
      }
    } catch (error) {
      spawnError = error
      void finish(null, null, error)
    }
  })
}
