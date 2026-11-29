import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { hashDirectory } from './run-identity.mjs'

const [directory = 'dist', outputPath = 'qa-dist-manifest.json', commit = 'unknown', runId = 'unassigned'] = process.argv.slice(2)
const tree = await hashDirectory(resolve(directory))
const manifest = { schemaVersion: 1, commit, runId, distSha256: tree.sha256, files: tree.files }
await writeFile(resolve(outputPath), `${JSON.stringify(manifest, null, 2)}\n`, { flag: 'wx' })
process.stdout.write(JSON.stringify({ distSha256: tree.sha256, files: tree.files.length }) + '\n')
