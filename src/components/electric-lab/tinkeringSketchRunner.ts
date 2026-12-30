import { CATALOG_MAP, CircuitWire, PlacedComponent } from './tinkeringCatalog';
import {
  createEmptyMcuDriveState,
  McuDriveState,
  resolveMcuPinName,
} from './tinkeringCircuitSolver';

export interface SerialLogEntry {
  timeMs: number;
  text: string;
}

export interface SketchEnvironment {
  mcuType: string;
  simTimeMs: number;
  pinInputVoltages: Record<string, number>;
  sensors: {
    dhtTemp: number;
    dhtHumidity: number;
    ultrasonicCm: number;
    pirMotion: boolean;
    ldrLux: number;
    gasPpm: number;
  };
}

export interface SketchRuntime {
  mcuType: string;
  defines: Record<string, string>;
  vars: Record<string, number | string | boolean>;
  servoPinByName: Record<string, string>;
  neoPinByName: Record<string, { pin: string; count: number }>;
  lcdCursor: { col: number; row: number };
  setupStmts: string[];
  loopStmts: string[];
  setupDone: boolean;
  loopIndex: number;
  waitUntilMs: number;
  serialLineBuffer: string;
  serialLogs: SerialLogEntry[];
  drive: McuDriveState;
  errors: string[];
}

function stripComments(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
}

function extractBlock(src: string, fnSignature: RegExp): string {
  const m = fnSignature.exec(src);
  if (!m) return '';
  const openIdx = src.indexOf('{', m.index + m[0].length - 1);
  if (openIdx === -1) return '';
  let depth = 0;
  for (let i = openIdx; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) {
        return src.slice(openIdx + 1, i);
      }
    }
  }
  return '';
}

// Split a block into top-level statements preserving nested { ... } blocks (if/else/for)
function splitStatements(block: string): string[] {
  const stmts: string[] = [];
  let cur = '';
  let parenDepth = 0;
  let braceDepth = 0;
  let inStr: string | null = null;

  for (let i = 0; i < block.length; i++) {
    const ch = block[i];
    if (inStr) {
      cur += ch;
      if (ch === inStr && block[i - 1] !== '\\') inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = ch;
      cur += ch;
      continue;
    }
    if (ch === '(') parenDepth++;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === '{') braceDepth++;
    else if (ch === '}') {
      braceDepth = Math.max(0, braceDepth - 1);
      cur += ch;
      if (braceDepth === 0 && parenDepth === 0) {
        // Peek ahead to see if followed by `else`
        const rest = block.slice(i + 1).trimStart();
        if (!rest.startsWith('else')) {
          const trimmed = cur.trim();
          if (trimmed) stmts.push(trimmed);
          cur = '';
        }
      }
      continue;
    }

    if (ch === ';' && parenDepth === 0 && braceDepth === 0) {
      const trimmed = cur.trim();
      if (trimmed) stmts.push(trimmed);
      cur = '';
    } else {
      cur += ch;
    }
  }
  const tail = cur.trim();
  if (tail) stmts.push(tail);
  return stmts;
}

