import Decimal from 'decimal.js';
import type { CustomFormula, EngineResult, FormulaEvaluationOutput, NumericOptions } from './types';
import { PrecisionDecimal, formatDecimal, parseStrictDecimal } from './units';

type TokenType = 'NUMBER' | 'IDENT' | 'OP' | 'LPAREN' | 'RPAREN' | 'COMMA' | 'EOF';

interface Token {
  type: TokenType;
  value: string;
}

const CONSTANTS: Record<string, Decimal> = {
  pi: PrecisionDecimal.acos(-1),
  e: PrecisionDecimal.exp(1),
};

const FUNCTIONS = new Set([
  'abs',
  'sqrt',
  'round',
  'floor',
  'ceil',
  'log',
  'ln',
  'sin',
  'cos',
  'tan',
  'min',
  'max',
]);

function tokenize(expr: string): EngineResult<Token[]> {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        if (expr[i] === '.') dotCount++;
        numStr += expr[i++];
      }
      if (dotCount > 1 || numStr === '.') {
        return {
          ok: false,
          error: { code: 'FORMULA_SYNTAX_ERROR', message: `Malformed number "${numStr}" in formula.` },
        };
      }
      // Scientific exponent in literal (e.g. 1e-5)
      if (i < expr.length && (expr[i] === 'e' || expr[i] === 'E')) {
        const next = expr[i + 1];
        if (next && (/[0-9]/.test(next) || ((next === '+' || next === '-') && /[0-9]/.test(expr[i + 2] || '')))) {
          numStr += expr[i++];
          if (expr[i] === '+' || expr[i] === '-') numStr += expr[i++];
          while (i < expr.length && /[0-9]/.test(expr[i])) numStr += expr[i++];
        }
      }
      tokens.push({ type: 'NUMBER', value: numStr });
      continue;
    }

    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) id += expr[i++];
      tokens.push({ type: 'IDENT', value: id.toLowerCase() });
      continue;
    }

    if ('+-*/^'.includes(ch)) {
      tokens.push({ type: 'OP', value: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'LPAREN', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'RPAREN', value: ')' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'COMMA', value: ',' });
      i++;
      continue;
    }

    return {
      ok: false,
      error: {
        code: 'FORMULA_SYNTAX_ERROR',
        message: `Unsupported character "${ch}" in formula. Only math operators, numbers, variable x, and standard functions are allowed.`,
      },
    };
  }

  tokens.push({ type: 'EOF', value: '' });
  return { ok: true, data: tokens };
}

class FormulaParser {
  private pos = 0;
  private tokens: Token[];
  private vars: Record<string, Decimal>;

  constructor(tokens: Token[], vars: Record<string, Decimal>) {
    this.tokens = tokens;
    this.vars = vars;
  }

  private peek(): Token {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }

  parse(): Decimal {
    const val = this.parseAddSub();
    if (this.peek().type !== 'EOF') {
      throw {
        code: 'FORMULA_SYNTAX_ERROR',
        message: `Unexpected token "${this.peek().value}" in formula.`,
      };
    }
    return val;
  }

  private parseAddSub(): Decimal {
    let left = this.parseMulDiv();
    while (this.peek().type === 'OP' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.consume().value;
      const right = this.parseMulDiv();
      left = op === '+' ? left.plus(right) : left.minus(right);
    }
    return left;
  }

  private parseMulDiv(): Decimal {
    let left = this.parseUnary();
    while (this.peek().type === 'OP' && (this.peek().value === '*' || this.peek().value === '/')) {
      const op = this.consume().value;
      const right = this.parseUnary();
      if (op === '/') {
        if (right.isZero()) {
          throw {
            code: 'MATH_DOMAIN_ERROR',
            message: 'Division by zero is undefined.',
          };
        }
        left = left.div(right);
      } else {
        left = left.times(right);
      }
    }
    return left;
  }

