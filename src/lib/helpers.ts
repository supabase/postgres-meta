import { ident, literal } from 'pg-format'

export const coalesceRowsToArray = (source: string, filter: string) => {
  return `
COALESCE(
  (
    SELECT
      array_agg(row_to_json(${source})) FILTER (WHERE ${filter})
    FROM
      ${source}
  ),
  '{}'
) AS ${source}`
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

/**
 * A grantee to splice into the template of a `format()` call. The template is
 * passed through `literal()` by the caller; `%` is doubled here so a role name
 * containing it is not read as a format specifier.
 */
export const formatTemplateGrantee = (grantee: string) =>
  grantee.toLowerCase() === 'public' ? 'public' : ident(grantee).replaceAll('%', '%%')