function splitArgs(argStr: string): string[] {
  const args: string[] = [];
  let cur = '';
  let depth = 0;
  let inStr: string | null = null;
  for (let i = 0; i < argStr.length; i++) {
    const ch = argStr[i];
    if (inStr) {
      cur += ch;
      if (ch === inStr && argStr[i - 1] !== '\\') inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = ch;
      cur += ch;
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      args.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) args.push(cur.trim());
  return args;
}

// Safe recursive-descent expression evaluator (zero eval / zero new Function)
function evaluateExpression(
  rawExpr: string,
  rt: SketchRuntime,
  env: SketchEnvironment
): number | string | boolean {
  let expr = rawExpr.trim();
  if (!expr) return 0;

  // Unwrap outer matching parentheses
  while (expr.startsWith('(') && expr.endsWith(')')) {
    let depth = 0;
    let wrapsAll = true;
    for (let i = 0; i < expr.length - 1; i++) {
      if (expr[i] === '(') depth++;
      else if (expr[i] === ')') depth--;
      if (depth === 0) {
        wrapsAll = false;
        break;
      }
    }
    if (wrapsAll) expr = expr.slice(1, -1).trim();
    else break;
  }

  // String literal
  if (
    (expr.startsWith('"') && expr.endsWith('"') && expr.indexOf('"', 1) === expr.length - 1) ||
    (expr.startsWith("'") && expr.endsWith("'") && expr.indexOf("'", 1) === expr.length - 1)
  ) {
    return expr.slice(1, -1);
  }

  // Ternary operator: cond ? a : b
  const qIdx = findTopLevelOp(expr, '?');
  if (qIdx !== -1) {
    const colonIdx = findTopLevelOp(expr.slice(qIdx + 1), ':');
    if (colonIdx !== -1) {
      const cond = evaluateExpression(expr.slice(0, qIdx), rt, env);
      return truthy(cond)
        ? evaluateExpression(expr.slice(qIdx + 1, qIdx + 1 + colonIdx), rt, env)
        : evaluateExpression(expr.slice(qIdx + 2 + colonIdx), rt, env);
    }
  }

  // Logical OR / AND
  for (const op of ['||', '&&']) {
    const idx = findTopLevelBinary(expr, op);
    if (idx !== -1) {
      const left = truthy(evaluateExpression(expr.slice(0, idx), rt, env));
      const right = truthy(evaluateExpression(expr.slice(idx + op.length), rt, env));
      return op === '||' ? left || right : left && right;
    }
  }

  // Comparisons
  for (const op of ['==', '!=', '<=', '>=', '<', '>']) {
    const idx = findTopLevelBinary(expr, op);
    if (idx !== -1) {
      const l = evaluateExpression(expr.slice(0, idx), rt, env);
      const r = evaluateExpression(expr.slice(idx + op.length), rt, env);
      if (op === '==') return l == r;
      if (op === '!=') return l != r;
      const ln = Number(l);
      const rn = Number(r);
      if (op === '<=') return ln <= rn;
      if (op === '>=') return ln >= rn;
      if (op === '<') return ln < rn;
      return ln > rn;
    }
  }

  // Addition / Subtraction (scan right-to-left)
  const addIdx = findTopLevelAddSub(expr);
  if (addIdx !== -1) {
    const op = expr[addIdx];
    const l = evaluateExpression(expr.slice(0, addIdx), rt, env);
    const r = evaluateExpression(expr.slice(addIdx + 1), rt, env);
    if (op === '+' && (typeof l === 'string' || typeof r === 'string')) {
      return `${l}${r}`;
    }
    return op === '+' ? Number(l) + Number(r) : Number(l) - Number(r);
  }

  // Multiplication / Division / Modulo
  const mulIdx = findTopLevelMulDiv(expr);
  if (mulIdx !== -1) {
    const op = expr[mulIdx];
    const l = Number(evaluateExpression(expr.slice(0, mulIdx), rt, env));
    const r = Number(evaluateExpression(expr.slice(mulIdx + 1), rt, env));
    if (op === '*') return l * r;
    if (op === '/') return r === 0 ? 0 : l / r;
    return r === 0 ? 0 : l % r;
  }

  // Unary NOT / minus
  if (expr.startsWith('!')) {
    return !truthy(evaluateExpression(expr.slice(1), rt, env));
  }
  if (expr.startsWith('-')) {
    return -Number(evaluateExpression(expr.slice(1), rt, env));
  }

  // Built-in constants
  if (expr === 'HIGH' || expr === 'true') return 1;
  if (expr === 'LOW' || expr === 'false') return 0;
  if (expr === 'OUTPUT') return 'OUTPUT';
  if (expr === 'INPUT') return 'INPUT';
  if (expr === 'INPUT_PULLUP') return 'INPUT_PULLUP';
  if (expr === 'LED_BUILTIN') return rt.mcuType === 'esp32-devkit-v1' ? 2 : 13;

  // Function calls: name(args) or obj.method(args)
  const fnMatch = expr.match(/^([A-Za-z_][\w.]*)\(([\s\S]*)\)$/);
  if (fnMatch) {
    const fnName = fnMatch[1];
    const args = splitArgs(fnMatch[2]).map((a) => evaluateExpression(a, rt, env));
    return invokeBuiltinFunction(fnName, args, rt, env);
  }

  // Numeric literal
  if (/^0x[0-9a-fA-F]+$/.test(expr)) return parseInt(expr, 16);
  if (/^\d+(\.\d+)?$/.test(expr)) return parseFloat(expr);

  // Macro defines
  if (rt.defines[expr] !== undefined) {
    return evaluateExpression(rt.defines[expr], rt, env);
  }

  // Variables
  if (rt.vars[expr] !== undefined) {
    return rt.vars[expr];
  }

  // Pin aliases like A0..A5, D2..D35
  if (/^(A\d|D\d+|P\d|PB\d)$/.test(expr)) return expr;

  return 0;
}

function truthy(v: number | string | boolean): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0 && !Number.isNaN(v);
  return v.length > 0 && v !== '0' && v !== 'false';
}