  private parseUnary(): Decimal {
    if (this.peek().type === 'OP' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.consume().value;
      const operand = this.parseUnary();
      return op === '-' ? operand.neg() : operand;
    }
    return this.parsePower();
  }

  // Right-associative exponentiation: 2^3^2 = 2^(3^2) = 512
  private parsePower(): Decimal {
    const base = this.parsePrimary();
    if (this.peek().type === 'OP' && this.peek().value === '^') {
      this.consume();
      const exp = this.parseUnary();
      if (base.lt(0) && !exp.isInteger()) {
        throw {
          code: 'MATH_DOMAIN_ERROR',
          message: 'Fractional power of a negative number is not real.',
        };
      }
      const res = base.pow(exp);
      if (!res.isFinite()) {
        throw {
          code: 'BOUNDARY_VIOLATION',
          message: 'Exponentiation result exceeds finite numeric bounds.',
        };
      }
      return res;
    }
    return base;
  }

  private parsePrimary(): Decimal {
    const tok = this.peek();

    if (tok.type === 'NUMBER') {
      this.consume();
      return new PrecisionDecimal(tok.value);
    }

    if (tok.type === 'LPAREN') {
      this.consume();
      const val = this.parseAddSub();
      if (this.peek().type !== 'RPAREN') {
        throw {
          code: 'FORMULA_SYNTAX_ERROR',
          message: 'Missing closing parenthesis ")".',
        };
      }
      this.consume();
      return val;
    }

    if (tok.type === 'IDENT') {
      const name = this.consume().value;

      // Function call
      if (this.peek().type === 'LPAREN') {
        if (!FUNCTIONS.has(name)) {
          throw {
            code: 'FORMULA_SYNTAX_ERROR',
            message: `Unknown function "${name}()".`,
          };
        }
        this.consume(); // '('
        const args: Decimal[] = [];
        if (this.peek().type !== 'RPAREN') {
          args.push(this.parseAddSub());
          while (this.peek().type === 'COMMA') {
            this.consume();
            args.push(this.parseAddSub());
          }
        }
        if (this.peek().type !== 'RPAREN') {
          throw {
            code: 'FORMULA_SYNTAX_ERROR',
            message: `Missing ")" after arguments to ${name}().`,
          };
        }
        this.consume();
        return this.evalFunction(name, args);
      }

      if (name in this.vars) return this.vars[name];
      if (name in CONSTANTS) return CONSTANTS[name];

      throw {
        code: 'FORMULA_SYNTAX_ERROR',
        message: `Unknown variable "${name}". Use "x" for the input value, or constants "pi" and "e".`,
      };
    }

    throw {
      code: 'FORMULA_SYNTAX_ERROR',
      message: `Unexpected end or token "${tok.value}" in formula.`,
    };
  }

  private evalFunction(name: string, args: Decimal[]): Decimal {
    const requireCount = (n: number) => {
      if (args.length !== n) {
        throw {
          code: 'FORMULA_SYNTAX_ERROR',
          message: `${name}() requires exactly ${n} argument${n === 1 ? '' : 's'}.`,
        };
      }
    };

    switch (name) {
      case 'abs':
        requireCount(1);
        return args[0].abs();
      case 'sqrt':
        requireCount(1);
        if (args[0].lt(0)) {
          throw { code: 'MATH_DOMAIN_ERROR', message: 'Square root of a negative number is not real.' };
        }
        return args[0].sqrt();
      case 'round':
        requireCount(1);
        return args[0].toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
      case 'floor':
        requireCount(1);
        return args[0].floor();
      case 'ceil':
        requireCount(1);
        return args[0].ceil();
      case 'log':
        requireCount(1);
        if (args[0].lte(0)) {
          throw { code: 'MATH_DOMAIN_ERROR', message: 'log() requires a positive value (> 0).' };
        }
        return args[0].log(10);
      case 'ln':
        requireCount(1);
        if (args[0].lte(0)) {
          throw { code: 'MATH_DOMAIN_ERROR', message: 'ln() requires a positive value (> 0).' };
        }
        return args[0].ln();
      case 'sin':
        requireCount(1);
        return args[0].sin();
      case 'cos':
        requireCount(1);
        return args[0].cos();
      case 'tan':
        requireCount(1);
        return args[0].tan();
      case 'min':
        if (args.length < 2) {
          throw { code: 'FORMULA_SYNTAX_ERROR', message: 'min() requires at least 2 arguments.' };
        }
        return PrecisionDecimal.min(...args);
      case 'max':
        if (args.length < 2) {
          throw { code: 'FORMULA_SYNTAX_ERROR', message: 'max() requires at least 2 arguments.' };
        }
        return PrecisionDecimal.max(...args);
      default:
        throw { code: 'FORMULA_SYNTAX_ERROR', message: `Unsupported function "${name}".` };
    }
  }
}

