import { expect, test, describe } from 'vitest'
import PostgresMetaPolicies from '../../src/lib/PostgresMetaPolicies.js'
import PostgresMetaTriggers from '../../src/lib/PostgresMetaTriggers.js'

// These classes build SQL strings and hand them to the query function.
// A capturing query function lets us assert on the generated SQL without a
// database: fields that are interpolated raw must never let a second
// statement into the generated SQL.
const capturingQuery = () => {
  const sqls: string[] = []
  const query = async (sql: string) => {
    sqls.push(sql)
    return { data: [], error: null }
  }
  return { sqls, query: query as any }
}

describe('trigger enum validation', () => {
  test('rejects an activation that tries to append a second statement', async () => {
    const { sqls, query } = capturingQuery()
    const res = await new PostgresMetaTriggers(query).create({
      name: 'trg',
      schema: 'public',
      table: 'users',
      function_schema: 'public',
      function_name: 'fn',
      activation: 'BEFORE INSERT ON users; DROP TABLE users; --',
      events: ['INSERT'],
    } as any)
    expect(res.error).not.toBeNull()
    expect(sqls).toHaveLength(0)
  })

  test('rejects an event that tries to append a second statement', async () => {
    const { sqls, query } = capturingQuery()
    const res = await new PostgresMetaTriggers(query).create({
      name: 'trg',
      schema: 'public',
      table: 'users',
      function_schema: 'public',
      function_name: 'fn',
      activation: 'BEFORE',
      events: ['INSERT ON users; DROP TABLE users; --'],
    } as any)
    expect(res.error).not.toBeNull()
    expect(sqls).toHaveLength(0)
  })

  test('rejects an orientation that is not ROW or STATEMENT', async () => {
    const { sqls, query } = capturingQuery()
    const res = await new PostgresMetaTriggers(query).create({
      name: 'trg',
      schema: 'public',
      table: 'users',
      function_schema: 'public',
      function_name: 'fn',
      activation: 'BEFORE',
      events: ['INSERT'],
      orientation: 'ROW; DROP TABLE users; --',
    } as any)
    expect(res.error).not.toBeNull()
    expect(sqls).toHaveLength(0)
  })

  test('rejects an event using a vertical tab as whitespace', async () => {
    const { sqls, query } = capturingQuery()
    const res = await new PostgresMetaTriggers(query).create({
      name: 'trg',
      schema: 'public',
      table: 'users',
      function_schema: 'public',
      function_name: 'fn',
      activation: 'BEFORE',
      events: ['UPDATE\vOF\vname'],
    } as any)
    expect(res.error).not.toBeNull()
    expect(sqls).toHaveLength(0)
  })

  test('still builds SQL for valid values, including UPDATE OF', async () => {
    const { sqls, query } = capturingQuery()
    await new PostgresMetaTriggers(query).create({
      name: 'trg',
      schema: 'public',
      table: 'users',
      function_schema: 'public',
      function_name: 'fn',
      activation: 'BEFORE',
      events: ['UPDATE OF name, email'],
      orientation: 'ROW',
      function_args: [],
    } as any)
    expect(sqls[0]).toContain(
      'CREATE TRIGGER trg BEFORE UPDATE OF name, email ON public.users FOR EACH ROW'
    )
  })
})

describe('policy enum validation', () => {
  test('rejects an action that tries to append a second statement', async () => {
    const { sqls, query } = capturingQuery()
    const res = await new PostgresMetaPolicies(query).create({
      name: 'pol',
      table: 'users',
      schema: 'public',
      action: 'PERMISSIVE FOR ALL TO public; DROP TABLE users; --',
      command: 'ALL',
      roles: ['public'],
    } as any)
    expect(res.error).not.toBeNull()
    expect(sqls).toHaveLength(0)
  })

  test('rejects a command that is not a policy command', async () => {
    const { sqls, query } = capturingQuery()
    const res = await new PostgresMetaPolicies(query).create({
      name: 'pol',
      table: 'users',
      schema: 'public',
      action: 'PERMISSIVE',
      command: 'ALL; DROP TABLE users; --',
      roles: ['public'],
    } as any)
    expect(res.error).not.toBeNull()
    expect(sqls).toHaveLength(0)
  })

  test('still builds SQL for valid values', async () => {
    const { sqls, query } = capturingQuery()
    await new PostgresMetaPolicies(query).create({
      name: 'pol',
      table: 'users',
      schema: 'public',
      action: 'PERMISSIVE',
      command: 'SELECT',
      roles: ['public'],
    } as any)
    expect(sqls[0]).toContain('CREATE POLICY pol ON public.users')
    expect(sqls[0]).toContain('AS PERMISSIVE')
    expect(sqls[0]).toContain('FOR SELECT')
  })
})

