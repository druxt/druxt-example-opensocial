import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const config = require('../tools/commitlint.config.cjs')
const script = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '.gitlab',
  'scripts',
  'check-attribution.sh'
)

// The trailer's key, in pieces, so that this file passes the scan it tests.
const KEY = 'Co-authored' + '-by:'
const assistants = [
  `${KEY} Claude <noreply@example.org>`,
  `${KEY} Claude Code <code@example.org>`,
  `${KEY} Claude Opus 4.1 <model@example.org>`,
  `${KEY} Devin AI <bot@example.org>`,
  `${KEY} devin-ai-integration[bot] <bot@example.org>`,
  `${KEY} Copilot <copilot@example.org>`,
  `${KEY} Someone <bot@openai.com>`,
  `${KEY} Cursor Agent <agent@example.org>`,
]
const people = [
  `${KEY} Devin Smith <devin@example.org>`,
  `${KEY} Claude Dupont <claude.dupont@example.org>`,
  `${KEY} Alice Jones <alice@example.org>`,
]

describe('the commit message rule', () => {
  const rule = config.plugins[0].rules['no-ai-attribution']
  const allowed = (raw) => rule({ raw })[0]
  const ignored = (message) => config.ignores.some((ignore) => ignore(message))

  test.each(assistants)('rejects %s', (trailer) => {
    expect(allowed(`fix: a thing\n\n${trailer}\n`)).toBe(false)
  })

  test.each(people)('accepts %s', (trailer) => {
    expect(allowed(`fix: a thing\n\n${trailer}\n`)).toBe(true)
  })

  test('rejects a trailer that goes on over the next line', () => {
    const folded = `${KEY}\n ${assistants[5].slice(KEY.length + 1)}`
    expect(allowed(`fix: a thing\n\n${folded}\n`)).toBe(false)
    expect(ignored(`Merge branch feature into 0.x\n\n${folded}\n`)).toBe(false)
  })

  test('leaves a merge, a revert and a fixup unchecked for their format', () => {
    expect(config.defaultIgnores).toBe(false)
    expect(ignored('Merge branch feature into 0.x')).toBe(true)
    expect(ignored('Revert "fix: a thing"')).toBe(true)
    expect(ignored('fixup! fix: a thing')).toBe(true)
    expect(ignored('fix: a thing')).toBe(false)
  })

  test('checks a merge that has an attribution', () => {
    expect(ignored(`Merge branch feature into 0.x\n\n${assistants[5]}\n`)).toBe(false)
    expect(ignored(`Merge branch feature into 0.x\n\n${people[0]}\n`)).toBe(true)
  })
})