export function evaluateFormula(
  expression: string,
  inputValue: string | number,
  options: NumericOptions = {}
): EngineResult<FormulaEvaluationOutput> {
  const trimmedExpr = expression.trim();
  if (!trimmedExpr) {
    return {
      ok: false,
      error: { code: 'FORMULA_SYNTAX_ERROR', message: 'Enter a formula expression (e.g. x * 1.0825).' },
    };
  }

  const parsedInput = parseStrictDecimal(inputValue);
  if (!parsedInput.ok) return parsedInput;

  const tokenized = tokenize(trimmedExpr);
  if (!tokenized.ok) return tokenized;

  try {
    const parser = new FormulaParser(tokenized.data, { x: parsedInput.data });
    const result = parser.parse();
    if (!result.isFinite()) {
      return {
        ok: false,
        error: { code: 'BOUNDARY_VIOLATION', message: 'Formula result is not finite.' },
      };
    }

    const fmt = formatDecimal(result, options);
    return {
      ok: true,
      data: {
        expression: trimmedExpr,
        input: parsedInput.data.toString(),
        exact: fmt.exact,
        formatted: fmt.formatted,
        precision: fmt.precision,
        roundingMode: fmt.roundingMode,
      },
    };
  } catch (err) {
    const known = err as { code?: string; message?: string };
    return {
      ok: false,
      error: {
        code: (known.code as FormulaEvaluationOutput extends never ? never : 'FORMULA_SYNTAX_ERROR' | 'MATH_DOMAIN_ERROR' | 'BOUNDARY_VIOLATION') || 'FORMULA_SYNTAX_ERROR',
        message: known.message || 'Could not evaluate formula.',
      },
    };
  }
}

export const STARTER_FORMULAS: CustomFormula[] = [
  {
    id: 'starter-mpg-l100km',
    name: 'Fuel Economy (MPG to L/100km)',
    expression: '235.214583 / x',
    inputLabel: 'Miles per US Gallon',
    outputLabel: 'Liters per 100 km',
    description: 'Inverse fuel consumption conversion',
    createdAt: 1700000000000,
  },
  {
    id: 'starter-tax',
    name: 'Price with 8.25% Sales Tax',
    expression: 'x * 1.0825',
    inputLabel: 'Subtotal',
    outputLabel: 'Total with Tax',
    description: 'Exact decimal tax multiplier',
    createdAt: 1700000000001,
  },
  {
    id: 'starter-deg-rad',
    name: 'Degrees to Radians',
    expression: 'x * pi / 180',
    inputLabel: 'Degrees',
    outputLabel: 'Radians',
    description: 'Exact trigonometric angle conversion',
    createdAt: 1700000000002,
  },
  {
    id: 'starter-circle-area',
    name: 'Circle Area from Radius',
    expression: 'pi * x^2',
    inputLabel: 'Radius',
    outputLabel: 'Area',
    description: 'Geometric area using high-precision pi',
    createdAt: 1700000000003,
  },
];
