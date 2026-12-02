export type CalcAngleMode = 'DEG' | 'RAD';

export interface CalcEvaluationResult {
  ok: boolean;
  value: number | null;
  formatted: string;
  fractionText: string | null;
  assignedVar?: string;
  errorHint?: string;
}

type TokenType =
  | 'number'
  | 'ident'
  | 'op'
  | 'lparen'
  | 'rparen'
  | 'lbrack'
  | 'rbrack'
  | 'pipe'
  | 'comma'
  | 'eq'
  | 'eof';

interface Token {
  type: TokenType;
  value: string;
}

const KNOWN_FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'arcsin',
  'arccos',
  'arctan',
  'sqrt',
  'nthroot',
  'abs',
  'round',
  'ln',
  'log',
  'exp',
  'mean',
  'stdev',
  'stdevp',
  'npr',
  'ncr',
]);

/* -------------------------------------------------------------------------- */
/* Normalization & Tokenization                                               */
/* -------------------------------------------------------------------------- */

function normalizeExpression(raw: string): string {
  return raw
    .replace(/×/g, '*')
    .replace(/·/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/π/g, 'pi')
    .replace(/sin⁻¹/g, 'asin')
    .replace(/cos⁻¹/g, 'acos')
    .replace(/tan⁻¹/g, 'atan')
    .replace(/sin\^-1/g, 'asin')
    .replace(/cos\^-1/g, 'acos')
    .replace(/tan\^-1/g, 'atan')
    .replace(/√\(/g, 'sqrt(')
    .replace(/√([0-9]+(?:\.[0-9]+)?)/g, 'sqrt($1)')
    .replace(/√/g, 'sqrt')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3');
}

function tokenize(input: string): Token[] {
  const s = normalizeExpression(input);
  const tokens: Token[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Number literal (supports decimals & scientific 1e-3 notation)
    if (/\d/.test(ch) || (ch === '.' && i + 1 < s.length && /\d/.test(s[i + 1]))) {
      let start = i;
      while (i < s.length && /\d/.test(s[i])) i++;
      if (i < s.length && s[i] === '.') {
        i++;
        while (i < s.length && /\d/.test(s[i])) i++;
      }
      if (
        i < s.length &&
        (s[i] === 'e' || s[i] === 'E') &&
        i + 1 < s.length &&
        (/\d/.test(s[i + 1]) ||
          ((s[i + 1] === '+' || s[i + 1] === '-') &&
            i + 2 < s.length &&
            /\d/.test(s[i + 2])))
      ) {
        i++;
        if (s[i] === '+' || s[i] === '-') i++;
        while (i < s.length && /\d/.test(s[i])) i++;
      }
      tokens.push({ type: 'number', value: s.slice(start, i) });
      continue;
    }

    // Identifier (function, constant, or variable)
    if (/[a-zA-Z_]/.test(ch)) {
      let start = i;
      while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) i++;
      tokens.push({ type: 'ident', value: s.slice(start, i) });
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen', value: ch });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ch });
      i++;
      continue;
    }
    if (ch === '[') {
      tokens.push({ type: 'lbrack', value: ch });
      i++;
      continue;
    }
    if (ch === ']') {
      tokens.push({ type: 'rbrack', value: ch });
      i++;
      continue;
    }
    if (ch === '|') {
      tokens.push({ type: 'pipe', value: ch });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', value: ch });
      i++;
      continue;
    }
    if (ch === '=') {
      tokens.push({ type: 'eq', value: ch });
      i++;
      continue;
    }
    if ('+-*/^%!'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    throw new Error(`Karakter tidak dikenal: "${ch}"`);
  }

  tokens.push({ type: 'eof', value: '' });
  return tokens;
}

/* -------------------------------------------------------------------------- */
/* Math Helpers                                                               */
/* -------------------------------------------------------------------------- */

function factorial(n: number): number {
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) {
    throw new Error('Faktorial hanya untuk bilangan bulat ≥ 0');
  }
  if (n > 170) throw new Error('Nilai faktorial terlalu besar');
  let res = 1;
  for (let k = 2; k <= n; k++) res *= k;
  return res;
}

function nPr(n: number, r: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) {
    throw new Error('nPr mensyaratkan bilangan bulat 0 ≤ r ≤ n');
  }
  let res = 1;
  for (let i = 0; i < r; i++) res *= n - i;
  return res;
}

function nCr(n: number, r: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) {
    throw new Error('nCr mensyaratkan bilangan bulat 0 ≤ r ≤ n');
  }
  const k = Math.min(r, n - r);
  let res = 1;
  for (let i = 1; i <= k; i++) {
    res = (res * (n - k + i)) / i;
  }
  return Math.round(res);
}