function findTopLevelOp(s: string, ch: string): number {
  let depth = 0;
  let inStr: string | null = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (c === inStr && s[i - 1] !== '\\') inStr = null;
      continue;
    }
    if (c === '"' || c === "'") {
      inStr = c;
      continue;
    }
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (depth === 0 && c === ch) return i;
  }
  return -1;
}

function findTopLevelBinary(s: string, op: string): number {
  let depth = 0;
  let inStr: string | null = null;
  for (let i = 0; i <= s.length - op.length; i++) {
    const c = s[i];
    if (inStr) {
      if (c === inStr && s[i - 1] !== '\\') inStr = null;
      continue;
    }
    if (c === '"' || c === "'") {
      inStr = c;
      continue;
    }
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (depth === 0 && s.slice(i, i + op.length) === op) {
      // Avoid matching '=' inside '==' or '<='
      if ((op === '<' || op === '>') && s[i + 1] === '=') continue;
      return i;
    }
  }
  return -1;
}

function findTopLevelAddSub(s: string): number {
  let depth = 0;
  let inStr: string | null = null;
  for (let i = s.length - 1; i >= 1; i--) {
    const c = s[i];
    if (inStr) {
      if (c === inStr && s[i - 1] !== '\\') inStr = null;
      continue;
    }
    if (c === '"' || c === "'") {
      inStr = c;
      continue;
    }
    if (c === ')') depth++;
    else if (c === '(') depth--;
    else if (depth === 0 && (c === '+' || c === '-')) {
      const prev = s.slice(0, i).trimEnd();
      if (prev.length === 0) continue;
      const lastPrev = prev[prev.length - 1];
      if ('+-*/%<>=!&|?('.includes(lastPrev)) continue;
      return i;
    }
  }
  return -1;
}

function findTopLevelMulDiv(s: string): number {
  let depth = 0;
  let inStr: string | null = null;
  for (let i = s.length - 1; i >= 1; i--) {
    const c = s[i];
    if (inStr) {
      if (c === inStr && s[i - 1] !== '\\') inStr = null;
      continue;
    }
    if (c === '"' || c === "'") {
      inStr = c;
      continue;
    }
    if (c === ')') depth++;
    else if (c === '(') depth--;
    else if (depth === 0 && (c === '*' || c === '/' || c === '%')) {
      return i;
    }
  }
  return -1;
}

