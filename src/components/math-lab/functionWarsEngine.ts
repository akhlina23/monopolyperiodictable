export type GameMode = 'solo' | 'vs-ai' | 'hotseat';
export type ArenaTheme = 'neon' | 'classic';
export type TargetShape = 'circle' | 'star' | 'block';
export type TeamId = 'p1' | 'p2' | 'ai';

export const WORLD_MIN_X = -25;
export const WORLD_MAX_X = 25;
export const WORLD_MIN_Y = -15;
export const WORLD_MAX_Y = 15;
export const TURN_DURATION_SEC = 30;
export const CRATER_RADIUS = 2.4;
export const PINPOINT_UNIT_RADIUS = 0.4;
export const PINPOINT_TARGET_RADIUS = 0.42;
export const PINPOINT_STAR_RADIUS = 0.44;
export const HITBOX_PADDING = 0.12;

export interface CircleObstacle {
  id: string;
  kind: 'circle';
  x: number;
  y: number;
  radius: number;
}

export interface RectObstacle {
  id: string;
  kind: 'rect';
  x: number;
  y: number;
  width: number;
  height: number;
}

export type Obstacle = CircleObstacle | RectObstacle;

export interface BlastCrater {
  x: number;
  y: number;
  radius: number;
}

export interface ArtilleryUnit {
  id: string;
  team: TeamId;
  name: string;
  x: number;
  y: number;
  radius: number;
  alive: boolean;
  facing: 1 | -1; // 1 = shoots rightward (+x), -1 = shoots leftward (-x)
  color: string;
}

export interface SoloTarget {
  id: string;
  shape: TargetShape;
  x: number;
  y: number;
  radius: number;
  points: number;
  alive: boolean;
  color: string;
}

export interface ArenaMatchState {
  mode: GameMode;
  seed: number;
  units: ArtilleryUnit[];
  targets: SoloTarget[];
  obstacles: Obstacle[];
  craters: BlastCrater[];
  activeTeam: TeamId;
  squadTurnCursor: Record<TeamId, number>;
  turnNumber: number;
}

export interface ShotHitEvent {
  pointIndex: number;
  kind: 'target' | 'unit';
  entityId: string;
  x: number;
  y: number;
  points: number;
  label: string;
  isFriendlyFire: boolean;
}

export interface SimulatedShot {
  points: Array<{ x: number; y: number }>;
  hitEvents: ShotHitEvent[];
  obstacleImpact: { x: number; y: number; craterRadius: number } | null;
  launchAngleDeg: number;
  totalPointsAwarded: number;
  comboMultiplier: number;
}

// ============================================================================
// SAFE, ZERO-DEPENDENCY RECURSIVE-DESCENT MATH EXPRESSION PARSER
// Supports: +, -, *, /, ^, (), unary -, implicit multiplication (2x, 3sin(x)),
// constants (pi, e), unary functions (sin, cos, tan, tanh, sinh, cosh, abs,
// sqrt, log, ln, exp, asin, acos, atan, floor, ceil), piecewise conditional
// if(cond, trueExpr, falseExpr) with <, <=, >, >=, ==, and clamp(expr, min, max)
// ============================================================================

type TokenType = 'NUM' | 'IDENT' | 'OP' | 'CMP' | 'COMMA' | 'LPAREN' | 'RPAREN' | 'EOF';

type CmpOp = '<' | '<=' | '>' | '>=' | '==';

interface Token {
  type: TokenType;
  value: string;
}

const MATH_FUNCTIONS: Record<string, (v: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  tanh: Math.tanh,
  sinh: Math.sinh,
  cosh: Math.cosh,
  abs: Math.abs,
  sqrt: Math.sqrt,
  log: (v) => Math.log10(v),
  log10: (v) => Math.log10(v),
  ln: Math.log,
  exp: Math.exp,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  floor: Math.floor,
  ceil: Math.ceil,
};

const MULTI_ARG_FUNCTIONS = new Set(['if', 'clamp']);

const MATH_CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  π: Math.PI,
  e: Math.E,
};

type AstNode =
  | { kind: 'num'; value: number }
  | { kind: 'var' }
  | { kind: 'unary'; op: '+' | '-'; arg: AstNode }
  | { kind: 'binary'; op: '+' | '-' | '*' | '/' | '^'; left: AstNode; right: AstNode }
  | { kind: 'call'; name: string; fn: (v: number) => number; arg: AstNode }
  | {
      kind: 'if';
      condLeft: AstNode;
      cmpOp: CmpOp;
      condRight: AstNode;
      trueBranch: AstNode;
      falseBranch: AstNode;
    }
  | { kind: 'clamp'; value: AstNode; minExpr: AstNode; maxExpr: AstNode };

export type ParsedMathExpr =
  | { ok: true; fn: (x: number) => number; normalized: string }
  | { ok: false; error: string };

