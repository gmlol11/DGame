import type { PyRunResult, PyStepSnapshot, PyWorldCommand } from '../types/game';

export const MAX_EXECUTION_STEPS = 500;

export class PyExecutionError extends Error {
  constructor(
    public readonly errorType: NonNullable<PyRunResult['errorType']>,
    public readonly lineNumber: number,
    message: string,
  ) {
    super(message);
  }
}

type Stmt =
  | { kind: 'assign'; line: number; raw: string; target: string; op: '=' | '+=' | '-=' | '*='; expr: string }
  | { kind: 'method'; line: number; raw: string; obj: string; method: string; argsRaw: string }
  | { kind: 'expr'; line: number; raw: string; expr: string }
  | { kind: 'return'; line: number; raw: string; expr: string }
  | { kind: 'break'; line: number; raw: string }
  | { kind: 'continue'; line: number; raw: string }
  | {
      kind: 'if';
      line: number;
      raw: string;
      branches: Array<{ cond: string | null; line: number; body: Stmt[] }>;
    }
  | { kind: 'for'; line: number; raw: string; varName: string; iterExpr: string; body: Stmt[] }
  | { kind: 'while'; line: number; raw: string; cond: string; body: Stmt[] }
  | { kind: 'def'; line: number; raw: string; name: string; params: string[]; body: Stmt[] };

interface RawLine {
  lineNumber: number;
  indent: number;
  text: string;
}

class BreakSignal {}
class ContinueSignal {}
class ReturnSignal {
  constructor(public readonly value: unknown) {}
}

function stripComment(line: string): string {
  let quote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
    } else {
      if (ch === '"' || ch === "'") quote = ch;
      else if (ch === '#') return line.slice(0, i);
    }
  }
  return line;
}

function preprocessLines(code: string): RawLine[] {
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  const out: RawLine[] = [];
  for (let i = 0; i < lines.length; i++) {
    const withoutComment = stripComment(lines[i]);
    if (!withoutComment.trim()) continue;
    const expanded = withoutComment.replace(/\t/g, '    ');
    const match = expanded.match(/^( *)/);
    const indent = match ? match[1].length : 0;
    out.push({
      lineNumber: i + 1,
      indent,
      text: expanded.trim(),
    });
  }
  return out;
}

