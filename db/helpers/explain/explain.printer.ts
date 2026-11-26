import { styleText } from 'node:util';

import { flattenTree, getGoodSigns, getMainFinding, getVerdict, mentions } from './explain.analyzer.ts';
import { LIMITS, NODE_DESCRIPTIONS } from './explain.config.ts';
import type { IAnalyzedNode, IPlanNode, IVariantRun, TIndexColumns, TVerdict } from './explain.types.ts';

// ---------- formatting helpers ----------

const count = (value: number) => Math.round(value).toLocaleString('en-US');
const duration = (ms: number) => `${ms < 1 ? ms.toFixed(3) : ms.toFixed(1)} ms`;

const ICONS: Record<TVerdict, string> = { bad: '❌', warn: '⚠️ ', ok: '✅' };
const COLORS = { bad: 'red', warn: 'yellow', ok: 'green' } as const;
const VERDICT_TEXT: Record<TVerdict, string> = {
  ok: 'Good plan',
  warn: 'Works, but has warnings',
  bad: 'Inefficient plan',
};

// styleText turns colors off by itself when the output is not a terminal (e.g. `| cat` or a file)
const paint = (level: TVerdict, text: string) => styleText(COLORS[level], text);

/** `Index Scan Backward`, `HashAggregate`, `Delete`... — the name you would see in a text EXPLAIN. */
const getNodeName = (node: IPlanNode): string => {
  let name = node['Node Type'];

  if (name === 'Aggregate' && node.Strategy === 'Hashed') {
    name = 'HashAggregate';
  }
  if (name === 'Aggregate' && node.Strategy === 'Sorted') {
    name = 'GroupAggregate';
  }
  if (name === 'ModifyTable' && node.Operation) {
    name = node.Operation;
  }

  return name;
};

const getFullNodeName = (node: IPlanNode) => {
  const direction = node['Scan Direction'] === 'Backward' ? ' Backward' : '';

  return getNodeName(node) + direction;
};

/** Short label for tables: `Seq Scan reviews`, `Index Scan books_pkey`, `Sort by r.book_id DESC`. */
const getShortLabel = (node: IPlanNode) => {
  const target = node['Index Name'] ?? node['Relation Name'];
  const sortKey = node['Sort Key'] ? `by ${node['Sort Key'].join(', ')}` : undefined;

  return [getFullNodeName(node), target, sortKey].filter(Boolean).join(' ');
};

const bar = (share: number) => {
  const filled = Math.round(share * LIMITS.barWidth);

  return '█'.repeat(filled) + '░'.repeat(LIMITS.barWidth - filled);
};

/** The text after ORDER BY: used to mark index columns that give the order. */
const getOrderByText = (sql: string) => sql.match(/order\s+by\s+(.+?)(\blimit\b|\boffset\b|\)|$)/is)?.[1] ?? '';

// ---------- plan tree ----------

interface ITreeContext {
  indexColumns: TIndexColumns;
  orderByText: string;
}

/**
 * `genre ✔ search → created_at ↕ order → id ↕ order`
 * - ✔ search: the column is used to find rows inside the index (it is in Index Cond);
 * - ↕ order: the column is in ORDER BY and there is no Sort above, so the index gives the order.
 */
const describeIndexColumns = (columns: string[], node: IPlanNode, context: ITreeContext, isUnderSort: boolean) => columns
  .map(column => {
    if (mentions(node['Index Cond'], column)) {
      return styleText('green', `${column} ✔ search`);
    }
    if (!isUnderSort && mentions(context.orderByText, column)) {
      return styleText('green', `${column} ↕ order`);
    }

    return column;
  })
  .join(' → ');

/**
 * Prints one node and then its children.
 * Tree lines:
 *   ├─ child        not the last child: a "│" line continues down to the next sibling
 *   └─ last child   the last child: empty space below
 * `prefix` holds the lines drawn by all ancestors of the node.
 */
