import { ident, literal } from 'pg-format'
import { DEFAULT_SYSTEM_SCHEMAS } from './constants.js'
import { filterByList, filterByValue } from './helpers.js'
import { PostgresMetaResult, PostgresTrigger } from './types.js'
import { TRIGGERS_SQL } from './sql/triggers.sql.js'

const TRIGGER_ACTIVATIONS = ['BEFORE', 'AFTER', 'INSTEAD OF']
const TRIGGER_ORIENTATIONS = ['ROW', 'STATEMENT']
// UPDATE OF accepts a comma-separated list of PostgreSQL identifiers.
// A quoted identifier may contain punctuation and escaped double quotes,
// but cannot be empty or contain NUL. Do not allow comments or other SQL
// outside those identifiers.
const SQL_WHITESPACE = String.raw`[ \t\n\r\f\v]`
const TRIGGER_COLUMN_PATTERN = String.raw`(?:[A-Za-z_\u0080-\uFFFF][A-Za-z0-9_$\u0080-\uFFFF]*|"(?:[^"\x00]|"")+")`
const TRIGGER_EVENT_PATTERN = new RegExp(
  `^${SQL_WHITESPACE}*(?:INSERT|DELETE|TRUNCATE|UPDATE(?:${SQL_WHITESPACE}+OF${SQL_WHITESPACE}+${TRIGGER_COLUMN_PATTERN}(?:${SQL_WHITESPACE}*,${SQL_WHITESPACE}*${TRIGGER_COLUMN_PATTERN})*)?)${SQL_WHITESPACE}*$`,
  'i'
)

export default class PostgresMetaTriggers {
  query: (sql: string) => Promise<PostgresMetaResult<any>>

  constructor(query: (sql: string) => Promise<PostgresMetaResult<any>>) {
    this.query = query
  }

  async list({
    includeSystemSchemas = false,
    includedSchemas,
    excludedSchemas,
    limit,
    offset,
  }: {
    includeSystemSchemas?: boolean
    includedSchemas?: string[]
    excludedSchemas?: string[]
    limit?: number
    offset?: number
  } = {}): Promise<PostgresMetaResult<PostgresTrigger[]>> {
    const schemaFilter = filterByList(
      includedSchemas,
      excludedSchemas,
      !includeSystemSchemas ? DEFAULT_SYSTEM_SCHEMAS : undefined
    )
    let sql = TRIGGERS_SQL({ schemaFilter, limit, offset })
    return await this.query(sql)
  }

  async retrieve({ id }: { id: number }): Promise<PostgresMetaResult<PostgresTrigger>>
  async retrieve({
    name,
    table,
    schema,
  }: {
    name: string
    table: string
    schema?: string
  }): Promise<PostgresMetaResult<PostgresTrigger>>
  async retrieve({
    id,
    name,
    schema = 'public',
    table,
  }: {
    id?: number
    name?: string
    schema?: string
    table?: string
  }): Promise<PostgresMetaResult<PostgresTrigger>> {
    const schemaFilter = schema ? filterByList([schema], []) : undefined
    if (id) {
      const idsFilter = filterByValue([id])
      const sql = TRIGGERS_SQL({ idsFilter })

      const { data, error } = await this.query(sql)

      if (error) {
        return { data: null, error }
      }

      const triggerRecord = data && data[0]

      if (triggerRecord) {
        return { data: triggerRecord, error: null }
      }

      return { data: null, error: { message: `Cannot find a trigger with ID ${id}` } }
    }

    if (name && schema && table) {
      const nameFilter = filterByValue([name])
      const tableNameFilter = filterByValue([table])
      const sql = TRIGGERS_SQL({ schemaFilter, nameFilter, tableNameFilter })

      const { data, error } = await this.query(sql)

      if (error) {
        return { data: null, error }
      }

      const triggerRecord = data && data[0]

      if (triggerRecord) {
        return { data: triggerRecord, error: null }
      }

      return {
        data: null,
        error: {
          message: `Cannot find a trigger with name ${name} on table "${schema}"."${table}"`,
        },
      }
    }

    return { data: null, error: { message: 'Invalid parameters on trigger retrieve' } }
  }

