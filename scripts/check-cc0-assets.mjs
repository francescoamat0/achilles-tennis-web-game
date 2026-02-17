import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const repoRoot = path.resolve(__dirname, '..')
const assetsRoot = path.join(repoRoot, 'public', 'assets', 'cc0')
const registryFile = path.join(repoRoot, 'src', 'game', 'assets', 'cc0AssetRegistry.ts')
const byteBudget = 25 * 1024 * 1024
const ignoredBasenames = new Set(['.gitkeep'])
const allowedExtensionsByDomain = {
  audio: new Set(['.ogg', '.wav', '.mp3']),
  visual: new Set(['.png', '.jpg', '.jpeg', '.webp']),
}
const blockedExtensions = new Set([
  '.exe',
  '.dll',
  '.bat',
  '.cmd',
  '.ps1',
  '.msi',
  '.dmg',
  '.pkg',
  '.app',
  '.jar',
  '.so',
  '.dylib',
  '.bin',
  '.elf',
  '.php',
  '.py',
  '.rb',
  '.pl',
  '.sh',
  '.lua',
  '.js',
  '.ts',
  '.html',
  '.htm',
])

const registrySource = await fs.readFile(registryFile, 'utf8')
const registryMatches = [...registrySource.matchAll(/path:\s*'\/assets\/cc0\/([^']+)'/g)]
const registeredRelPaths = new Set(registryMatches.map((match) => match[1]))

const discovered = await walkFiles(assetsRoot)
const discoveredRelPaths = new Set()
let discoveredBytes = 0
const unregisteredFiles = []
const unsafeFiles = []

for (const entry of discovered) {
  if (ignoredBasenames.has(path.basename(entry.absolutePath))) {
    continue
  }

  const normalizedRelPath = toPosix(entry.relativePath)
  discoveredRelPaths.add(normalizedRelPath)
  discoveredBytes += entry.sizeBytes
  const safetyIssue = validateSafety(normalizedRelPath)
  if (safetyIssue) {
    unsafeFiles.push(safetyIssue)
  }
  if (!registeredRelPaths.has(normalizedRelPath)) {
    unregisteredFiles.push(normalizedRelPath)
  }
}

const missingRegisteredFiles = [...registeredRelPaths].filter((relPath) => !discoveredRelPaths.has(relPath))
for (const relPath of registeredRelPaths) {
  const safetyIssue = validateSafety(relPath)
  if (safetyIssue) {
    unsafeFiles.push(`registry:${safetyIssue}`)
  }
}

const violations = []

if (discoveredBytes > byteBudget) {
  violations.push(`CC0 asset budget exceeded: ${formatMb(discoveredBytes)} MB > ${formatMb(byteBudget)} MB`)
}
if (unregisteredFiles.length > 0) {
  violations.push(
    `Found ${unregisteredFiles.length} unregistered CC0 file(s): ${unregisteredFiles
      .map((file) => `'${file}'`)
      .join(', ')}`,
  )
}
if (missingRegisteredFiles.length > 0) {
  violations.push(
    `Registry points to ${missingRegisteredFiles.length} missing file(s): ${missingRegisteredFiles
      .map((file) => `'${file}'`)
      .join(', ')}`,
  )
}
if (unsafeFiles.length > 0) {
  violations.push(
    `Safety policy violation (${unsafeFiles.length}): ${unsafeFiles
      .slice(0, 12)
      .map((issue) => `'${issue}'`)
      .join(', ')}`,
  )
}

if (violations.length > 0) {
  console.error('[check-cc0-assets] FAILED')
  for (const violation of violations) {
    console.error(`- ${violation}`)
  }
  process.exit(1)
}

console.log('[check-cc0-assets] OK')
console.log(`- Registered assets: ${registeredRelPaths.size}`)
console.log(`- Discovered assets: ${discoveredRelPaths.size}`)
console.log(`- Size usage: ${formatMb(discoveredBytes)} MB / ${formatMb(byteBudget)} MB`)

async function walkFiles(rootDir) {
  const files = []
  const entries = await fs.readdir(rootDir, { withFileTypes: true })
  for (const entry of entries) {
    const absolutePath = path.join(rootDir, entry.name)
    if (entry.isDirectory()) {
      files.push(...(await walkFiles(absolutePath)))
      continue
    }

    if (!entry.isFile()) {
      continue
    }

    const stats = await fs.stat(absolutePath)
    files.push({
      absolutePath,
      relativePath: path.relative(assetsRoot, absolutePath),
      sizeBytes: stats.size,
    })
  }
  return files
}

function toPosix(filePath) {
  return filePath.split(path.sep).join('/')
}

function formatMb(bytes) {
  return (bytes / (1024 * 1024)).toFixed(2)
}

function validateSafety(relPath) {
  const ext = path.extname(relPath).toLowerCase()
  const domain = relPath.split('/')[0]
  const allowedForDomain = allowedExtensionsByDomain[domain]
  if (!allowedForDomain) {
    return `${relPath} (unknown domain '${domain}')`
  }

  if (!ext) {
    return `${relPath} (missing extension)`
  }

  if (blockedExtensions.has(ext)) {
    return `${relPath} (blocked extension '${ext}')`
  }

  if (!allowedForDomain.has(ext)) {
    return `${relPath} (extension '${ext}' not allowed in '${domain}')`
  }

  return null
}
