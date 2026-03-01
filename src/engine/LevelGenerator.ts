import { Level, Grid, Cell } from './ZipEngine';

// ─── Fisher-Yates Shuffle ────────────────────────────────────────────────────

function shuffle<T>(arr: T[], random: () => number = Math.random): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

// ─── Orthogonal Neighbors ────────────────────────────────────────────────────

const DIRS: [number, number][] = [
    [-1, 0], // up
    [1, 0],  // down
    [0, -1], // left
    [0, 1],  // right
];

function getNeighbors(
    row: number,
    col: number,
    rows: number,
    cols: number,
): Cell[] {
    const neighbors: Cell[] = [];
    for (const [dr, dc] of DIRS) {
        const nr = row + dr;
        const nc = col + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            neighbors.push({ row: nr, col: nc });
        }
    }
    return neighbors;
}

// ─── Warnsdorff Heuristic ────────────────────────────────────────────────────

/**
 * Count the number of unvisited neighbors a cell has.
 * Used by Warnsdorff's rule to prefer cells with fewer exits,
 * dramatically improving Hamiltonian path success rates.
 */
function countUnvisitedNeighbors(
    row: number,
    col: number,
    rows: number,
    cols: number,
    visited: boolean[][],
): number {
    let count = 0;
    for (const [dr, dc] of DIRS) {
        const nr = row + dr;
        const nc = col + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !visited[nr][nc]) {
            count++;
        }
    }
    return count;
}

// ─── Hamiltonian Path Finder (Backtracking DFS + Warnsdorff) ─────────────────

/**
 * Find a Hamiltonian path on a `rows × cols` grid starting from `startCell`.
 *
 * Uses **Warnsdorff's rule** (visit the neighbor with fewest onward moves first)
 * combined with randomised tie-breaking and backtracking on dead-ends.
 *
 * Returns the ordered path of cells, or `null` if no path is found
 * within the iteration budget.
 */
function findHamiltonianPath(
    rows: number,
    cols: number,
    startCell: Cell,
    random: () => number = Math.random,
): Cell[] | null {
    const totalCells = rows * cols;
    const visited: boolean[][] = Array.from({ length: rows }, () =>
        Array(cols).fill(false),
    );

    const path: Cell[] = [];
    const MAX_BACKTRACKS = totalCells * totalCells * 500; // generous budget for grids up to 9×9
    let backtracks = 0;

    // Stack-based DFS: each frame holds the current cell and an iterator
    // over its sorted (Warnsdorff) + shuffled neighbors.
    interface Frame {
        cell: Cell;
        neighbors: Cell[];
        neighborIdx: number;
    }

    const stack: Frame[] = [];

    /** Push a cell onto the path / stack */
    function pushCell(cell: Cell): void {
        visited[cell.row][cell.col] = true;
        path.push(cell);

        // Build sorted neighbor list (Warnsdorff: fewest exits first, random tie-break)
        const nbrs = getNeighbors(cell.row, cell.col, rows, cols).filter(
            (n) => !visited[n.row][n.col],
        );

        // Sort by Warnsdorff degree, then shuffle within same degree for variety
        nbrs.sort((a, b) => {
            const da = countUnvisitedNeighbors(a.row, a.col, rows, cols, visited);
            const db = countUnvisitedNeighbors(b.row, b.col, rows, cols, visited);
            if (da !== db) return da - db;
            return random() - 0.5; // random tie-break
        });

        stack.push({ cell, neighbors: nbrs, neighborIdx: 0 });
    }

    /** Pop the last cell off the path / stack */
    function popCell(): void {
        const frame = stack.pop()!;
        visited[frame.cell.row][frame.cell.col] = false;
        path.pop();
    }

    // Start
    pushCell(startCell);

    while (stack.length > 0) {
        if (path.length === totalCells) {
            return [...path]; // ✅ found a Hamiltonian path
        }

        const top = stack[stack.length - 1];

        // Try next unvisited neighbor
        let advanced = false;
        while (top.neighborIdx < top.neighbors.length) {
            const next = top.neighbors[top.neighborIdx];
            top.neighborIdx++;
            if (!visited[next.row][next.col]) {
                pushCell(next);
                advanced = true;
                break;
            }
        }

        if (!advanced) {
            // Dead end — backtrack
            popCell();
            backtracks++;
            if (backtracks > MAX_BACKTRACKS) {
                return null; // budget exhausted
            }
        }
    }

    return null; // stack empty, no solution found
}

// ─── Checkpoint Selection ────────────────────────────────────────────────────

/**
 * Select which cells along the path become visible numbered checkpoints.
 *
 * Always includes the first and last cell.
 * Picks approximately `sqrt(total)` additional intermediate checkpoints,
 * spread somewhat evenly with random jitter.
 */
function selectCheckpoints(
    pathLength: number,
    random: () => number = Math.random,
): number[] {
    const indices: number[] = [0]; // first cell is always checkpoint 1

    // Number of intermediate checkpoints (min 1 for grids ≥ 4)
    const numIntermediate = Math.max(1, Math.floor(Math.sqrt(pathLength)) - 1);

    // Spread evenly with some jitter
    const spacing = pathLength / (numIntermediate + 1);
    for (let i = 1; i <= numIntermediate; i++) {
        const ideal = Math.round(spacing * i);
        // Apply jitter of ±(spacing/3), clamped to [1, pathLength-2]
        const jitter = Math.floor((random() - 0.5) * spacing * 0.66);
        const idx = Math.min(pathLength - 2, Math.max(1, ideal + jitter));
        if (!indices.includes(idx)) {
            indices.push(idx);
        }
    }

    // Last cell is always the final checkpoint
    indices.push(pathLength - 1);

    // Sort and deduplicate
    const unique = [...new Set(indices)].sort((a, b) => a - b);
    return unique;
}

