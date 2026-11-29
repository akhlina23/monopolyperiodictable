export type MazeDifficulty = 'easy' | 'medium' | 'hard';
export type MazePlayMode = 'arrange' | 'guess';
export type CardinalDir = 'N' | 'E' | 'S' | 'W';
export type MirrorSlash = '/' | '\\';
export type ExitPortLabel = 'A' | 'B' | 'C' | 'D';

export interface MazeCoord {
  row: number;
  col: number;
}

export interface MazeEmitter {
  row: number;
  col: number;
  dir: CardinalDir;
}

export interface MazeMirror {
  id: string;
  row: number;
  col: number;
  orientation: MirrorSlash;
  solutionOrientation: MirrorSlash;
  isDecoy: boolean;
}

export interface MazeExitPort {
  label: ExitPortLabel;
  row: number;
  col: number;
  exitEdge: CardinalDir;
}

export interface MazeLevel {
  id: string;
  seed: number;
  difficulty: MazeDifficulty;
  playMode: MazePlayMode;
  cols: number;
  rows: number;
  emitter: MazeEmitter;
  target: MazeCoord | null;
  exitPorts: MazeExitPort[];
  correctExitPort: ExitPortLabel | null;
  walls: MazeCoord[];
  mirrors: MazeMirror[];
}

export interface MazeBeamSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  dir: CardinalDir;
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
}

export interface MazeTraceResult {
  segments: MazeBeamSegment[];
  visitedCellKeys: string[];
  bounceCount: number;
  hitTarget: boolean;
  hitExitPort: ExitPortLabel | null;
  stoppedByWall: boolean;
  exitRow: number | null;
  exitCol: number | null;
  exitEdge: CardinalDir | null;
}

export const MAZE_DIFFICULTY_META: Record<
  MazeDifficulty,
  {
    label: string;
    shortLabel: string;
    cols: number;
    rows: number;
    minBounces: number;
    maxBounces: number;
    wallCount: number;
    decoyMirrors: number;
  }
> = {
  easy: {
    label: 'Mudah (8×6)',
    shortLabel: 'Mudah',
    cols: 8,
    rows: 6,
    minBounces: 3,
    maxBounces: 4,
    wallCount: 5,
    decoyMirrors: 0,
  },
  medium: {
    label: 'Sedang (10×8)',
    shortLabel: 'Sedang',
    cols: 10,
    rows: 8,
    minBounces: 4,
    maxBounces: 6,
    wallCount: 9,
    decoyMirrors: 0,
  },
  hard: {
    label: 'Sulit (10×8)',
    shortLabel: 'Sulit',
    cols: 10,
    rows: 8,
    minBounces: 6,
    maxBounces: 7,
    wallCount: 13,
    decoyMirrors: 3,
  },
};

const DIR_DELTA: Record<CardinalDir, { dr: number; dc: number }> = {
  N: { dr: -1, dc: 0 },
  E: { dr: 0, dc: 1 },
  S: { dr: 1, dc: 0 },
  W: { dr: 0, dc: -1 },
};

const EXIT_LABELS: ExitPortLabel[] = ['A', 'B', 'C', 'D'];

export function cellKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function reflectDirection(dir: CardinalDir, mirror: MirrorSlash): CardinalDir {
  if (mirror === '/') {
    switch (dir) {
      case 'E':
        return 'N';
      case 'N':
        return 'E';
      case 'W':
        return 'S';
      case 'S':
        return 'W';
    }
  }
  switch (dir) {
    case 'E':
      return 'S';
    case 'S':
      return 'E';
    case 'W':
      return 'N';
    case 'N':
      return 'W';
  }
}

export function mirrorForTurn(inDir: CardinalDir, outDir: CardinalDir): MirrorSlash {
  return reflectDirection(inDir, '/') === outDir ? '/' : '\\';
}

export function oppositeDir(dir: CardinalDir): CardinalDir {
  switch (dir) {
    case 'N':
      return 'S';
    case 'S':
      return 'N';
    case 'E':
      return 'W';
    case 'W':
      return 'E';
  }
}

