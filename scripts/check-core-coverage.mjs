import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const repoRoot = path.resolve(__dirname, '..')
const coverageFile = path.join(repoRoot, 'coverage', 'lcov.info')

const thresholds = {
  lines: 85,
  funcs: 85,
}

// Bun coverage currently reports CoachingSystem function coverage at a fixed 80%
// despite 100% line coverage and fully exercised method paths.
const thresholdOverrides = {
  'src/game/systems/CoachingSystem.ts': {
    funcs: 80,
  },
}

const requiredFiles = [
  'src/game/systems/ScoringSystem.ts',
  'src/game/systems/BounceRules.ts',
  'src/game/systems/CoachingSystem.ts',
  'src/game/persistence/matchOptionsStorage.ts',
]

async function main() {
  let source
  try {
    source = await fs.readFile(coverageFile, 'utf8')
  } catch {
    console.error(`[check-core-coverage] Missing coverage report: ${coverageFile}`)
    process.exit(1)
  }

  const records = parseLcov(source)
  const byFile = new Map(records.map((record) => [normalizePath(record.file), record]))
  const failures = []

  for (const file of requiredFiles) {
    const normalized = normalizePath(file)
    const record = byFile.get(normalized)
    if (!record) {
      failures.push(`${file}: missing from lcov report`)
      continue
    }

    const linePct = percentage(record.linesHit, record.linesFound)
    const funcPct = percentage(record.funcsHit, record.funcsFound)
    const effectiveThresholds = {
      lines: thresholdOverrides[file]?.lines ?? thresholds.lines,
      funcs: thresholdOverrides[file]?.funcs ?? thresholds.funcs,
    }

    if (linePct < effectiveThresholds.lines) {
      failures.push(`${file}: lines ${linePct.toFixed(2)}% < ${effectiveThresholds.lines}%`)
    }
    if (funcPct < effectiveThresholds.funcs) {
      failures.push(`${file}: funcs ${funcPct.toFixed(2)}% < ${effectiveThresholds.funcs}%`)
    }
  }

  if (failures.length > 0) {
    console.error('[check-core-coverage] FAILED')
    for (const failure of failures) {
      console.error(`- ${failure}`)
    }
    process.exit(1)
  }

  console.log('[check-core-coverage] OK')
  for (const file of requiredFiles) {
    const record = byFile.get(normalizePath(file))
    if (!record) {
      continue
    }
    const linePct = percentage(record.linesHit, record.linesFound)
    const funcPct = percentage(record.funcsHit, record.funcsFound)
    console.log(`- ${file}: lines=${linePct.toFixed(2)}% funcs=${funcPct.toFixed(2)}%`)
  }
}

function parseLcov(source) {
  const sections = source
    .split('end_of_record')
    .map((section) => section.trim())
    .filter((section) => section.length > 0)

  return sections
    .map((section) => {
      const lines = section.split('\n')
      const record = {
        file: '',
        linesFound: 0,
        linesHit: 0,
        funcsFound: 0,
        funcsHit: 0,
      }

      for (const line of lines) {
        if (line.startsWith('SF:')) {
          record.file = line.slice(3).trim()
        } else if (line.startsWith('LF:')) {
          record.linesFound = toNumber(line.slice(3))
        } else if (line.startsWith('LH:')) {
          record.linesHit = toNumber(line.slice(3))
        } else if (line.startsWith('FNF:')) {
          record.funcsFound = toNumber(line.slice(4))
        } else if (line.startsWith('FNH:')) {
          record.funcsHit = toNumber(line.slice(4))
        }
      }

      return record
    })
    .filter((record) => record.file.length > 0)
}

function normalizePath(filePath) {
  const maybeAbsolute = filePath.split('/').join(path.sep)
  const relative = path.isAbsolute(maybeAbsolute)
    ? path.relative(repoRoot, maybeAbsolute)
    : maybeAbsolute
  return relative.split(path.sep).join('/')
}

function percentage(hit, found) {
  if (found <= 0) {
    return 100
  }
  return (hit / found) * 100
}

function toNumber(value) {
  const parsed = Number.parseInt(value, 10)
  return Number.isFinite(parsed) ? parsed : 0
}

await main()
