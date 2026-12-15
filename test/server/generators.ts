import { expect, test } from 'vitest'
import { app } from './utils'

test('typescript generator route', async () => {
  const res = await app.inject({
    method: 'GET',
    path: '/generators/typescript',
  })
  expect(res.statusCode).toBe(200)
  expect(res.headers['content-type']).toContain('text/plain')
  expect(res.body).toContain('public: {')
  expect(res.body).toContain('users: {')
  expect(res.body).toContain('meme_status:')
})

test('go generator route', async () => {
  const res = await app.inject({
    method: 'GET',
    path: '/generators/go',
  })
  expect(res.statusCode).toBe(200)
  expect(res.headers['content-type']).toContain('text/plain')
  expect(res.body).toContain('type PublicUsersSelect struct')
})

test('swift generator route', async () => {
  const res = await app.inject({
    method: 'GET',
    path: '/generators/swift',
  })
  expect(res.statusCode).toBe(200)
  expect(res.headers['content-type']).toContain('text/plain')
  expect(res.body).toContain('struct UsersSelect')
})

test('generator routes with includedSchemas parameter', async () => {
  const res = await app.inject({
    method: 'GET',
    path: '/generators/typescript?included_schemas=private',
  })
  expect(res.statusCode).toBe(200)
  expect(res.headers['content-type']).toContain('text/plain')
  // the only schema is excluded database should be empty
  expect(res.body).toContain('Database = {}')
})

test('generator routes treat an empty included_schemas as no filter', async () => {
  const { body: unfiltered } = await app.inject({ method: 'GET', path: '/generators/typescript' })
  const { statusCode, body } = await app.inject({
    method: 'GET',
    path: '/generators/typescript',
    query: { included_schemas: '' },
  })
  expect(statusCode).toBe(200)
  expect(body).not.toContain('Database = {}')
  expect(body).toBe(unfiltered)
})

test('invalid generator route', async () => {
  const res = await app.inject({
    method: 'GET',
    path: '/generators/openapi',
  })
  expect(res.statusCode).toBe(404)
})
