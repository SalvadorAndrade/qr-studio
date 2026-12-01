import { readFile, writeFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'

async function readText(path) {
  try { return (await readFile(path, 'utf8')).trim() } catch { return null }
}

function numeric(value) {
  if (value === null || value === 'max' || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

async function firstNumber(paths) {
  for (const path of paths) {
    const value = numeric(await readText(path))
    if (value !== null) return { path, value }
  }
  return { path: null, value: null }
}

async function readEvents(path) {
  const content = await readText(path)
  if (!content) return null
  return Object.fromEntries(content.split('\n').map((line) => {
    const [name, value] = line.trim().split(/\s+/u)
    return [name, Number(value)]
  }).filter(([name, value]) => name && Number.isFinite(value)))
}

async function locateCgroup() {
  const v2 = await readText('/sys/fs/cgroup/cgroup.controllers')
  if (v2 !== null) return { version: 2, root: '/sys/fs/cgroup' }
  const v1 = '/sys/fs/cgroup/memory'
  if (await readText(`${v1}/memory.usage_in_bytes`) !== null) return { version: 1, root: v1 }
  return null
}

async function sampleState(cgroup) {
  const { root, version } = cgroup
  if (version === 2) {
    const [current, peak, limit, swapCurrent, swapLimit, events, cpu, cpuMax] = await Promise.all([
      firstNumber([`${root}/memory.current`]), firstNumber([`${root}/memory.peak`]), firstNumber([`${root}/memory.max`]),
      firstNumber([`${root}/memory.swap.current`]), firstNumber([`${root}/memory.swap.max`]), readEvents(`${root}/memory.events`),
      readEvents(`${root}/cpu.stat`), readText(`${root}/cpu.max`),
    ])
    return { memoryCurrent: current.value, memoryPeak: peak.value, memoryLimit: limit.value, swapCurrent: swapCurrent.value, swapLimit: swapLimit.value, events, cpu, cpuMax }
  }
  const [current, peak, limit, memsw, memswLimit, failcnt] = await Promise.all([
    firstNumber([`${root}/memory.usage_in_bytes`]), firstNumber([`${root}/memory.max_usage_in_bytes`]),
    firstNumber([`${root}/memory.limit_in_bytes`]), firstNumber([`${root}/memory.memsw.usage_in_bytes`]),
    firstNumber([`${root}/memory.memsw.limit_in_bytes`]), firstNumber([`${root}/memory.failcnt`]),
  ])
  return { memoryCurrent: current.value, memoryPeak: peak.value, memoryLimit: limit.value, swapCurrent: memsw.value === null || current.value === null ? null : Math.max(0, memsw.value - current.value), swapLimit: memswLimit.value, events: failcnt.value === null ? null : { failcnt: failcnt.value }, cpu: null, cpuMax: null }
}

async function resetPeak(cgroup) {
  const path = cgroup.version === 2 ? `${cgroup.root}/memory.peak` : `${cgroup.root}/memory.max_usage_in_bytes`
  try {
    await writeFile(path, '0\n')
    return { attempted: true, accepted: true }
  } catch (error) {
    return { attempted: true, accepted: false, reason: error instanceof Error ? error.code ?? error.name : 'write-failed' }
  }
}

/** Measures the QA container cgroup. This does not measure a browser tab or a phone. */
export async function measureCgroupSession(run, { sampleMs = 100, baselineSeconds = 10, recoverySeconds = 60 } = {}) {
  const cgroup = await locateCgroup()
  if (!cgroup) {
    const start = Date.now()
    const command = await run()
    return { status: 'unavailable', reason: 'No readable cgroup memory controller was found.', command, baselineSeconds, recoverySeconds, elapsedMs: Date.now() - start }
  }

  const baselineSamples = []
  const baselineStart = Date.now()
  while (Date.now() - baselineStart < baselineSeconds * 1000) {
    const state = await sampleState(cgroup)
    if (state.memoryCurrent !== null) baselineSamples.push(state.memoryCurrent)
    await delay(Math.min(sampleMs, Math.max(1, baselineSeconds * 1000 - (Date.now() - baselineStart))))
  }
  const baseline = await sampleState(cgroup)
  const peakReset = await resetPeak(cgroup)
  const startState = await sampleState(cgroup)
  const sampled = []
  const sampleIntervals = []
  let previousSample = Date.now()
  let finished = false
  const sampler = (async () => {
    while (!finished) {
      await delay(sampleMs)
      if (finished) break
      const now = Date.now()
      sampleIntervals.push(now - previousSample)
      previousSample = now
      const state = await sampleState(cgroup)
      if (state.memoryCurrent !== null) sampled.push({ at: now, value: state.memoryCurrent })
    }
  })()

  const startedAt = new Date().toISOString()
  const started = Date.now()
  const command = await run()
  const commandDurationMs = Date.now() - started
  const commandEnd = await sampleState(cgroup)
  await delay(recoverySeconds * 1000)
  finished = true
  await sampler
  const afterRecovery = await sampleState(cgroup)
  const sampledPeak = sampled.reduce((peak, entry) => Math.max(peak, entry.value), startState.memoryCurrent ?? 0)
  const lifetimeCgroupPeakBytes = Math.max(commandEnd.memoryPeak ?? 0, afterRecovery.memoryPeak ?? 0) || null
  const sessionCgroupPeakBytes = peakReset.accepted ? Math.max(sampledPeak, lifetimeCgroupPeakBytes ?? 0) || null : null
  const intervalSorted = [...sampleIntervals].sort((a, b) => a - b)
  const percentile = (values, fraction) => values.length ? values[Math.min(values.length - 1, Math.floor((values.length - 1) * fraction))] : null

  return {
    status: command.exitCode === 0 ? 'measured' : 'measured-with-command-failure',
    cgroupVersion: cgroup.version,
    scope: 'QA service cgroup; includes runner, browser processes, workers, shared libraries and container allocations visible to this controller. Excludes app service cgroup, Docker Desktop VM total outside this cgroup, GPU allocations not charged here, and all physical iOS/Android memory.',
    startedAt,
    baselineSeconds,
    recoverySeconds,
    requestedSampleMs: sampleMs,
    actualSampleIntervalMs: { count: sampleIntervals.length, min: intervalSorted[0] ?? null, median: percentile(intervalSorted, 0.5), max: intervalSorted.at(-1) ?? null },
    baseline: { currentBytes: baseline.memoryCurrent, currentMinBytes: baselineSamples.length ? Math.min(...baselineSamples) : null, currentMaxBytes: baselineSamples.length ? Math.max(...baselineSamples) : null, events: baseline.events, cpu: baseline.cpu },
    observed: {
      sampledCurrentPeakBytes: sampledPeak || null,
      cgroupPeakBytes: sessionCgroupPeakBytes,
      cgroupLifetimePeakBytes: lifetimeCgroupPeakBytes,
      cgroupPeakReset: peakReset,
      sampleCount: sampled.length,
    },
    afterCommand: { currentBytes: commandEnd.memoryCurrent, cgroupPeakBytes: commandEnd.memoryPeak, swapCurrentBytes: commandEnd.swapCurrent, events: commandEnd.events, cpu: commandEnd.cpu },
    afterRecovery: { currentBytes: afterRecovery.memoryCurrent, cgroupPeakBytes: afterRecovery.memoryPeak, swapCurrentBytes: afterRecovery.swapCurrent, events: afterRecovery.events, cpu: afterRecovery.cpu },
    limits: { memoryMaxBytes: startState.memoryLimit, swapMaxBytes: startState.swapLimit, cpuMax: startState.cpuMax },
    commandDurationMs,
    command,
  }
}
