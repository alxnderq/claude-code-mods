import type { EngineInterface } from 'claude-code'

/** The package a project's root declares. */
export type Manifest = { name: string; version: string | null }

/** Read in this order: the first that names a package wins. */
const MANIFESTS = ['package.json', '.claude-plugin/plugin.json', 'Cargo.toml', 'pyproject.toml', 'pom.xml', 'go.mod'] as const

/** A version written out; a placeholder such as `${revision}` says nothing. */
const manifest = (name: unknown, version: unknown): Manifest | null =>
  typeof name === 'string' && name ? { name, version: typeof version === 'string' && version && !version.includes('${') ? version : null } : null

const json = (text: string): Manifest | null => {
  try {
    const { name, version } = JSON.parse(text) as { name?: unknown; version?: unknown }
    return manifest(name, version)
  } catch {
    return null
  }
}

/** The `name` and `version` strings of the first of `tables` that names a package. */
const toml = (text: string, tables: readonly string[]): Manifest | null => {
  const lines = text.split(/\r?\n/).map(line => line.trim())
  for (const table of tables) {
    const start = lines.indexOf(`[${table}]`)
    if (start < 0) continue
    const rest = lines.slice(start + 1)
    const next = rest.findIndex(line => line.startsWith('['))
    const body = (next < 0 ? rest : rest.slice(0, next)).join('\n')
    const value = (key: string) => new RegExp(`^${key}\\s*=\\s*["']([^"']*)["']`, 'm').exec(body)?.[1]
    const found = manifest(value('name'), value('version'))
    if (found) return found
  }
  return null
}

/** The blocks of a `pom.xml` that name other artifacts than the project's own. */
const OTHERS = /<!--[\s\S]*?-->|<(parent|dependencies|dependencyManagement|build|profiles|reporting|properties|distributionManagement)>[\s\S]*?<\/\1>/g

const pom = (text: string): Manifest | null => {
  const own = text.replace(OTHERS, '')
  const value = (tag: string) => new RegExp(`<${tag}>\\s*([^<]*?)\\s*</${tag}>`).exec(own)?.[1]
  return manifest(value('artifactId'), value('version'))
}

/** `go.mod` declares no version; a `/v2` at the end of the module path is not its name. */
const goMod = (text: string): Manifest | null => {
  const path = /^module\s+(\S+)/m.exec(text)?.[1]?.replace(/\/v\d+$/, '')
  return manifest(path?.split('/').at(-1), null)
}

export const parseManifest = (file: (typeof MANIFESTS)[number], text: string): Manifest | null => {
  if (file.endsWith('.json')) return json(text)
  if (file === 'Cargo.toml') return toml(text, ['package'])
  if (file === 'pyproject.toml') return toml(text, ['project', 'tool.poetry'])
  return file === 'pom.xml' ? pom(text) : goMod(text)
}

/** (A function declaration: the engine follows `$` past an import only into one.) */
export async function readManifest($: EngineInterface, root: string): Promise<Manifest | null> {
  // All asked at once: this runs beside git on every look at the project.
  const texts = await Promise.all(MANIFESTS.map(file => $.fs.read(`${root}/${file}`).then(String, () => null)))
  for (const [i, file] of MANIFESTS.entries()) {
    const text = texts[i]
    const found = typeof text === 'string' ? parseManifest(file, text) : null
    if (found) return found
  }
  return null
}
