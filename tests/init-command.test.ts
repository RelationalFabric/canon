import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'

const execFileAsync = promisify(execFile)

const repoRoot = resolve(import.meta.dirname, '..')
const canonCli = resolve(repoRoot, 'bin/canon')
const principlesSource = resolve(repoRoot, 'PRINCIPLES.md')

async function runInit(directory: string, extraArgs: string[] = []): Promise<string> {
  const { stdout } = await execFileAsync(
    process.execPath,
    ['--import', 'tsx', canonCli, 'init', '--directory', directory, '--no-workflows', ...extraArgs],
    { cwd: repoRoot },
  )
  return stdout
}

describe('canon init', () => {
  it('copies PRINCIPLES.md from the canon package root verbatim', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'canon-init-'))

    try {
      const output = await runInit(directory)
      expect(output).toContain('added: PRINCIPLES.md')

      const [expected, generated] = await Promise.all([
        readFile(principlesSource, 'utf8'),
        readFile(join(directory, 'PRINCIPLES.md'), 'utf8'),
      ])
      expect(generated).toBe(expected)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  }, 10_000)

  it('skips PRINCIPLES.md when it already exists unless --force is set', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'canon-init-skip-'))

    try {
      await runInit(directory)
      const firstPass = await readFile(join(directory, 'PRINCIPLES.md'), 'utf8')

      const skipOutput = await runInit(directory)
      expect(skipOutput).toContain('skipped: PRINCIPLES.md')
      expect(await readFile(join(directory, 'PRINCIPLES.md'), 'utf8')).toBe(firstPass)

      await runInit(directory, ['--force'])
      expect(await readFile(join(directory, 'PRINCIPLES.md'), 'utf8')).toBe(
        await readFile(principlesSource, 'utf8'),
      )
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  }, 20_000)
})
