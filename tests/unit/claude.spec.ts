import { test, expect } from '@playwright/test';
import { ClaudeProvider } from '../../src/providers/claude';
import { AIProviderError } from '../../src/errors';

/**
 * A fake Anthropic client: it records the request parameters and returns a canned message.
 * No network, no API key, no cost.
 */
type Block =
  | { type: 'text'; text: string }
  | { type: 'thinking'; thinking: string };

interface FakeMessage {
  model?: string;
  content: Block[];
  stop_reason: string | null;
  stop_details?: { category: string | null; explanation?: string } | null;
  usage: {
    input_tokens: number;
    output_tokens: number;
    cache_read_input_tokens?: number;
    cache_creation_input_tokens?: number;
  };
}

function verdict(pass: boolean, reason: string, extra: Partial<FakeMessage> = {}): FakeMessage {
  return {
    model: 'claude-opus-5-5',
    content: [{ type: 'text', text: JSON.stringify({ pass, reason }) }],
    stop_reason: 'end_turn',
    usage: { input_tokens: 120, output_tokens: 40, cache_read_input_tokens: 3000, cache_creation_input_tokens: 0 },
    ...extra,
  };
}

function fakeClient(message: FakeMessage) {
  const calls: Array<Record<string, unknown>> = [];
  const client = {
    beta: {
      messages: {
        stream: (params: Record<string, unknown>) => {
          calls.push(params);
          return { finalMessage: async () => message };
        },
      },
    },
  };
  return { client, calls };
}

async function evaluateWith(message: FakeMessage, effort?: 'low' | 'medium' | 'high' | 'xhigh') {
  const { client, calls } = fakeClient(message);
  const provider = new ClaudeProvider({ client });
  const result = await provider.evaluate('The Pro plan costs $49/month.', 'pricing', 'means_about', { effort });
  return { result, params: calls[0] ?? {} };
}

test.describe('ClaudeProvider: request', () => {
  test('defaults to Claude Opus 5.5', async () => {
    const { client } = fakeClient(verdict(true, 'Names a price.'));
    expect(new ClaudeProvider({ client }).id).toBe('claude:claude-opus-5-5');
    const { params } = await evaluateWith(verdict(true, 'Names a price.'));
    expect(params.model).toBe('claude-opus-5-5');
  });

  test('asks for the verdict with structured outputs instead of a tool', async () => {
    const { params } = await evaluateWith(verdict(true, 'Names a price.'));
    expect(params.tools).toBeUndefined();
    expect(params.tool_choice).toBeUndefined();
    expect((params.output_config as { format: unknown }).format).toEqual({
      type: 'json_schema',
      schema: {
        type: 'object',
        properties: {
          pass: { type: 'boolean' },
          reason: { type: 'string' },
        },
        required: ['pass', 'reason'],
        additionalProperties: false,
      },
    });
  });

  test('caches the system prompt, which uses the JSON output contract', async () => {
    const { params } = await evaluateWith(verdict(true, 'Names a price.'));
    const system = params.system as Array<{ type: string; text: string; cache_control?: unknown }>;
    expect(system).toHaveLength(1);
    expect(system[0]?.cache_control).toEqual({ type: 'ephemeral' });
    expect(system[0]?.text).toContain('Output only the JSON object');
  });

  test('opts into server-side refusal fallbacks', async () => {
    const { params } = await evaluateWith(verdict(true, 'Names a price.'));
    expect(params.betas).toEqual(['server-side-fallback-2026-07-01']);
    expect(params.fallbacks).toBe('default');
  });

  test('never sends thinking "disabled" (Opus 5.5 rejects it); low effort just omits thinking', async () => {
    const { params } = await evaluateWith(verdict(true, 'Names a price.'), 'low');
    expect(params.thinking).toBeUndefined();
    expect((params.output_config as { effort: string }).effort).toBe('low');
  });

  async function expectAdaptive(effort: 'medium' | 'high' | 'xhigh') {
    const { params } = await evaluateWith(verdict(true, 'Names a price.'), effort);
    expect(params.thinking).toEqual({ type: 'adaptive', display: 'summarized' });
    expect((params.output_config as { effort: string }).effort).toBe(effort);
  }

  test('effort medium uses adaptive thinking with a readable summary', () => expectAdaptive('medium'));
  test('effort high uses adaptive thinking with a readable summary', () => expectAdaptive('high'));
  test('effort xhigh uses adaptive thinking with a readable summary', () => expectAdaptive('xhigh'));

  test('defaults to medium effort', async () => {
    const { params } = await evaluateWith(verdict(true, 'Names a price.'));
    expect((params.output_config as { effort: string }).effort).toBe('medium');
  });
});

test.describe('ClaudeProvider: response', () => {
  test('returns the verdict, usage with cache tokens and the reasoning summary', async () => {
    const { result } = await evaluateWith(
      verdict(false, 'Gives no concrete price.', {
        content: [
          { type: 'thinking', thinking: 'The topic is pricing; no amount is given.' },
          { type: 'text', text: '{"pass":false,"reason":"Gives no concrete price."}' },
        ],
      }),
    );
    expect(result).toEqual({
      pass: false,
      reason: 'Gives no concrete price.',
      model: 'claude-opus-5-5',
      effort: 'medium',
      reasoning: 'The topic is pricing; no amount is given.',
      usage: { inputTokens: 120, outputTokens: 40, cacheReadTokens: 3000, cacheCreationTokens: 0 },
    });
  });

  test('reports the model that actually answered when a fallback served the request', async () => {
    const { result } = await evaluateWith(verdict(true, 'Names a price.', { model: 'claude-opus-4-8' }));
    expect(result.model).toBe('claude-opus-4-8');
  });

  test('turns a refusal into a clear error with its category', async () => {
    const error = await evaluateWith({
      ...verdict(true, 'x'),
      content: [],
      stop_reason: 'refusal',
      stop_details: { category: 'cyber', explanation: 'declined' },
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AIProviderError);
    expect((error as Error).message).toContain('refused');
    expect((error as Error).message).toContain('cyber');
  });

  test('reports a truncated answer (max_tokens) as an error', async () => {
    const error = await evaluateWith({ ...verdict(true, 'x'), stop_reason: 'max_tokens' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AIProviderError);
    expect((error as Error).message).toContain('max_tokens');
  });

  test('rejects an answer that is not the expected JSON', async () => {
    const error = await evaluateWith({
      ...verdict(true, 'x'),
      content: [{ type: 'text', text: '{"pass":"yes"}' }],
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AIProviderError);
    expect((error as Error).message).toContain('invalid verdict');
  });
});