function tokenize(raw: string): { ok: true; tokens: Token[] } | { ok: false; error: string } {
  const input = raw
    .trim()
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=');
  if (!input) {
    return { ok: false, error: 'Masukkan persamaan f(x), mis. sin(x) atau 0.1*x^2' };
  }

  const rawTokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < input.length && /[0-9.]/.test(input[i])) {
        if (input[i] === '.') dotCount++;
        numStr += input[i];
        i++;
      }
      if (dotCount > 1 || numStr === '.') {
        return { ok: false, error: `Angka tidak valid: "${numStr}"` };
      }
      rawTokens.push({ type: 'NUM', value: numStr });
      continue;
    }

    if (/[a-zA-Zπ]/.test(ch)) {
      let ident = '';
      while (i < input.length && /[a-zA-Z0-9π]/.test(input[i])) {
        ident += input[i];
        i++;
      }
      const lower = ident.toLowerCase();
      if (
        lower === 'x' ||
        lower in MATH_FUNCTIONS ||
        MULTI_ARG_FUNCTIONS.has(lower) ||
        lower in MATH_CONSTANTS
      ) {
        rawTokens.push({ type: 'IDENT', value: lower });
      } else {
        // Handle concatenated shorthand like "xsin" or "pix" -> reject unknown identifier clearly
        return { ok: false, error: `Fungsi/variabel tidak dikenal: "${ident}"` };
      }
      continue;
    }

    // Two-character comparison operators: <=, >=, ==
    const twoChar = input.slice(i, i + 2);
    if (twoChar === '<=' || twoChar === '>=' || twoChar === '==') {
      rawTokens.push({ type: 'CMP', value: twoChar });
      i += 2;
      continue;
    }

    if (ch === '<' || ch === '>') {
      rawTokens.push({ type: 'CMP', value: ch });
      i++;
      continue;
    }

    if (ch === ',') {
      rawTokens.push({ type: 'COMMA', value: ',' });
      i++;
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      rawTokens.push({ type: 'OP', value: ch });
      i++;
      continue;
    }

    if (ch === '(') {
      rawTokens.push({ type: 'LPAREN', value: '(' });
      i++;
      continue;
    }

    if (ch === ')') {
      rawTokens.push({ type: 'RPAREN', value: ')' });
      i++;
      continue;
    }

    return { ok: false, error: `Karakter tidak dikenali: "${ch}"` };
  }

  // Insert implicit multiplication tokens where mathematically unambiguous:
  // e.g. 2x -> 2*x, 2(x+1) -> 2*(x+1), (x+1)(x-1) -> (x+1)*(x-1), 2sin(x) -> 2*sin(x)
  const tokens: Token[] = [];
  for (let idx = 0; idx < rawTokens.length; idx++) {
    const cur = rawTokens[idx];
    tokens.push(cur);
    const next = rawTokens[idx + 1];
    if (!next) continue;

    const curIsValue =
      cur.type === 'NUM' ||
      cur.type === 'RPAREN' ||
      (cur.type === 'IDENT' &&
        !(cur.value in MATH_FUNCTIONS) &&
        !MULTI_ARG_FUNCTIONS.has(cur.value));

    const nextStartsFactor =
      next.type === 'LPAREN' || next.type === 'IDENT' || next.type === 'NUM';

    if (curIsValue && nextStartsFactor) {
      tokens.push({ type: 'OP', value: '*' });
    }
  }

  tokens.push({ type: 'EOF', value: '' });
  return { ok: true, tokens };
}

function evalAst(node: AstNode, x: number): number {
  switch (node.kind) {
    case 'num':
      return node.value;
    case 'var':
      return x;
    case 'unary': {
      const v = evalAst(node.arg, x);
      return node.op === '-' ? -v : v;
    }
    case 'binary': {
      const l = evalAst(node.left, x);
      const r = evalAst(node.right, x);
      switch (node.op) {
        case '+':
          return l + r;
        case '-':
          return l - r;
        case '*':
          return l * r;
        case '/':
          return r === 0 ? NaN : l / r;
        case '^':
          return Math.pow(l, r);
      }
    }
    case 'call':
      return node.fn(evalAst(node.arg, x));
    case 'if': {
      const l = evalAst(node.condLeft, x);
      const r = evalAst(node.condRight, x);
      if (!Number.isFinite(l) || !Number.isFinite(r)) return NaN;
      let passed = false;
      switch (node.cmpOp) {
        case '<':
          passed = l < r;
          break;
        case '<=':
          passed = l <= r;
          break;
        case '>':
          passed = l > r;
          break;
        case '>=':
          passed = l >= r;
          break;
        case '==':
          passed = Math.abs(l - r) < 1e-9;
          break;
      }
      return passed ? evalAst(node.trueBranch, x) : evalAst(node.falseBranch, x);
    }
    case 'clamp': {
      const v = evalAst(node.value, x);
      const lo = evalAst(node.minExpr, x);
      const hi = evalAst(node.maxExpr, x);
      if (!Number.isFinite(v) || !Number.isFinite(lo) || !Number.isFinite(hi)) return NaN;
      const minV = Math.min(lo, hi);
      const maxV = Math.max(lo, hi);
      return Math.max(minV, Math.min(maxV, v));
    }
  }
}

