import { expect, test, vi } from 'vitest'
import Fastify from 'fastify'
import pg from 'pg'
import triggerRoutes from '../../src/server/routes/triggers.js'
import policyRoutes from '../../src/server/routes/policies.js'

const triggerParams = {
  name: 'trg',
  table: 'users',
  function_name: 'fn',
  activation: 'BEFORE',
  events: ['INSERT'],
}
const policyParams = { name: 'pol', table: 'users' }

test.each([
  {
    path: '/triggers',
    payload: { ...triggerParams, activation: null },
    field: 'trigger activation',
  },
  {
    path: '/triggers',
    payload: { ...triggerParams, orientation: false },
    field: 'trigger orientation',
  },
  {
    path: '/triggers',
    payload: { ...triggerParams, events: [['INSERT']] },
    field: 'trigger event',
  },
  {
    path: '/policies',
    payload: { ...policyParams, action: { toString: 1, valueOf: 2 } },
    field: 'policy action',
  },
  { path: '/policies', payload: { ...policyParams, command: 1 }, field: 'policy command' },
])('returns 400 for an invalid $field before querying', async ({ path, payload, field }) => {
  const query = vi.spyOn(pg.Pool.prototype, 'query').mockImplementation(() => {
    throw new Error('Unexpected database query')
  })
  const app = Fastify()
  await app.register(triggerRoutes, { prefix: '/triggers' })
  await app.register(policyRoutes, { prefix: '/policies' })
  try {
    const response = await app.inject({
      method: 'POST',
      url: path,
      headers: { pg: 'postgresql://postgres:postgres@127.0.0.1:1/postgres?sslmode=disable' },
      payload,
    })
    expect(response.statusCode).toBe(400)
    expect(response.json().error).toContain(`Invalid ${field}`)
    expect(query).not.toHaveBeenCalled()
  } finally {
    await app.close()
    query.mockRestore()
  }
})
