import type { EvalResult } from './providers/base';

/** Annotation type each matcher call adds to the running Playwright test. */
export const USAGE_ANNOTATION = 'ai-matchers-usage';

export interface UsageRecord {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
}

/** USD per million tokens. Cache writes use the 5-minute TTL (1.25x input). */
interface Price {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

/** List prices for the Claude models this library is most likely to run (estimates only). */
const PRICES: Record<string, Price> = {
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  'claude-opus-5': { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 },
  'claude-opus-4-8': { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 },
  'claude-opus-4-7': { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
};

export function toUsageRecord(result: EvalResult): UsageRecord {
  return {
    model: result.model,
    inputTokens: result.usage?.inputTokens ?? 0,
    outputTokens: result.usage?.outputTokens ?? 0,
    cacheReadTokens: result.usage?.cacheReadTokens ?? 0,
    cacheCreationTokens: result.usage?.cacheCreationTokens ?? 0,
  };
}

/** Estimated cost at list prices, or undefined when the model has no known price. */
export function estimateCostUsd(record: UsageRecord): number | undefined {
  const price = PRICES[record.model];
  if (!price) return undefined;
  return (
    (record.inputTokens * price.input +
      record.outputTokens * price.output +
      record.cacheReadTokens * price.cacheRead +
      record.cacheCreationTokens * price.cacheWrite) /
    1_000_000
  );
}

const fmt = (n: number): string => n.toLocaleString('en-US');
const usd = (n: number): string => `~$${n.toFixed(4)}`;

/** Human-readable summary grouped by model. */
export function summarizeUsage(records: readonly UsageRecord[]): string {
  if (records.length === 0) return 'AI matchers: no evaluations ran.';

  const byModel = new Map<string, { calls: number; total: UsageRecord }>();
  for (const r of records) {
    const entry = byModel.get(r.model) ?? {
      calls: 0,
      total: { model: r.model, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheCreationTokens: 0 },
    };
    entry.calls += 1;
    entry.total.inputTokens += r.inputTokens;
    entry.total.outputTokens += r.outputTokens;
    entry.total.cacheReadTokens += r.cacheReadTokens;
    entry.total.cacheCreationTokens += r.cacheCreationTokens;
    byModel.set(r.model, entry);
  }

  const lines = [`AI matchers: ${records.length} evaluation${records.length === 1 ? '' : 's'}`];
  let known = 0;
  for (const model of [...byModel.keys()].sort()) {
    const { calls, total } = byModel.get(model)!;
    const cost = estimateCostUsd(total);
    if (cost !== undefined) known += cost;
    lines.push(
      `  ${model}  ${calls} call${calls === 1 ? '' : 's'}  in ${fmt(total.inputTokens)}  out ${fmt(total.outputTokens)}` +
        `  cache read ${fmt(total.cacheReadTokens)}  cache write ${fmt(total.cacheCreationTokens)}  ` +
        (cost === undefined ? 'no list price (local or unknown model)' : usd(cost)),
    );
  }
  lines.push(`Estimated total: ${usd(known)} (list prices; your bill may differ)`);
  return lines.join('\n');
}
