/**
 * One node of the plan returned by `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)`.
 * Only the fields this script reads are listed; Postgres returns many more.
 * Fields marked with `?` exist only on some node types.
 */
export interface IPlanNode {
  'Node Type': string;
  'Strategy'?: string; // Aggregate: Plain | Sorted | Hashed
  'Operation'?: string; // ModifyTable: Insert | Update | Delete
  'Scan Direction'?: string; // Index scans: Forward | Backward
  'Relation Name'?: string;
  'Index Name'?: string;
  'Index Cond'?: string;
  'Recheck Cond'?: string;
  'Filter'?: string;
  'Join Filter'?: string;
  'Rows Removed by Filter'?: number;
  'Rows Removed by Join Filter'?: number;
  'Rows Removed by Index Recheck'?: number;
  'Sort Key'?: string[];
  'Sort Space Used'?: number; // kB
  'Sort Space Type'?: string; // Memory | Disk
  'Group Key'?: string[];
  'Subplan Name'?: string;
  'Plan Rows': number; // planner's estimate, per run of the node
  'Actual Rows': number; // average per run of the node (can be fractional, e.g. 1.75)
  'Actual Loops': number; // how many times the node ran
  'Actual Total Time': number; // ms per run, children included
  'Shared Hit Blocks': number; // pages found in Postgres cache, children included
  'Shared Read Blocks': number; // pages read from the OS / disk, children included
  'Plans'?: IPlanNode[]; // children
}

export interface IExplainResult {
  'Plan': IPlanNode;
  'Planning Time': number;
  'Execution Time': number;
}

/** Index name → its columns in index order, e.g. `books_genre_created_at_id_idx` → `['genre', 'created_at', 'id']`. */
export type TIndexColumns = Map<string, string[]>;

/** One way to run the query: as is, or after the SQL passed with `--try`. */
export interface IVariant {
  label: string;
  setup?: string;
}

export interface IVariantRun {
  variant: IVariant;
  result: IExplainResult;
  indexColumns: TIndexColumns;
}

/** Numbers of one node, already multiplied by the number of runs (loops). */
export interface INodeStats {
  returnedRows: number;
  removedRows: number;
  pages: number; // node + children
  ownPages: number; // node only
  time: number; // ms, node + children
  ownTime: number; // ms, node only
  inputRows: number | null; // rows that came into Sort / Aggregate, null for other nodes
}

export type TLevel = 'bad' | 'warn';
export type TVerdict = TLevel | 'ok';

/** A problem found in one node: what happened, why it matters, how to fix it. */
export interface IFinding {
  level: TLevel;
  what: string;
  why: string;
  fix?: string;
}

/** The plan tree after analysis: every node gets its numbers and problems. */
export interface IAnalyzedNode {
  node: IPlanNode;
  stats: INodeStats;
  findings: IFinding[];
  children: IAnalyzedNode[];
}
