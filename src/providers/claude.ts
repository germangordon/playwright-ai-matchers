import type {
  AIProvider,
  Effort,
  EvalResult,
  EvalType,
  EvaluateOptions,
} from './base';
import { buildSystemPrompt, buildUserPrompt } from '../prompts';
import { AIProviderError } from '../errors';

// Structural types — the real SDK is loaded dynamically so users who
// don't use Claude are not forced to install @anthropic-ai/sdk.

type AnthropicContentBlock =
  | { type: 'text'; text: string }
  | { type: 'thinking'; thinking: string }
  // Other blocks (for example `fallback` markers) are ignored.
  | { type: string };

type AnthropicUsage = {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
};

type AnthropicMessageResult = {
  /** The model that produced the answer (differs from the request when a fallback served it). */
  model?: string;
  content: AnthropicContentBlock[];
  stop_reason: string | null;
  stop_details?: { category?: string | null; explanation?: string | null } | null;
  usage: AnthropicUsage;
};

type AnthropicMessagesStream = {
  finalMessage: () => Promise<AnthropicMessageResult>;
};

type AnthropicClient = {
  beta: {
    messages: {
      stream: (params: Record<string, unknown>) => AnthropicMessagesStream;
    };
  };
};

type AnthropicAPIError = Error & { status?: number };

const DEFAULT_MODEL = 'claude-opus-5-5';
const DEFAULT_EFFORT: Effort = 'medium';
const MAX_TOKENS = 16000;

/** Server-side refusal fallbacks: on a policy decline the API re-runs the request on a fallback model. */
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

/** Structured outputs: the API guarantees the answer matches this schema. */
const VERDICT_FORMAT = {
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
} as const;

export interface ClaudeProviderOptions {
  apiKey?: string;
  model?: string;
  defaultEffort?: Effort;
  client?: AnthropicClient;
}

export class ClaudeProvider implements AIProvider {
  readonly id: string;
  private readonly apiKey: string | undefined;
  private readonly explicitClient: AnthropicClient | undefined;
  private readonly overrideModel: string | undefined;
  private readonly defaultEffort: Effort;
  private clientPromise: Promise<AnthropicClient> | undefined;

  constructor(options: ClaudeProviderOptions = {}) {
    this.explicitClient = options.client;
    this.apiKey = options.apiKey ?? process.env.ANTHROPIC_API_KEY;
    this.overrideModel = options.model;
    this.defaultEffort = options.defaultEffort ?? DEFAULT_EFFORT;
    this.id = `claude:${this.overrideModel ?? DEFAULT_MODEL}`;

    if (!this.explicitClient && !this.apiKey) {
      throw new AIProviderError(
        'playwright-ai-matchers: ANTHROPIC_API_KEY is not set and no apiKey was passed to ClaudeProvider.',
      );
    }
  }

  async evaluate(
    text: string,
    criteria: string,
    type: EvalType,
    options: EvaluateOptions = {},
  ): Promise<EvalResult> {
    const effort = options.effort ?? this.defaultEffort;
    const model = this.overrideModel ?? DEFAULT_MODEL;
    const client = await this.resolveClient();
    const userPrompt = buildUserPrompt({ text, criteria, type });

    const systemPrompt = buildSystemPrompt(type, 'json');

    const params: Record<string, unknown> = {
      model,
      max_tokens: MAX_TOKENS,
      betas: [FALLBACK_BETA],
      fallbacks: 'default',
      system: [
        {
          type: 'text',
          text: systemPrompt,
          cache_control: { type: 'ephemeral' },
        },
      ],
      messages: [{ role: 'user', content: userPrompt }],
      output_config: { effort, format: VERDICT_FORMAT },
    };

    // Current models reject `thinking: { type: "disabled" }`; effort is the depth control.
    // At low effort thinking is simply left out; otherwise ask for a readable summary.
    if (effort !== 'low') {
      params.thinking = { type: 'adaptive', display: 'summarized' };
    }

    let finalMessage: AnthropicMessageResult;
    try {
      finalMessage = await client.beta.messages.stream(params).finalMessage();
    } catch (err) {
      const anthropicErr = err as AnthropicAPIError;
      if (isAnthropicAPIError(anthropicErr)) {
        throw new AIProviderError(
          `Claude API error (${anthropicErr.status ?? 'unknown'}): ${anthropicErr.message}`,
          model,
          err,
        );
      }
      throw err;
    }

    const servedBy = finalMessage.model ?? model;

    if (finalMessage.stop_reason === 'refusal') {
      const category = finalMessage.stop_details?.category ?? 'unspecified';
      throw new AIProviderError(
        `Claude refused to evaluate this response (category: ${category}).`,
        servedBy,
        finalMessage,
      );
    }
    if (finalMessage.stop_reason === 'max_tokens') {
      throw new AIProviderError(
        'Claude stopped at max_tokens before finishing the verdict.',
        servedBy,
        finalMessage,
      );
    }

    const answer = finalMessage.content
      .filter((b): b is { type: 'text'; text: string } => b.type === 'text' && 'text' in b)
      .map((b) => b.text)
      .join('');
    const input = parseVerdict(answer);
    if (!input) {
      throw new AIProviderError(`Claude returned an invalid verdict: ${answer}`, servedBy, finalMessage);
    }

    const reasoning = finalMessage.content
      .filter((b): b is { type: 'thinking'; thinking: string } => b.type === 'thinking' && 'thinking' in b)
      .map((b) => b.thinking)
      .filter((t) => t && t.trim().length > 0)
      .join('\n\n');

    return {
      pass: input.pass,
      reason: input.reason,
      model: servedBy,
      effort,
      reasoning: reasoning || undefined,
      usage: {
        inputTokens: finalMessage.usage.input_tokens,
        outputTokens: finalMessage.usage.output_tokens,
        cacheReadTokens: finalMessage.usage.cache_read_input_tokens ?? 0,
        cacheCreationTokens: finalMessage.usage.cache_creation_input_tokens ?? 0,
      },
    };
  }

  private async resolveClient(): Promise<AnthropicClient> {
    if (this.explicitClient) return this.explicitClient;
    if (!this.clientPromise) {
      this.clientPromise = loadAnthropicClient(this.apiKey!);
    }
    return this.clientPromise;
  }
}

async function loadAnthropicClient(apiKey: string): Promise<AnthropicClient> {
  let mod: { default: new (opts: { apiKey: string }) => AnthropicClient };
  try {
    mod = (await import('@anthropic-ai/sdk')) as unknown as typeof mod;
  } catch (err) {
    throw new AIProviderError(
      "playwright-ai-matchers: the '@anthropic-ai/sdk' package is required to use ClaudeProvider. Install it with `npm install @anthropic-ai/sdk`.",
      undefined,
      err,
    );
  }
  return new mod.default({ apiKey });
}

function isAnthropicAPIError(err: Error): err is AnthropicAPIError {
  return 'status' in err && typeof (err as AnthropicAPIError).status === 'number';
}

function parseVerdict(text: string): { pass: boolean; reason: string } | undefined {
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value !== 'object' || value === null) return undefined;
    const { pass, reason } = value as { pass?: unknown; reason?: unknown };
    if (typeof pass !== 'boolean' || typeof reason !== 'string') return undefined;
    return { pass, reason };
  } catch {
    return undefined;
  }
}
