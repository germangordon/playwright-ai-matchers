import { test, expect } from '@playwright/test';
import { getDefaultProvider, setDefaultProvider } from '../../src/providers';

const KEYS = ['AI_MATCHERS_PROVIDER', 'ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'GEMINI_API_KEY', 'GOOGLE_API_KEY', 'OLLAMA_MODEL', 'OLLAMA_BASE_URL'];
let saved: Record<string, string | undefined> = {};

test.beforeEach(() => {
  saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
  for (const k of KEYS) delete process.env[k];
  setDefaultProvider(null);
});

test.afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  setDefaultProvider(null);
});

test.describe('AI_MATCHERS_PROVIDER', () => {
  test('forces Ollama even when a paid provider key is present', () => {
    process.env.OPENAI_API_KEY = 'sk-should-not-be-used';
    process.env.ANTHROPIC_API_KEY = 'sk-ant-should-not-be-used';
    process.env.AI_MATCHERS_PROVIDER = 'ollama';
    process.env.OLLAMA_MODEL = 'qwen3.5:9b';
    expect(getDefaultProvider().id).toBe('ollama:qwen3.5:9b');
  });

  test('forces Claude when asked', () => {
    process.env.OPENAI_API_KEY = 'sk-other';
    process.env.ANTHROPIC_API_KEY = 'sk-ant-test';
    process.env.AI_MATCHERS_PROVIDER = 'claude';
    expect(getDefaultProvider().id).toBe('claude:claude-opus-5-5');
  });

  test('is case-insensitive', () => {
    process.env.AI_MATCHERS_PROVIDER = 'Ollama';
    expect(getDefaultProvider().id).toMatch(/^ollama:/);
  });

  test('rejects an unknown value with the list of valid ones', () => {
    process.env.AI_MATCHERS_PROVIDER = 'gpt';
    expect(() => getDefaultProvider()).toThrow(/AI_MATCHERS_PROVIDER.*claude, openai, gemini, ollama/);
  });

  test('without it, detection by API key is unchanged', () => {
    process.env.ANTHROPIC_API_KEY = 'sk-ant-test';
    process.env.OPENAI_API_KEY = 'sk-other';
    expect(getDefaultProvider().id).toBe('claude:claude-opus-5-5');
  });
});
