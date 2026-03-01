// ─── Types ───────────────────────────────────────────────────────────────────

export interface Cell {
  row: number;
  col: number;
}

/** 2-D number array. 0 = empty, positive int = sequence target. */
export type Grid = number[][];

export interface Level {
  id: number;
  name: string;
  gridSize: { rows: number; cols: number };
  grid: Grid;
  /** The verified solution path (array of [row, col] pairs from start to end). */
  solution: [number, number][];
  /** Optional difficulty rating for generated levels (1 = easiest). */
  difficulty?: number;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** True when `a` and `b` are orthogonally adjacent (no diagonals). */
export function isAdjacent(a: Cell, b: Cell): boolean {
  const dr = Math.abs(a.row - b.row);
  const dc = Math.abs(a.col - b.col);
  return (dr === 1 && dc === 0) || (dr === 0 && dc === 1);
}

/** Check whether `cell` already appears in `path`. */
export function isVisited(path: Cell[], cell: Cell): boolean {
  return path.some((p) => p.row === cell.row && p.col === cell.col);
}

/**
 * Return the next numbered target the player needs to reach.
 * After visiting cell numbered N, the next target is N+1.
 * If no numbered cells have been visited yet the first target is 1.
 */
export function getNextTarget(path: Cell[], grid: Grid): number {
  let maxReached = 0;
  for (const c of path) {
    const v = grid[c.row][c.col];
    if (v > 0 && v > maxReached) {
      maxReached = v;
    }
  }
  return maxReached + 1;
}

/**
 * Return the highest numbered target on the grid.
 */
export function getMaxTarget(grid: Grid): number {
  let max = 0;
  for (const row of grid) {
    for (const v of row) {
      if (v > max) max = v;
    }
  }
  return max;
}

/**
 * Total number of cells on the grid (rows × cols).
 */
export function getTotalCells(grid: Grid): number {
  return grid.length * grid[0].length;
}

// ─── Core Validation ─────────────────────────────────────────────────────────

/**
 * Can the player add `cell` to the end of `path`?
 *
 * Rules:
 * 1. The cell must be within bounds.
 * 2. The cell must be orthogonally adjacent to the last cell in path.
 * 3. The cell must not have been visited already.
 * 4. If the cell carries a sequence number, it must equal `getNextTarget`.
 *    (You cannot skip ahead or visit a wrong numbered cell.)
 * 5. Special start rule: the very first cell must be the cell numbered `1`.
 */
export function canAddCell(path: Cell[], cell: Cell, grid: Grid): boolean {
  const rows = grid.length;
  const cols = grid[0].length;

  // Bounds check
  if (cell.row < 0 || cell.row >= rows || cell.col < 0 || cell.col >= cols) {
    return false;
  }

  // First move must land on the cell numbered 1
  if (path.length === 0) {
    return grid[cell.row][cell.col] === 1;
  }

  const last = path[path.length - 1];

  // Must be adjacent
  if (!isAdjacent(last, cell)) {
    return false;
  }

  // Must not already be visited
  if (isVisited(path, cell)) {
    return false;
  }

  // If the cell has a number, it must be the next target
  const value = grid[cell.row][cell.col];
  if (value > 0) {
    return value === getNextTarget(path, grid);
  }

  return true;
}

// ─── Win Detection ───────────────────────────────────────────────────────────

/**
 * The player wins when:
 * 1. Every cell on the grid has been visited.
 * 2. The last cell in the path holds the highest sequence number.
 */
export function isWin(path: Cell[], grid: Grid): boolean {
  if (path.length !== getTotalCells(grid)) return false;

  const last = path[path.length - 1];
  return grid[last.row][last.col] === getMaxTarget(grid);
}

// ─── Hints ───────────────────────────────────────────────────────────────────

/**
 * Given the player's current path and the level's stored solution,
 * returns the next Cell to visit, or `null` if hints are exhausted
 * (or the player has diverged from the solution).
 *
 * Strategy:
 * - If the path is empty, return the first cell of the solution.
 * - If the current path matches the beginning of the solution,
 *   return the next cell in the solution.
 * - If the player has diverged, return null (they should undo first).
 */
export function getHint(
  path: Cell[],
  solution: [number, number][],
): Cell | null {
  // Check that current path matches the solution prefix
  for (let i = 0; i < path.length; i++) {
    if (
      i >= solution.length ||
      path[i].row !== solution[i][0] ||
      path[i].col !== solution[i][1]
    ) {
      return null; // Diverged — no hint available
    }
  }

  // Return the next step
  const nextIdx = path.length;
  if (nextIdx >= solution.length) return null;
  return { row: solution[nextIdx][0], col: solution[nextIdx][1] };
}
