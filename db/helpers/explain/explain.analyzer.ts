import { LIMITS } from './explain.config.ts';
import type { IAnalyzedNode, IFinding, INodeStats, IPlanNode, TIndexColumns, TVerdict } from './explain.types.ts';

// ---------- numbers ----------

// "Actual Rows" and "Actual Total Time" are averages per run, so multiply them by the number of runs
const totalRows = (node: IPlanNode) => node['Actual Rows'] * node['Actual Loops'];
const totalTime = (node: IPlanNode) => node['Actual Total Time'] * node['Actual Loops'];
// Pages are already totals for all runs
const totalPages = (node: IPlanNode) => node['Shared Hit Blocks'] + node['Shared Read Blocks'];

const sum = (values: number[]) => values.reduce((acc, value) => acc + value, 0);

const getStats = (node: IPlanNode): INodeStats => {
  const children = node.Plans ?? [];
  const removedPerRun = (node['Rows Removed by Filter'] ?? 0)
    + (node['Rows Removed by Join Filter'] ?? 0)
    + (node['Rows Removed by Index Recheck'] ?? 0);
  const isSortOrAggregate = ['Sort', 'Incremental Sort', 'Aggregate'].includes(node['Node Type']);

  // Time and pages of a node include its children, like a folder size includes subfolders.
  // Own = total − children. Rounding can make it slightly negative, hence Math.max(0, ...).
  return {
    returnedRows: totalRows(node),
    removedRows: removedPerRun * node['Actual Loops'],
    pages: totalPages(node),
    ownPages: Math.max(0, totalPages(node) - sum(children.map(totalPages))),
    time: totalTime(node),
    ownTime: Math.max(0, totalTime(node) - sum(children.map(totalTime))),
    inputRows: isSortOrAggregate && children[0] ? totalRows(children[0]) : null,
  };
};

// ---------- index columns ----------

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Whether the condition text mentions the column.
 * `\b` does not work for expressions like `lower(genre)`, so the boundaries are checked by hand:
 * no letter, digit or `_` right before and after the match.
 * It is a text search, so a column name inside a string literal would also match.
 */
export const mentions = (text: string | undefined, column: string): boolean => {
  if (!text) {
    return false;
  }

  return new RegExp(`(^|[^\\w])${escapeRegExp(column)}([^\\w]|$)`).test(text);
};

/**
 * Finds a "gap": a column is used for the search, but a column before it in the index is not.
 * Example: index (created_at, id, genre) and `genre = 'poetry'`.
 * Postgres cannot jump to the matching entries and has to walk the index checking every entry.
 */
const findIndexGap = (node: IPlanNode, columns: string[]): IFinding | null => {
  const isUsed = columns.map(column => mentions(node['Index Cond'], column));
  const firstUnused = isUsed.indexOf(false);
  const lastUsed = isUsed.lastIndexOf(true);

  if (firstUnused === -1 || lastUsed < firstUnused) {
    return null;
  }

  const searched = columns.filter((_, i) => isUsed[i] && i > firstUnused);
  const skipped = columns.filter((_, i) => !isUsed[i] && i < lastUsed);
  const rest = columns.filter(column => !searched.includes(column));

  return {
    level: 'bad',
    what: `${searched.join(', ')} ${searched.length > 1 ? 'are' : 'is'} searched, `
      + `but ${skipped.join(', ')} before ${searched.length > 1 ? 'them' : 'it'} in the index ${skipped.length > 1 ? 'are' : 'is'} not`,
    why: 'Postgres cannot jump to the matching entries; it walks the index and checks every entry',
    fix: `put the searched columns first: (${[...searched, ...rest].join(', ')})`,
  };
};

// ---------- problems ----------

const count = (value: number) => Math.round(value).toLocaleString('en-US');