export function perpendicularDirs(dir: CardinalDir): [CardinalDir, CardinalDir] {
  return dir === 'E' || dir === 'W' ? ['N', 'S'] : ['E', 'W'];
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function shuffleInPlace<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Deterministic grid ray-tracer. Coordinates are in cell units where cell (r, c)
 * has center (c + 0.5, r + 0.5).
 */
export function traceLaserMaze(level: MazeLevel): MazeTraceResult {
  const wallSet = new Set(level.walls.map((w) => cellKey(w.row, w.col)));
  const mirrorMap = new Map<string, MazeMirror>();
  for (const m of level.mirrors) {
    mirrorMap.set(cellKey(m.row, m.col), m);
  }

  const segments: MazeBeamSegment[] = [];
  const visitedCellSet = new Set<string>();
  const stateGuard = new Set<string>();

  let curRow = level.emitter.row;
  let curCol = level.emitter.col;
  let dir = level.emitter.dir;
  let bounceCount = 0;
  let hitTarget = false;
  let stoppedByWall = false;
  let exitRow: number | null = null;
  let exitCol: number | null = null;
  let exitEdge: CardinalDir | null = null;

  visitedCellSet.add(cellKey(curRow, curCol));

  let segStartRow = curRow;
  let segStartCol = curCol;
  let xStart = curCol + 0.5;
  let yStart = curRow + 0.5;

  const maxSteps = level.cols * level.rows * 4 + 16;

  for (let step = 0; step < maxSteps; step++) {
    const stateId = `${curRow},${curCol},${dir}`;
    if (stateGuard.has(stateId)) break;
    stateGuard.add(stateId);

    const { dr, dc } = DIR_DELTA[dir];
    const nextRow = curRow + dr;
    const nextCol = curCol + dc;

    // Exiting maze perimeter
    if (nextRow < 0 || nextRow >= level.rows || nextCol < 0 || nextCol >= level.cols) {
      const edgeX = curCol + 0.5 + dc * 0.5;
      const edgeY = curRow + 0.5 + dr * 0.5;
      segments.push({
        x1: xStart,
        y1: yStart,
        x2: edgeX,
        y2: edgeY,
        dir,
        fromRow: segStartRow,
        fromCol: segStartCol,
        toRow: curRow,
        toCol: curCol,
      });
      exitRow = curRow;
      exitCol = curCol;
      exitEdge = dir;
      break;
    }

    const nextKey = cellKey(nextRow, nextCol);

    // Hit obstacle wall: stop cleanly at the wall edge
    if (wallSet.has(nextKey)) {
      const stopX = curCol + 0.5 + dc * 0.5;
      const stopY = curRow + 0.5 + dr * 0.5;
      segments.push({
        x1: xStart,
        y1: yStart,
        x2: stopX,
        y2: stopY,
        dir,
        fromRow: segStartRow,
        fromCol: segStartCol,
        toRow: curRow,
        toCol: curCol,
      });
      stoppedByWall = true;
      break;
    }

    curRow = nextRow;
    curCol = nextCol;
    visitedCellSet.add(nextKey);

    // Hit crystal target (Arrange Mode)
    if (level.target && curRow === level.target.row && curCol === level.target.col) {
      segments.push({
        x1: xStart,
        y1: yStart,
        x2: curCol + 0.5,
        y2: curRow + 0.5,
        dir,
        fromRow: segStartRow,
        fromCol: segStartCol,
        toRow: curRow,
        toCol: curCol,
      });
      hitTarget = true;
      break;
    }

    // Hit mirror -> flush current straight segment & reflect 90 degrees
    const mirror = mirrorMap.get(nextKey);
    if (mirror) {
      segments.push({
        x1: xStart,
        y1: yStart,
        x2: curCol + 0.5,
        y2: curRow + 0.5,
        dir,
        fromRow: segStartRow,
        fromCol: segStartCol,
        toRow: curRow,
        toCol: curCol,
      });
      bounceCount += 1;
      dir = reflectDirection(dir, mirror.orientation);
      segStartRow = curRow;
      segStartCol = curCol;
      xStart = curCol + 0.5;
      yStart = curRow + 0.5;
    }
  }

  let hitExitPort: ExitPortLabel | null = null;
  if (exitRow !== null && exitCol !== null && exitEdge !== null && level.exitPorts.length > 0) {
    const matched = level.exitPorts.find(
      (p) => p.row === exitRow && p.col === exitCol && p.exitEdge === exitEdge
    );
    if (matched) hitExitPort = matched.label;
  }

  return {
    segments,
    visitedCellKeys: Array.from(visitedCellSet),
    bounceCount,
    hitTarget,
    hitExitPort,
    stoppedByWall,
    exitRow,
    exitCol,
    exitEdge,
  };
}

export function withSolvedMirrors(level: MazeLevel): MazeLevel {
  return {
    ...level,
    mirrors: level.mirrors.map((m) => ({ ...m, orientation: m.solutionOrientation })),
  };
}

function buildExitPortsForGuess(
  cols: number,
  rows: number,
  emitter: MazeEmitter,
  trueExit: { row: number; col: number; exitEdge: CardinalDir },
  forbiddenCells: Set<string>,
  rng: () => number
): { exitPorts: MazeExitPort[]; correctExitPort: ExitPortLabel } {
  const candidates: Array<{ row: number; col: number; exitEdge: CardinalDir }> = [];

  for (let c = 1; c < cols - 1; c++) {
    candidates.push({ row: 0, col: c, exitEdge: 'N' });
    candidates.push({ row: rows - 1, col: c, exitEdge: 'S' });
  }
  for (let r = 1; r < rows - 1; r++) {
    candidates.push({ row: r, col: 0, exitEdge: 'W' });
    candidates.push({ row: r, col: cols - 1, exitEdge: 'E' });
  }

  const isSameSlot = (
    a: { row: number; col: number; exitEdge: CardinalDir },
    b: { row: number; col: number; exitEdge: CardinalDir }
  ) => a.row === b.row && a.col === b.col && a.exitEdge === b.exitEdge;

  const filtered = shuffleInPlace(
    candidates.filter(
      (cand) =>
        !isSameSlot(cand, trueExit) &&
        !(cand.row === emitter.row && cand.col === emitter.col) &&
        !forbiddenCells.has(cellKey(cand.row, cand.col))
    ),
    rng
  );

  const chosen: Array<{ row: number; col: number; exitEdge: CardinalDir }> = [trueExit];

  // Prefer well-spaced perimeter decoy ports
  for (const cand of filtered) {
    if (chosen.length >= 4) break;
    const tooClose = chosen.some(
      (p) => Math.abs(p.row - cand.row) + Math.abs(p.col - cand.col) < 3
    );
    if (!tooClose) chosen.push(cand);
  }
  // Fill any remaining slots without strict spacing if grid is tight
  for (const cand of filtered) {
    if (chosen.length >= 4) break;
    if (!chosen.some((p) => isSameSlot(p, cand))) {
      chosen.push(cand);
    }
  }

  const labels = shuffleInPlace([...EXIT_LABELS], rng);
  const exitPorts: MazeExitPort[] = chosen.slice(0, 4).map((slot, idx) => ({
    label: labels[idx],
    row: slot.row,
    col: slot.col,
    exitEdge: slot.exitEdge,
  }));

  // Sort visually by label A -> B -> C -> D so UI buttons & board labels stay orderly
  exitPorts.sort((a, b) => a.label.localeCompare(b.label));

  return {
    exitPorts,
    correctExitPort: labels[0],
  };
}

function tryGenerateProceduralLevel(
  difficulty: MazeDifficulty,
  playMode: MazePlayMode,
  seed: number,
  rng: () => number
): MazeLevel | null {
  const spec = MAZE_DIFFICULTY_META[difficulty];
  const { cols, rows } = spec;
  const targetBounces = randInt(rng, spec.minBounces, spec.maxBounces);

  // Choose emitter along one of the 4 edges (avoiding extreme corners for cleaner sightlines)
  const edgeRoll = randInt(rng, 0, 3);
  let emitter: MazeEmitter;
  if (edgeRoll === 0) {
    emitter = { row: randInt(rng, 1, rows - 2), col: 0, dir: 'E' };
  } else if (edgeRoll === 1) {
    emitter = { row: randInt(rng, 1, rows - 2), col: cols - 1, dir: 'W' };
  } else if (edgeRoll === 2) {
    emitter = { row: 0, col: randInt(rng, 1, cols - 2), dir: 'S' };
  } else {
    emitter = { row: rows - 1, col: randInt(rng, 1, cols - 2), dir: 'N' };
  }

  const pathMirrors: MazeMirror[] = [];
  const mirrorCoordSet = new Set<string>();
  const pathCellSet = new Set<string>([cellKey(emitter.row, emitter.col)]);

  let curRow = emitter.row;
  let curCol = emitter.col;
  let curDir = emitter.dir;

  for (let b = 0; b < targetBounces; b++) {
    const { dr, dc } = DIR_DELTA[curDir];
    const validDistChoices: number[] = [];

    // Keep mirrors inside interior rows/cols [1..rows-2, 1..cols-2] so every mirror has space to turn
    for (let dist = 2; dist <= Math.max(cols, rows) - 2; dist++) {
      const nr = curRow + dr * dist;
      const nc = curCol + dc * dist;
      if (nr < 1 || nr > rows - 2 || nc < 1 || nc > cols - 2) break;

      // Ensure no intermediate cell already holds a mirror or the emitter
      let blocked = false;
      for (let s = 1; s <= dist; s++) {
        const sr = curRow + dr * s;
        const sc = curCol + dc * s;
        const sk = cellKey(sr, sc);
        if (mirrorCoordSet.has(sk) || (sr === emitter.row && sc === emitter.col)) {
          blocked = true;
          break;
        }
      }
      if (blocked) break;

      // Avoid crossing too heavily over already-occupied mirror cells; allow clean orthogonal ray crossings
      if (!mirrorCoordSet.has(cellKey(nr, nc))) {
        validDistChoices.push(dist);
      }
    }

    if (validDistChoices.length === 0) return null;

    // Pick a candidate distance + perpendicular next direction
    shuffleInPlace(validDistChoices, rng);
    let placed = false;

    for (const dist of validDistChoices) {
      const nr = curRow + dr * dist;
      const nc = curCol + dc * dist;
      const turnOptions = shuffleInPlace([...perpendicularDirs(curDir)], rng);

      for (const nextDir of turnOptions) {
        const { dr: ndr, dc: ndc } = DIR_DELTA[nextDir];
        // Make sure there is at least 1 clear cell ahead in nextDir
        const peekR = nr + ndr;
        const peekC = nc + ndc;
        if (peekR < 0 || peekR >= rows || peekC < 0 || peekC >= cols) continue;
        if (mirrorCoordSet.has(cellKey(peekR, peekC))) continue;

        // Commit segment cells and mirror
        for (let s = 1; s <= dist; s++) {
          pathCellSet.add(cellKey(curRow + dr * s, curCol + dc * s));
        }
        const orient = mirrorForTurn(curDir, nextDir);
        const mk = cellKey(nr, nc);
        mirrorCoordSet.add(mk);
        pathMirrors.push({
          id: `m-${b + 1}`,
          row: nr,
          col: nc,
          orientation: orient,
          solutionOrientation: orient,
          isDecoy: false,
        });

        curRow = nr;
        curCol = nc;
        curDir = nextDir;
        placed = true;
        break;
      }
      if (placed) break;
    }

    if (!placed) return null;
  }

  // Final leg after last mirror
  const { dr: fdr, dc: fdc } = DIR_DELTA[curDir];
  const finalCells: MazeCoord[] = [];
  let r = curRow + fdr;
  let c = curCol + fdc;
  while (r >= 0 && r < rows && c >= 0 && c < cols) {
    const k = cellKey(r, c);
    if (mirrorCoordSet.has(k) || (r === emitter.row && c === emitter.col)) {
      // Blocked before reaching clean exit/target
      return null;
    }
    finalCells.push({ row: r, col: c });
    r += fdr;
    c += fdc;
  }

  if (finalCells.length < 2) return null;

  let target: MazeCoord | null = null;
  let exitPorts: MazeExitPort[] = [];
  let correctExitPort: ExitPortLabel | null = null;

  if (playMode === 'arrange') {
    // Place target near the end of the final ray (minimum distance 2 from last mirror)
    const targetIdx = randInt(rng, Math.max(1, finalCells.length - 2), finalCells.length - 1);
    target = finalCells[targetIdx];
    for (let i = 0; i <= targetIdx; i++) {
      pathCellSet.add(cellKey(finalCells[i].row, finalCells[i].col));
    }
  } else {
    // Guess Mode: ray runs all the way out of the perimeter!
    for (const fc of finalCells) {
      pathCellSet.add(cellKey(fc.row, fc.col));
    }
    const lastCell = finalCells[finalCells.length - 1];
    const portInfo = buildExitPortsForGuess(
      cols,
      rows,
      emitter,
      { row: lastCell.row, col: lastCell.col, exitEdge: curDir },
      mirrorCoordSet,
      rng
    );
    exitPorts = portInfo.exitPorts;
    correctExitPort = portInfo.correctExitPort;
  }

  // Collect empty cells strictly outside the solution corridor (and outside exit port cells)
  const reserved = new Set<string>(pathCellSet);
  for (const p of exitPorts) reserved.add(cellKey(p.row, p.col));

  const freeCells: MazeCoord[] = [];
  for (let rr = 0; rr < rows; rr++) {
    for (let cc = 0; cc < cols; cc++) {
      if (!reserved.has(cellKey(rr, cc))) {
        freeCells.push({ row: rr, col: cc });
      }
    }
  }
  shuffleInPlace(freeCells, rng);

  const walls: MazeCoord[] = freeCells.slice(0, Math.min(spec.wallCount, freeCells.length));
  const remainingFree = freeCells.slice(walls.length);

  const decoyMirrors: MazeMirror[] = [];
  if (spec.decoyMirrors > 0) {
    // Place decoy mirrors only on interior cells for visual balance
    const interiorFree = remainingFree.filter(
      (cell) => cell.row > 0 && cell.row < rows - 1 && cell.col > 0 && cell.col < cols - 1
    );
    for (let d = 0; d < Math.min(spec.decoyMirrors, interiorFree.length); d++) {
      const cell = interiorFree[d];
      const orient: MirrorSlash = rng() < 0.5 ? '/' : '\\';
      decoyMirrors.push({
        id: `d-${d + 1}`,
        row: cell.row,
        col: cell.col,
        orientation: orient,
        solutionOrientation: orient,
        isDecoy: true,
      });
    }
  }

  const allMirrors: MazeMirror[] = [...pathMirrors, ...decoyMirrors];

  const solvedLevel: MazeLevel = {
    id: `maze-${difficulty}-${playMode}-${seed.toString(36)}`,
    seed,
    difficulty,
    playMode,
    cols,
    rows,
    emitter,
    target,
    exitPorts,
    correctExitPort,
    walls,
    mirrors: allMirrors,
  };

  // Strict mathematical verification of the solved state
  const solvedTrace = traceLaserMaze(solvedLevel);
  if (solvedTrace.bounceCount !== targetBounces) return null;

  if (playMode === 'arrange') {
    if (!solvedTrace.hitTarget) return null;

    // Scramble mirrors so the player genuinely has to solve the puzzle
    const scrambleIndices = shuffleInPlace(
      pathMirrors.map((_, i) => i),
      rng
    );
    const numToFlip = Math.max(2, Math.min(pathMirrors.length, Math.ceil(pathMirrors.length * 0.65)));
    const flippedSet = new Set(scrambleIndices.slice(0, numToFlip));

    const scrambledMirrors = allMirrors.map((m, idx) =>
      flippedSet.has(idx)
        ? { ...m, orientation: (m.solutionOrientation === '/' ? '\\' : '/') as MirrorSlash }
        : { ...m }
    );

    const scrambledLevel: MazeLevel = { ...solvedLevel, mirrors: scrambledMirrors };
    if (traceLaserMaze(scrambledLevel).hitTarget) {
      // Flip all path mirrors to guarantee initial unsolved state
      scrambledLevel.mirrors = allMirrors.map((m) =>
        !m.isDecoy
          ? { ...m, orientation: (m.solutionOrientation === '/' ? '\\' : '/') as MirrorSlash }
          : { ...m }
      );
      if (traceLaserMaze(scrambledLevel).hitTarget) return null;
    }

    return scrambledLevel;
  }

  // Guess mode: mirrors stay in solved orientation (visible & locked), verify exact exit port
  if (solvedTrace.hitExitPort !== correctExitPort) return null;
  return solvedLevel;
}

function buildGuaranteedFallbackLevel(
  difficulty: MazeDifficulty,
  playMode: MazePlayMode,
  seed: number
): MazeLevel {
  const spec = MAZE_DIFFICULTY_META[difficulty];
  const { cols, rows } = spec;

  // Clean deterministic Z-bounce corridor that fits both 8x6 and 10x8
  const emitter: MazeEmitter = { row: 1, col: 0, dir: 'E' };
  const m1: MazeMirror = {
    id: 'm-1',
    row: 1,
    col: 3,
    orientation: playMode === 'arrange' ? '/' : '\\',
    solutionOrientation: '\\',
    isDecoy: false,
  };
  const m2: MazeMirror = {
    id: 'm-2',
    row: 4,
    col: 3,
    orientation: playMode === 'arrange' ? '/' : '\\',
    solutionOrientation: '\\',
    isDecoy: false,
  };
  const m3: MazeMirror = {
    id: 'm-3',
    row: 4,
    col: cols - 2,
    orientation: playMode === 'arrange' ? '\\' : '/',
    solutionOrientation: '/',
    isDecoy: false,
  };
  // Path: (1,0) E -> (1,3) \ S -> (4,3) \ E -> (4, cols-2) / N -> (0, cols-2) N exit
  const mirrors: MazeMirror[] = [m1, m2, m3];
  const walls: MazeCoord[] = [
    { row: 2, col: 1 },
    { row: 2, col: 5 },
    { row: 0, col: 2 },
    { row: rows - 1, col: 1 },
  ];

  if (playMode === 'arrange') {
    return {
      id: `maze-fb-${difficulty}-${seed.toString(36)}`,
      seed,
      difficulty,
      playMode,
      cols,
      rows,
      emitter,
      target: { row: 1, col: cols - 2 },
      exitPorts: [],
      correctExitPort: null,
      walls,
      mirrors,
    };
  }

  const exitPorts: MazeExitPort[] = [
    { label: 'A', row: 0, col: cols - 2, exitEdge: 'N' },
    { label: 'B', row: 2, col: cols - 1, exitEdge: 'E' },
    { label: 'C', row: rows - 1, col: 4, exitEdge: 'S' },
    { label: 'D', row: 0, col: 2, exitEdge: 'N' },
  ];

  return {
    id: `maze-fb-${difficulty}-${seed.toString(36)}`,
    seed,
    difficulty,
    playMode,
    cols,
    rows,
    emitter,
    target: null,
    exitPorts,
    correctExitPort: 'A',
    walls: walls.filter((w) => !(w.row === 0 && w.col === 2)),
    mirrors,
  };
}

export function generateLaserMazeLevel(
  difficulty: MazeDifficulty,
  playMode: MazePlayMode,
  seed?: number
): MazeLevel {
  const baseSeed =
    seed !== undefined ? seed >>> 0 : ((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);

  for (let attempt = 0; attempt < 180; attempt++) {
    const attemptSeed = (baseSeed + attempt * 2654435761) >>> 0;
    const rng = createMulberry32(attemptSeed);
    const level = tryGenerateProceduralLevel(difficulty, playMode, attemptSeed, rng);
    if (level) return level;
  }

  return buildGuaranteedFallbackLevel(difficulty, playMode, baseSeed);
}
