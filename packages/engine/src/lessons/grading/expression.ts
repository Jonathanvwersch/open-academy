import type { MathNode } from 'mathjs';
import { FunctionNode, parse as parseExpression, SymbolNode } from 'mathjs';
import { graded, invalid, numericEqual } from './shared.js';
import type { ExpressionExercise, GradeResult } from './types.js';

interface Sample {
  scope: Record<string, number>;
  keyValue: number;
}

type ScalarEvaluator = (scope: Record<string, number>) => number | undefined;

type CommonWrongExpression = NonNullable<ExpressionExercise['common_wrong']>[number];
type ExpressionVariable = ExpressionExercise['variables'][string];

const expressionFunctions = [
  'exp',
  'log',
  'log2',
  'ln',
  'sqrt',
  'sin',
  'cos',
  'tan',
  'abs',
  'tanh',
  'sigmoid',
  'max',
  'min',
] as const;
const expressionFunctionSet = new Set<string>(expressionFunctions);
const expressionConstants = new Set(['e', 'pi']);

export function normalizeLearnerExpression(input: string, variables: string[]): string {
  const variableSet = new Set(variables);
  const normalized = input
    .replaceAll('²', '^2')
    .replaceAll('³', '^3')
    .replace(/[−–]/g, '-')
    .replace(/[×·⋅]/g, '*')
    .replaceAll('σ', variableSet.has('sigma') ? 'sigma' : 'σ')
    .replaceAll('ŷ', variableSet.has('yhat') ? 'yhat' : 'ŷ')
    .replaceAll('y\u0302', variableSet.has('yhat') ? 'yhat' : 'y\u0302');

  const normalizedIdentifiers = normalized.replace(
    /[A-Za-z_][A-Za-z0-9_]*/g,
    (identifier, offset, source: string) => {
      if (identifier === 'ln') return 'log';
      if (variableSet.has(identifier)) {
        return source[offset + identifier.length] === '(' && !expressionFunctionSet.has(identifier)
          ? `${identifier}*`
          : identifier;
      }
      if (expressionFunctionSet.has(identifier) || expressionConstants.has(identifier)) {
        return identifier;
      }

      if (source[offset + identifier.length] === '(') {
        for (const fn of expressionFunctions) {
          if (identifier.length <= fn.length || !identifier.endsWith(fn)) continue;
          const prefix = identifier.slice(0, -fn.length);
          const prefixVariables = splitVariables(prefix, variables);
          if (prefixVariables) {
            return `${prefixVariables.join('*')}*${fn === 'ln' ? 'log' : fn}`;
          }
        }
      }

      return splitVariables(identifier, variables)?.join('*') ?? identifier;
    },
  );

  return normalizedIdentifiers
    .replace(
      /(^|[^A-Za-z0-9_.])((?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)(?![\d.]|[eE][+-]?\d)(?=[A-Za-z_(])/g,
      '$1$2*',
    )
    .replace(/\)(?=[A-Za-z_(\d])/g, ')*');
}

export function gradeExpression(
  exercise: ExpressionExercise,
  answer: unknown,
  options: { random?: () => number } = {},
): GradeResult {
  if (typeof answer !== 'string' || answer.trim().length === 0) {
    return invalid('Enter a mathematical expression.');
  }

  if (answer.length > 1024) return invalid('Keep your expression under 1,024 characters.');

  let expected: MathNode;
  let learner: MathNode;
  let commonWrong: Array<{
    node: MathNode;
    category: CommonWrongExpression['category'];
    feedback: string;
  }> = [];
  const variables = Object.keys(exercise.variables);
  const normalizeExpression = (expression: string) =>
    normalizeLearnerExpression(expression, variables);
  const learnerExpression = normalizeExpression(answer);
  try {
    expected = parseExpression(normalizeExpression(exercise.answer)) as MathNode;
    learner = parseExpression(learnerExpression) as MathNode;
    if (!isScalarExpression(learner)) {
      return invalid('Use a scalar expression with arithmetic and supported math functions.');
    }
    commonWrong = (exercise.common_wrong ?? []).map((entry) => ({
      node: parseExpression(normalizeExpression(entry.answer)) as MathNode,
      category: entry.category,
      feedback: entry.feedback,
    }));
  } catch {
    return invalid('Expression could not be parsed. Fix the syntax and submit again.');
  }
  const unknown = findUnknownSymbols(learner, variables)[0];
  if (unknown) {
    return invalid(
      `Unknown symbol '${unknownSymbolPart(unknown, variables)}'. Use the variables: ${variables.join(', ')}.`,
    );
  }

  const random = options.random ?? Math.random;
  const evaluateLearner = compileScalar(learner);
  const samples = sampleValues(exercise, compileScalar(expected), random);
  if (samples === undefined) {
    return invalid('The answer key has no finite values in its declared sample ranges.');
  }
  if (matchesSamples(evaluateLearner, samples)) {
    return graded(1, 'Equivalent expression.');
  }
  for (const wrong of commonWrong) {
    if (matchesExpressions(evaluateLearner, compileScalar(wrong.node), samples)) {
      return graded(0, wrong.feedback, { mistake_category: wrong.category });
    }
  }
  return graded(0, 'The expression does not match the expected result at the sampled values.');
}

function splitVariables(identifier: string, variables: string[]): string[] | undefined {
  const candidates = [...variables].sort((left, right) => right.length - left.length);
  const memo = new Map<number, string[] | null>();

  function splitFrom(offset: number): string[] | undefined {
    if (offset === identifier.length) return [];
    if (memo.has(offset)) return memo.get(offset) ?? undefined;

    for (const candidate of candidates) {
      if (!identifier.startsWith(candidate, offset)) continue;
      const rest = splitFrom(offset + candidate.length);
      if (rest) {
        const result = [candidate, ...rest];
        memo.set(offset, result);
        return result;
      }
    }
    memo.set(offset, null);
    return undefined;
  }

  return splitFrom(0);
}

// Mathjs also supports allocation, assignment and dynamic evaluation. Learner
// answers only need bounded scalar arithmetic; reject other nodes before compile.
function isScalarExpression(node: MathNode): boolean {
  let valid = true;
  let nodes = 0;
  const operators = new Set(['+', '-', '*', '/', '^', '%']);
  node.traverse((child) => {
    nodes += 1;
    if (nodes > 256) valid = false;
    switch (child.type) {
      case 'ConstantNode':
        if (typeof (child as MathNode & { value: unknown }).value !== 'number') valid = false;
        break;
      case 'SymbolNode':
      case 'ParenthesisNode':
        break;
      case 'OperatorNode':
        if (!operators.has((child as MathNode & { op: string }).op)) valid = false;
        break;
      case 'FunctionNode': {
        const fn = (child as MathNode & { fn: MathNode & { name?: string } }).fn;
        if (fn.type !== 'SymbolNode' || !expressionFunctionSet.has(fn.name ?? '')) valid = false;
        break;
      }
      default:
        valid = false;
    }
  });
  return valid;
}

function findUnknownSymbols(node: MathNode, variables: string[]): string[] {
  const symbols = new Set<string>();
  const functionNames = new Set<string>();
  node.traverse((child) => {
    if (child.type === 'FunctionNode') {
      const functionNode = child as MathNode & { fn: MathNode };
      if (functionNode.fn.type === 'SymbolNode') {
        functionNames.add((functionNode.fn as MathNode & { name: string }).name);
      }
    }
    if (child.type === 'SymbolNode') {
      symbols.add((child as MathNode & { name: string }).name);
    }
  });

  const variableSet = new Set(variables);
  return [...symbols].filter(
    (name) =>
      !variableSet.has(name) &&
      !expressionFunctionSet.has(name) &&
      !expressionConstants.has(name) &&
      !functionNames.has(name),
  );
}

function unknownSymbolPart(symbol: string, variables: string[]): string {
  for (let splitAt = 1; splitAt < symbol.length; splitAt += 1) {
    const prefix = symbol.slice(0, splitAt);
    const suffix = symbol.slice(splitAt);
    const prefixIsVariables = splitVariables(prefix, variables) !== undefined;
    const suffixIsVariables = splitVariables(suffix, variables) !== undefined;
    if (!prefixIsVariables && suffixIsVariables) return prefix;
    if (prefixIsVariables && !suffixIsVariables) return suffix;
  }
  return symbol;
}

function sampleValues(
  exercise: ExpressionExercise,
  evaluateKey: ScalarEvaluator,
  random: () => number,
): Sample[] | undefined {
  const samples: Sample[] = [];
  const variables = Object.entries(exercise.variables);
  const addSample = (scope: Record<string, number>) => {
    const keyValue = evaluateKey(scope);
    if (keyValue !== undefined) {
      samples.push({ scope, keyValue });
    }
  };

  // Check ranges and listed values even when the random draws miss them.
  const midpoint = Object.fromEntries(
    variables.map(([name, variable]) => [name, sampleVariable(variable, () => 0.5)]),
  );
  const domains = variables.map(([name, variable]) => {
    const values = Array.isArray(variable) ? variable : variable.values;
    const ends = values.filter((_, index) => index === 0 || index === values.length - 1);
    return { name, values, ends };
  });
  for (const { name, values } of domains) {
    for (const value of values) {
      addSample({ ...midpoint, [name]: value });
    }
  }

  // Vary pairs together so that middle values do not hide interactions.
  for (const [index, first] of domains.entries()) {
    for (const second of domains.slice(index + 1)) {
      for (const x of first.ends) {
        for (const y of second.ends) {
          addSample({ ...midpoint, [first.name]: x, [second.name]: y });
        }
      }
    }
  }

  for (let index = 0; index < 20; index += 1) {
    const scope: Record<string, number> = {};
    for (const [name, variable] of variables) {
      scope[name] = sampleVariable(variable, random);
    }
    addSample(scope);
  }
  return samples.length > 0 ? samples : undefined;
}

function matchesSamples(evaluate: ScalarEvaluator, samples: Sample[]): boolean {
  return samples.every(({ scope, keyValue }) => {
    const actual = evaluate(scope);
    return actual !== undefined && numericEqual(actual, keyValue, { rel: 1e-6, abs: 1e-9 });
  });
}

function sampleVariable(variable: ExpressionVariable, random: () => number): number {
  const draw = random();
  const boundedDraw = Number.isFinite(draw) ? Math.min(1, Math.max(0, draw)) : 0.5;
  if (Array.isArray(variable)) {
    return variable[0] + (variable[1] - variable[0]) * boundedDraw;
  }
  const index = Math.min(
    variable.values.length - 1,
    Math.floor(boundedDraw * variable.values.length),
  );
  const value = variable.values[index];
  if (value === undefined) throw new Error('A discrete expression variable must have values.');
  return value;
}

function matchesExpressions(
  left: ScalarEvaluator,
  right: ScalarEvaluator,
  samples: Sample[],
): boolean {
  for (const sample of samples) {
    const leftValue = left(sample.scope);
    const rightValue = right(sample.scope);
    if (
      leftValue === undefined ||
      rightValue === undefined ||
      !numericEqual(leftValue, rightValue, { rel: 1e-6, abs: 1e-9 })
    ) {
      return false;
    }
  }
  return samples.length > 0;
}

// This name cannot occur as an identifier in a parsed learner expression.
const finiteCheckSymbol = '@requireFinite';

function requireFinite(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error('Expected a finite real quantity.');
  }
  return value;
}

function guardScalarResults(node: MathNode): MathNode {
  const mapped = node.map(guardScalarResults);
  if (
    node.type === 'OperatorNode' ||
    node.type === 'FunctionNode' ||
    node.type === 'ConstantNode'
  ) {
    return new FunctionNode(new SymbolNode(finiteCheckSymbol), [mapped]);
  }
  return mapped;
}

function compileScalar(node: MathNode): ScalarEvaluator {
  try {
    const compiled = guardScalarResults(node).compile();
    return (scope) => {
      try {
        const guardedScope = new Map<string, number | typeof requireFinite>(Object.entries(scope));
        guardedScope.set(finiteCheckSymbol, requireFinite);
        return requireFinite(compiled.evaluate(guardedScope));
      } catch {
        return undefined;
      }
    };
  } catch {
    return () => undefined;
  }
}