function calcMean(args: number[]): number {
  if (args.length === 0) throw new Error('mean() butuh minimal 1 angka');
  return args.reduce((a, b) => a + b, 0) / args.length;
}

function calcStdev(args: number[], sample: boolean): number {
  if (args.length === 0) throw new Error('stdev() butuh minimal 1 angka');
  if (sample && args.length < 2) throw new Error('stdev() sampel butuh minimal 2 angka');
  const m = calcMean(args);
  const sumSq = args.reduce((acc, v) => acc + (v - m) * (v - m), 0);
  const denom = sample ? args.length - 1 : args.length;
  return Math.sqrt(sumSq / denom);
}

/* -------------------------------------------------------------------------- */
/* Recursive-Descent Parser & Safe Evaluator                                  */
/* -------------------------------------------------------------------------- */

class SafeMathParser {
  private tokens: Token[];
  private pos = 0;
  private angleMode: CalcAngleMode;
  private vars: Record<string, number>;
  private lastAns: number;

  constructor(
    tokens: Token[],
    angleMode: CalcAngleMode,
    vars: Record<string, number>,
    lastAns: number
  ) {
    this.tokens = tokens;
    this.angleMode = angleMode;
    this.vars = vars;
    this.lastAns = lastAns;
  }

  private peek(): Token {
    return this.tokens[this.pos] ?? { type: 'eof', value: '' };
  }

  private next(): Token {
    const t = this.peek();
    if (this.pos < this.tokens.length - 1) this.pos++;
    return t;
  }

  public parseRoot(): number {
    const val = this.parseAddSub();
    if (this.peek().type !== 'eof') {
      throw new Error(`Sintaks belum lengkap dekat "${this.peek().value}"`);
    }
    return val;
  }

