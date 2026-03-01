/**
 * Standalone validation script for the Zip level generator.
 * Run with: npx tsx validate_levels.ts
 *
 * Tests:
 * 1. Generated levels have correct Hamiltonian paths (visit every cell exactly once)
 * 2. Every consecutive pair is orthogonally adjacent
 * 3. Checkpoint numbers are placed correctly on the grid
 * 4. Cell 1 is at path start, max number is at path end
 */

function shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

interface Cell { row: number; col: number; }
type Grid = number[][];

const DIRS: [number, number][] = [[-1, 0], [1, 0], [0, -1], [0, 1]];

function getNeighbors(row: number, col: number, rows: number, cols: number): Cell[] {
    const neighbors: Cell[] = [];
    for (const [dr, dc] of DIRS) {
        const nr = row + dr, nc = col + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            neighbors.push({ row: nr, col: nc });
        }
    }
    return neighbors;
}

function countUnvisitedNeighbors(row: number, col: number, rows: number, cols: number, visited: boolean[][]): number {
    let count = 0;
    for (const [dr, dc] of DIRS) {
        const nr = row + dr, nc = col + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !visited[nr][nc]) count++;
    }
    return count;
}

function findHamiltonianPath(rows: number, cols: number, startCell: Cell): Cell[] | null {
    const totalCells = rows * cols;
    const visited: boolean[][] = Array.from({ length: rows }, () => Array(cols).fill(false));
    const path: Cell[] = [];
    const MAX_BACKTRACKS = totalCells * totalCells * 500;
    let backtracks = 0;

    interface Frame { cell: Cell; neighbors: Cell[]; neighborIdx: number; }
    const stack: Frame[] = [];

    function pushCell(cell: Cell): void {
        visited[cell.row][cell.col] = true;
        path.push(cell);
        const nbrs = getNeighbors(cell.row, cell.col, rows, cols).filter(n => !visited[n.row][n.col]);
        nbrs.sort((a, b) => {
            const da = countUnvisitedNeighbors(a.row, a.col, rows, cols, visited);
            const db = countUnvisitedNeighbors(b.row, b.col, rows, cols, visited);
            if (da !== db) return da - db;
            return Math.random() - 0.5;
        });
        stack.push({ cell, neighbors: nbrs, neighborIdx: 0 });
    }

    function popCell(): void {
        const frame = stack.pop()!;
        visited[frame.cell.row][frame.cell.col] = false;
        path.pop();
    }

    pushCell(startCell);

    while (stack.length > 0) {
        if (path.length === totalCells) return [...path];
        const top = stack[stack.length - 1];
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
            popCell();
            backtracks++;
            if (backtracks > MAX_BACKTRACKS) return null;
        }
    }
    return null;
}

function selectCheckpoints(pathLength: number): number[] {
    const indices: number[] = [0];
    const numIntermediate = Math.max(1, Math.floor(Math.sqrt(pathLength)) - 1);
    const spacing = pathLength / (numIntermediate + 1);
    for (let i = 1; i <= numIntermediate; i++) {
        const ideal = Math.round(spacing * i);
        const jitter = Math.floor((Math.random() - 0.5) * spacing * 0.66);
        const idx = Math.min(pathLength - 2, Math.max(1, ideal + jitter));
        if (!indices.includes(idx)) indices.push(idx);
    }
    indices.push(pathLength - 1);
    return [...new Set(indices)].sort((a, b) => a - b);
}

function buildGrid(rows: number, cols: number, path: Cell[], checkpointIndices: number[]): Grid {
    const grid: Grid = Array.from({ length: rows }, () => Array(cols).fill(0));
    checkpointIndices.forEach((pathIdx, seqIdx) => {
        const cell = path[pathIdx];
        grid[cell.row][cell.col] = seqIdx + 1;
    });
    return grid;
}

function isAdjacent(a: Cell, b: Cell): boolean {
    const dr = Math.abs(a.row - b.row);
    const dc = Math.abs(a.col - b.col);
    return (dr === 1 && dc === 0) || (dr === 0 && dc === 1);
}

interface Level {
    grid: Grid;
    solution: [number, number][];
    gridSize: { rows: number; cols: number };
}

