import { literal } from 'pg-format'

/**
 * Aggregates the rows of `source` into one array per `foreignKey`, so a list of
 * parents can join it once. A correlated subquery per parent row would scan all
 * of `source` for every parent. Pair it with `selectRowsArray(source)`.
 */
export const joinRowsArray = (source: string, foreignKey: string, parentKey: string) => {
  return `
LEFT JOIN (
  SELECT
    ${foreignKey},
    array_agg(row_to_json(${source})) AS ${source}
  FROM
    ${source}
  GROUP BY
    ${foreignKey}
) AS ${source}_agg ON ${source}_agg.${foreignKey} = ${parentKey}`
}

export const selectRowsArray = (source: string) => {
  return `COALESCE(${source}_agg.${source}, '{}') AS ${source}`
}

export const filterByList = (
  include?: (string | number)[],
  exclude?: (string | number)[],
  defaultExclude?: (string | number)[]
) => {
  if (defaultExclude) {
    exclude = defaultExclude.concat(exclude ?? [])
  }
  if (include?.length) {
    return `IN (${include.map(literal).join(',')})`
  } else if (exclude?.length) {
    return `NOT IN (${exclude.map(literal).join(',')})`
  }
  return ''
}

export const filterByValue = (ids?: (string | number)[]) => {
  if (ids?.length) {
    return `IN (${ids.map(literal).join(',')})`
  }
  return ''
}

const GRANTEE_KEYWORDS = ['public', 'current_role', 'current_user', 'session_user']

/**
 * A grantee as the `format()` argument for a `%s` placeholder. Grantee keywords
 * stay unquoted; any other name is quoted by Postgres's `quote_ident()`.
 */
export const formatTemplateGrantee = (grantee: string) =>
  GRANTEE_KEYWORDS.includes(grantee.toLowerCase())
    ? literal(grantee.toLowerCase())
    : `quote_ident(${literal(grantee)})`
