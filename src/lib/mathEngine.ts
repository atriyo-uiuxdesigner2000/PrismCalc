import { all, create, Complex } from 'mathjs';

const math = create(all, {
  number: 'number',
  precision: 14,
});

export type AngleMode = 'DEG' | 'RAD';
export type ComplexFormat = 'RECT' | 'POLAR';

export interface ComplexBreakdown {
  isComplex: boolean;
  real: number;
  imag: number;
  magnitude: number;
  phaseRad: number;
  phaseDeg: number;
  rect: string;
  polarDeg: string;
  polarRad: string;
}

export interface EvalResult {
  ok: boolean;
  display: string;
  rawValue?: unknown;
  numericValue?: number;
  complex?: ComplexBreakdown;
  error?: string;
}

function cleanFloat(n: number): number {
  if (!Number.isFinite(n)) return n;
  if (Math.abs(n) < 1e-12) return 0;
  // Round floating point representation noise (e.g., 0.30000000000000004)
  return Number(n.toPrecision(12));
}

export function formatNumber(n: number): string {
  const cleaned = cleanFloat(n);
  if (Number.isNaN(cleaned)) return 'NaN';
  if (!Number.isFinite(cleaned)) return cleaned > 0 ? '∞' : '-∞';
  if (Object.is(cleaned, -0)) return '0';

  const abs = Math.abs(cleaned);
  if (abs !== 0 && (abs >= 1e12 || abs < 1e-7)) {
    return cleaned.toExponential(8).replace(/\.?0+e/, 'e');
  }
  // Format cleanly up to 10 decimal places without trailing zeros
  const str = Number(cleaned.toFixed(10)).toString();
  return str;
}

function buildComplexBreakdown(c: Complex, angleMode: AngleMode): ComplexBreakdown {
  const real = cleanFloat(c.re);
  const imag = cleanFloat(c.im);
  const magnitude = cleanFloat(Math.hypot(real, imag));
  const phaseRad = cleanFloat(Math.atan2(imag, real));
  const phaseDeg = cleanFloat((phaseRad * 180) / Math.PI);

  let rect = '';
  if (imag === 0) {
    rect = formatNumber(real);
  } else if (real === 0) {
    if (imag === 1) rect = 'i';
    else if (imag === -1) rect = '-i';
    else rect = `${formatNumber(imag)}i`;
  } else {
    const sign = imag >= 0 ? ' + ' : ' - ';
    const absIm = Math.abs(imag);
    const imPart = absIm === 1 ? 'i' : `${formatNumber(absIm)}i`;
    rect = `${formatNumber(real)}${sign}${imPart}`;
  }

  const polarDeg = `${formatNumber(magnitude)} ∠ ${formatNumber(phaseDeg)}°`;
  const polarRad = `${formatNumber(magnitude)} ∠ ${formatNumber(phaseRad)} rad`;

  return {
    isComplex: imag !== 0,
    real,
    imag,
    magnitude,
    phaseRad,
    phaseDeg,
    rect,
    polarDeg: angleMode === 'DEG' ? polarDeg : polarDeg,
    polarRad,
  };
}

/**
 * Normalize human-friendly math expressions into mathjs-compatible syntax.
 */