// ─── Build Grid from Path + Checkpoints ──────────────────────────────────────

function buildGrid(
    rows: number,
    cols: number,
    path: Cell[],
    checkpointIndices: number[],
): Grid {
    const grid: Grid = Array.from({ length: rows }, () => Array(cols).fill(0));

    checkpointIndices.forEach((pathIdx, seqIdx) => {
        const cell = path[pathIdx];
        grid[cell.row][cell.col] = seqIdx + 1; // 1-indexed sequence numbers
    });

    return grid;
}

// ─── Strategic Starting Positions ────────────────────────────────────────────

/**
 * Build a pool of candidate starting positions, ordered by quality:
 * 1. Corners (best for Hamiltonian paths — fewest exits = less branching)
 * 2. Edges (good)
 * 3. Random interior cells
 */
function buildStartPool(rows: number, cols: number, random: () => number = Math.random): Cell[] {
    const corners: Cell[] = shuffle([
        { row: 0, col: 0 },
        { row: 0, col: cols - 1 },
        { row: rows - 1, col: 0 },
        { row: rows - 1, col: cols - 1 },
    ], random);

    const edges: Cell[] = [];
    for (let c = 1; c < cols - 1; c++) {
        edges.push({ row: 0, col: c });
        edges.push({ row: rows - 1, col: c });
    }
    for (let r = 1; r < rows - 1; r++) {
        edges.push({ row: r, col: 0 });
        edges.push({ row: r, col: cols - 1 });
    }
    shuffle(edges, random);

    const interior: Cell[] = [];
    for (let r = 1; r < rows - 1; r++) {
        for (let c = 1; c < cols - 1; c++) {
            interior.push({ row: r, col: c });
        }
    }
    shuffle(interior, random);

    return [...corners, ...edges, ...interior];
}

// ─── Public API ──────────────────────────────────────────────────────────────

let generatedCount = 100; // IDs start at 101 to avoid collisions with curated levels

/**
 * Wrap a successful path into a Level object.
 */
function pathToLevel(
    rows: number,
    cols: number,
    path: Cell[],
    random: () => number = Math.random,
): Level {
    const checkpointIndices = selectCheckpoints(path.length, random);
    const grid = buildGrid(rows, cols, path, checkpointIndices);
    const solution: [number, number][] = path.map((c) => [c.row, c.col]);

    generatedCount++;
    return {
        id: generatedCount,
        name: `${cols}×${rows} #${generatedCount - 100}`,
        gridSize: { rows, cols },
        grid,
        solution,
    };
}

/**
 * Generate a random Zip puzzle level of the given dimensions.
 *
 * This is an **async** function that yields to the event loop periodically
 * to prevent blocking the UI thread on larger grids.
 *
 * Uses strategic starting positions (corners → edges → interior) for
 * dramatically better success rates on larger grids.
 *
 * @param width  Number of columns (3–9 recommended)
 * @param height Number of rows (3–9 recommended)
 * @returns A fully-formed `Level` with grid, solution, and metadata.
 * @throws If the generator fails to find a Hamiltonian path after multiple attempts.
 */
export async function generateLevel(
    width: number,
    height: number,
    random: () => number = Math.random,
): Promise<Level> {
    const rows = height;
    const cols = width;
    const startPool = buildStartPool(rows, cols, random);
    const MAX_ATTEMPTS = Math.max(50, startPool.length * 2);

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        // Pick from the strategic pool first, then random
        const startCell =
            attempt < startPool.length
                ? startPool[attempt]
                : {
                    row: Math.floor(random() * rows),
                    col: Math.floor(random() * cols),
                };

        // Yield to the event loop between attempts
        if (attempt > 0) {
            await new Promise<void>((resolve) => setTimeout(resolve, 0));
        }

        const path = findHamiltonianPath(rows, cols, startCell, random);
        if (!path) continue;

        return pathToLevel(rows, cols, path, random);
    }

    throw new Error(
        `Failed to generate a ${width}×${height} level after ${MAX_ATTEMPTS} attempts.`,
    );
}

/**
 * Synchronous version for small grids (≤5×5) where performance is not a concern.
 */
export function generateLevelSync(width: number, height: number, random: () => number = Math.random): Level {
    const rows = height;
    const cols = width;
    const startPool = buildStartPool(rows, cols, random);
    const MAX_ATTEMPTS = Math.max(50, startPool.length * 2);

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const startCell =
            attempt < startPool.length
                ? startPool[attempt]
                : {
                    row: Math.floor(random() * rows),
                    col: Math.floor(random() * cols),
                };

        const path = findHamiltonianPath(rows, cols, startCell, random);
        if (!path) continue;

        return pathToLevel(rows, cols, path, random);
    }

    throw new Error(
        `Failed to generate a ${width}×${height} level after ${MAX_ATTEMPTS} attempts.`,
    );
}
