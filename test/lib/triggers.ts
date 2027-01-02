import { expect, test } from 'vitest'
import { pgMeta } from './utils'

test('retrieve, create, update, delete', async () => {
  let res = await pgMeta.triggers.create({
    name: 'test_trigger',
    schema: 'public',
    table: 'users_audit',
    function_schema: 'public',
    function_name: 'audit_action',
    function_args: ['test1', 'test2'],
    activation: 'AFTER',
    events: ['UPDATE'],
    orientation: 'ROW',
    condition: '(old.* IS DISTINCT FROM new.*)',
  })
  expect(res).toMatchInlineSnapshot(
    { data: { id: expect.any(Number), table_id: expect.any(Number) } },
    `
    {
      "data": {
        "activation": "AFTER",
        "condition": "(old.* IS DISTINCT FROM new.*)",
        "enabled_mode": "ORIGIN",
        "events": [
          "UPDATE",
        ],
        "function_args": [
          "test1",
          "test2",
        ],
        "function_name": "audit_action",
        "function_schema": "public",
        "id": Any<Number>,
        "name": "test_trigger",
        "orientation": "ROW",
        "schema": "public",
        "table": "users_audit",
        "table_id": Any<Number>,
      },
      "error": null,
    }
  `
  )
  res = await pgMeta.triggers.retrieve({ id: res.data!.id })
  expect(res).toMatchInlineSnapshot(
    { data: { id: expect.any(Number), table_id: expect.any(Number) } },
    `
    {
      "data": {
        "activation": "AFTER",
        "condition": "(old.* IS DISTINCT FROM new.*)",
        "enabled_mode": "ORIGIN",
        "events": [
          "UPDATE",
        ],
        "function_args": [
          "test1",
          "test2",
        ],
        "function_name": "audit_action",
        "function_schema": "public",
        "id": Any<Number>,
        "name": "test_trigger",
        "orientation": "ROW",
        "schema": "public",
        "table": "users_audit",
        "table_id": Any<Number>,
      },
      "error": null,
    }
  `
  )
  res = await pgMeta.triggers.update(res.data!.id, {
    name: 'test_trigger_renamed',
    enabled_mode: 'DISABLED',
  })
  expect(res).toMatchInlineSnapshot(
    { data: { id: expect.any(Number), table_id: expect.any(Number) } },
    `
    {
      "data": {
        "activation": "AFTER",
        "condition": "(old.* IS DISTINCT FROM new.*)",
        "enabled_mode": "DISABLED",
        "events": [
          "UPDATE",
        ],
        "function_args": [
          "test1",
          "test2",
        ],
        "function_name": "audit_action",
        "function_schema": "public",
        "id": Any<Number>,
        "name": "test_trigger_renamed",
        "orientation": "ROW",
        "schema": "public",
        "table": "users_audit",
        "table_id": Any<Number>,
      },
      "error": null,
    }
  `
  )
  res = await pgMeta.triggers.update(res.data!.id, {
    enabled_mode: 'REPLICA',
  })
  expect(res).toMatchInlineSnapshot(
    { data: { id: expect.any(Number), table_id: expect.any(Number) } },
    `
    {
      "data": {
        "activation": "AFTER",
        "condition": "(old.* IS DISTINCT FROM new.*)",
        "enabled_mode": "REPLICA",
        "events": [
          "UPDATE",
        ],
        "function_args": [
          "test1",
          "test2",
        ],
        "function_name": "audit_action",
        "function_schema": "public",
        "id": Any<Number>,
        "name": "test_trigger_renamed",
        "orientation": "ROW",
        "schema": "public",
        "table": "users_audit",
        "table_id": Any<Number>,
      },
      "error": null,
    }
  `
  )
  res = await pgMeta.triggers.remove(res.data!.id)
  expect(res).toMatchInlineSnapshot(
    { data: { id: expect.any(Number), table_id: expect.any(Number) } },
    `
    {
      "data": {
        "activation": "AFTER",
        "condition": "(old.* IS DISTINCT FROM new.*)",
        "enabled_mode": "REPLICA",
        "events": [
          "UPDATE",
        ],
        "function_args": [
          "test1",
          "test2",
        ],
        "function_name": "audit_action",
        "function_schema": "public",
        "id": Any<Number>,
        "name": "test_trigger_renamed",
        "orientation": "ROW",
        "schema": "public",
        "table": "users_audit",
        "table_id": Any<Number>,
      },
      "error": null,
    }
  `
  )
  res = await pgMeta.triggers.retrieve({ id: res.data!.id })
  expect(res).toMatchObject({
    data: null,
    error: {
      message: expect.stringMatching(/^Cannot find a trigger with ID \d+$/),
    },
  })
})