function invokeBuiltinFunction(
  fnName: string,
  args: Array<number | string | boolean>,
  rt: SketchRuntime,
  env: SketchEnvironment
): number | string | boolean {
  const logicV = CATALOG_MAP[rt.mcuType]?.logicVoltage ?? 5;
  const maxAdc = rt.mcuType === 'esp32-devkit-v1' ? 4095 : 1023;

  switch (fnName) {
    case 'pinMode': {
      const pin = resolveMcuPinName(rt.mcuType, String(args[0] ?? ''));
      const mode = String(args[1] ?? 'OUTPUT') as 'INPUT' | 'OUTPUT' | 'INPUT_PULLUP';
      rt.drive.pinMode[pin] = mode;
      return 0;
    }
    case 'digitalWrite': {
      const pin = resolveMcuPinName(rt.mcuType, String(args[0] ?? ''));
      const hi = truthy(args[1] ?? 0) ? 1 : 0;
      rt.drive.pinDigital[pin] = hi;
      delete rt.drive.pinPwm[pin];
      return 0;
    }
    case 'digitalRead': {
      const pin = resolveMcuPinName(rt.mcuType, String(args[0] ?? ''));
      const v = env.pinInputVoltages[pin] ?? 0;
      return v >= logicV * 0.45 ? 1 : 0;
    }
    case 'analogWrite':
    case 'ledcWrite': {
      const pin = resolveMcuPinName(rt.mcuType, String(args[0] ?? ''));
      const pwm = Math.max(0, Math.min(255, Math.round(Number(args[1] ?? 0))));
      rt.drive.pinPwm[pin] = pwm;
      return 0;
    }
    case 'analogRead': {
      const pin = resolveMcuPinName(rt.mcuType, String(args[0] ?? ''));
      const v = Math.max(0, Math.min(logicV, env.pinInputVoltages[pin] ?? 0));
      return Math.round((v / logicV) * maxAdc);
    }
    case 'tone': {
      const pin = resolveMcuPinName(rt.mcuType, String(args[0] ?? ''));
      const freq = Math.max(80, Math.min(5000, Number(args[1] ?? 880)));
      rt.drive.pinToneHz[pin] = freq;
      return 0;
    }
    case 'noTone': {
      const pin = resolveMcuPinName(rt.mcuType, String(args[0] ?? ''));
      rt.drive.pinToneHz[pin] = 0;
      return 0;
    }
    case 'delay': {
      const ms = Math.max(10, Math.min(5000, Number(args[0] ?? 100)));
      rt.waitUntilMs = env.simTimeMs + ms;
      return 0;
    }
    case 'millis':
      return Math.round(env.simTimeMs);
    case 'map': {
      const [x, inMin, inMax, outMin, outMax] = args.map(Number);
      if (inMax === inMin) return outMin;
      return Math.round(((x - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin);
    }
    case 'constrain': {
      const [x, lo, hi] = args.map(Number);
      return Math.max(lo, Math.min(hi, x));
    }
    case 'abs':
      return Math.abs(Number(args[0] ?? 0));
    case 'min':
      return Math.min(Number(args[0] ?? 0), Number(args[1] ?? 0));
    case 'max':
      return Math.max(Number(args[0] ?? 0), Number(args[1] ?? 0));
    case 'pulseIn': {
      // Ultrasonic HC-SR04 echo duration in microseconds: distCm = duration * 0.034 / 2
      return Math.round((env.sensors.ultrasonicCm * 2) / 0.034);
    }
    case 'Serial.begin':
      return 0;
    case 'Serial.print': {
      const txt = formatPrintValue(args[0]);
      rt.serialLineBuffer += txt;
      return 0;
    }
    case 'Serial.println': {
      const txt = formatPrintValue(args[0]);
      const full = rt.serialLineBuffer + txt;
      rt.serialLineBuffer = '';
      rt.serialLogs.push({ timeMs: Math.round(env.simTimeMs), text: full });
      if (rt.serialLogs.length > 80) rt.serialLogs.shift();
      return 0;
    }
  }

  // Object method calls (Servo, LCD, DHT, NeoPixel)
  if (fnName.includes('.')) {
    const [obj, method] = fnName.split('.');
    // Servo
    if (method === 'attach') {
      const pin = resolveMcuPinName(rt.mcuType, String(args[0] ?? ''));
      rt.servoPinByName[obj] = pin;
      return 0;
    }
    if (method === 'write') {
      const pin = rt.servoPinByName[obj];
      if (pin) {
        rt.drive.servoAngles[pin] = Math.max(0, Math.min(180, Math.round(Number(args[0] ?? 90))));
      }
      return 0;
    }
    // DHT
    if (method === 'readTemperature') return Number(env.sensors.dhtTemp.toFixed(1));
    if (method === 'readHumidity') return Number(env.sensors.dhtHumidity.toFixed(1));
    // LCD 16x2
    if (method === 'init' || method === 'begin') {
      if (!rt.neoPinByName[obj]) {
        rt.drive.lcdBacklight = true;
      }
      return 0;
    }
    if (method === 'backlight') {
      rt.drive.lcdBacklight = true;
      return 0;
    }
    if (method === 'noBacklight') {
      rt.drive.lcdBacklight = false;
      return 0;
    }
    if (method === 'clear') {
      if (rt.neoPinByName[obj]) {
        const info = rt.neoPinByName[obj];
        rt.drive.neopixelColors[info.pin] = Array(info.count).fill('#1e293b');
      } else {
        rt.drive.lcdLines = ['                ', '                '];
        rt.lcdCursor = { col: 0, row: 0 };
      }
      return 0;
    }
    if (method === 'setCursor') {
      rt.lcdCursor = {
        col: Math.max(0, Math.min(15, Number(args[0] ?? 0))),
        row: Math.max(0, Math.min(1, Number(args[1] ?? 0))),
      };
      return 0;
    }
    if (method === 'print') {
      const text = formatPrintValue(args[0]);
      const row = rt.lcdCursor.row;
      const lineChars = rt.drive.lcdLines[row].padEnd(16, ' ').split('');
      for (let i = 0; i < text.length && rt.lcdCursor.col + i < 16; i++) {
        lineChars[rt.lcdCursor.col + i] = text[i];
      }
      rt.drive.lcdLines[row] = lineChars.join('').slice(0, 16);
      rt.lcdCursor.col = Math.min(16, rt.lcdCursor.col + text.length);
      return 0;
    }
    // NeoPixel
    if (method === 'setPixelColor') {
      const info = rt.neoPinByName[obj];
      if (info) {
        const idx = Math.max(0, Math.min(info.count - 1, Math.round(Number(args[0] ?? 0))));
        const r = Math.max(0, Math.min(255, Math.round(Number(args[1] ?? 0))));
        const g = Math.max(0, Math.min(255, Math.round(Number(args[2] ?? 0))));
        const b = Math.max(0, Math.min(255, Math.round(Number(args[3] ?? 0))));
        if (!rt.drive.neopixelColors[info.pin]) {
          rt.drive.neopixelColors[info.pin] = Array(info.count).fill('#1e293b');
        }
        rt.drive.neopixelColors[info.pin][idx] = `rgb(${r},${g},${b})`;
      }
      return 0;
    }
    if (method === 'show') return 0;
  }

  return 0;
}

function formatPrintValue(val: number | string | boolean | undefined): string {
  if (val === undefined) return '';
  if (typeof val === 'number') {
    return Number.isInteger(val) ? String(val) : val.toFixed(1);
  }
  return String(val);
}

function executeStatement(stmt: string, rt: SketchRuntime, env: SketchEnvironment, depth = 0): void {
  if (depth > 8 || !stmt) return;
  const s = stmt.trim();
  if (!s || s.startsWith('#')) return;

  // if (...) { ... } else { ... }
  if (s.startsWith('if')) {
    const condMatch = s.match(/^if\s*\(/);
    if (condMatch) {
      const { inner: condExpr, endIdx } = extractBalanced(s, s.indexOf('('), '(', ')');
      const rest = s.slice(endIdx + 1).trim();
      let thenBody = '';
      let elseBody = '';
      if (rest.startsWith('{')) {
        const b = extractBalanced(rest, 0, '{', '}');
        thenBody = b.inner;
        const afterThen = rest.slice(b.endIdx + 1).trim();
        if (afterThen.startsWith('else')) {
          const afterElse = afterThen.slice(4).trim();
          if (afterElse.startsWith('{')) {
            elseBody = extractBalanced(afterElse, 0, '{', '}').inner;
          } else {
            elseBody = afterElse;
          }
        }
      } else {
        thenBody = rest;
      }

      const branch = truthy(evaluateExpression(condExpr, rt, env)) ? thenBody : elseBody;
      for (const sub of splitStatements(branch)) {
        executeStatement(sub, rt, env, depth + 1);
      }
      return;
    }
  }

  // for (init; cond; step) { body }
  if (s.startsWith('for')) {
    const parenIdx = s.indexOf('(');
    if (parenIdx !== -1) {
      const { inner: header, endIdx } = extractBalanced(s, parenIdx, '(', ')');
      const parts = header.split(';');
      if (parts.length === 3) {
        const rest = s.slice(endIdx + 1).trim();
        const body = rest.startsWith('{') ? extractBalanced(rest, 0, '{', '}').inner : rest;
        const bodyStmts = splitStatements(body);
        executeStatement(parts[0].trim(), rt, env, depth + 1);
        let guard = 0;
        while (guard < 64 && truthy(evaluateExpression(parts[1].trim(), rt, env))) {
          for (const sub of bodyStmts) {
            executeStatement(sub, rt, env, depth + 1);
          }
          executeStatement(parts[2].trim(), rt, env, depth + 1);
          guard++;
        }
        return;
      }
    }
  }

  // Increment / decrement: x++ or x--
  const incMatch = s.match(/^([A-Za-z_]\w*)\s*(\+\+|--)$/);
  if (incMatch) {
    const name = incMatch[1];
    const cur = Number(rt.vars[name] ?? 0);
    rt.vars[name] = incMatch[2] === '++' ? cur + 1 : cur - 1;
    return;
  }

  // Compound assignment: x += y, x -= y
  const compAssign = s.match(/^([A-Za-z_]\w*)\s*(\+=|-=)\s*([\s\S]+)$/);
  if (compAssign) {
    const name = compAssign[1];
    const rhs = Number(evaluateExpression(compAssign[3], rt, env));
    const cur = Number(rt.vars[name] ?? 0);
    rt.vars[name] = compAssign[2] === '+=' ? cur + rhs : cur - rhs;
    return;
  }

  // Variable declaration or assignment: (const)? (int|float|long|bool|String|double|byte)? name = expr
  const varMatch = s.match(
    /^(?:const\s+)?(?:(?:unsigned\s+)?(?:int|float|double|long|bool|boolean|byte|String)\s+)?([A-Za-z_]\w*)\s*=\s*([\s\S]+)$/
  );
  if (varMatch && !s.startsWith('Serial.') && !s.includes('==')) {
    const name = varMatch[1];
    rt.vars[name] = evaluateExpression(varMatch[2], rt, env);
    return;
  }

  // Expression / function call statement
  evaluateExpression(s, rt, env);
}

function extractBalanced(
  str: string,
  startIdx: number,
  openCh: string,
  closeCh: string
): { inner: string; endIdx: number } {
  let depth = 0;
  for (let i = startIdx; i < str.length; i++) {
    if (str[i] === openCh) depth++;
    else if (str[i] === closeCh) {
      depth--;
      if (depth === 0) {
        return { inner: str.slice(startIdx + 1, i), endIdx: i };
      }
    }
  }
  return { inner: str.slice(startIdx + 1), endIdx: str.length - 1 };
}

export function compileSketch(code: string, mcuType: string): SketchRuntime {
  const rt: SketchRuntime = {
    mcuType,
    defines: {},
    vars: {},
    servoPinByName: {},
    neoPinByName: {},
    lcdCursor: { col: 0, row: 0 },
    setupStmts: [],
    loopStmts: [],
    setupDone: false,
    loopIndex: 0,
    waitUntilMs: 0,
    serialLineBuffer: '',
    serialLogs: [],
    drive: createEmptyMcuDriveState(),
    errors: [],
  };

  const clean = stripComments(code);

  // Parse #define NAME VALUE
  const defRegex = /#define\s+([A-Za-z_]\w*)\s+([^\n]+)/g;
  let m: RegExpExecArray | null;
  while ((m = defRegex.exec(clean)) !== null) {
    rt.defines[m[1]] = m[2].trim();
  }

  // Parse Adafruit_NeoPixel obj(count, pin)
  const neoRegex = /Adafruit_NeoPixel\s+([A-Za-z_]\w*)\s*\(\s*([^,]+),\s*([^,)]+)/g;
  while ((m = neoRegex.exec(clean)) !== null) {
    const count = Number(rt.defines[m[2].trim()] ?? m[2].trim()) || 12;
    const pinRaw = rt.defines[m[3].trim()] ?? m[3].trim();
    rt.neoPinByName[m[1]] = {
      pin: resolveMcuPinName(mcuType, pinRaw),
      count,
    };
  }

  // Parse top-level global variable declarations outside setup()/loop()
  const beforeFns = clean.split(/void\s+(?:setup|loop)\s*\(/)[0] ?? '';
  const globalStmts = splitStatements(beforeFns);
  const dummyEnv: SketchEnvironment = {
    mcuType,
    simTimeMs: 0,
    pinInputVoltages: {},
    sensors: { dhtTemp: 25, dhtHumidity: 50, ultrasonicCm: 40, pirMotion: false, ldrLux: 400, gasPpm: 150 },
  };
  for (const gs of globalStmts) {
    if (/^(?:const\s+)?(?:int|float|double|long|bool|String)\s+[A-Za-z_]\w*\s*=/.test(gs)) {
      executeStatement(gs, rt, dummyEnv);
    }
  }

  const setupBlock = extractBlock(clean, /void\s+setup\s*\(\s*\)/);
  const loopBlock = extractBlock(clean, /void\s+loop\s*\(\s*\)/);

  rt.setupStmts = splitStatements(setupBlock);
  rt.loopStmts = splitStatements(loopBlock);

  return rt;
}

export function stepSketchRuntime(rt: SketchRuntime, env: SketchEnvironment): void {
  if (env.simTimeMs < rt.waitUntilMs) return;

  if (!rt.setupDone) {
    for (const st of rt.setupStmts) {
      executeStatement(st, rt, env);
    }
    rt.setupDone = true;
    return;
  }

  if (rt.loopStmts.length === 0) return;

  let executed = 0;
  while (executed < 32 && env.simTimeMs >= rt.waitUntilMs) {
    const st = rt.loopStmts[rt.loopIndex];
    rt.loopIndex = (rt.loopIndex + 1) % rt.loopStmts.length;
    executeStatement(st, rt, env);
    executed++;
    if (rt.loopIndex === 0) break;
  }
}

// =========================================================================
// BENCH-TWIN STYLE AUTO-CODE GENERATOR FROM WIRING
// =========================================================================
export function generateStarterCodeFromWiring(
  components: PlacedComponent[],
  wires: CircuitWire[]
): string {
  const mcu = components.find((c) => CATALOG_MAP[c.type]?.isMicrocontroller);
  if (!mcu) {
    return `// Belum ada mikrokontroler (ESP32 / Arduino) pada meja kerja.
// Tambahkan ESP32 DevKit V1 atau Arduino Uno dari panel komponen di kiri!`;
  }

  const isEsp32 = mcu.type === 'esp32-devkit-v1';
  const baud = isEsp32 ? 115200 : 9600;

  // Map MCU pin -> directly connected component
  const connectedParts: Array<{ mcuPin: string; comp: PlacedComponent; compPin: string }> = [];
  for (const w of wires) {
    if (w.fromCompId === mcu.id) {
      const other = components.find((c) => c.id === w.toCompId);
      if (other) connectedParts.push({ mcuPin: w.fromPin, comp: other, compPin: w.toPin });
    } else if (w.toCompId === mcu.id) {
      const other = components.find((c) => c.id === w.fromCompId);
      if (other) connectedParts.push({ mcuPin: w.toPin, comp: other, compPin: w.fromPin });
    }
  }

  const pinNum = (p: string) => (p.startsWith('D') && /^\d+$/.test(p.slice(1)) ? p.slice(1) : p);

  const ledPins = connectedParts
    .filter((c) => c.comp.type === 'led' || c.comp.type === 'resistor')
    .filter((c) => !['3V3', '5V', 'VIN', 'GND.1', 'GND.2', 'GND.3', 'GND'].includes(c.mcuPin))
    .map((c) => pinNum(c.mcuPin));

  const btnPin = connectedParts.find((c) => c.comp.type === 'pushbutton')?.mcuPin;
  const potPin = connectedParts.find((c) => c.comp.type === 'potentiometer')?.mcuPin;
  const servoPin = connectedParts.find((c) => c.comp.type === 'servo')?.mcuPin;
  const hasDht = components.some((c) => c.type === 'dht22');
  const hasLcd = components.some((c) => c.type === 'lcd1602');

  const lines: string[] = [
    `// Kode otomatis dibuat dari wiring (${mcu.label})`,
  ];
  if (servoPin) lines.push('#include <Servo.h>');
  if (hasLcd) lines.push('#include <LiquidCrystal_I2C.h>');
  if (hasDht) lines.push('#include <DHT.h>');
  lines.push('');

  const primaryLed = ledPins[0] ?? (isEsp32 ? '2' : '13');
  lines.push(`#define LED_PIN ${primaryLed}`);
  if (btnPin) lines.push(`#define BTN_PIN ${pinNum(btnPin)}`);
  if (potPin) lines.push(`#define POT_PIN ${pinNum(potPin)}`);
  if (servoPin) {
    lines.push(`#define SERVO_PIN ${pinNum(servoPin)}`);
    lines.push('Servo myServo;');
  }
  if (hasLcd) lines.push('LiquidCrystal_I2C lcd(0x27, 16, 2);');
  if (hasDht) lines.push('DHT dht(15, DHT22);');

  lines.push('int stepCount = 0;');
  lines.push('');
  lines.push('void setup() {');
  lines.push(`  Serial.begin(${baud});`);
  lines.push('  pinMode(LED_PIN, OUTPUT);');
  if (btnPin) lines.push('  pinMode(BTN_PIN, INPUT_PULLUP);');
  if (servoPin) lines.push('  myServo.attach(SERVO_PIN);');
  if (hasLcd) {
    lines.push('  lcd.init();');
    lines.push('  lcd.backlight();');
  }
  lines.push(`  Serial.println("${mcu.label} siap dijalankan!");`);
  lines.push('}');
  lines.push('');
  lines.push('void loop() {');
  lines.push('  digitalWrite(LED_PIN, (stepCount % 2 == 0) ? HIGH : LOW);');
  if (potPin) {
    lines.push('  int val = analogRead(POT_PIN);');
    lines.push('  Serial.print("Pot ADC: ");');
    lines.push('  Serial.println(val);');
  }
  if (servoPin) {
    lines.push('  myServo.write((stepCount % 2 == 0) ? 120 : 30);');
  }
  if (hasDht && hasLcd) {
    lines.push('  float t = dht.readTemperature();');
    lines.push('  lcd.setCursor(0, 0);');
    lines.push('  lcd.print("Temp: ");');
    lines.push('  lcd.print(t);');
  }
  lines.push('  stepCount++;');
  lines.push('  delay(500);');
  lines.push('}');

  return lines.join('\n');
}
