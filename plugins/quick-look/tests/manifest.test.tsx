import { expect, test } from 'claude-code/testing'
import { parseManifest } from '../hooks/panel/manifest'

test('package.json and plugin.json give their name and version', async () => {
  expect(parseManifest('package.json', '{"name":"app","version":"1.2.0"}')).toEqual({ name: 'app', version: '1.2.0' })
  expect(parseManifest('.claude-plugin/plugin.json', '{"name":"mod"}')).toEqual({ name: 'mod', version: null })
  expect(parseManifest('package.json', '{"private":true}')).toBe(null)
  expect(parseManifest('package.json', 'not json')).toBe(null)
})

test('TOML manifests are read from their own table alone', async () => {
  const cargo = '[package]\nname = "tool"\nversion = "0.3.1"\n\n[dependencies]\nserde = { version = "1" }\n'
  expect(parseManifest('Cargo.toml', cargo)).toEqual({ name: 'tool', version: '0.3.1' })
  expect(parseManifest('Cargo.toml', '[package]\nname = "tool"\nversion.workspace = true\n')).toEqual({ name: 'tool', version: null })
  expect(parseManifest('Cargo.toml', '[workspace]\nmembers = ["a"]\n')).toBe(null)
  expect(parseManifest('pyproject.toml', '[tool.ruff]\nname = "no"\n[project]\nname = "lib"\nversion = "2.0"\n')).toEqual({ name: 'lib', version: '2.0' })
  expect(parseManifest('pyproject.toml', "[tool.poetry]\nname = 'old'\nversion = '1.0'\n")).toEqual({ name: 'old', version: '1.0' })
})

test("pom.xml gives the project's own artifact, never its parent's or a dependency's", async () => {
  const pom = `<?xml version="1.0"?><project>
    <parent><artifactId>parent</artifactId><version>3.0</version></parent>
    <artifactId>portal</artifactId><version>1.4.0</version>
    <dependencies><dependency><artifactId>dep</artifactId><version>9</version></dependency></dependencies></project>`
  expect(parseManifest('pom.xml', pom)).toEqual({ name: 'portal', version: '1.4.0' })
  const inherited = '<project><parent><artifactId>p</artifactId><version>3.0</version></parent><artifactId>child</artifactId><build><plugins><plugin><version>2</version></plugin></plugins></build></project>'
  expect(parseManifest('pom.xml', inherited)).toEqual({ name: 'child', version: null })
  expect(parseManifest('pom.xml', '<project><artifactId>a</artifactId><version>${revision}</version></project>')).toEqual({ name: 'a', version: null })
})

test('go.mod gives the last part of the module path, with no version', async () => {
  expect(parseManifest('go.mod', 'module github.com/owner/app\n\ngo 1.23\n')).toEqual({ name: 'app', version: null })
  expect(parseManifest('go.mod', 'module github.com/owner/app/v2\n')).toEqual({ name: 'app', version: null })
  expect(parseManifest('go.mod', 'go 1.23\n')).toBe(null)
})
