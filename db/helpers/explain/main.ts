/**
 * EXPLAIN helper: runs a query with EXPLAIN ANALYZE and prints a readable report.
 *
 *   npm run db:explain -- "<SQL>"
 *   npm run db:explain -- "<SQL>" --try "<SQL to run before the query>" [--try "..."]
 *
 * Every run happens inside a transaction that is rolled back,
 * so neither the query nor the --try statements change the database.
 * Local database only: `--try "DROP INDEX ..."` locks the table until the rollback.
 */
import process from 'node:process';
import { parseArgs, styleText } from 'node:util';
import { Client } from 'pg';

import { analyzePlan } from './explain.analyzer.ts';
import { printComparison, printReport } from './explain.printer.ts';
import { runVariant } from './explain.runner.ts';
import type { IVariant, IVariantRun } from './explain.types.ts';

const USAGE = 'Usage: npm run db:explain -- "<SQL>" [--try "<SQL to run before the query>"]...';

const printError = (message: string) => console.error(styleText('red', `❌ ${message}`));

/** Reads the query and the --try options. Returns null if the arguments are wrong. */
const parseCli = (): { sql: string; variants: IVariant[] } | null => {
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: {
        try: { type: 'string', short: 't', multiple: true },
      },
    });

    const [sql, ...extra] = positionals;
    if (!sql) {
      return null;
    }

    // Without `--` after `npm run db:explain`, npm takes `--try` for its own option
    // and passes only its value, so the script gets a second query instead of a variant
    if (extra.length) {
      printError(`Expected one query, got ${positionals.length}. Did you forget \`--\` after \`npm run db:explain\`?`);

      return null;
    }

    // The query as is goes first, then one variant per --try
    const variants: IVariant[] = [
      { label: 'as is' },
      ...(values.try ?? []).map(setup => ({ label: setup, setup })),
    ];

    return { sql, variants };
  } catch (error) {
    printError((error as Error).message); // e.g. an unknown option

    return null;
  }
};

const main = async () => {
  const cli = parseCli();
  if (!cli) {
    console.error(USAGE);
    process.exitCode = 1;

    return;
  }

  if (!process.env.DATABASE_URL) {
    printError('DATABASE_URL is not set. Run the script with `node --env-file=.env` or `npm run db:explain`.');
    process.exitCode = 1;

    return;
  }

  // One Client, not a Pool: BEGIN, EXPLAIN and ROLLBACK must go through the same connection
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  const runs: IVariantRun[] = [];

  try {
    await client.connect();
    for (const variant of cli.variants) {
      runs.push(await runVariant(client, cli.sql, variant));
    }
  } catch (error) {
    printError((error as Error).message); // a syntax error in the query, a missing index in --try...
    process.exitCode = 1;

    return;
  } finally {
    await client.end(); // without it the open connection keeps the script running
  }

  const trees = runs.map(run => analyzePlan(run.result.Plan, run.indexColumns));

  console.log(styleText('dim', `Query: ${cli.sql.replace(/\s+/g, ' ').trim()}`));
  runs.forEach((run, i) => {
    console.log(runs.length > 1 ? styleText('bold', `\n━━━ Variant ${i + 1}: ${run.variant.label}`) : '');
    printReport(run, trees[i], cli.sql);
  });

  if (runs.length > 1) {
    printComparison(runs, trees);
  }
};

await main();