export function parseMathExpression(raw: string): ParsedMathExpr {
  const lex = tokenize(raw);
  if ('error' in lex) return { ok: false, error: lex.error };
  const { tokens } = lex;
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpr = (): AstNode => {
    let left = parseTerm();
    while (peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value as '+' | '-';
      const right = parseTerm();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  };

  const parseTerm = (): AstNode => {
    let left = parseUnary();
    while (peek().type === 'OP' && (peek().value === '*' || peek().value === '/')) {
      const op = consume().value as '*' | '/';
      const right = parseUnary();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  };

  const parseUnary = (): AstNode => {
    if (peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value as '+' | '-';
      // Standard mathematical precedence: -x^2 === -(x^2)
      return { kind: 'unary', op, arg: parseUnary() };
    }
    return parsePower();
  };

  const parsePower = (): AstNode => {
    const base = parsePrimary();
    if (peek().type === 'OP' && peek().value === '^') {
      consume();
      // Right-associative exponentiation, allowing unary sign in exponent like x^-2
      const exponent = parseUnary();
      return { kind: 'binary', op: '^', left: base, right: exponent };
    }
    return base;
  };

  const parsePrimary = (): AstNode => {
    const tok = peek();
    if (tok.type === 'NUM') {
      consume();
      return { kind: 'num', value: Number(tok.value) };
    }

    if (tok.type === 'IDENT') {
      consume();
      if (tok.value === 'x') return { kind: 'var' };
      if (tok.value in MATH_CONSTANTS) {
        return { kind: 'num', value: MATH_CONSTANTS[tok.value] };
      }
      if (tok.value === 'if') {
        if (peek().type !== 'LPAREN') {
          throw new Error('Fungsi if(kondisi, benar, salah) memerlukan tanda kurung');
        }
        consume(); // '('
        const condLeft = parseExpr();
        if (peek().type !== 'CMP') {
          throw new Error(
            'Kondisi if(...) memerlukan operator perbandingan (<, <=, >, >=, ==)'
          );
        }
        const cmpOp = consume().value as CmpOp;
        const condRight = parseExpr();
        if (peek().type !== 'COMMA') {
          throw new Error('Format if(kondisi, benar, salah) memerlukan tanda koma ","');
        }
        consume(); // ','
        const trueBranch = parseExpr();
        if (peek().type !== 'COMMA') {
          throw new Error('Format if(kondisi, benar, salah) memerlukan cabang kedua setelah ","');
        }
        consume(); // ','
        const falseBranch = parseExpr();
        if (peek().type !== 'RPAREN') {
          throw new Error('Tanda kurung tutup ")" kurang pada if(...)');
        }
        consume(); // ')'
        return { kind: 'if', condLeft, cmpOp, condRight, trueBranch, falseBranch };
      }
      if (tok.value === 'clamp') {
        if (peek().type !== 'LPAREN') {
          throw new Error('Fungsi clamp(ekspresi, min, max) memerlukan tanda kurung');
        }
        consume(); // '('
        const value = parseExpr();
        if (peek().type !== 'COMMA') {
          throw new Error('Format clamp(ekspresi, min, max) memerlukan batas min setelah ","');
        }
        consume(); // ','
        const minExpr = parseExpr();
        if (peek().type !== 'COMMA') {
          throw new Error('Format clamp(ekspresi, min, max) memerlukan batas max setelah ","');
        }
        consume(); // ','
        const maxExpr = parseExpr();
        if (peek().type !== 'RPAREN') {
          throw new Error('Tanda kurung tutup ")" kurang pada clamp(...)');
        }
        consume(); // ')'
        return { kind: 'clamp', value, minExpr, maxExpr };
      }
      if (tok.value in MATH_FUNCTIONS) {
        if (peek().type !== 'LPAREN') {
          throw new Error(`Fungsi ${tok.value}(...) memerlukan tanda kurung`);
        }
        consume(); // '('
        const arg = parseExpr();
        if (peek().type !== 'RPAREN') {
          throw new Error(`Tanda kurung tutup ")" kurang pada ${tok.value}(...)`);
        }
        consume(); // ')'
        return { kind: 'call', name: tok.value, fn: MATH_FUNCTIONS[tok.value], arg };
      }
      throw new Error(`Identitas tidak dikenal: "${tok.value}"`);
    }

    if (tok.type === 'LPAREN') {
      consume();
      const inner = parseExpr();
      if (peek().type !== 'RPAREN') {
        throw new Error('Tanda kurung tutup ")" tidak seimbang');
      }
      consume();
      return inner;
    }

    throw new Error('Ekspresi belum lengkap');
  };

  try {
    const ast = parseExpr();
    if (peek().type !== 'EOF') {
      return { ok: false, error: `Token tidak terduga: "${peek().value}"` };
    }
    return {
      ok: true,
      fn: (x: number) => evalAst(ast, x),
      normalized: raw.trim(),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Persamaan tidak valid',
    };
  }
}

export function computeLaunchAngleDeg(fn: (x: number) => number): number {
  const f0 = fn(0);
  if (!Number.isFinite(f0)) return 0;
  const h = 1e-3;
  const f1 = fn(h);
  if (!Number.isFinite(f1)) return 0;
  const slope = (f1 - f0) / h;
  const deg = (Math.atan(slope) * 180) / Math.PI;
  return Number.isFinite(deg) ? deg : 0;
}

// ============================================================================
// ANALYTIC OBSTACLE + CARVED BLAST CRATER COLLISION
// ============================================================================

export function isPointInObstacleSolid(
  x: number,
  y: number,
  obstacles: Obstacle[],
  craters: BlastCrater[]
): boolean {
  // 1. Any point inside a carved blast crater is open air (tunnelable!)
  for (let i = 0; i < craters.length; i++) {
    const c = craters[i];
    const dx = x - c.x;
    const dy = y - c.y;
    if (dx * dx + dy * dy <= c.radius * c.radius) {
      return false;
    }
  }

  // 2. Otherwise check solid circles & rectangles
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (o.kind === 'circle') {
      const dx = x - o.x;
      const dy = y - o.y;
      if (dx * dx + dy * dy <= o.radius * o.radius) return true;
    } else {
      const hw = o.width * 0.5;
      const hh = o.height * 0.5;
      if (x >= o.x - hw && x <= o.x + hw && y >= o.y - hh && y <= o.y + hh) {
        return true;
      }
    }
  }

  return false;
}

function isPointHittingTarget(x: number, y: number, target: SoloTarget): boolean {
  if (target.shape === 'block') {
    const half = target.radius + HITBOX_PADDING;
    return Math.abs(x - target.x) <= half && Math.abs(y - target.y) <= half;
  }
  const hitR = target.radius + HITBOX_PADDING;
  const dx = x - target.x;
  const dy = y - target.y;
  return dx * dx + dy * dy <= hitR * hitR;
}

function isPointHittingUnit(x: number, y: number, unit: ArtilleryUnit): boolean {
  const hitR = unit.radius + HITBOX_PADDING;
  const dx = x - unit.x;
  const dy = y - unit.y;
  return dx * dx + dy * dy <= hitR * hitR;
}

// ============================================================================
// ANCHORED TRAJECTORY SIMULATOR: y(x) = y0 + f(dx) - f(0)
// ============================================================================

export function simulateFunctionShot(params: {
  shooter: ArtilleryUnit;
  fn: (x: number) => number;
  obstacles: Obstacle[];
  craters: BlastCrater[];
  targets: SoloTarget[];
  units: ArtilleryUnit[];
  maxRangeDx?: number;
}): SimulatedShot {
  const { shooter, fn, obstacles, craters, targets, units } = params;
  const maxRangeDx = params.maxRangeDx ?? WORLD_MAX_X - WORLD_MIN_X + 2;

  const f0Raw = fn(0);
  const f0 = Number.isFinite(f0Raw) ? f0Raw : 0;
  const launchAngleDeg = computeLaunchAngleDeg(fn);

  const points: Array<{ x: number; y: number }> = [{ x: shooter.x, y: shooter.y }];
  const hitEvents: ShotHitEvent[] = [];
  const hitIds = new Set<string>();
  let obstacleImpact: { x: number; y: number; craterRadius: number } | null = null;

  const baseStep = 0.08;
  let prevX = shooter.x;
  let prevY = shooter.y;

  for (let dx = baseStep; dx <= maxRangeDx; dx += baseStep) {
    const worldX = shooter.x + dx * shooter.facing;
    if (worldX < WORLD_MIN_X - 0.5 || worldX > WORLD_MAX_X + 0.5) break;

    const val = fn(dx);
    if (!Number.isFinite(val)) break;
    const worldY = shooter.y + (val - f0);

    // Abort cleanly on vertical asymptote explosions (e.g. tan(pi/2))
    if (Math.abs(worldY - prevY) > 14) break;
    if (worldY < WORLD_MIN_Y - 1.2 || worldY > WORLD_MAX_Y + 1.2) {
      points.push({ x: worldX, y: worldY });
      break;
    }

    // Sub-step steeply sloped segments so projectiles never skip over pinpoint targets or obstacles
    const segLen = Math.hypot(worldX - prevX, worldY - prevY);
    const subSteps = Math.max(1, Math.min(20, Math.ceil(segLen / 0.1)));

    let stopped = false;
    for (let s = 1; s <= subSteps; s++) {
      const t = s / subSteps;
      const sx = prevX + (worldX - prevX) * t;
      const sy = prevY + (worldY - prevY) * t;
      const distFromShooter = Math.hypot(sx - shooter.x, sy - shooter.y);

      // Clear shooter's own pinpoint body before arming collisions
      if (distFromShooter >= shooter.radius + 0.35) {
        // 1. Check solid obstacles (minus carved craters)
        if (isPointInObstacleSolid(sx, sy, obstacles, craters)) {
          points.push({ x: sx, y: sy });
          obstacleImpact = { x: sx, y: sy, craterRadius: CRATER_RADIUS };
          stopped = true;
          break;
        }

        // 2. Check Solo Targets (piercing allowed for multi-hit combos!)
        for (const target of targets) {
          if (!target.alive || hitIds.has(target.id)) continue;
          if (isPointHittingTarget(sx, sy, target)) {
            hitIds.add(target.id);
            hitEvents.push({
              pointIndex: points.length,
              kind: 'target',
              entityId: target.id,
              x: target.x,
              y: target.y,
              points: target.points,
              label:
                target.shape === 'star'
                  ? 'STAR TARGET'
                  : target.shape === 'block'
                    ? 'BLOCK TARGET'
                    : 'CIRCLE TARGET',
              isFriendlyFire: false,
            });
          }
        }

        // 3. Check Squad Units
        for (const u of units) {
          if (!u.alive || hitIds.has(u.id)) continue;
          if (u.id === shooter.id && distFromShooter < 2.2) continue;
          if (isPointHittingUnit(sx, sy, u)) {
            hitIds.add(u.id);
            const friendly = u.team === shooter.team;
            hitEvents.push({
              pointIndex: points.length,
              kind: 'unit',
              entityId: u.id,
              x: u.x,
              y: u.y,
              points: friendly ? 0 : 250,
              label: u.name,
              isFriendlyFire: friendly,
            });
          }
        }
      }
    }

    if (stopped) break;
    points.push({ x: worldX, y: worldY });
    prevX = worldX;
    prevY = worldY;
  }

  const enemyHits = hitEvents.filter((h) => !h.isFriendlyFire);
  const comboMultiplier = enemyHits.length >= 2 ? enemyHits.length : 1;
  const rawPoints = enemyHits.reduce((acc, h) => acc + h.points, 0);
  const totalPointsAwarded = rawPoints * comboMultiplier;

  return {
    points,
    hitEvents,
    obstacleImpact,
    launchAngleDeg,
    totalPointsAwarded,
    comboMultiplier,
  };
}

// ============================================================================
// PROCEDURAL BALANCED ARENA & SQUAD GENERATOR
// ============================================================================

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randRange(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

export function createArenaMatch(mode: GameMode, seedInput?: number): ArenaMatchState {
  const seed =
    seedInput !== undefined ? seedInput >>> 0 : ((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
  const rng = createRng(seed);

  const units: ArtilleryUnit[] = [];
  const targets: SoloTarget[] = [];
  const obstacles: Obstacle[] = [];

  if (mode === 'solo') {
    units.push({
      id: 'p1-0',
      team: 'p1',
      name: 'You',
      x: Number(randRange(rng, -21.5, -18.5).toFixed(1)),
      y: Number(randRange(rng, -8.5, 4.5).toFixed(1)),
      radius: PINPOINT_UNIT_RADIUS,
      alive: true,
      facing: 1,
      color: '#38BDF8',
    });

    const shapes: Array<{ shape: TargetShape; points: number; color: string }> = [
      { shape: 'circle', points: 100, color: '#FB7185' },
      { shape: 'star', points: 200, color: '#FACC15' },
      { shape: 'block', points: 150, color: '#A78BFA' },
      { shape: 'circle', points: 100, color: '#F97316' },
      { shape: 'star', points: 200, color: '#34D399' },
      { shape: 'block', points: 150, color: '#38BDF8' },
    ];

    const xBands = [
      [-6, 1],
      [2, 9],
      [8, 15],
      [13, 21],
      [15, 22],
      [4, 18],
    ];

    for (let i = 0; i < shapes.length; i++) {
      let placed = false;
      for (let attempt = 0; attempt < 50; attempt++) {
        const tx = Number(randRange(rng, xBands[i][0], xBands[i][1]).toFixed(1));
        const ty = Number(randRange(rng, -11.5, 11.5).toFixed(1));
        const tooClose = targets.some((t) => Math.hypot(t.x - tx, t.y - ty) < 4.5);
        if (!tooClose) {
          targets.push({
            id: `tgt-${i + 1}`,
            shape: shapes[i].shape,
            x: tx,
            y: ty,
            radius: shapes[i].shape === 'star' ? PINPOINT_STAR_RADIUS : PINPOINT_TARGET_RADIUS,
            points: shapes[i].points,
            alive: true,
            color: shapes[i].color,
          });
          placed = true;
          break;
        }
      }
      if (!placed) {
        targets.push({
          id: `tgt-${i + 1}`,
          shape: shapes[i].shape,
          x: -2 + i * 4.2,
          y: (i % 2 === 0 ? 1 : -1) * 5.5,
          radius: PINPOINT_TARGET_RADIUS,
          points: shapes[i].points,
          alive: true,
          color: shapes[i].color,
        });
      }
    }
  } else {
    // 3v3 Squad Battle (Vs. AI or 2-Player Hotseat)
    const leftNames = ['You α', 'You β', 'You γ'];
    const rightNames =
      mode === 'vs-ai'
        ? ['Deep Thought α', 'Deep Thought β', 'Deep Thought γ']
        : ['Vektor α', 'Vektor β', 'Vektor γ'];
    const rightTeam: TeamId = mode === 'vs-ai' ? 'ai' : 'p2';
    const ySlots = [-9.5, 0, 9.5];

    for (let i = 0; i < 3; i++) {
      units.push({
        id: `p1-${i}`,
        team: 'p1',
        name: leftNames[i],
        x: Number(randRange(rng, -21.5, -13.0).toFixed(1)),
        y: Number(Math.max(-12, Math.min(12, ySlots[i] + randRange(rng, -2.5, 2.5))).toFixed(1)),
        radius: PINPOINT_UNIT_RADIUS,
        alive: true,
        facing: 1,
        color: '#38BDF8',
      });

      units.push({
        id: `${rightTeam}-${i}`,
        team: rightTeam,
        name: rightNames[i],
        x: Number(randRange(rng, 13.0, 21.5).toFixed(1)),
        y: Number(Math.max(-12, Math.min(12, ySlots[i] + randRange(rng, -2.5, 2.5))).toFixed(1)),
        radius: PINPOINT_UNIT_RADIUS,
        alive: true,
        facing: -1,
        color: mode === 'vs-ai' ? '#FB7185' : '#F59E0B',
      });
    }
  }

  // Scatter circular Graphwar craters + 1-2 rectangular walls, strictly clearing all units & targets
  const clearanceOk = (ox: number, oy: number, rad: number) => {
    for (const u of units) {
      if (Math.hypot(u.x - ox, u.y - oy) < rad + u.radius + 2.4) return false;
    }
    for (const t of targets) {
      if (Math.hypot(t.x - ox, t.y - oy) < rad + t.radius + 2.2) return false;
    }
    return true;
  };

  // 5-6 circular obstacles (like classic Graphwar)
  const circleGoal = 6;
  for (let i = 0; i < circleGoal; i++) {
    for (let attempt = 0; attempt < 60; attempt++) {
      const r = Number(randRange(rng, 2.2, 4.6).toFixed(2));
      const ox = Number(randRange(rng, -15, 15).toFixed(1));
      const oy = Number(randRange(rng, -12, 12).toFixed(1));
      if (clearanceOk(ox, oy, r)) {
        obstacles.push({
          id: `obs-c-${i + 1}`,
          kind: 'circle',
          x: ox,
          y: oy,
          radius: r,
        });
        break;
      }
    }
  }

  // 2 rectangular block barriers
  for (let i = 0; i < 2; i++) {
    for (let attempt = 0; attempt < 50; attempt++) {
      const w = Number(randRange(rng, 2.6, 4.4).toFixed(1));
      const h = Number(randRange(rng, 3.2, 5.8).toFixed(1));
      const ox = Number(randRange(rng, -11, 11).toFixed(1));
      const oy = Number(randRange(rng, -10.5, 10.5).toFixed(1));
      const boundingR = Math.hypot(w * 0.5, h * 0.5);
      if (clearanceOk(ox, oy, boundingR)) {
        obstacles.push({
          id: `obs-r-${i + 1}`,
          kind: 'rect',
          x: ox,
          y: oy,
          width: w,
          height: h,
        });
        break;
      }
    }
  }

  return {
    mode,
    seed,
    units,
    targets,
    obstacles,
    craters: [],
    activeTeam: 'p1',
    squadTurnCursor: { p1: 0, p2: 0, ai: 0 },
    turnNumber: 1,
  };
}

export function getActiveUnit(match: ArenaMatchState): ArtilleryUnit | null {
  const teamUnits = match.units.filter((u) => u.team === match.activeTeam && u.alive);
  if (teamUnits.length === 0) return null;
  const cursor = match.squadTurnCursor[match.activeTeam] ?? 0;
  return teamUnits[cursor % teamUnits.length];
}

// ============================================================================
// SMART AI OPPONENT CURVE SOLVER
// ============================================================================

export function computeAiShotExpression(
  shooter: ArtilleryUnit,
  allUnits: ArtilleryUnit[],
  obstacles: Obstacle[],
  craters: BlastCrater[],
  seed?: number
): string {
  const rng = createRng(seed ?? ((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0));
  const enemies = allUnits.filter((u) => u.team !== shooter.team && u.alive);
  if (enemies.length === 0) return '0.1*x';

  const target = enemies[Math.floor(rng() * enemies.length)];
  const dx = Math.max(2, (target.x - shooter.x) * shooter.facing);
  const dy = target.y - shooter.y;
  const slope = dy / dx;

  // Candidate smooth polynomial & trig equations routed through (dx, dy)
  const candidates: string[] = [];

  // 1. Straight line
  candidates.push(`${slope.toFixed(3)}*x`);

  // 2. Parabolic arcs (high & low arcs to curve around black craters)
  const arcHeights = [-7.5, -4.5, 4.5, 7.5, 10.5, -10.5];
  for (const h of arcHeights) {
    // y(x) = a*x^2 + b*x passing through (dx, dy) with mid-chord offset h:
    // At x = dx/2: a*(dx/2)^2 + b*(dx/2) = dy/2 + h => -a*(dx^2)/4 = h => a = -4h / dx^2
    const a = (-4 * h) / (dx * dx);
    const b = slope - a * dx;
    candidates.push(`${a.toFixed(4)}*x^2 + (${b.toFixed(3)})*x`);
  }

  // 3. Sine wave weaving around obstacles
  const freqs = [0.22, 0.35, 0.5];
  const amps = [3.5, -3.5, 5.5];
  for (const w of freqs) {
    for (const amp of amps) {
      const sinAtDx = Math.sin(w * dx);
      const corrSlope = (dy - amp * sinAtDx) / dx;
      candidates.push(`${corrSlope.toFixed(3)}*x + (${amp.toFixed(1)})*sin(${w.toFixed(2)}*x)`);
    }
  }

  // 4. Tanh step S-curve
  const tanhScale = 0.25;
  const tanhAtDx = Math.tanh(tanhScale * dx);
  if (Math.abs(tanhAtDx) > 0.2) {
    const gain = dy / tanhAtDx;
    candidates.push(`${gain.toFixed(2)}*tanh(${tanhScale}*x)`);
  }

  let bestExpr = candidates[0];
  let bestScore = -Infinity;

  for (const expr of candidates) {
    const parsed = parseMathExpression(expr);
    if (!parsed.ok) continue;
    const sim = simulateFunctionShot({
      shooter,
      fn: parsed.fn,
      obstacles,
      craters,
      targets: [],
      units: allUnits,
    });

    const hitEnemy = sim.hitEvents.some((e) => !e.isFriendlyFire);
    const hitSelf = sim.hitEvents.some((e) => e.isFriendlyFire);
    let minDistToTarget = Infinity;
    for (const pt of sim.points) {
      const d = Math.hypot(pt.x - target.x, pt.y - target.y);
      if (d < minDistToTarget) minDistToTarget = d;
    }

    const score =
      (hitEnemy ? 200 : 0) -
      (hitSelf ? 300 : 0) -
      minDistToTarget * 12 -
      (sim.obstacleImpact ? 25 : 0);

    if (score > bestScore) {
      bestScore = score;
      bestExpr = expr;
    }
  }

  // Add realistic, playful AI imperfection (~4-9% vertical nudge) so the bot isn't an unfair aimbot
  const jitter = (rng() - 0.5) * 0.09;
  const noisyExpr =
    Math.abs(jitter) > 0.015 ? `${bestExpr} + (${jitter.toFixed(3)})*x` : bestExpr;
  const check = parseMathExpression(noisyExpr);
  return check.ok ? noisyExpr : bestExpr;
}

// ============================================================================
// GEOGEBRA READY COORDINATE SERIALIZER
// ============================================================================

export interface GeoGebraTargetEntry {
  id: string;
  symbol: string;
  line: string;
  compactLine: string;
  points?: number;
}

export interface GeoGebraCoordinateBundle {
  playerLine: string | null;
  playerX: number | null;
  playerCount: number;
  aliveTargetCount: number;
  obstacleCount: number;
  targetEntries: GeoGebraTargetEntry[];
  targetLines: string[];
  circleLines: string[];
  rectLines: string[];
  allLines: string[];
  clipboardText: string;
  executeCommand: string;
}

function formatGeoNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

function getTargetSymbol(index: number): string {
  // Sequential A, B, C, D, E, F, G... via String.fromCharCode(65 + idx),
  // skipping 'P' (charCode 80, index 15) so it never overwrites Player P in GeoGebra.
  if (index < 15) return String.fromCharCode(65 + index);
  if (index < 25) return String.fromCharCode(66 + index);
  return `T${index + 1}`;
}

export function buildGeoGebraCoordinates(match: ArenaMatchState): GeoGebraCoordinateBundle {
  const activeUnit =
    getActiveUnit(match) ??
    match.units.find((u) => u.team === 'p1' && u.alive) ??
    match.units[0] ??
    null;

  const playerLine = activeUnit
    ? `P = (${formatGeoNumber(activeUnit.x)}, ${formatGeoNumber(activeUnit.y)})`
    : null;

  // Strictly include 100% of currently alive / unhit targets (all shapes & point tiers,
  // zero caps/slices) and strictly exclude already-destroyed targets.
  const aliveTargets: Array<{ id: string; x: number; y: number; points?: number }> =
    match.mode === 'solo'
      ? match.targets
          .filter((t) => Boolean(t.alive))
          .map((t) => ({ id: t.id, x: t.x, y: t.y, points: t.points }))
      : match.units
          .filter((u) => Boolean(u.alive) && (!activeUnit || u.team !== activeUnit.team))
          .map((u) => ({ id: u.id, x: u.x, y: u.y }));

  const targetEntries: GeoGebraTargetEntry[] = aliveTargets.map((pt, idx) => {
    const symbol = getTargetSymbol(idx);
    const fx = formatGeoNumber(pt.x);
    const fy = formatGeoNumber(pt.y);
    return {
      id: pt.id,
      symbol,
      line: `${symbol} = (${fx}, ${fy})`,
      compactLine: `${symbol}=(${fx},${fy})`,
      points: pt.points,
    };
  });

  const targetLines = targetEntries.map((entry) => entry.line);

  const circleLines: string[] = [];
  const rectLines: string[] = [];
  const obstacleExprs: string[] = [];
  let circleIdx = 1;
  let rectIdx = 1;

  for (const obs of match.obstacles) {
    if (obs.kind === 'circle') {
      const cx = formatGeoNumber(obs.x);
      const cy = formatGeoNumber(obs.y);
      const r = formatGeoNumber(obs.radius);
      circleLines.push(`O${circleIdx} = Circle((${cx}, ${cy}), ${r})`);
      obstacleExprs.push(`Circle((${cx},${cy}),${r})`);
      circleIdx++;
    } else {
      const halfW = obs.width * 0.5;
      const halfH = obs.height * 0.5;
      const xMin = formatGeoNumber(obs.x - halfW);
      const xMax = formatGeoNumber(obs.x + halfW);
      const yMin = formatGeoNumber(obs.y - halfH);
      const yMax = formatGeoNumber(obs.y + halfH);
      // 4 vertices in counter-clockwise order: bottom-left -> bottom-right -> top-right -> top-left
      rectLines.push(
        `R${rectIdx} = Polygon((${xMin}, ${yMin}), (${xMax}, ${yMin}), (${xMax}, ${yMax}), (${xMin}, ${yMax}))`
      );
      obstacleExprs.push(
        `Polygon((${xMin},${yMin}),(${xMax},${yMin}),(${xMax},${yMax}),(${xMin},${yMax}))`
      );
      rectIdx++;
    }
  }

  const allLines = [
    ...(playerLine ? [playerLine] : []),
    ...targetLines,
    ...circleLines,
    ...rectLines,
  ];

  // Hybrid GeoGebra Execute format: named points P, A, B... for FitPoly + bundled Obs={...} list
  // so obstacles never collide with GeoGebra Spreadsheet cell names like O1 or R1.
  const executeEntries: string[] = [];
  if (activeUnit) {
    executeEntries.push(`P=(${formatGeoNumber(activeUnit.x)},${formatGeoNumber(activeUnit.y)})`);
  }
  for (const entry of targetEntries) {
    executeEntries.push(entry.compactLine);
  }
  if (obstacleExprs.length > 0) {
    executeEntries.push(`Obs={${obstacleExprs.join(', ')}}`);
  }

  const executeCommand = `Execute({${executeEntries.map((entry) => JSON.stringify(entry)).join(', ')}})`;

  return {
    playerLine,
    playerX: activeUnit ? Math.round(activeUnit.x * 100) / 100 : null,
    playerCount: activeUnit ? 1 : 0,
    aliveTargetCount: targetEntries.length,
    obstacleCount: match.obstacles.length,
    targetEntries,
    targetLines,
    circleLines,
    rectLines,
    allLines,
    clipboardText: allLines.join('\n'),
    executeCommand,
  };
}

