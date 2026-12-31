import { describe, expect, test } from 'vitest'
import { languages } from '@supabase/typegen'
import { Deparse, Format, Parse } from '../src/lib/Parser.js'
import { build } from '../src/server/app.js'
import { IN_PROCESS_GENERATOR_LANGUAGES } from '../src/server/routes/index.js'

describe('lazy-loaded optional dependencies', () => {
  test('IN_PROCESS_GENERATOR_LANGUAGES matches @supabase/typegen in-process languages', () => {
    const registryInProcess = languages.filter((l) => l.inProcess).map((l) => l.name)
    expect([...IN_PROCESS_GENERATOR_LANGUAGES]).toEqual(registryInProcess)
  })

  test('sentry skips initialization when SENTRY_DSN is empty', async () => {
    const sentryModule = await import('../src/server/sentry.js')
    if (!process.env.SENTRY_DSN) {
      expect(sentryModule.default).toBeUndefined()
    }
  })

  test('Parser lazily loads pgsql-parser for Parse and Deparse', async () => {
    const parsed = await Parse('SELECT 1 AS a')
    expect(parsed.error).toBeNull()
    expect(parsed.data).toBeTruthy()

    const deparsed = await Deparse(parsed.data!)
    expect(deparsed.error).toBeNull()
    expect(deparsed.data).toBe('SELECT 1 AS a')
  })

  test('Parser lazily loads prettier and prettier-plugin-sql for Format', async () => {
    const formatted = await Format("SELECT id,name FROM users WHERE status='ACTIVE'")
    expect(formatted.error).toBeNull()
    expect(formatted.data).toBe(
      "SELECT\n  id,\n  name\nFROM\n  users\nWHERE\n  status = 'ACTIVE'\n"
    )
  })

  test('generator routes return 404 for unknown and out-of-process languages', async () => {
    const app = build()
    try {
      const unknownRes = await app.inject({
        method: 'GET',
        path: '/generators/openapi',
        headers: { pg: 'postgres://postgres:postgres@localhost:5432/postgres' },
      })
      expect(unknownRes.statusCode).toBe(404)
      expect(unknownRes.json()).toEqual({ error: 'Not found' })

      const outOfProcessRes = await app.inject({
        method: 'GET',
        path: '/generators/dart',
        headers: { pg: 'postgres://postgres:postgres@localhost:5432/postgres' },
      })
      expect(outOfProcessRes.statusCode).toBe(404)
      expect(outOfProcessRes.json()).toEqual({ error: 'Not found' })
    } finally {
      await app.close()
    }
  })
})