function splitTopLevelArgs(argStr: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let current = '';
  for (let i = 0; i < argStr.length; i++) {
    const ch = argStr[i];
    if (quote) {
      current += ch;
      if (ch === '\\' && i + 1 < argStr.length) {
        current += argStr[++i];
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
    } else if (ch === '(' || ch === '[' || ch === '{') {
      depth++;
      current += ch;
    } else if (ch === ')' || ch === ']' || ch === '}') {
      depth--;
      current += ch;
    } else if (ch === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function parseBlock(lines: RawLine[], startIdx: number, expectedIndent: number): { stmts: Stmt[]; nextIdx: number } {
  const stmts: Stmt[] = [];
  let idx = startIdx;

  while (idx < lines.length) {
    const line = lines[idx];
    if (line.indent < expectedIndent) break;
    if (line.indent > expectedIndent) {
      throw new PyExecutionError(
        'IndentationError',
        line.lineNumber,
        `IndentationError на строке ${line.lineNumber}: неожиданный отступ! Выровняй блок по 4 пробела.`,
      );
    }

    const txt = line.text;

    if (txt === 'break') {
      stmts.push({ kind: 'break', line: line.lineNumber, raw: txt });
      idx++;
      continue;
    }
    if (txt === 'continue') {
      stmts.push({ kind: 'continue', line: line.lineNumber, raw: txt });
      idx++;
      continue;
    }
    if (txt.startsWith('return')) {
      const expr = txt.slice('return'.length).trim() || 'None';
      stmts.push({ kind: 'return', line: line.lineNumber, raw: txt, expr });
      idx++;
      continue;
    }

    if (txt.startsWith('if ') && txt.endsWith(':')) {
      const branches: Array<{ cond: string | null; line: number; body: Stmt[] }> = [];
      const cond = txt.slice(3, -1).trim();
      if (!cond) {
        throw new PyExecutionError('SyntaxError', line.lineNumber, `SyntaxError на строке ${line.lineNumber}: пустое условие after if.`);
      }
      if (idx + 1 >= lines.length || lines[idx + 1].indent <= expectedIndent) {
        throw new PyExecutionError(
          'IndentationError',
          line.lineNumber,
          `IndentationError после строки ${line.lineNumber}: внутри \`if\` нужна хотя бы одна строка с отступом (4 пробела).`,
        );
      }
      const firstBody = parseBlock(lines, idx + 1, lines[idx + 1].indent);
      branches.push({ cond, line: line.lineNumber, body: firstBody.stmts });
      idx = firstBody.nextIdx;

      while (idx < lines.length && lines[idx].indent === expectedIndent) {
        const nextTxt = lines[idx].text;
        if (nextTxt.startsWith('elif ') && nextTxt.endsWith(':')) {
          const elifCond = nextTxt.slice(5, -1).trim();
          const elifLine = lines[idx].lineNumber;
          if (idx + 1 >= lines.length || lines[idx + 1].indent <= expectedIndent) {
            throw new PyExecutionError(
              'IndentationError',
              elifLine,
              `IndentationError после строки ${elifLine}: блок \`elif\` пустой.`,
            );
          }
          const elifBody = parseBlock(lines, idx + 1, lines[idx + 1].indent);
          branches.push({ cond: elifCond, line: elifLine, body: elifBody.stmts });
          idx = elifBody.nextIdx;
        } else if (nextTxt === 'else:') {
          const elseLine = lines[idx].lineNumber;
          if (idx + 1 >= lines.length || lines[idx + 1].indent <= expectedIndent) {
            throw new PyExecutionError(
              'IndentationError',
              elseLine,
              `IndentationError после строки ${elseLine}: блок \`else:\` пустой.`,
            );
          }
          const elseBody = parseBlock(lines, idx + 1, lines[idx + 1].indent);
          branches.push({ cond: null, line: elseLine, body: elseBody.stmts });
          idx = elseBody.nextIdx;
          break;
        } else {
          break;
        }
      }

      stmts.push({ kind: 'if', line: line.lineNumber, raw: txt, branches });
      continue;
    }

    if (txt.startsWith('elif ') || txt === 'else:') {
      throw new PyExecutionError(
        'SyntaxError',
        line.lineNumber,
        `SyntaxError на строке ${line.lineNumber}: \`${txt}\` без предшествующего \`if\`.`,
      );
    }

    const forMatch = txt.match(/^for\s+([A-Za-z_]\w*)\s+in\s+(.+):$/);
    if (forMatch) {
      if (idx + 1 >= lines.length || lines[idx + 1].indent <= expectedIndent) {
        throw new PyExecutionError(
          'IndentationError',
          line.lineNumber,
          `IndentationError после строки ${line.lineNumber}: внутри цикла \`for\` нужен отступ в 4 пробела!`,
        );
      }
      const bodyRes = parseBlock(lines, idx + 1, lines[idx + 1].indent);
      stmts.push({
        kind: 'for',
        line: line.lineNumber,
        raw: txt,
        varName: forMatch[1],
        iterExpr: forMatch[2].trim(),
        body: bodyRes.stmts,
      });
      idx = bodyRes.nextIdx;
      continue;
    }

    if (txt.startsWith('while ') && txt.endsWith(':')) {
      const cond = txt.slice(6, -1).trim();
      if (idx + 1 >= lines.length || lines[idx + 1].indent <= expectedIndent) {
        throw new PyExecutionError(
          'IndentationError',
          line.lineNumber,
          `IndentationError после строки ${line.lineNumber}: внутри \`while\` нужен отступ в 4 пробела!`,
        );
      }
      const bodyRes = parseBlock(lines, idx + 1, lines[idx + 1].indent);
      stmts.push({
        kind: 'while',
        line: line.lineNumber,
        raw: txt,
        cond,
        body: bodyRes.stmts,
      });
      idx = bodyRes.nextIdx;
      continue;
    }

    const defMatch = txt.match(/^def\s+([A-Za-z_]\w*)\s*\(([^)]*)\):$/);
    if (defMatch) {
      if (idx + 1 >= lines.length || lines[idx + 1].indent <= expectedIndent) {
        throw new PyExecutionError(
          'IndentationError',
          line.lineNumber,
          `IndentationError после строки ${line.lineNumber}: функция \`${defMatch[1]}\` должна содержать тело с отступом.`,
        );
      }
      const params = splitTopLevelArgs(defMatch[2]).filter(Boolean);
      const bodyRes = parseBlock(lines, idx + 1, lines[idx + 1].indent);
      stmts.push({
        kind: 'def',
        line: line.lineNumber,
        raw: txt,
        name: defMatch[1],
        params,
        body: bodyRes.stmts,
      });
      idx = bodyRes.nextIdx;
      continue;
    }

    if (txt.endsWith(':')) {
      throw new PyExecutionError(
        'SyntaxError',
        line.lineNumber,
        `SyntaxError на строке ${line.lineNumber}: проверь заголовок блока \`${txt}\`.`,
      );
    }

    const methodMatch = txt.match(/^([A-Za-z_]\w*)\.(append|remove|pop)\((.*)\)$/);
    if (methodMatch) {
      stmts.push({
        kind: 'method',
        line: line.lineNumber,
        raw: txt,
        obj: methodMatch[1],
        method: methodMatch[2],
        argsRaw: methodMatch[3].trim(),
      });
      idx++;
      continue;
    }

    const assignMatch = txt.match(/^([A-Za-z_]\w*(?:\[[^\]]+\])?)\s*(\+=|-=|\*=|=)\s*(.+)$/);
    if (assignMatch && !txt.startsWith('==')) {
      stmts.push({
        kind: 'assign',
        line: line.lineNumber,
        raw: txt,
        target: assignMatch[1].trim(),
        op: assignMatch[2] as '=' | '+=' | '-=' | '*=',
        expr: assignMatch[3].trim(),
      });
      idx++;
      continue;
    }

    stmts.push({ kind: 'expr', line: line.lineNumber, raw: txt, expr: txt });
    idx++;
  }

  return { stmts, nextIdx: idx };
}

type Token =
  | { type: 'num'; value: number }
  | { type: 'str'; value: string }
  | { type: 'bool'; value: boolean }
  | { type: 'none' }
  | { type: 'id'; value: string }
  | { type: 'op'; value: string }
  | { type: 'punc'; value: string };

function tokenizeExpr(expr: string, lineNumber: number): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (ch === '"' || ch === "'") {
      const quote = ch;
      i++;
      let s = '';
      let closed = false;
      while (i < expr.length) {
        const c = expr[i++];
        if (c === '\\' && i < expr.length) {
          s += expr[i++];
        } else if (c === quote) {
          closed = true;
          break;
        } else {
          s += c;
        }
      }
      if (!closed) {
        throw new PyExecutionError(
          'SyntaxError',
          lineNumber,
          `SyntaxError на строке ${lineNumber}: не закрыта кавычка в строке.`,
        );
      }
      tokens.push({ type: 'str', value: s });
      continue;
    }

    if (/[0-9]/.test(ch)) {
      let numStr = ch;
      i++;
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        numStr += expr[i++];
      }
      const val = Number(numStr);
      if (Number.isNaN(val)) {
        throw new PyExecutionError('SyntaxError', lineNumber, `SyntaxError на строке ${lineNumber}: некорректное число ${numStr}.`);
      }
      tokens.push({ type: 'num', value: val });
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      let id = ch;
      i++;
      while (i < expr.length && /[A-Za-z0-9_]/.test(expr[i])) {
        id += expr[i++];
      }
      if (id === 'True') tokens.push({ type: 'bool', value: true });
      else if (id === 'False') tokens.push({ type: 'bool', value: false });
      else if (id === 'None') tokens.push({ type: 'none' });
      else if (id === 'and' || id === 'or' || id === 'not' || id === 'in') {
        tokens.push({ type: 'op', value: id });
      } else {
        tokens.push({ type: 'id', value: id });
      }
      continue;
    }

    const two = expr.slice(i, i + 2);
    if (two === '==' || two === '!=' || two === '<=' || two === '>=' || two === '//') {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }

    if ('+-*/%<>'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    if ('()[]{},:'.includes(ch)) {
      tokens.push({ type: 'punc', value: ch });
      i++;
      continue;
    }

    throw new PyExecutionError(
      'SyntaxError',
      lineNumber,
      `SyntaxError на строке ${lineNumber}: неожиданный символ «${ch}».`,
    );
  }

  return tokens;
}