  private parseAddSub(): number {
    let left = this.parseMulDiv();
    while (this.peek().type === 'op' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.next().value;
      const right = this.parseMulDiv();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  private canStartImplicitMul(tok: Token): boolean {
    return (
      tok.type === 'lparen' ||
      tok.type === 'lbrack' ||
      tok.type === 'ident' ||
      tok.type === 'number'
    );
  }

  private parseMulDiv(): number {
    let left = this.parseUnary();
    while (true) {
      const tok = this.peek();
      if (tok.type === 'op' && (tok.value === '*' || tok.value === '/')) {
        const op = this.next().value;
        const right = this.parseUnary();
        if (op === '/') {
          if (Math.abs(right) < 1e-15) throw new Error('Pembagian dengan nol');
          left = left / right;
        } else {
          left = left * right;
        }
      } else if (this.canStartImplicitMul(tok)) {
        const right = this.parseUnary();
        left = left * right;
      } else {
        break;
      }
    }
    return left;
  }

  private parseUnary(): number {
    const tok = this.peek();
    if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      this.next();
      const val = this.parseUnary();
      return tok.value === '-' ? -val : val;
    }
    return this.parsePower();
  }

  private parsePower(): number {
    const base = this.parsePostfix();
    if (this.peek().type === 'op' && this.peek().value === '^') {
      this.next();
      const exp = this.parseUnary();
      return Math.pow(base, exp);
    }
    return base;
  }

  private parsePostfix(): number {
    let val = this.parsePrimary();
    while (this.peek().type === 'op' && (this.peek().value === '!' || this.peek().value === '%')) {
      const op = this.next().value;
      if (op === '!') {
        val = factorial(val);
      } else if (op === '%') {
        val = val / 100;
      }
    }
    return val;
  }

  private parsePrimary(): number {
    const tok = this.peek();

    if (tok.type === 'number') {
      this.next();
      const n = Number(tok.value);
      if (!Number.isFinite(n)) throw new Error('Angka tidak valid');
      return n;
    }

    if (tok.type === 'lparen' || tok.type === 'lbrack') {
      const closeType: TokenType = tok.type === 'lparen' ? 'rparen' : 'rbrack';
      this.next();
      const val = this.parseAddSub();
      if (this.peek().type !== closeType) {
        throw new Error('Tanda kurung tutup belum lengkap');
      }
      this.next();
      return val;
    }

    if (tok.type === 'pipe') {
      this.next();
      const val = this.parseAddSub();
      if (this.peek().type !== 'pipe') {
        throw new Error('Tanda nilai mutlak |...| belum ditutup');
      }
      this.next();
      return Math.abs(val);
    }

    if (tok.type === 'ident') {
      this.next();
      const rawName = tok.value;
      const lower = rawName.toLowerCase();

      // Function call
      if (KNOWN_FUNCTIONS.has(lower)) {
        const args = this.parseFuncArgs(lower);
        return this.evalFunction(lower, args);
      }

      // Built-in constants & ans
      if (lower === 'pi') return Math.PI;
      if (lower === 'e') return Math.E;
      if (lower === 'ans') return this.lastAns;

      // User-assigned variable (exact or case-insensitive fallback)
      if (rawName in this.vars) return this.vars[rawName];
      if (lower in this.vars) return this.vars[lower];

      // Allow implicit product of single-letter variables like "ab" -> a * b if both defined
      if (rawName.length > 1) {
        const chars = rawName.split('');
        if (chars.every((c) => c in this.vars || c.toLowerCase() === 'e')) {
          return chars.reduce(
            (prod, c) => prod * (c in this.vars ? this.vars[c] : Math.E),
            1
          );
        }
      }

      throw new Error(`Variabel "${rawName}" belum didefinisikan (misal: ${rawName} = 5)`);
    }

    throw new Error('Ekspresi belum lengkap');
  }

  private parseFuncArgs(funcName: string): number[] {
    if (this.peek().type === 'lparen') {
      this.next();
      const args: number[] = [];
      if (this.peek().type !== 'rparen') {
        args.push(this.parseAddSub());
        while (this.peek().type === 'comma') {
          this.next();
          args.push(this.parseAddSub());
        }
      }
      if (this.peek().type !== 'rparen') {
        throw new Error(`Tanda kurung tutup pada ${funcName}(...) belum lengkap`);
      }
      this.next();
      return args;
    }
    // Allow shorthand single-arg trig/sqrt like "sin 30" or "sqrt 9"
    return [this.parseUnary()];
  }

  private toRad(x: number): number {
    return this.angleMode === 'DEG' ? (x * Math.PI) / 180 : x;
  }

  private fromRad(rad: number): number {
    return this.angleMode === 'DEG' ? (rad * 180) / Math.PI : rad;
  }

  private evalFunction(name: string, args: number[]): number {
    const need1 = () => {
      if (args.length !== 1) throw new Error(`${name}() memerlukan tepat 1 argumen`);
      return args[0];
    };

    switch (name) {
      case 'sin': {
        const v = Math.sin(this.toRad(need1()));
        return Math.abs(v) < 1e-12 ? 0 : v;
      }
      case 'cos': {
        const v = Math.cos(this.toRad(need1()));
        return Math.abs(v) < 1e-12 ? 0 : v;
      }
      case 'tan': {
        const rad = this.toRad(need1());
        const c = Math.cos(rad);
        if (Math.abs(c) < 1e-11) throw new Error('tan tidak terdefinisi (∞)');
        const v = Math.sin(rad) / c;
        return Math.abs(v) < 1e-12 ? 0 : v;
      }
      case 'asin':
      case 'arcsin': {
        const x = need1();
        if (x < -1 || x > 1) throw new Error('Domain sin⁻¹ adalah [−1, 1]');
        return this.fromRad(Math.asin(x));
      }
      case 'acos':
      case 'arccos': {
        const x = need1();
        if (x < -1 || x > 1) throw new Error('Domain cos⁻¹ adalah [−1, 1]');
        return this.fromRad(Math.acos(x));
      }
      case 'atan':
      case 'arctan':
        return this.fromRad(Math.atan(need1()));
      case 'sqrt': {
        const x = need1();
        if (x < 0) throw new Error('Akar kuadrat bilangan negatif tidak real');
        return Math.sqrt(x);
      }
      case 'nthroot': {
        if (args.length !== 2) throw new Error('nthroot(n, x) memerlukan 2 argumen');
        const [n, x] = args;
        if (Math.abs(n) < 1e-12) throw new Error('Derajat akar n tidak boleh 0');
        if (x < 0) {
          if (Number.isInteger(n) && Math.abs(n % 2) === 1) {
            return -Math.pow(-x, 1 / n);
          }
          throw new Error('Akar genap bilangan negatif tidak real');
        }
        return Math.pow(x, 1 / n);
      }
      case 'abs':
        return Math.abs(need1());
      case 'round': {
        if (args.length === 1) return Math.round(args[0]);
        if (args.length === 2) {
          const factor = Math.pow(10, Math.round(args[1]));
          return Math.round(args[0] * factor) / factor;
        }
        throw new Error('round(x) atau round(x, desimal)');
      }
      case 'ln': {
        const x = need1();
        if (x <= 0) throw new Error('Domain ln(x) adalah x > 0');
        return Math.log(x);
      }
      case 'log': {
        if (args.length === 1) {
          if (args[0] <= 0) throw new Error('Domain log(x) adalah x > 0');
          return Math.log10(args[0]);
        }
        if (args.length === 2) {
          const [base, x] = args;
          if (base <= 0 || base === 1 || x <= 0) throw new Error('Basis atau argumen log tidak valid');
          return Math.log(x) / Math.log(base);
        }
        throw new Error('log(x) atau log(basis, x)');
      }
      case 'exp':
        return Math.exp(need1());
      case 'mean':
        return calcMean(args);
      case 'stdev':
        return calcStdev(args, true);
      case 'stdevp':
        return calcStdev(args, false);
      case 'npr':
        if (args.length !== 2) throw new Error('nPr(n, r) memerlukan 2 argumen');
        return nPr(args[0], args[1]);
      case 'ncr':
        if (args.length !== 2) throw new Error('nCr(n, r) memerlukan 2 argumen');
        return nCr(args[0], args[1]);
      default:
        throw new Error(`Fungsi tidak dikenal: ${name}`);
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Number Formatting & Exact Simple Fraction Approximation                    */
/* -------------------------------------------------------------------------- */

export function formatCalcNumber(val: number): string {
  if (!Number.isFinite(val)) return 'Tak terdefinisi';
  if (Math.abs(val) < 1e-12) return '0';
  const abs = Math.abs(val);
  if (abs >= 1e10 || (abs > 0 && abs < 1e-6)) {
    const exp = Math.floor(Math.log10(abs));
    const mant = Number((val / Math.pow(10, exp)).toPrecision(7));
    return `${mant} × 10^${exp}`;
  }
  return Number(val.toPrecision(10)).toString();
}

export function toSimpleFraction(val: number, maxDenom = 1000): string | null {
  if (!Number.isFinite(val)) return null;
  if (Math.abs(val - Math.round(val)) < 1e-10) return null;

  const sign = val < 0 ? '-' : '';
  const x = Math.abs(val);
  let h1 = 1;
  let h2 = 0;
  let k1 = 0;
  let k2 = 1;
  let b = x;

  for (let iter = 0; iter < 16; iter++) {
    const a = Math.floor(b);
    const h = a * h1 + h2;
    const k = a * k1 + k2;
    if (k > maxDenom) break;
    h2 = h1;
    h1 = h;
    k2 = k1;
    k1 = k;
    if (Math.abs(x - h1 / k1) < 1e-9) {
      return `${sign}${h1}/${k1}`;
    }
    const rem = b - a;
    if (rem < 1e-12) break;
    b = 1 / rem;
  }

  if (k1 > 1 && Math.abs(x - h1 / k1) < 1e-7) {
    return `${sign}${h1}/${k1}`;
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/* Public Evaluator Entry Point                                               */
/* -------------------------------------------------------------------------- */

export function evaluateScientificExpression(
  rawInput: string,
  angleMode: CalcAngleMode,
  variables: Record<string, number>,
  lastAns: number
): CalcEvaluationResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, value: null, formatted: '', fractionText: null };
  }

  try {
    const tokens = tokenize(trimmed);

    // Check for variable assignment: <ident> = <expr>
    let assignedVar: string | undefined;
    let evalTokens = tokens;

    if (
      tokens.length >= 3 &&
      tokens[0].type === 'ident' &&
      tokens[1].type === 'eq'
    ) {
      const varName = tokens[0].value;
      const lower = varName.toLowerCase();
      if (KNOWN_FUNCTIONS.has(lower) || lower === 'pi' || lower === 'e' || lower === 'ans') {
        return {
          ok: false,
          value: null,
          formatted: '',
          fractionText: null,
          errorHint: `Nama "${varName}" dicadangkan untuk fungsi/konstanta`,
        };
      }
      assignedVar = varName;
      evalTokens = tokens.slice(2);
    }

    const parser = new SafeMathParser(evalTokens, angleMode, variables, lastAns);
    const value = parser.parseRoot();

    if (!Number.isFinite(value)) {
      return {
        ok: false,
        value: null,
        formatted: '',
        fractionText: null,
        errorHint: 'Hasil tidak terdefinisi (∞ atau NaN)',
      };
    }

    const cleanVal = Math.abs(value) < 1e-12 ? 0 : value;
    return {
      ok: true,
      value: cleanVal,
      formatted: formatCalcNumber(cleanVal),
      fractionText: toSimpleFraction(cleanVal),
      assignedVar,
    };
  } catch (err) {
    return {
      ok: false,
      value: null,
      formatted: '',
      fractionText: null,
      errorHint: err instanceof Error ? err.message : 'Sintaks tidak valid',
    };
  }
}
