import type { Client } from 'pg';

import { LIMITS } from './explain.config.ts';
import type { IExplainResult, IPlanNode, IVariant, IVariantRun, TIndexColumns } from './explain.types.ts';

interface IExplainRow {
  'QUERY PLAN': IExplainResult[];
}

interface IIndexColumnsRow {
  index_name: string;
  columns: string[];
}

/** Names of all indexes the plan uses. */
const collectIndexNames = (node: IPlanNode, names = new Set<string>()): Set<string> => {
  if (node['Index Name']) {
    names.add(node['Index Name']);
  }
  node.Plans?.forEach(child => collectIndexNames(child, names));

  return names;
};

/**
 * Reads index columns from the Postgres catalog.
 * - pg_index: one row per index, `indnkeyatts` = number of key columns;
 * - pg_class: names of tables and indexes;
 * - generate_series + LATERAL: one row per column position k = 1, 2, 3...;
 * - pg_get_indexdef(oid, k, true): text of the k-th column (or expression, e.g. `lower(genre)`).
 */
const loadIndexColumns = async (client: Client, indexNames: string[]): Promise<TIndexColumns> => {
  if (!indexNames.length) {
    return new Map();
  }

  const { rows } = await client.query<IIndexColumnsRow>(
    `
        SELECT i.relname AS index_name,
               array_agg(pg_get_indexdef(x.indexrelid, k, true) ORDER BY k) AS columns
        FROM pg_index AS x
        JOIN pg_class AS i ON i.oid = x.indexrelid
        CROSS JOIN LATERAL generate_series(1, x.indnkeyatts) AS k
        WHERE i.relname = ANY ($1)
        GROUP BY i.relname
    `,
    [indexNames],
  );

  return new Map(rows.map(row => [row.index_name, row.columns]));
};

/**
 * Runs the query once inside a transaction and rolls everything back:
 * EXPLAIN ANALYZE really executes the query, and `setup` may drop or create indexes.
 * Index columns are read before ROLLBACK, while indexes created by `setup` still exist.
 */
const runOnce = async (client: Client, sql: string, setup?: string) => {
  await client.query('BEGIN');

  try {
    if (setup) {
      // Several statements separated by `;` are allowed here (no $1 parameters)
      await client.query(setup);
    }

    const { rows } = await client.query<IExplainRow>(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${sql}`);
    const result = rows[0]['QUERY PLAN'][0];
    const indexColumns = await loadIndexColumns(client, [...collectIndexNames(result.Plan)]);

    return { result, indexColumns };
  } finally {
    await client.query('ROLLBACK');
  }
};

/**
 * Runs the variant several times, each run in its own transaction,
 * and keeps the run with the median execution time.
 * The first run is often slower because pages are not cached yet.
 */
export const runVariant = async (client: Client, sql: string, variant: IVariant): Promise<IVariantRun> => {
  const runs = [];
  for (let i = 0; i < LIMITS.runs; i++) {
    runs.push(await runOnce(client, sql, variant.setup));
  }

  runs.sort((a, b) => a.result['Execution Time'] - b.result['Execution Time']);
  const median = runs[Math.floor(runs.length / 2)];

  return { variant, ...median };
};