test('multi event', async () => {
  let res = await pgMeta.triggers.create({
    name: 'test_multi_event_trigger',
    schema: 'public',
    table: 'users_audit',
    function_schema: 'public',
    function_name: 'audit_action',
    function_args: ['test1', 'test2'],
    activation: 'AFTER',
    events: ['insert', 'update', 'delete'],
    orientation: 'ROW',
    condition: '',
  })
  expect(res).toMatchInlineSnapshot(
    { data: { id: expect.any(Number), table_id: expect.any(Number) } },
    `
    {
      "data": {
        "activation": "AFTER",
        "condition": null,
        "enabled_mode": "ORIGIN",
        "events": [
          "INSERT",
          "DELETE",
          "UPDATE",
        ],
        "function_args": [
          "test1",
          "test2",
        ],
        "function_name": "audit_action",
        "function_schema": "public",
        "id": Any<Number>,
        "name": "test_multi_event_trigger",
        "orientation": "ROW",
        "schema": "public",
        "table": "users_audit",
        "table_id": Any<Number>,
      },
      "error": null,
    }
  `
  )
  await pgMeta.triggers.remove(res.data!.id)
})

test('triggers with the same name on different schemas', async () => {
  await pgMeta.query(`
create function tr_f() returns trigger language plpgsql as 'begin end';
create schema s1; create table s1.t(); create trigger tr before insert on s1.t execute function tr_f();
create schema s2; create table s2.t(); create trigger tr before insert on s2.t execute function tr_f();
`)

  const res = await pgMeta.triggers.list()
  const triggers = res.data?.map(({ id, table_id, ...trigger }) => trigger)
  expect(triggers).toMatchInlineSnapshot(`
    [
      {
        "activation": "BEFORE",
        "condition": null,
        "enabled_mode": "ORIGIN",
        "events": [
          "INSERT",
        ],
        "function_args": [],
        "function_name": "tr_f",
        "function_schema": "public",
        "name": "tr",
        "orientation": "STATEMENT",
        "schema": "s1",
        "table": "t",
      },
      {
        "activation": "BEFORE",
        "condition": null,
        "enabled_mode": "ORIGIN",
        "events": [
          "INSERT",
        ],
        "function_args": [],
        "function_name": "tr_f",
        "function_schema": "public",
        "name": "tr",
        "orientation": "STATEMENT",
        "schema": "s2",
        "table": "t",
      },
    ]
  `)

  await pgMeta.query('drop schema s1 cascade; drop schema s2 cascade;')
})

test('triggers on capitalized schema and table names', async () => {
  await pgMeta.query(`
CREATE SCHEMA "MySchema";
CREATE TABLE "MySchema"."MyTable" (
   id SERIAL PRIMARY KEY,
   name TEXT NOT NULL,
   created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
   updated_at TIMESTAMP
);
CREATE OR REPLACE FUNCTION "MySchema"."my_trigger_function"()
RETURNS TRIGGER AS $$
BEGIN
   NEW.updated_at := CURRENT_TIMESTAMP;
   RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "my_trigger"
BEFORE INSERT ON "MySchema"."MyTable"
FOR EACH ROW
EXECUTE FUNCTION "MySchema"."my_trigger_function"();
`)

  const res = await pgMeta.triggers.list()
  const triggers = res.data?.map(({ id, table_id, ...trigger }) => trigger)
  expect(triggers).toMatchInlineSnapshot(`
    [
      {
        "activation": "BEFORE",
        "condition": null,
        "enabled_mode": "ORIGIN",
        "events": [
          "INSERT",
        ],
        "function_args": [],
        "function_name": "my_trigger_function",
        "function_schema": "MySchema",
        "name": "my_trigger",
        "orientation": "ROW",
        "schema": "MySchema",
        "table": "MyTable",
      },
    ]
  `)

  await pgMeta.query('drop schema "MySchema" cascade;')
})

test('update trigger with quoted column names fires only for listed columns', async () => {
  const schema = 'trigger_quoted_columns'
  expect((await pgMeta.query(`CREATE SCHEMA ${schema}`)).error).toBeNull()

  try {
    const setup = await pgMeta.query(`
CREATE TABLE ${schema}.items ("createdAt" int, "comma,name" int, unrelated int, fired_count int);
INSERT INTO ${schema}.items VALUES (0, 0, 0, 0);
CREATE FUNCTION ${schema}.count_updates() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.fired_count := OLD.fired_count + 1;
  RETURN NEW;
END;
$$;
`)
    expect(setup.error).toBeNull()

    const result = await pgMeta.triggers.create({
      name: 'quoted_columns_trigger',
      schema,
      table: 'items',
      function_schema: schema,
      function_name: 'count_updates',
      activation: 'BEFORE',
      events: ['UPDATE OF "createdAt","comma,name"'],
      orientation: 'ROW',
    })
    expect(result.error).toBeNull()
    expect(result.data?.events).toEqual(['UPDATE'])

    for (const [column, expectedCount] of [
      ['unrelated', 0],
      ['"createdAt"', 1],
      ['"comma,name"', 2],
    ] as const) {
      const update = await pgMeta.query(
        `UPDATE ${schema}.items SET ${column} = 1 RETURNING fired_count`
      )
      expect(update.error).toBeNull()
      expect(update.data).toEqual([{ fired_count: expectedCount }])
    }
  } finally {
    await pgMeta.query(`DROP SCHEMA ${schema} CASCADE`)
  }
})