const printNode = (
  item: IAnalyzedNode,
  context: ITreeContext,
  prefix = '',
  isLast = true,
  isRoot = true,
  isUnderSort = false,
) => {
  const { node, stats, findings, children } = item;

  const branch = isRoot ? '' : isLast ? '└─ ' : '├─ ';
  const childrenPrefix = isRoot ? '' : prefix + (isLast ? '   ' : '│  ');
  const detailsPrefix = childrenPrefix + (children.length ? '│  ' : '   ');
  const printDetail = (text: string) => console.log(detailsPrefix + text);

  // Header: `Index Scan Backward on books using books_genre_created_at_id_idx`
  const table = node['Relation Name'] ? ` on ${node['Relation Name']}` : '';
  const index = node['Index Name'] ? ` using ${node['Index Name']}` : '';
  const subplan = node['Subplan Name'] ? `  (${node['Subplan Name']})` : '';
  console.log(prefix + branch + styleText('bold', getFullNodeName(node)) + table + index + subplan);

  const description = NODE_DESCRIPTIONS[getNodeName(node)];
  if (description) {
    printDetail(styleText('dim', description));
  }

  // Numbers: `rows 35 (1.75 × 20 runs) · input 100 · removed 3 · pages 61 · time 0.020 ms`
  if (node['Actual Loops'] === 0) {
    printDetail('never executed');
  } else {
    const runs = node['Actual Loops'] > 1 ? ` (${node['Actual Rows']} × ${count(node['Actual Loops'])} runs)` : '';
    const input = stats.inputRows !== null ? ` · input ${count(stats.inputRows)}` : '';
    const removed = stats.removedRows ? ` · removed ${count(stats.removedRows)}` : '';
    printDetail(`rows ${count(stats.returnedRows)}${runs}${input}${removed} · pages ${count(stats.ownPages)} · time ${duration(stats.ownTime)}`);
  }

  const columns = node['Index Name'] ? context.indexColumns.get(node['Index Name']) : undefined;
  if (columns) {
    printDetail(`index columns: ${describeIndexColumns(columns, node, context, isUnderSort)}`);
  }
  if (node['Index Cond']) {
    printDetail(`searched in index: ${node['Index Cond']}`);
  }
  if (node['Recheck Cond']) {
    printDetail(`rechecked: ${node['Recheck Cond']}`);
  }
  if (node.Filter) {
    printDetail(`filtered after reading: ${node.Filter}`);
  }
  if (node['Join Filter']) {
    printDetail(`join filter: ${node['Join Filter']}`);
  }
  if (node['Sort Key']) {
    printDetail(`order by: ${node['Sort Key'].join(', ')}`);
  }
  if (node['Group Key']) {
    printDetail(`group by: ${node['Group Key'].join(', ')}`);
  }

  for (const finding of findings) {
    printDetail(paint(finding.level, `${ICONS[finding.level]} ${finding.what}`));
    printDetail(`   why: ${finding.why}`);
    if (finding.fix) {
      printDetail(`   fix: ${finding.fix}`);
    }
  }

  const isChildUnderSort = isUnderSort || node['Node Type'].includes('Sort');
  children.forEach((child, i) => {
    printNode(child, context, childrenPrefix, i === children.length - 1, false, isChildUnderSort);
  });
};

// ---------- where the time goes ----------

const printTimeBreakdown = (tree: IAnalyzedNode, executionTime: number) => {
  console.log(`\nWhere the time goes (${duration(executionTime)})`);

  const top = flattenTree(tree)
    .filter(item => item.stats.ownTime > 0)
    .sort((a, b) => b.stats.ownTime - a.stats.ownTime)
    .slice(0, LIMITS.topNodes);
  const labelWidth = Math.max(...top.map(item => getShortLabel(item.node).length));

  for (const item of top) {
    const share = Math.min(item.stats.ownTime / Math.max(executionTime, 0.001), 1);
    const label = getShortLabel(item.node).padEnd(labelWidth);
    const percent = `${Math.round(share * 100)}%`.padStart(4);
    const time = duration(item.stats.ownTime).padStart(10);
    const pages = `${count(item.stats.ownPages)} pages`.padStart(12);
    console.log(`  ${label}  ${bar(share)}  ${percent}  ${time}  ${pages}`);
  }
};

// ---------- reports ----------

/** Full report for one variant: verdict, good signs, plan tree, time breakdown. */
export const printReport = (run: IVariantRun, tree: IAnalyzedNode, sql: string) => {
  const executionTime = run.result['Execution Time'];
  const verdict = getVerdict(tree);

  const summary = ` · ${duration(executionTime)} · ${count(tree.stats.pages)} pages · ${count(tree.stats.returnedRows)} rows returned`;
  console.log(paint(verdict, `${ICONS[verdict]} ${VERDICT_TEXT[verdict]}`) + summary + styleText('dim', ` (median of ${LIMITS.runs} runs)`));

  const signs = getGoodSigns(tree, sql);
  if (signs.length) {
    console.log(styleText('green', signs.map(sign => `✔ ${sign}`).join('   ')));
  }

  console.log(styleText('dim', '\nPlan — read from the bottom: the deepest node runs first and passes rows up'));
  printNode(tree, { indexColumns: run.indexColumns, orderByText: getOrderByText(sql) });

  printTimeBreakdown(tree, executionTime);
};

const MAX_LABEL_WIDTH = 60;

const shorten = (text: string, width: number) => (text.length > width ? `${text.slice(0, width - 1)}…` : text);

/** Comparison table for several variants of the same query. */
export const printComparison = (runs: IVariantRun[], trees: IAnalyzedNode[]) => {
  console.log(styleText('bold', '\nComparison')
    + styleText('dim', ` — same query; each variant ran ${LIMITS.runs} times in a transaction and was rolled back`));

  const rows = runs.map((run, i) => ({
    label: run.variant.label,
    time: run.result['Execution Time'],
    pages: trees[i].stats.pages,
    verdict: getVerdict(trees[i]),
    note: getMainFinding(trees[i])?.what ?? '',
  }));
  const labelWidth = Math.min(Math.max(...rows.map(row => row.label.length), 'variant'.length), MAX_LABEL_WIDTH);

  console.log(`  ${'variant'.padEnd(labelWidth)}  ${'time'.padStart(10)}  ${'pages'.padStart(7)}  verdict`);
  for (const row of rows) {
    const label = shorten(row.label, labelWidth).padEnd(labelWidth);
    console.log(`  ${label}  ${duration(row.time).padStart(10)}  ${count(row.pages).padStart(7)}  ${paint(row.verdict, ICONS[row.verdict])} ${row.note}`);
  }

  const fastest = rows.reduce((a, b) => (a.time <= b.time ? a : b));
  const slowest = rows.reduce((a, b) => (a.time >= b.time ? a : b));
  const times = (slowest.time / Math.max(fastest.time, 0.001)).toFixed(0);
  console.log(`\nFastest: ${fastest.label} — ${times}× faster than ${slowest.label}`);
};
