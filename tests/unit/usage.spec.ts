import { test, expect } from '@playwright/test';
import '../../src/matchers';
import type { AIProvider, EvalResult } from '../../src/providers/base';
import { estimateCostUsd, summarizeUsage, USAGE_ANNOTATION, type UsageRecord } from '../../src/usage';
import AIUsageReporter from '../../src/reporter';

function fakeProvider(result: Partial<EvalResult> = {}): AIProvider {
  return {
    evaluate: async () => ({
      pass: true,
      reason: 'ok',
      model: 'claude-opus-5-5',
      effort: 'medium',
      usage: { inputTokens: 100, outputTokens: 20, cacheReadTokens: 3000, cacheCreationTokens: 0 },
      ...result,
    }),
  };
}

test.describe('usage annotations', () => {
  test('each matcher call records its model and tokens on the running test', async () => {
    await expect('The Pro plan costs $49/month.').toSatisfy('mentions a price', { provider: fakeProvider() });

    const notes = test.info().annotations.filter((a) => a.type === USAGE_ANNOTATION);
    expect(notes).toHaveLength(1);
    expect(JSON.parse(notes[0]?.description ?? '{}')).toEqual({
      model: 'claude-opus-5-5',
      inputTokens: 100,
      outputTokens: 20,
      cacheReadTokens: 3000,
      cacheCreationTokens: 0,
    });
  });

  test('providers without usage still count the call', async () => {
    await expect('hola').toSatisfy('greets', { provider: fakeProvider({ model: 'llama3.2', usage: undefined }) });
    const note = test.info().annotations.find((a) => a.type === USAGE_ANNOTATION);
    expect(JSON.parse(note?.description ?? '{}')).toEqual({
      model: 'llama3.2',
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheCreationTokens: 0,
    });
  });
});

test.describe('estimateCostUsd', () => {
  const record = (model: string): UsageRecord => ({
    model,
    inputTokens: 1_000_000,
    outputTokens: 1_000_000,
    cacheReadTokens: 1_000_000,
    cacheCreationTokens: 1_000_000,
  });

  test('prices Claude models at list prices per million tokens', () => {
    // Opus 5.5: $4 in, $20 out, $0.20 cache read, $5 cache write (5-minute TTL = 1.25x input)
    expect(estimateCostUsd(record('claude-opus-5-5'))).toBeCloseTo(4 + 20 + 0.2 + 5, 6);
    // Haiku 5.5: $0.10 in, $0.50 out, $0.01 cache read, $0.125 cache write
    expect(estimateCostUsd(record('claude-haiku-5-5'))).toBeCloseTo(0.1 + 0.5 + 0.01 + 0.125, 6);
  });

  test('returns undefined for models without a known price (e.g. local Ollama models)', () => {
    expect(estimateCostUsd(record('llama3.2'))).toBeUndefined();
  });
});

test.describe('summarizeUsage', () => {
  test('groups calls by model and totals the known cost', () => {
    const text = summarizeUsage([
      { model: 'claude-opus-5-5', inputTokens: 1000, outputTokens: 200, cacheReadTokens: 9000, cacheCreationTokens: 0 },
      { model: 'claude-opus-5-5', inputTokens: 1000, outputTokens: 200, cacheReadTokens: 9000, cacheCreationTokens: 0 },
      { model: 'llama3.2', inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheCreationTokens: 0 },
    ]);
    expect(text).toContain('AI matchers: 3 evaluations');
    expect(text).toContain('claude-opus-5-5  2 calls  in 2,000  out 400  cache read 18,000  cache write 0  ~$0.0196');
    expect(text).toContain('llama3.2  1 call  in 0  out 0  cache read 0  cache write 0  no list price (local or unknown model)');
    expect(text).toContain('Estimated total: ~$0.0196 (list prices; your bill may differ)');
  });

  test('says nothing was spent when no evaluation ran', () => {
    expect(summarizeUsage([])).toBe('AI matchers: no evaluations ran.');
  });
});

test.describe('AIUsageReporter', () => {
  test('collects usage annotations from every test result and prints the summary at the end', () => {
    const lines: string[] = [];
    const reporter = new AIUsageReporter({ write: (line: string) => lines.push(line) });
    const annotation = (model: string) => ({
      type: USAGE_ANNOTATION,
      description: JSON.stringify({ model, inputTokens: 10, outputTokens: 5, cacheReadTokens: 0, cacheCreationTokens: 0 }),
    });

    reporter.onTestEnd({ annotations: [] } as never, { annotations: [annotation('claude-opus-5-5'), { type: 'other' }] } as never);
    reporter.onTestEnd({ annotations: [] } as never, { annotations: [annotation('llama3.2')] } as never);
    reporter.onEnd();

    expect(lines.join('\n')).toContain('AI matchers: 2 evaluations');
  });
});