const getFindings = (node: IPlanNode, stats: INodeStats, columns: string[] | undefined, isUnderLimit: boolean): IFinding[] => {
  const findings: IFinding[] = [];
  const type = node['Node Type'];

  if (node['Actual Loops'] === 0) {
    return findings; // the node never ran
  }

  const readRows = stats.returnedRows + stats.removedRows;
  if (type === 'Seq Scan' && readRows > LIMITS.manyRows) {
    findings.push({
      level: 'bad',
      what: `reads all ${count(readRows)} rows of ${node['Relation Name']}`,
      why: 'no index matches the WHERE / ORDER BY of this query',
      fix: 'add an index: equality columns first, then the ORDER BY columns',
    });
  }

  if (stats.removedRows > LIMITS.manyRows && stats.removedRows > stats.returnedRows * LIMITS.removedRatio) {
    findings.push({
      level: 'bad',
      what: `threw away ${count(stats.removedRows)} rows to return ${count(stats.returnedRows)}`,
      why: `the condition ${node.Filter ?? node['Join Filter'] ?? ''} is checked only after the row is read`,
      fix: 'put the filtered column into the index so Postgres skips those rows inside the index',
    });
  }

  const gap = columns ? findIndexGap(node, columns) : null;
  if (gap) {
    findings.push(gap);
  }

  // Shown only when there is no bigger problem on this node: it is usually a symptom of one
  const pagesPerRow = stats.pages / Math.max(stats.returnedRows, 1);
  const hasBadFinding = findings.some(finding => finding.level === 'bad');
  if (type.includes('Scan') && stats.pages > LIMITS.minPages && pagesPerRow > LIMITS.pagesPerRow && !hasBadFinding) {
    findings.push({
      level: 'warn',
      what: `${pagesPerRow.toFixed(1)} pages read per returned row`,
      why: 'Postgres reads much more than it returns; 1–2 pages per row is normal',
      fix: 'check that the searched columns come first in the index',
    });
  }

  if (stats.inputRows !== null && stats.inputRows > LIMITS.manyRows) {
    const isSort = type.includes('Sort');
    findings.push({
      level: 'bad',
      what: isSort
        ? `sorts ${count(stats.inputRows)} rows to return ${count(stats.returnedRows)}`
        : `aggregates ${count(stats.inputRows)} rows`,
      why: isSort
        ? `no index provides rows already ordered by ${(node['Sort Key'] ?? []).join(', ')}`
        : 'the aggregate runs over the whole input, not over one page',
      fix: isSort
        ? 'an index with these columns in this order removes the Sort'
        : 'aggregate only the rows of the page (subquery after LIMIT)',
    });
  }

  if (node['Sort Space Type'] === 'Disk') {
    findings.push({
      level: 'warn',
      what: `sort spilled to disk (${count(node['Sort Space Used'] ?? 0)} kB)`,
      why: 'the rows did not fit into work_mem',
    });
  }

  // Under LIMIT the planner estimates rows for a full run, so the numbers never match there
  const estimated = node['Plan Rows'];
  const actual = node['Actual Rows'];
  const bigger = Math.max(estimated, actual);
  const smaller = Math.max(Math.min(estimated, actual), 1);
  if (!isUnderLimit && bigger >= LIMITS.estimateMinRows && bigger / smaller >= LIMITS.estimateRatio) {
    findings.push({
      level: 'warn',
      what: `planner expected ${count(estimated)} rows, got ${count(actual)}`,
      why: 'with wrong estimates the planner can pick a bad plan',
      fix: 'run ANALYZE on the table',
    });
  }

  if (node['Actual Loops'] > LIMITS.manyLoops) {
    findings.push({
      level: 'warn',
      what: `ran ${count(node['Actual Loops'])} times`,
      why: 'it runs once per row of the node above; fine for a page, slow for thousands of rows',
    });
  }

  return findings;
};

// ---------- whole plan ----------

/** Walks the plan tree and attaches numbers and problems to every node. */
export const analyzePlan = (node: IPlanNode, indexColumns: TIndexColumns, isUnderLimit = false): IAnalyzedNode => {
  const stats = getStats(node);
  const columns = node['Index Name'] ? indexColumns.get(node['Index Name']) : undefined;
  const isChildUnderLimit = isUnderLimit || node['Node Type'] === 'Limit';

  return {
    node,
    stats,
    findings: getFindings(node, stats, columns, isUnderLimit),
    children: (node.Plans ?? []).map(child => analyzePlan(child, indexColumns, isChildUnderLimit)),
  };
};

/** The tree as a flat list: handy for sorting and searching. */
export const flattenTree = (item: IAnalyzedNode): IAnalyzedNode[] => [item, ...item.children.flatMap(flattenTree)];

/** The worst level among all problems of the plan. */
export const getVerdict = (tree: IAnalyzedNode): TVerdict => {
  const findings = flattenTree(tree).flatMap(item => item.findings);

  if (findings.some(finding => finding.level === 'bad')) {
    return 'bad';
  }

  return findings.some(finding => finding.level === 'warn') ? 'warn' : 'ok';
};

/** The most important problem of the plan, for the comparison table. */
export const getMainFinding = (tree: IAnalyzedNode): IFinding | undefined => {
  const findings = flattenTree(tree).flatMap(item => item.findings);

  return findings.find(finding => finding.level === 'bad') ?? findings[0];
};

/** Good signs to show next to the verdict. */
export const getGoodSigns = (tree: IAnalyzedNode, sql: string): string[] => {
  const nodes = flattenTree(tree);
  const signs: string[] = [];

  const hasFullScan = nodes.some(item => item.node['Node Type'] === 'Seq Scan'
    && item.stats.returnedRows + item.stats.removedRows > LIMITS.manyRows);
  if (!hasFullScan) {
    signs.push('no full table scans');
  }

  const hasOrderBy = /\border\s+by\b/i.test(sql);
  const hasSort = nodes.some(item => item.node['Node Type'].includes('Sort'));
  if (hasOrderBy && !hasSort) {
    signs.push('ORDER BY comes straight from an index, no sorting');
  }

  // Pages per row only make sense for a page of rows, not for a query that returns the whole table
  const pagesPerRow = tree.stats.pages / Math.max(tree.stats.returnedRows, 1);
  const isPageOfRows = tree.stats.returnedRows > 0 && tree.stats.returnedRows <= LIMITS.manyRows;
  if (isPageOfRows && pagesPerRow <= 2) {
    signs.push(`${pagesPerRow.toFixed(1)} pages per returned row`);
  }

  return signs;
};
