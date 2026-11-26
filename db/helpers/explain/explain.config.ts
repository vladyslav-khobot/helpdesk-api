/**
 * Thresholds for warnings. Small numbers are ignored on purpose:
 * on a table with 6 rows a Seq Scan is the right plan, not a problem.
 */
export const LIMITS = {
  // A Seq Scan / Sort / Aggregate over more rows than this is reported
  manyRows: 1_000,
  // "Filter threw away X rows" is reported when X is this many times bigger than the returned rows
  removedRatio: 10,
  // Normal is 1–2 pages per returned row; more than this is reported...
  pagesPerRow: 5,
  // ...but only if the node read at least this many pages in total
  minPages: 50,
  // "Planner expected X rows, got Y" is reported when X and Y differ this many times...
  estimateRatio: 10,
  // ...and the bigger of them is at least this
  estimateMinRows: 100,
  // A node that ran more times than this is reported (once per row of the node above)
  manyLoops: 1_000,
  // Each variant runs this many times, the run with the median time is shown
  runs: 3,
  // How many nodes to show in "Where the time goes"
  topNodes: 5,
  // Width of the bars in "Where the time goes"
  barWidth: 20,
};

/** Plain-language description of each node type. */
export const NODE_DESCRIPTIONS: Record<string, string> = {
  'Seq Scan': 'reads the whole table row by row',
  'Index Scan': 'walks the index in order and fetches each row from the table',
  'Index Only Scan': 'reads everything from the index, does not touch the table',
  'Bitmap Index Scan': 'collects addresses of matching rows from the index',
  'Bitmap Heap Scan': 'reads the table pages found by the bitmap',
  'Limit': 'returns the first rows and stops the nodes below',
  'Sort': 'sorts all incoming rows',
  'Incremental Sort': 'sorts small groups of rows that are already partly ordered',
  'Aggregate': 'calculates count() / sum() over its input',
  'HashAggregate': 'groups rows using a hash table',
  'GroupAggregate': 'groups rows that arrive already sorted',
  'Nested Loop': 'for each row of the first child, runs the second child',
  'Hash Join': 'builds a hash table from one side and probes it with the other',
  'Merge Join': 'merges two inputs sorted by the join key',
  'Hash': 'builds the hash table for Hash Join',
  'Materialize': 'keeps child rows in memory to read them again',
  'Subquery Scan': 'reads the result of a subquery',
  'Gather': 'collects rows from parallel workers',
  'Gather Merge': 'collects sorted rows from parallel workers',
  'Insert': 'inserts rows',
  'Update': 'updates rows',
  'Delete': 'deletes rows',
};