const triggerParams = {
  name: 'trg',
  table: 'users',
  function_name: 'fn',
  activation: 'BEFORE',
  events: ['INSERT'],
}
const policyParams = { name: 'pol', table: 'users' }
const malformedValues = [
  { label: 'null', value: null },
  { label: 'number', value: 0 },
  { label: 'boolean', value: false },
  { label: 'array', value: [] },
  { label: 'object', value: { toString: 1, valueOf: 2 } },
]

describe('trigger enum input shapes', () => {
  test.each([{ label: 'missing', value: undefined }, ...malformedValues])(
    'rejects $label activation without querying',
    async ({ value }) => {
      const { sqls, query } = capturingQuery()
      const res = await new PostgresMetaTriggers(query).create({
        ...triggerParams,
        activation: value,
      } as any)
      expect(res.error?.message).toContain('Invalid trigger activation')
      expect(sqls).toHaveLength(0)
    }
  )

  test.each(malformedValues.filter(({ value }) => value !== null))(
    'rejects $label orientation without querying',
    async ({ value }) => {
      const { sqls, query } = capturingQuery()
      const res = await new PostgresMetaTriggers(query).create({
        ...triggerParams,
        orientation: value,
      } as any)
      expect(res.error?.message).toContain('Invalid trigger orientation')
      expect(sqls).toHaveLength(0)
    }
  )

  test.each([
    { label: 'missing', value: undefined },
    ...malformedValues,
    { label: 'string', value: 'INSERT' },
    { label: 'nested array', value: [['INSERT']] },
    { label: 'null element', value: [null] },
    { label: 'numeric element', value: [1] },
    { label: 'boolean element', value: [false] },
    { label: 'object element', value: [{ toString: 1, valueOf: 2 }] },
    { label: 'empty string element', value: [''] },
    { label: 'mixed valid and invalid elements', value: ['INSERT', ['UPDATE']] },
  ])('rejects $label events without querying', async ({ value }) => {
    const { sqls, query } = capturingQuery()
    const res = await new PostgresMetaTriggers(query).create({
      ...triggerParams,
      events: value,
    } as any)
    expect(res.error?.message).toContain('Invalid trigger event')
    expect(sqls).toHaveLength(0)
  })

  test.each([undefined, null, ''])('omits an absent orientation (%s)', async (orientation) => {
    const { sqls, query } = capturingQuery()
    await new PostgresMetaTriggers(query).create({ ...triggerParams, orientation } as any)
    expect(sqls[0]).toContain('CREATE TRIGGER trg BEFORE INSERT ON public.users')
    expect(sqls[0]).not.toContain('FOR EACH')
  })

  test.each([
    'UPDATE OF column_name1,column_name2',
    'UPDATE OF name ,\temail',
    'UPDATE OF "createdAt"',
    'UPDATE OF "odd""name","comma,name","semi;colon","--literal"',
    'update\tof café,\n名',
    '  UPDATE OF name  ',
  ])('accepts a valid column list: %s', async (event) => {
    const { sqls, query } = capturingQuery()
    await new PostgresMetaTriggers(query).create({
      ...triggerParams,
      activation: 'before',
      events: ['INSERT', event],
      orientation: 'row',
    })
    expect(sqls[0]).toContain(
      `CREATE TRIGGER trg before INSERT OR ${event} ON public.users FOR EACH row`
    )
  })

  test.each([
    'UPDATE OF',
    'UPDATE OF name,',
    'UPDATE OF ""',
    'UPDATE OF "unterminated',
    'UPDATE OF "name" extra',
    'UPDATE OF name /* comment */',
    'UPDATE OF table.name',
    'UPDATE OF "name"; SELECT 1',
    'UPDATE OF "bad\u0000name"',
  ])('rejects a malformed column list: %s', async (event) => {
    const { sqls, query } = capturingQuery()
    const res = await new PostgresMetaTriggers(query).create({ ...triggerParams, events: [event] })
    expect(res.error?.message).toContain('Invalid trigger event')
    expect(sqls).toHaveLength(0)
  })
})

describe('policy enum input shapes', () => {
  test.each(['action', 'command'])('validates %s without coercion', async (field) => {
    for (const { value } of malformedValues) {
      const { sqls, query } = capturingQuery()
      const res = await new PostgresMetaPolicies(query).create({
        ...policyParams,
        [field]: value,
      } as any)
      expect(res.error?.message).toContain(`Invalid policy ${field}`)
      expect(sqls).toHaveLength(0)
    }
  })

  test('preserves defaults and case-insensitive policy values', async () => {
    const { sqls, query } = capturingQuery()
    const policies = new PostgresMetaPolicies(query)
    await policies.create(policyParams)
    expect(sqls[0]).toContain('AS PERMISSIVE')
    expect(sqls[0]).toContain('FOR ALL')
    await policies.create({ ...policyParams, action: 'restrictive', command: 'select' })
    expect(sqls[2]).toContain('AS restrictive')
    expect(sqls[2]).toContain('FOR select')
  })
})