export function normalizeExpression(raw: string): string {
  let s = raw.trim();
  if (!s) return '';

  // Replace visual math symbols with ASCII equivalents
  s = s
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√\(/g, 'sqrt(')
    .replace(/√([0-9a-zA-Z.]+)/g, 'sqrt($1)')
    .replace(/∛\(/g, 'cbrt(')
    .replace(/∛([0-9a-zA-Z.]+)/g, 'cbrt($1)')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/⁻¹/g, '^(-1)')
    .replace(/∠/g, ' polarAngle ');

  // Convert percentage like 50% or (10+20)% to (50/100)
  // Avoid touching `mod` operator
  s = s.replace(/(\d+(?:\.\d+)?|\))%/g, '($1 / 100)');

  // Support polar shorthand `r polarAngle theta` via helper function
  // Transform `A polarAngle B` -> `polar(A, B)` for numbers/parens
  s = s.replace(
    /(\([^()]*\)|[0-9.]+(?:e[+-]?\d+)?)\s*polarAngle\s*(-?(?:\([^()]*\)|[0-9.]+(?:e[+-]?\d+)?))/gi,
    'polar($1, $2)'
  );

  // Convert log -> log10 and ln -> log (unless already log10 or log2)
  s = s.replace(/\blog\(/g, 'log10(');
  s = s.replace(/\bln\(/g, 'log(');

  // Convert |expr| absolute bars if balanced simple usage -> abs(expr)
  // Handle single-pair |...| cleanly
  while (/\|([^|]+)\|/.test(s)) {
    s = s.replace(/\|([^|]+)\|/g, 'abs($1)');
  }

  return s;
}

function createEvalScope(angleMode: AngleMode, ansValue?: unknown) {
  const toRad = (x: number) => (angleMode === 'DEG' ? (x * Math.PI) / 180 : x);
  const fromRad = (x: number) => (angleMode === 'DEG' ? (x * 180) / Math.PI : x);

  const wrapTrig = (fn: (v: unknown) => unknown) => (x: unknown) => {
    if (typeof x === 'number') {
      return fn(toRad(x));
    }
    return fn(x);
  };

  const wrapInvTrig = (fn: (v: unknown) => unknown) => (x: unknown) => {
    const res = fn(x);
    if (typeof res === 'number') {
      return fromRad(res);
    }
    return res;
  };

  return {
    sin: wrapTrig((v) => math.sin(v as number)),
    cos: wrapTrig((v) => math.cos(v as number)),
    tan: (x: unknown) => {
      if (typeof x === 'number' && angleMode === 'DEG') {
        const mod180 = ((x % 180) + 180) % 180;
        if (Math.abs(mod180 - 90) < 1e-12) {
          throw new Error('Undefined (tan 90°)');
        }
        return math.tan((x * Math.PI) / 180);
      }
      return math.tan(x as number);
    },
    asin: wrapInvTrig((v) => math.asin(v as number)),
    acos: wrapInvTrig((v) => math.acos(v as number)),
    atan: wrapInvTrig((v) => math.atan(v as number)),
    sinh: (v: unknown) => math.sinh(v as number),
    cosh: (v: unknown) => math.cosh(v as number),
    tanh: (v: unknown) => math.tanh(v as number),
    asinh: (v: unknown) => math.asinh(v as number),
    acosh: (v: unknown) => math.acosh(v as number),
    atanh: (v: unknown) => math.atanh(v as number),
    polar: (r: number, theta: number) => {
      const rad = angleMode === 'DEG' ? (theta * Math.PI) / 180 : theta;
      return math.complex({ r, phi: rad });
    },
    arg: (z: unknown) => {
      const rad = math.arg(z as Complex);
      return angleMode === 'DEG' ? (rad * 180) / Math.PI : rad;
    },
    nCr: (n: number, r: number) => math.combinations(n, r),
    nPr: (n: number, r: number) => math.permutations(n, r),
    fact: (n: number) => math.factorial(n),
    ans: ansValue ?? 0,
    Ans: ansValue ?? 0,
  };
}

export function evaluateExpression(
  expression: string,
  options: {
    angleMode: AngleMode;
    complexFormat: ComplexFormat;
    ansValue?: unknown;
  }
): EvalResult {
  const trimmed = expression.trim();
  if (!trimmed) {
    return { ok: true, display: '0', numericValue: 0, rawValue: 0 };
  }

  try {
    const normalized = normalizeExpression(trimmed);
    const scope = createEvalScope(options.angleMode, options.ansValue);
    const result = math.evaluate(normalized, scope);

    if (result === undefined || result === null || typeof result === 'function') {
      return { ok: false, display: 'Error', error: 'Incomplete expression' };
    }

    if (typeof result === 'number') {
      if (Number.isNaN(result)) {
        return { ok: false, display: 'Undefined', error: 'Result is undefined' };
      }
      return {
        ok: true,
        display: formatNumber(result),
        numericValue: cleanFloat(result),
        rawValue: result,
      };
    }

    if (typeof result === 'bigint') {
      return {
        ok: true,
        display: result.toString(),
        numericValue: Number(result),
        rawValue: Number(result),
      };
    }

    if (math.isComplex(result)) {
      const breakdown = buildComplexBreakdown(result, options.angleMode);
      if (!breakdown.isComplex) {
        return {
          ok: true,
          display: formatNumber(breakdown.real),
          numericValue: breakdown.real,
          rawValue: breakdown.real,
        };
      }
      const display =
        options.complexFormat === 'POLAR'
          ? options.angleMode === 'DEG'
            ? breakdown.polarDeg
            : breakdown.polarRad
          : breakdown.rect;
      return {
        ok: true,
        display,
        complex: breakdown,
        rawValue: result,
      };
    }

    if (typeof result === 'boolean') {
      return {
        ok: true,
        display: result ? 'True' : 'False',
        rawValue: result,
      };
    }

    return {
      ok: true,
      display: math.format(result, { precision: 10 }),
      rawValue: result,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Syntax error';
    return {
      ok: false,
      display: 'Error',
      error: message,
    };
  }
}

export function compileGraphFunction(
  rawExpr: string,
  angleMode: AngleMode
): { fn: ((x: number) => number | null) | null; error?: string } {
  let expr = rawExpr.trim();
  if (!expr) return { fn: null, error: 'Empty expression' };

  // Allow users to write "y = sin(x)" or "f(x) = x^2"
  expr = expr.replace(/^(?:y|f\s*\(\s*x\s*\))\s*=\s*/i, '');
  if (!expr) return { fn: null, error: 'Empty expression' };

  try {
    const normalized = normalizeExpression(expr);
    const compiled = math.compile(normalized);
    const baseScope = createEvalScope(angleMode, 0);

    // Quick test evaluation at x = 1 to verify syntax & variable validity
    const testScope = { ...baseScope, x: 1, X: 1 };
    const testVal = compiled.evaluate(testScope);
    if (typeof testVal === 'function') {
      return { fn: null, error: 'Incomplete expression' };
    }

    const fn = (x: number): number | null => {
      try {
        const val = compiled.evaluate({ ...baseScope, x, X: x });
        if (typeof val === 'number') {
          return Number.isFinite(val) ? val : null;
        }
        if (math.isComplex(val) && Math.abs(val.im) < 1e-10) {
          return Number.isFinite(val.re) ? val.re : null;
        }
        return null;
      } catch {
        return null;
      }
    };

    return { fn };
  } catch (err) {
    return {
      fn: null,
      error: err instanceof Error ? err.message : 'Invalid function',
    };
  }
}

export const SCIENTIFIC_CONSTANTS = [
  { symbol: 'π', name: 'Pi', insert: 'π', value: '3.1415926536' },
  { symbol: 'e', name: 'Euler’s number', insert: 'e', value: '2.7182818285' },
  { symbol: 'i', name: 'Imaginary unit', insert: 'i', value: '√(-1)' },
  { symbol: 'φ', name: 'Golden ratio', insert: '1.6180339887', value: '1.6180339887' },
  { symbol: 'c', name: 'Speed of light (m/s)', insert: '299792458', value: '2.99792×10⁸ m/s' },
  { symbol: 'G', name: 'Gravitation (m³/kg·s²)', insert: '6.67430e-11', value: '6.67430×10⁻¹¹' },
  { symbol: 'h', name: 'Planck constant (J·s)', insert: '6.62607015e-34', value: '6.62607×10⁻³⁴' },
  { symbol: 'Nₐ', name: 'Avogadro (mol⁻¹)', insert: '6.02214076e23', value: '6.02214×10²³' },
  { symbol: 'kB', name: 'Boltzmann (J/K)', insert: '1.380649e-23', value: '1.38065×10⁻²³' },
  { symbol: 'g', name: 'Standard gravity (m/s²)', insert: '9.80665', value: '9.80665 m/s²' },
];