export function formatPyValue(val: unknown): string {
  if (val === true) return 'True';
  if (val === false) return 'False';
  if (val === null || val === undefined) return 'None';
  if (typeof val === 'string') return `"${val}"`;
  if (Array.isArray(val)) return `[${val.map(formatPyValue).join(', ')}]`;
  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>).map(
      ([k, v]) => `"${k}": ${formatPyValue(v)}`,
    );
    return `{${entries.join(', ')}}`;
  }
  return String(val);
}

function isTruthy(val: unknown): boolean {
  if (Array.isArray(val)) return val.length > 0;
  if (val && typeof val === 'object') return Object.keys(val).length > 0;
  return Boolean(val);
}

export interface PyRunnerOptions {
  initialVars?: Record<string, unknown>;
  api?: Record<string, (...args: unknown[]) => PyWorldCommand | unknown>;
  maxSteps?: number;
  invokeFunction?: { name: string; args: unknown[] };
}

export function runPythonCode(code: string, options: PyRunnerOptions = {}): PyRunResult {
  const steps: PyStepSnapshot[] = [];
  const commands: PyWorldCommand[] = [];
  const logs: string[] = [];
  const globalVars: Record<string, unknown> = { ...(options.initialVars ?? {}) };
  const userFunctions = new Map<string, { params: string[]; body: Stmt[] }>();
  const maxSteps = options.maxSteps ?? MAX_EXECUTION_STEPS;
  let stepCount = 0;

  let lines: RawLine[];
  let rootStmts: Stmt[];

  try {
    lines = preprocessLines(code);
    rootStmts = parseBlock(lines, 0, lines[0]?.indent ?? 0).stmts;
    if (lines[0] && lines[0].indent > 0) {
      throw new PyExecutionError(
        'IndentationError',
        lines[0].lineNumber,
        `IndentationError на строке ${lines[0].lineNumber}: первая строка программы не должна иметь отступа.`,
      );
    }
  } catch (err) {
    const pyErr =
      err instanceof PyExecutionError
        ? err
        : new PyExecutionError('SyntaxError', 1, 'SyntaxError: проверь синтаксис кода.');
    return {
      success: false,
      steps,
      commands,
      logs,
      finalVariables: globalVars,
      errorType: pyErr.errorType,
      errorLine: pyErr.lineNumber,
      errorMessage: pyErr.message,
    };
  }

  const snapshotVars = (scope: Record<string, unknown>): Record<string, string> => {
    const merged = { ...globalVars, ...scope };
    const res: Record<string, string> = {};
    for (const [k, v] of Object.entries(merged)) {
      res[k] = formatPyValue(v);
    }
    return res;
  };

  const evalExpr = (rawExpr: string, scope: Record<string, unknown>, lineNumber: number): unknown => {
    const tokens = tokenizeExpr(rawExpr, lineNumber);
    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];
    const peekOp = (...ops: string[]): string | null => {
      const t = tokens[pos];
      return t && t.type === 'op' && ops.includes(t.value) ? t.value : null;
    };
    const isPunc = (ch: string): boolean => {
      const t = tokens[pos];
      return Boolean(t && t.type === 'punc' && t.value === ch);
    };

    const lookupVar = (name: string): unknown => {
      if (name in scope) return scope[name];
      if (name in globalVars) return globalVars[name];
      throw new PyExecutionError(
        'NameError',
        lineNumber,
        `NameError на строке ${lineNumber}: имя \`${name}\` не определено (возможно, забыты кавычки "${name}" или переменная не задана).`,
      );
    };

    const callFunc = (name: string, args: unknown[]): unknown => {
      if (name === 'range') {
        if (args.length < 1 || args.length > 3 || args.some((a) => typeof a !== 'number')) {
          throw new PyExecutionError('TypeError', lineNumber, `TypeError на строке ${lineNumber}: range() принимает от 1 до 3 целых чисел.`);
        }
        const start = args.length === 1 ? 0 : (args[0] as number);
        const stop = args.length === 1 ? (args[0] as number) : (args[1] as number);
        const step = args.length === 3 ? (args[2] as number) : 1;
        if (step === 0) throw new PyExecutionError('ValueError', lineNumber, `ValueError на строке ${lineNumber}: шаг range() не может быть 0.`);
        const arr: number[] = [];
        for (let v = start; step > 0 ? v < stop : v > stop; v += step) {
          arr.push(v);
          if (arr.length > maxSteps) break;
        }
        return arr;
      }
      if (name === 'len') {
        if (args.length !== 1) throw new PyExecutionError('TypeError', lineNumber, `TypeError на строке ${lineNumber}: len() ждёт 1 аргумент.`);
        const target = args[0];
        if (Array.isArray(target) || typeof target === 'string') return target.length;
        if (target && typeof target === 'object') return Object.keys(target).length;
        throw new PyExecutionError('TypeError', lineNumber, `TypeError на строке ${lineNumber}: у этого типа нельзя узнать длину len().`);
      }
      if (name === 'abs') return Math.abs(Number(args[0] ?? 0));
      if (name === 'min') return Math.min(...args.map(Number));
      if (name === 'max') return Math.max(...args.map(Number));
      if (name === 'int') {
        const v = Number.parseInt(String(args[0]), 10);
        if (Number.isNaN(v)) throw new PyExecutionError('ValueError', lineNumber, `ValueError на строке ${lineNumber}: не удалось превратить в int.`);
        return v;
      }
      if (name === 'str') return String(args[0]);
      if (name === 'randint') {
        const minV = Math.ceil(Number(args[0] ?? 0));
        const maxV = Math.floor(Number(args[1] ?? minV));
        return Math.floor(Math.random() * (Math.max(minV, maxV) - minV + 1)) + minV;
      }
      if (name === 'choice') {
        const seq = args[0];
        if (!Array.isArray(seq) || seq.length === 0) {
          throw new PyExecutionError('IndexError', lineNumber, `IndexError на строке ${lineNumber}: choice() ждёт непустой список.`);
        }
        return seq[Math.floor(Math.random() * seq.length)];
      }
      if (name === 'print') {
        const lineText = args.map((a) => (typeof a === 'string' ? a : formatPyValue(a))).join(' ');
        logs.push(lineText);
        return null;
      }

      if (options.api && name in options.api) {
        const ret = options.api[name](...args);
        if (ret && typeof ret === 'object' && 'kind' in ret && 'args' in ret) {
          const cmd: PyWorldCommand = { ...(ret as PyWorldCommand), lineNumber };
          commands.push(cmd);
          return cmd;
        }
        return ret;
      }

      const userFn = userFunctions.get(name);
      if (userFn) {
        const fnScope: Record<string, unknown> = {};
        userFn.params.forEach((p, idx) => {
          fnScope[p] = args[idx];
        });
        try {
          execBlock(userFn.body, fnScope);
          return null;
        } catch (sig) {
          if (sig instanceof ReturnSignal) return sig.value;
          throw sig;
        }
      }

      throw new PyExecutionError(
        'NameError',
        lineNumber,
        `NameError на строке ${lineNumber}: функция \`${name}()\` неизвестна.`,
      );
    };

    const parseOr = (): unknown => {
      let left = parseAnd();
      while (peekOp('or')) {
        consume();
        const right = parseAnd();
        left = isTruthy(left) ? left : right;
      }
      return left;
    };

    const parseAnd = (): unknown => {
      let left = parseNot();
      while (peekOp('and')) {
        consume();
        const right = parseNot();
        left = !isTruthy(left) ? left : right;
      }
      return left;
    };

    const parseNot = (): unknown => {
      if (peekOp('not')) {
        consume();
        return !isTruthy(parseNot());
      }
      return parseCompare();
    };

    const parseCompare = (): unknown => {
      let left = parseAdd();
      const cmpOps = ['==', '!=', '<', '>', '<=', '>=', 'in'];
      let op: string | null;
      while ((op = peekOp(...cmpOps))) {
        consume();
        const right = parseAdd();
        if (op === '==') left = left === right;
        else if (op === '!=') left = left !== right;
        else if (op === '<') left = (left as number) < (right as number);
        else if (op === '>') left = (left as number) > (right as number);
        else if (op === '<=') left = (left as number) <= (right as number);
        else if (op === '>=') left = (left as number) >= (right as number);
        else if (op === 'in') {
          if (Array.isArray(right)) left = right.includes(left);
          else if (typeof right === 'string') left = right.includes(String(left));
          else if (right && typeof right === 'object') left = String(left) in right;
          else throw new PyExecutionError('TypeError', lineNumber, `TypeError на строке ${lineNumber}: нельзя проверить in.`);
        }
      }
      return left;
    };

    const parseAdd = (): unknown => {
      let left = parseMul();
      let op: string | null;
      while ((op = peekOp('+', '-'))) {
        consume();
        const right = parseMul();
        if (op === '+') {
          if (typeof left === 'number' && typeof right === 'number') left = left + right;
          else if (typeof left === 'string' && typeof right === 'string') left = left + right;
          else if (Array.isArray(left) && Array.isArray(right)) left = [...left, ...right];
          else {
            throw new PyExecutionError(
              'TypeError',
              lineNumber,
              `TypeError на строке ${lineNumber}: нельзя сложить ${formatPyValue(left)} и ${formatPyValue(right)}.`,
            );
          }
        } else {
          if (typeof left !== 'number' || typeof right !== 'number') {
            throw new PyExecutionError('TypeError', lineNumber, `TypeError на строке ${lineNumber}: вычитать можно только числа.`);
          }
          left = left - right;
        }
      }
      return left;
    };

    const parseMul = (): unknown => {
      let left = parseUnary();
      let op: string | null;
      while ((op = peekOp('*', '/', '//', '%'))) {
        consume();
        const right = parseUnary();
        if (typeof left !== 'number' || typeof right !== 'number') {
          throw new PyExecutionError('TypeError', lineNumber, `TypeError на строке ${lineNumber}: умножать и делить можно только числа.`);
        }
        if ((op === '/' || op === '//' || op === '%') && right === 0) {
          throw new PyExecutionError('ValueError', lineNumber, `ValueError на строке ${lineNumber}: деление на ноль запрещено!`);
        }
        if (op === '*') left = left * right;
        else if (op === '/') left = left / right;
        else if (op === '//') left = Math.floor(left / right);
        else left = left % right;
      }
      return left;
    };

    const parseUnary = (): unknown => {
      const op = peekOp('-', '+');
      if (op) {
        consume();
        const val = parseUnary();
        if (typeof val !== 'number') {
          throw new PyExecutionError('TypeError', lineNumber, `TypeError на строке ${lineNumber}: унарный ${op} работает только с числом.`);
        }
        return op === '-' ? -val : val;
      }
      return parsePrimary();
    };

    const parsePrimary = (): unknown => {
      const tok = consume();
      if (!tok) {
        throw new PyExecutionError('SyntaxError', lineNumber, `SyntaxError на строке ${lineNumber}: неожиданное окончание выражения.`);
      }
      let value: unknown;

      if (tok.type === 'num' || tok.type === 'str' || tok.type === 'bool') {
        value = tok.value;
      } else if (tok.type === 'none') {
        value = null;
      } else if (tok.type === 'punc' && tok.value === '(') {
        value = parseOr();
        if (!isPunc(')')) {
          throw new PyExecutionError('SyntaxError', lineNumber, `SyntaxError на строке ${lineNumber}: не хватает закрывающей скобки ")".`);
        }
        consume();
      } else if (tok.type === 'punc' && tok.value === '[') {
        const items: unknown[] = [];
        while (peek() && !isPunc(']')) {
          items.push(parseOr());
          if (isPunc(',')) consume();
        }
        if (!isPunc(']')) {
          throw new PyExecutionError('SyntaxError', lineNumber, `SyntaxError на строке ${lineNumber}: не закрыта скобка списка "]".`);
        }
        consume();
        value = items;
      } else if (tok.type === 'punc' && tok.value === '{') {
        const obj: Record<string, unknown> = {};
        while (peek() && !isPunc('}')) {
          const key = String(parseOr());
          if (!isPunc(':')) {
            throw new PyExecutionError('SyntaxError', lineNumber, `SyntaxError на строке ${lineNumber}: в словаре после ключа нужно ":".`);
          }
          consume();
          obj[key] = parseOr();
          if (isPunc(',')) consume();
        }
        if (!isPunc('}')) {
          throw new PyExecutionError('SyntaxError', lineNumber, `SyntaxError на строке ${lineNumber}: не закрыт словарь "}".`);
        }
        consume();
        value = obj;
      } else if (tok.type === 'id') {
        if (isPunc('(')) {
          consume();
          const args: unknown[] = [];
          while (peek() && !isPunc(')')) {
            args.push(parseOr());
            if (isPunc(',')) consume();
          }
          if (!isPunc(')')) {
            throw new PyExecutionError('SyntaxError', lineNumber, `SyntaxError на строке ${lineNumber}: не закрыта скобка вызова функции ")".`);
          }
          consume();
          value = callFunc(tok.value, args);
        } else {
          value = lookupVar(tok.value);
        }
      } else {
        throw new PyExecutionError('SyntaxError', lineNumber, `SyntaxError на строке ${lineNumber}: неожиданное выражение.`);
      }

      // Suffix indexing [idx]
      while (isPunc('[')) {
        consume();
        const indexVal = parseOr();
        if (!isPunc(']')) {
          throw new PyExecutionError('SyntaxError', lineNumber, `SyntaxError на строке ${lineNumber}: ожидалась "]".`);
        }
        consume();
        if (Array.isArray(value) && typeof indexVal === 'number') {
          const idx = indexVal < 0 ? value.length + indexVal : indexVal;
          if (idx < 0 || idx >= value.length) {
            throw new PyExecutionError('IndexError', lineNumber, `IndexError на строке ${lineNumber}: индекс ${indexVal} за пределами списка длины ${value.length}!`);
          }
          value = value[idx];
        } else if (value && typeof value === 'object' && !Array.isArray(value)) {
          const key = String(indexVal);
          value = (value as Record<string, unknown>)[key];
        } else {
          throw new PyExecutionError('TypeError', lineNumber, `TypeError на строке ${lineNumber}: нельзя обратиться по индексу.`);
        }
      }

      return value;
    };

    const result = parseOr();
    if (pos < tokens.length) {
      throw new PyExecutionError('SyntaxError', lineNumber, `SyntaxError на строке ${lineNumber}: лишние символы в строке.`);
    }
    return result;
  };

  const tickStep = (stmt: { line: number; raw: string }, scope: Record<string, unknown>, cmd?: PyWorldCommand) => {
    stepCount++;
    if (stepCount > maxSteps) {
      throw new PyExecutionError(
        'InfiniteLoopError',
        stmt.line,
        `InfiniteLoopError на строке ${stmt.line}: цикл превысил лимит (${maxSteps} шагов)! Проверь условие остановки или добавь изменение счётчика / \`break\`.`,
      );
    }
    steps.push({
      step: stepCount,
      lineNumber: stmt.line,
      codeLine: stmt.raw,
      variables: snapshotVars(scope),
      command: cmd,
    });
  };

  const execBlock = (stmts: Stmt[], scope: Record<string, unknown>, isRoot = false): void => {
    const targetStore = isRoot ? globalVars : scope;

    for (const stmt of stmts) {
      if (stmt.kind === 'def') {
        userFunctions.set(stmt.name, { params: stmt.params, body: stmt.body });
        tickStep(stmt, scope);
        continue;
      }

      if (stmt.kind === 'assign') {
        const val = evalExpr(stmt.expr, scope, stmt.line);
        const indexMatch = stmt.target.match(/^([A-Za-z_]\w*)\[(.+)\]$/);
        if (indexMatch) {
          const containerName = indexMatch[1];
          const keyVal = evalExpr(indexMatch[2], scope, stmt.line);
          const container =
            containerName in scope ? scope[containerName] : globalVars[containerName];
          if (Array.isArray(container) && typeof keyVal === 'number') {
            container[keyVal] = val;
          } else if (container && typeof container === 'object') {
            (container as Record<string, unknown>)[String(keyVal)] = val;
          } else {
            throw new PyExecutionError('TypeError', stmt.line, `TypeError на строке ${stmt.line}: нельзя изменить элемент.`);
          }
        } else {
          const store = !isRoot && stmt.target in globalVars && !(stmt.target in scope) ? globalVars : targetStore;
          if (stmt.op === '=') {
            store[stmt.target] = val;
          } else {
            const cur = store[stmt.target];
            if (typeof cur !== 'number' || typeof val !== 'number') {
              throw new PyExecutionError(
                'TypeError',
                stmt.line,
                `TypeError на строке ${stmt.line}: операция \`${stmt.op}\` работает с числами.`,
              );
            }
            if (stmt.op === '+=') store[stmt.target] = cur + val;
            else if (stmt.op === '-=') store[stmt.target] = cur - val;
            else store[stmt.target] = cur * val;
          }
        }
        tickStep(stmt, scope);
        continue;
      }

      if (stmt.kind === 'method') {
        const listObj = stmt.obj in scope ? scope[stmt.obj] : globalVars[stmt.obj];
        if (!Array.isArray(listObj)) {
          throw new PyExecutionError('TypeError', stmt.line, `TypeError на строке ${stmt.line}: метод .${stmt.method}() работает со списками.`);
        }
        if (stmt.method === 'pop') {
          if (stmt.argsRaw === '') {
            listObj.pop();
          } else {
            const pIdx = Number(evalExpr(stmt.argsRaw, scope, stmt.line));
            if (pIdx >= 0 && pIdx < listObj.length) listObj.splice(pIdx, 1);
          }
          tickStep(stmt, scope);
          continue;
        }
        const argVal = evalExpr(stmt.argsRaw, scope, stmt.line);
        if (stmt.method === 'append') listObj.push(argVal);
        else if (stmt.method === 'remove') {
          const idx = listObj.indexOf(argVal);
          if (idx >= 0) listObj.splice(idx, 1);
        }
        tickStep(stmt, scope);
        continue;
      }

      if (stmt.kind === 'expr') {
        const cmdBefore = commands.length;
        evalExpr(stmt.expr, scope, stmt.line);
        const emitted = commands.length > cmdBefore ? commands[commands.length - 1] : undefined;
        tickStep(stmt, scope, emitted);
        continue;
      }

      if (stmt.kind === 'return') {
        const val = evalExpr(stmt.expr, scope, stmt.line);
        tickStep(stmt, scope);
        throw new ReturnSignal(val);
      }

      if (stmt.kind === 'break') {
        tickStep(stmt, scope);
        throw new BreakSignal();
      }

      if (stmt.kind === 'continue') {
        tickStep(stmt, scope);
        throw new ContinueSignal();
      }

      if (stmt.kind === 'if') {
        tickStep(stmt, scope);
        for (const br of stmt.branches) {
          if (br.cond === null || isTruthy(evalExpr(br.cond, scope, br.line))) {
            execBlock(br.body, scope, isRoot);
            break;
          }
        }
        continue;
      }

      if (stmt.kind === 'for') {
        const iter = evalExpr(stmt.iterExpr, scope, stmt.line);
        if (!Array.isArray(iter) && typeof iter !== 'string') {
          throw new PyExecutionError('TypeError', stmt.line, `TypeError на строке ${stmt.line}: по этому значению нельзя запустить цикл for.`);
        }
        const items = Array.isArray(iter) ? iter : iter.split('');
        for (const el of items) {
          targetStore[stmt.varName] = el;
          tickStep(stmt, scope);
          try {
            execBlock(stmt.body, scope, isRoot);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
        }
        continue;
      }

      if (stmt.kind === 'while') {
        while (true) {
          tickStep(stmt, scope);
          const ok = isTruthy(evalExpr(stmt.cond, scope, stmt.line));
          if (!ok) break;
          try {
            execBlock(stmt.body, scope, isRoot);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
        }
      }
    }
  };

  try {
    execBlock(rootStmts, {}, true);
    let returnValue: unknown = undefined;
    if (options.invokeFunction) {
      const fn = userFunctions.get(options.invokeFunction.name);
      if (!fn) {
        throw new PyExecutionError(
          'NameError',
          1,
          `NameError: функция \`${options.invokeFunction.name}()\` не найдена — проверь def ${options.invokeFunction.name}(...).`,
        );
      }
      const fnScope: Record<string, unknown> = {};
      fn.params.forEach((p, idx) => {
        fnScope[p] = options.invokeFunction!.args[idx];
      });
      try {
        execBlock(fn.body, fnScope);
        returnValue = null;
      } catch (sig) {
        if (sig instanceof ReturnSignal) returnValue = sig.value;
        else throw sig;
      }
    }
    return {
      success: true,
      steps,
      commands,
      logs,
      finalVariables: globalVars,
      returnValue,
    };
  } catch (err) {
    const pyErr =
      err instanceof PyExecutionError
        ? err
        : new PyExecutionError('RuntimeError', 1, 'RuntimeError: проверь команды в программе.');
    return {
      success: false,
      steps,
      commands,
      logs,
      finalVariables: globalVars,
      errorType: pyErr.errorType,
      errorLine: pyErr.lineNumber,
      errorMessage: pyErr.message,
    };
  }
}
