import { expect, test } from 'vitest'
import { PostgresMeta } from '../../src/lib'
import { PostgresTablePrivileges } from '../../src/lib/types'
import { pgMeta } from '../lib/utils'
import { app } from './utils'

test('list table privileges', async () => {
  const res = await app.inject({ method: 'GET', path: '/table-privileges' })
  expect(
    res
      .json<PostgresTablePrivileges[]>()
      .find(({ schema, name }) => schema === 'public' && name === 'todos')
  ).toMatchInlineSnapshot(
    { relation_id: expect.any(Number) },
    `
    {
      "kind": "table",
      "name": "todos",
      "privileges": [
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "INSERT",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "SELECT",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "UPDATE",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "DELETE",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "TRUNCATE",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "REFERENCES",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "TRIGGER",
        },
      ],
      "relation_id": Any<Number>,
      "schema": "public",
    }
  `
  )
})

test('revoke & grant table privileges', async () => {
  let res = await app.inject({ method: 'GET', path: '/table-privileges' })
  const { relation_id } = res
    .json<PostgresTablePrivileges[]>()
    .find(({ schema, name }) => schema === 'public' && name === 'todos')!

  res = await app.inject({
    method: 'DELETE',
    path: '/table-privileges',
    payload: [
      {
        relation_id,
        grantee: 'postgres',
        privilege_type: 'ALL',
      },
    ],
  })
  let privs = res.json<PostgresTablePrivileges[]>()
  expect(privs.length).toBe(1)
  expect(privs[0]).toMatchInlineSnapshot(
    { relation_id: expect.any(Number) },
    `
    {
      "kind": "table",
      "name": "todos",
      "privileges": [],
      "relation_id": Any<Number>,
      "schema": "public",
    }
  `
  )

  res = await app.inject({
    method: 'POST',
    path: '/table-privileges',
    payload: [
      {
        relation_id,
        grantee: 'postgres',
        privilege_type: 'ALL',
      },
    ],
  })
  privs = res.json<PostgresTablePrivileges[]>()
  expect(privs.length).toBe(1)
  expect(privs[0]).toMatchInlineSnapshot(
    { relation_id: expect.any(Number) },
    `
    {
      "kind": "table",
      "name": "todos",
      "privileges": [
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "TRIGGER",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "REFERENCES",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "TRUNCATE",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "DELETE",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "UPDATE",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "SELECT",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "INSERT",
        },
      ],
      "relation_id": Any<Number>,
      "schema": "public",
    }
  `
  )
})

test('revoke & grant table privileges w/ quoted table name', async () => {
  let res = await app.inject({
    method: 'POST',
    path: '/query',
    payload: {
      query: `create role r; create schema "s 1"; create table "s 1"."t 1"();`,
    },
  })
  if (res.json().error) {
    throw new Error(res.payload)
  }

  res = await app.inject({ method: 'GET', path: '/table-privileges' })
  const { relation_id } = res
    .json<PostgresTablePrivileges[]>()
    .find(({ schema, name }) => schema === 's 1' && name === 't 1')!

  res = await app.inject({
    method: 'POST',
    path: '/table-privileges',
    payload: [
      {
        relation_id,
        grantee: 'r',
        privilege_type: 'ALL',
      },
    ],
  })
  let privs = res.json<PostgresTablePrivileges[]>()
  expect(privs.length).toBe(1)
  expect(privs[0]).toMatchInlineSnapshot(
    { relation_id: expect.any(Number) },
    `
    {
      "kind": "table",
      "name": "t 1",
      "privileges": [
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "TRIGGER",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "REFERENCES",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "TRUNCATE",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "DELETE",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "UPDATE",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "SELECT",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "INSERT",
        },
        {
          "grantee": "r",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "TRIGGER",
        },
        {
          "grantee": "r",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "REFERENCES",
        },
        {
          "grantee": "r",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "TRUNCATE",
        },
        {
          "grantee": "r",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "DELETE",
        },
        {
          "grantee": "r",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "UPDATE",
        },
        {
          "grantee": "r",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "SELECT",
        },
        {
          "grantee": "r",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "INSERT",
        },
      ],
      "relation_id": Any<Number>,
      "schema": "s 1",
    }
  `
  )

  res = await app.inject({
    method: 'DELETE',
    path: '/table-privileges',
    payload: [
      {
        relation_id,
        grantee: 'r',
        privilege_type: 'ALL',
      },
    ],
  })
  privs = res.json<PostgresTablePrivileges[]>()
  expect(privs.length).toBe(1)
  expect(privs[0]).toMatchInlineSnapshot(
    { relation_id: expect.any(Number) },
    `
    {
      "kind": "table",
      "name": "t 1",
      "privileges": [
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "TRIGGER",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "REFERENCES",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "TRUNCATE",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "DELETE",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "UPDATE",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "SELECT",
        },
        {
          "grantee": "postgres",
          "grantor": "postgres",
          "is_grantable": false,
          "privilege_type": "INSERT",
        },
      ],
      "relation_id": Any<Number>,
      "schema": "s 1",
    }
  `
  )

  res = await app.inject({
    method: 'POST',
    path: '/query',
    payload: {
      query: `drop role r; drop schema "s 1" cascade;`,
    },
  })
  if (res.json().error) {
    throw new Error(res.payload)
  }
})