function validateLevel(level: Level, label: string): boolean {
    const { grid, solution, gridSize } = level;
    const { rows, cols } = gridSize;
    const total = rows * cols;
    let passed = true;

    if (solution.length !== total) {
        console.error(`  ❌ [${label}] Path length ${solution.length} ≠ total ${total}`);
        passed = false;
    }

    for (let i = 1; i < solution.length; i++) {
        const a: Cell = { row: solution[i - 1][0], col: solution[i - 1][1] };
        const b: Cell = { row: solution[i][0], col: solution[i][1] };
        if (!isAdjacent(a, b)) {
            console.error(`  ❌ [${label}] Steps ${i - 1}→${i} not adjacent: (${a.row},${a.col})→(${b.row},${b.col})`);
            passed = false;
            break;
        }
    }

    const seen = new Set<string>();
    for (const [r, c] of solution) {
        const key = `${r},${c}`;
        if (seen.has(key)) {
            console.error(`  ❌ [${label}] Duplicate cell (${r},${c})`);
            passed = false;
            break;
        }
        seen.add(key);
    }

    for (const [r, c] of solution) {
        if (r < 0 || r >= rows || c < 0 || c >= cols) {
            console.error(`  ❌ [${label}] Cell (${r},${c}) out of bounds ${rows}×${cols}`);
            passed = false;
            break;
        }
    }

    let maxNum = 0;
    for (const row of grid) for (const v of row) if (v > maxNum) maxNum = v;

    const startCell = solution[0];
    if (grid[startCell[0]][startCell[1]] !== 1) {
        console.error(`  ❌ [${label}] First cell doesn't have value 1`);
        passed = false;
    }

    const endCell = solution[solution.length - 1];
    if (grid[endCell[0]][endCell[1]] !== maxNum) {
        console.error(`  ❌ [${label}] Last cell doesn't have max value ${maxNum}`);
        passed = false;
    }

    const numberedCells: { pathIdx: number; value: number }[] = [];
    for (let i = 0; i < solution.length; i++) {
        const [r, c] = solution[i];
        if (grid[r][c] > 0) {
            numberedCells.push({ pathIdx: i, value: grid[r][c] });
        }
    }
    numberedCells.sort((a, b) => a.value - b.value);

    for (let i = 0; i < numberedCells.length; i++) {
        if (numberedCells[i].value !== i + 1) {
            console.error(`  ❌ [${label}] Expected sequence value ${i + 1} but got ${numberedCells[i].value}`);
            passed = false;
            break;
        }
    }

    for (let i = 1; i < numberedCells.length; i++) {
        if (numberedCells[i].pathIdx <= numberedCells[i - 1].pathIdx) {
            console.error(`  ❌ [${label}] Numbers out of order along path`);
            passed = false;
            break;
        }
    }

    if (passed) {
        console.log(`  ✅ [${label}] PASSED — ${rows}×${cols}, ${maxNum} checkpoints, path length ${solution.length}`);
    }
    return passed;
}

// ─── Run Tests ───────────────────────────────────────────────────────────────

function generateOneLevel(w: number, h: number): { path: Cell[]; grid: Grid; solution: [number, number][] } | null {
    // Try corners first (best starts for Hamiltonian paths)
    const corners: Cell[] = shuffle([
        { row: 0, col: 0 }, { row: 0, col: w - 1 },
        { row: h - 1, col: 0 }, { row: h - 1, col: w - 1 },
    ]);

    for (const start of corners) {
        const path = findHamiltonianPath(h, w, start);
        if (path) {
            const checkpoints = selectCheckpoints(path.length);
            const grid = buildGrid(h, w, path, checkpoints);
            const solution: [number, number][] = path.map(c => [c.row, c.col]);
            return { path, grid, solution };
        }
    }

    // Fall back to random starts
    for (let i = 0; i < 20; i++) {
        const start: Cell = { row: Math.floor(Math.random() * h), col: Math.floor(Math.random() * w) };
        const path = findHamiltonianPath(h, w, start);
        if (path) {
            const checkpoints = selectCheckpoints(path.length);
            const grid = buildGrid(h, w, path, checkpoints);
            const solution: [number, number][] = path.map(c => [c.row, c.col]);
            return { path, grid, solution };
        }
    }

    return null;
}

const testSizes: [number, number][] = [
    [3, 3], [3, 4], [4, 4], [4, 5], [5, 5], [5, 6], [6, 6], [7, 7],
];
const LEVELS_PER_SIZE = 5;
let totalPassed = 0;
let totalFailed = 0;

console.log('=== Zip Level Generator Validation ===\n');

for (const [w, h] of testSizes) {
    console.log(`\nTesting ${w}×${h}:`);
    for (let attempt = 0; attempt < LEVELS_PER_SIZE; attempt++) {
        const result = generateOneLevel(w, h);
        if (!result) {
            console.error(`  ❌ [${w}×${h} #${attempt + 1}] Failed to find Hamiltonian path`);
            totalFailed++;
            continue;
        }

        const level: Level = { grid: result.grid, solution: result.solution, gridSize: { rows: h, cols: w } };

        if (validateLevel(level, `${w}×${h} #${attempt + 1}`)) {
            totalPassed++;
        } else {
            totalFailed++;
        }
    }
}

console.log(`\n${'='.repeat(40)}`);
console.log(`Results: ${totalPassed} passed, ${totalFailed} failed out of ${totalPassed + totalFailed} total`);
console.log(`${'='.repeat(40)}`);

if (totalFailed > 0) {
    process.exit(1);
}