describe('the script the pipeline runs', () => {
  let repo
  beforeAll(() => {
    repo = mkdtempSync(join(tmpdir(), 'attribution-'))
    const git = (...args) => spawnSync('git', args, { cwd: repo, encoding: 'utf8' })
    git('init', '-q')
    git('config', 'user.name', 'A Person')
    git('config', 'user.email', 'person@example.org')
    git('config', 'commit.gpgsign', 'false')
    git('config', 'core.hooksPath', '/dev/null')
    writeFileSync(join(repo, 'file.txt'), 'text\n')
    git('add', '.')
    git('commit', '-q', '-m', 'chore: a start')
  })
  afterAll(() => rmSync(repo, { recursive: true, force: true }))

  /** Runs the script over a merge request description. */
  const check = (variables) =>
    spawnSync('bash', [script], {
      cwd: repo,
      encoding: 'utf8',
      env: { PATH: process.env.PATH, HOME: process.env.HOME, ...variables },
    })

  test.each(assistants)('rejects a description with %s', (trailer) => {
    expect(check({ MERGE_REQUEST_DESCRIPTION: `A change.\n\n${trailer}` }).status).toBe(1)
  })

  test.each(people)('accepts a description with %s', (trailer) => {
    expect(check({ MERGE_REQUEST_DESCRIPTION: `A change.\n\n${trailer}` }).status).toBe(0)
  })

  test('refuses a description GitLab cut short, which it cannot read to the end', () => {
    const cut = check({ CI_MERGE_REQUEST_DESCRIPTION: 'a'.repeat(2700), CI_MERGE_REQUEST_IID: '1' })
    expect(cut.status).toBe(2)
    expect(cut.stderr).toMatch(/cut at 2700 characters/)
    const whole = check({ CI_MERGE_REQUEST_DESCRIPTION: 'A change.', CI_MERGE_REQUEST_IID: '1' })
    expect(whole.status).toBe(0)
  })

  test('rejects a trailer that goes on over the next line', () => {
    const folded = assistants[1].replace(`${KEY} `, `${KEY}\n `)
    expect(check({ MERGE_REQUEST_DESCRIPTION: `A change.\n\n${folded}` }).status).toBe(1)
    const person = people[0].replace(`${KEY} `, `${KEY}\n `)
    expect(check({ MERGE_REQUEST_DESCRIPTION: `A change.\n\n${person}` }).status).toBe(0)
  })

  /** Runs the script with a file in the repository, then takes it out again. */
  const withFile = (text, then, name = 'notes.txt') => {
    const file = join(repo, name)
    const git = (...args) => spawnSync('git', args, { cwd: repo })
    writeFileSync(file, text)
    git('add', name)
    try {
      return then(file)
    } finally {
      git('rm', '--quiet', '--force', '--cached', name)
      rmSync(file, { force: true })
    }
  }

  test('rejects a tracked file with a trailer over two lines, and says where', () => {
    const folded = `One.\n${KEY}\n ${assistants[5].slice(KEY.length + 1)}\n`
    const result = withFile(folded, () => check({}))
    expect(result.status).toBe(1)
    expect(result.stdout).toContain('[FAIL] notes.txt:2:')
    expect(withFile(`${KEY}\n Alice Jones <alice@example.org>\n`, () => check({})).status).toBe(0)
  })

  test('rejects a tracked file with a generator over two lines, and says where', () => {
    const folded = ['One.', 'Generated' + ' by', ' Copilot', ''].join('\n')
    const result = withFile(folded, () => check({}))
    expect(result.status).toBe(1)
    expect(result.stdout).toContain('[FAIL] notes.txt:2:')
    const staged = withFile(folded, (file) => {
      writeFileSync(file, 'Nothing.\n')
      return check({})
    })
    expect(staged.status).toBe(1)
    const tool = ['Generated' + ' by', ' a script', ''].join('\n')
    expect(withFile(tool, () => check({})).status).toBe(0)
  })

  test.each(['café.txt', 'two\nlines.txt', 'back\\slash.txt'])('reads a file named %j', (name) => {
    expect(withFile(`${people[2]}\n`, () => check({}), name).status).toBe(0)
    const folded = `${KEY}\n ${assistants[5].slice(KEY.length + 1)}\n`
    expect(withFile(folded, () => check({}), name).status).toBe(1)
  })

  test('reads what is staged, when the file on disk has changed since', () => {
    const result = withFile(`${assistants[5]}\n`, (file) => {
      writeFileSync(file, 'Nothing.\n')
      return check({})
    })
    expect(result.status).toBe(1)
  })

  // The superuser can read a file nobody has leave to.
  const unlessRoot = process.getuid() === 0 ? test.skip : test
  unlessRoot('does not pass a file it has no leave to read', () => {
    const result = withFile('text\n', (file) => {
      chmodSync(file, 0)
      return check({})
    })
    expect(result.status).toBe(2)
    expect(result.stderr).toMatch(/cannot search the tracked files/)
  })

  test('does not pass a commit git cannot read', () => {
    const git = (...args) => spawnSync('git', args, { cwd: repo, encoding: 'utf8' }).stdout.trim()
    const base = git('rev-parse', 'HEAD')
    for (const name of ['two', 'three'])
      git('commit', '-q', '--allow-empty', '-m', `chore: ${name}`)
    const lost = git('rev-parse', 'HEAD~1')
    const objects = join(repo, '.git/objects', lost.slice(0, 2))
    rmSync(
      join(
        objects,
        readdirSync(objects).find((name) => name === lost.slice(2))
      ),
      { force: true }
    )
    const result = check({ ATTRIBUTION_BASE_SHA: base })
    git('update-ref', 'HEAD', base)
    expect(result.status).toBe(2)
    expect(result.stderr).toMatch(/cannot list the commits/)
  })

  test('does not pass files git cannot read', () => {
    const index = join(repo, 'broken-index')
    writeFileSync(index, 'not an index')
    const broken = check({ GIT_INDEX_FILE: index })
    rmSync(index)
    expect(broken.status).toBe(2)
    expect(broken.stderr).toMatch(/cannot list the tracked files/)
  })
})