test.each([
  { grantee: `r'"%s`, quoted: `"r'""%s"` },
  { grantee: 'window', quoted: '"window"' },
])('grant & revoke table privileges w/ grantee $grantee', async ({ grantee, quoted }) => {
  let res = await app.inject({
    method: 'POST',
    path: '/query',
    payload: { query: `create role ${quoted};` },
  })
  if (res.json().error) {
    throw new Error(res.payload)
  }

  res = await app.inject({ method: 'GET', path: '/table-privileges' })
  const { relation_id } = res
    .json<PostgresTablePrivileges[]>()
    .find(({ schema, name }) => schema === 'public' && name === 'todos')!

  res = await app.inject({
    method: 'POST',
    path: '/table-privileges',
    payload: [{ relation_id, grantee, privilege_type: 'SELECT' }],
  })
  expect(res.statusCode).toBe(200)
  expect(
    res
      .json<PostgresTablePrivileges[]>()[0]
      .privileges.filter((p) => p.grantee === grantee)
      .map((p) => p.privilege_type)
  ).toEqual(['SELECT'])

  res = await app.inject({
    method: 'DELETE',
    path: '/table-privileges',
    payload: [{ relation_id, grantee, privilege_type: 'SELECT' }],
  })
  expect(res.statusCode).toBe(200)
  expect(
    res.json<PostgresTablePrivileges[]>()[0].privileges.filter((p) => p.grantee === grantee)
  ).toEqual([])

  res = await app.inject({
    method: 'POST',
    path: '/query',
    payload: { query: `drop role ${quoted};` },
  })
  if (res.json().error) {
    throw new Error(res.payload)
  }
})

test('table privileges grantee cannot break out of the statement', async () => {
  let res = await app.inject({ method: 'GET', path: '/table-privileges' })
  const { relation_id } = res
    .json<PostgresTablePrivileges[]>()
    .find(({ schema, name }) => schema === 'public' && name === 'todos')!

  // Were the quote to close the format() string, the subquery would run and
  // the error would name the role "xpostgres".
  const grantee = `x'||(select current_user)||'`
  for (const method of ['POST', 'DELETE'] as const) {
    res = await app.inject({
      method,
      path: '/table-privileges',
      payload: [{ relation_id, grantee, privilege_type: 'SELECT' }],
    })
    expect(res.statusCode).toBe(400)
    expect(res.json()).toEqual({ error: `role "${grantee}" does not exist` })
  }
})

test('list table privileges as a role that does not own the table', async () => {
  const setup = await pgMeta.query(`
    create role table_privileges_reader login password 'reader';
    grant select on table public.todos to table_privileges_reader;
  `)
  expect(setup.error).toBeNull()

  const reader = new PostgresMeta({
    max: 1,
    connectionString: 'postgresql://table_privileges_reader:reader@localhost:5432/postgres',
  })
  try {
    const { data, error } = await reader.tablePrivileges.list()
    expect(error).toBeNull()
    const todos = data!.find(({ schema, name }) => schema === 'public' && name === 'todos')
    expect(todos?.privileges).toContainEqual({
      grantee: 'table_privileges_reader',
      grantor: 'postgres',
      is_grantable: false,
      privilege_type: 'SELECT',
    })
  } finally {
    await reader.end()
    await pgMeta.query(`
      revoke select on table public.todos from table_privileges_reader;
      drop role table_privileges_reader;
    `)
  }
})
