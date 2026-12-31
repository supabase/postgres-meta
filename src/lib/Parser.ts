import { FormatterOptions } from './types.js'

let pgsqlParserPromise: Promise<typeof import('pgsql-parser')> | undefined
function getPgsqlParser() {
  return (pgsqlParserPromise ??= import('pgsql-parser').catch((error) => {
    pgsqlParserPromise = undefined
    throw error
  }))
}

let formatterDepsPromise:
  | Promise<{
      prettier: typeof import('prettier/standalone.js')
      sqlFormatter: (typeof import('prettier-plugin-sql'))['default']
    }>
  | undefined

function getFormatterDeps() {
  return (formatterDepsPromise ??= Promise.all([
    import('prettier/standalone.js'),
    import('prettier-plugin-sql'),
  ])
    .then(([prettierMod, sqlFormatterMod]) => ({
      prettier: ('default' in prettierMod
        ? prettierMod.default
        : prettierMod) as typeof import('prettier/standalone.js'),
      sqlFormatter: sqlFormatterMod.default,
    }))
    .catch((error) => {
      formatterDepsPromise = undefined
      throw error
    }))
}

/**
 * Parses a SQL string into an AST.
 */
export async function Parse(sql: string): Promise<ParseReturnValues> {
  try {
    const { parse } = await getPgsqlParser()
    const data = await parse(sql)

    return { data, error: null }
  } catch (error) {
    return { data: null, error: error as Error }
  }
}
interface ParseReturnValues {
  data: object | null
  error: null | Error
}

/**
 * Deparses an AST into SQL string.
 */
export async function Deparse(parsedSql: object): Promise<DeparseReturnValues> {
  try {
    const { deparse } = await getPgsqlParser()
    const data = await deparse(parsedSql, {})
    return { data, error: null }
  } catch (error) {
    return { data: null, error: error as Error }
  }
}
interface DeparseReturnValues {
  data: string | null
  error: null | Error
}

/**
 * Formats a SQL string into a prettier-formatted SQL string.
 */
export async function Format(
  sql: string,
  options: FormatterOptions = {}
): Promise<FormatReturnValues> {
  try {
    const { prettier, sqlFormatter } = await getFormatterDeps()
    const formatted = await prettier.format(sql, {
      plugins: [sqlFormatter],
      formatter: 'sql-formatter',
      language: 'postgresql',
      database: 'postgresql',
      parser: 'sql',
      ...options,
    })

    return { data: formatted, error: null }
  } catch (error) {
    return { data: null, error: error as Error }
  }
}
interface FormatReturnValues {
  data: string | null
  error: null | Error
}