  /**
   * Creates trigger
   *
   * @param {Object} obj - An object.
   * @param {string} obj.name - Trigger name.
   * @param {string} obj.schema - Name of schema that trigger is for.
   * @param {string} obj.table - Unqualified table, view, or foreign table name that trigger is for.
   * @param {string} obj.function_schema - Name of schema that function is for.
   * @param {string} obj.function_name - Unqualified name of the function to execute.
   * @param {('BEFORE'|'AFTER'|'INSTEAD OF')} obj.activation - Determines when function is called
   * during event occurrence.
   * @param {Array<string>} obj.events - Event(s) that will fire the trigger. Array of the following options: 'INSERT' | 'UPDATE' | 'UPDATE
   * OF column_name1,column_name2' | 'DELETE' | 'TRUNCATE'.
   * @param {('ROW'|'STATEMENT')} obj.orientation - Trigger function for every row affected by event or
   * once per statement. Defaults to 'STATEMENT'.
   * @param {string} obj.condition - Boolean expression that will trigger function.
   * For example: 'old.* IS DISTINCT FROM new.*'
   * @param {Array<string>} obj.function_args - array of arguments to be passed to function when trigger is fired.
   * For example: ['arg1', 'arg2']
   */
  async create({
    name,
    schema = 'public',
    table,
    function_schema = 'public',
    function_name,
    function_args,
    activation,
    events,
    orientation,
    condition,
  }: {
    name: string
    table: string
    function_name: string
    activation: string
    events: string[]
    function_schema?: string
    schema?: string
    orientation?: string
    condition?: string
    function_args?: string[]
  }): Promise<PostgresMetaResult<PostgresTrigger>> {
    // activation, events and orientation are interpolated into the SQL
    // below, so they must be validated against the values Postgres accepts
    // instead of being passed through as raw SQL.
    if (typeof activation !== 'string') {
      return { data: null, error: { message: 'Invalid trigger activation: expected a string' } }
    }
    if (!TRIGGER_ACTIVATIONS.includes(activation.toUpperCase())) {
      return { data: null, error: { message: `Invalid trigger activation: ${activation}` } }
    }
    // null and the empty string have historically meant to omit FOR EACH.
    if (orientation !== undefined && orientation !== null && orientation !== '') {
      if (typeof orientation !== 'string') {
        return { data: null, error: { message: 'Invalid trigger orientation: expected a string' } }
      }
      if (!TRIGGER_ORIENTATIONS.includes(orientation.toUpperCase())) {
        return { data: null, error: { message: `Invalid trigger orientation: ${orientation}` } }
      }
    }
    if (!Array.isArray(events) || events.length === 0) {
      return {
        data: null,
        error: { message: 'Invalid trigger events: expected a non-empty array' },
      }
    }
    for (const event of events) {
      if (typeof event !== 'string') {
        return { data: null, error: { message: 'Invalid trigger event: expected a string' } }
      }
      if (!TRIGGER_EVENT_PATTERN.test(event)) {
        return { data: null, error: { message: `Invalid trigger event: ${event}` } }
      }
    }

    const qualifiedTableName = `${ident(schema)}.${ident(table)}`
    const qualifiedFunctionName = `${ident(function_schema)}.${ident(function_name)}`
    const triggerEvents = events.join(' OR ')
    const triggerOrientation = orientation ? `FOR EACH ${orientation}` : ''
    const triggerCondition = condition ? `WHEN (${condition})` : ''
    const functionArgs = `${function_args?.map(literal).join(',') ?? ''}`

    const sql = `CREATE TRIGGER ${ident(
      name
    )} ${activation} ${triggerEvents} ON ${qualifiedTableName} ${triggerOrientation} ${triggerCondition} EXECUTE FUNCTION ${qualifiedFunctionName}(${functionArgs});`

    const { error } = await this.query(sql)

    if (error) {
      return { data: null, error }
    }
    return await this.retrieve({
      name,
      table,
      schema,
    })
  }

  async update(
    id: number,
    {
      name,
      enabled_mode,
    }: {
      name?: string
      enabled_mode?: 'ORIGIN' | 'REPLICA' | 'ALWAYS' | 'DISABLED'
    }
  ): Promise<PostgresMetaResult<PostgresTrigger>> {
    const { data: old, error } = await this.retrieve({ id })
    if (error) {
      return { data: null, error }
    }

    let enabledModeSql = ''
    switch (enabled_mode) {
      case 'ORIGIN':
        enabledModeSql = `ALTER TABLE ${ident(old!.schema)}.${ident(
          old!.table
        )} ENABLE TRIGGER ${ident(old!.name)};`
        break
      case 'DISABLED':
        enabledModeSql = `ALTER TABLE ${ident(old!.schema)}.${ident(
          old!.table
        )} DISABLE TRIGGER ${ident(old!.name)};`
        break
      case 'REPLICA':
      case 'ALWAYS':
        enabledModeSql = `ALTER TABLE ${ident(old!.schema)}.${ident(
          old!.table
        )} ENABLE ${enabled_mode} TRIGGER ${ident(old!.name)};`
        break
      default:
        break
    }
    const nameSql =
      name && name !== old!.name
        ? `ALTER TRIGGER ${ident(old!.name)} ON ${ident(old!.schema)}.${ident(
            old!.table
          )} RENAME TO ${ident(name)};`
        : ''

    // updateNameSql must be last
    const sql = `BEGIN; ${enabledModeSql}; ${nameSql}; COMMIT;`
    {
      const { error } = await this.query(sql)

      if (error) {
        return { data: null, error }
      }
    }
    return await this.retrieve({ id })
  }

  async remove(id: number, { cascade = false } = {}): Promise<PostgresMetaResult<PostgresTrigger>> {
    const { data: triggerRecord, error } = await this.retrieve({ id })

    if (error) {
      return { data: null, error }
    }

    const { name, schema, table } = triggerRecord!
    const sql = `DROP TRIGGER ${ident(name)} ON ${ident(schema)}.${ident(table)} ${
      cascade ? 'CASCADE' : ''
    };`

    {
      const { error } = await this.query(sql)

      if (error) {
        return { data: null, error }
      }
    }

    return { data: triggerRecord!, error: null }
  }
}
