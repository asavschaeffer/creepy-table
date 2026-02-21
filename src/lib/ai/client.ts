import { AIProvider } from '@/types';

// ─── API Keys ──────────────────────────────────────────────────────

const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || '';
const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY || '';
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || '';

// ─── Model Config ──────────────────────────────────────────────────

const MODEL_MAP: Record<string, { provider: AIProvider; modelId: string }> = {
  'claude-sonnet-4-6': { provider: 'anthropic', modelId: 'claude-sonnet-4-6' },
  'gemini-2.5-flash': { provider: 'google', modelId: 'gemini-2.5-flash' },
};

// Fallback provider order
const PROVIDER_PRIORITY: AIProvider[] = ['anthropic', 'google', 'openrouter'];

function getAvailableProvider(): AIProvider {
  if (ANTHROPIC_API_KEY) return 'anthropic';
  if (GOOGLE_API_KEY) return 'google';
  if (OPENROUTER_API_KEY) return 'openrouter';
  throw new Error('No AI API keys configured. Set ANTHROPIC_API_KEY, GOOGLE_API_KEY, or OPENROUTER_API_KEY.');
}

// ─── Main Entry Points ─────────────────────────────────────────────

export interface GenerateOptions {
  model?: string;          // model ID like 'claude-sonnet-4-6'
  systemPrompt?: string;   // system-level instructions
  maxTokens?: number;      // default 800
  temperature?: number;    // default 0.8
}

/**
 * Generate text from an AI model.
 * If model is specified, routes to the correct provider.
 * If not, uses the first available provider.
 */
export async function generateText(
  prompt: string,
  options: GenerateOptions = {}
): Promise<string> {
  const { model, systemPrompt, maxTokens = 800, temperature = 0.8 } = options;

  let provider: AIProvider;
  let modelId: string;

  if (model && MODEL_MAP[model]) {
    provider = MODEL_MAP[model].provider;
    modelId = MODEL_MAP[model].modelId;
  } else {
    provider = getAvailableProvider();
    modelId = provider === 'anthropic' ? 'claude-sonnet-4-6'
            : provider === 'google' ? 'gemini-2.5-flash'
            : 'google/gemini-2.5-flash-preview-05-20';
  }

  switch (provider) {
    case 'anthropic':
      return callClaude(prompt, modelId, systemPrompt, maxTokens, temperature);
    case 'google':
      return callGemini(prompt, modelId, systemPrompt, maxTokens, temperature);
    case 'openrouter':
      return callOpenRouter(prompt, modelId, systemPrompt, maxTokens, temperature);
  }
}

/**
 * Generate structured JSON from an AI model.
 * Wraps generateText with JSON parsing + retry.
 */
export async function generateJSON<T>(
  prompt: string,
  options: GenerateOptions = {}
): Promise<T> {
  const fullPrompt = `${prompt}\n\nRespond ONLY with valid JSON. No markdown, no explanation, no code fences.`;
  const text = await generateText(fullPrompt, options);

  // Try to extract JSON from the response
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error(`AI did not return valid JSON: ${text.slice(0, 200)}`);
  }
  return JSON.parse(jsonMatch[0]) as T;
}

// ─── Provider Implementations ──────────────────────────────────────

async function callClaude(
  prompt: string,
  model: string,
  systemPrompt?: string,
  maxTokens = 800,
  temperature = 0.8
): Promise<string> {
  if (!ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY not configured');

  const body: Record<string, unknown> = {
    model,
    max_tokens: maxTokens,
    temperature,
    messages: [{ role: 'user', content: prompt }],
  };
  if (systemPrompt) {
    body.system = systemPrompt;
  }

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Anthropic API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const text = data.content?.[0]?.text;
  if (!text) throw new Error('Anthropic returned empty response');
  return text;
}

async function callGemini(
  prompt: string,
  model: string,
  systemPrompt?: string,
  maxTokens = 800,
  temperature = 0.8
): Promise<string> {
  if (!GOOGLE_API_KEY) throw new Error('GOOGLE_API_KEY not configured');

  const contents: Array<{ role: string; parts: Array<{ text: string }> }> = [];
  if (systemPrompt) {
    contents.push({ role: 'user', parts: [{ text: systemPrompt }] });
    contents.push({ role: 'model', parts: [{ text: 'Understood. I will follow those instructions.' }] });
  }
  contents.push({ role: 'user', parts: [{ text: prompt }] });

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GOOGLE_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents,
        generationConfig: {
          maxOutputTokens: maxTokens,
          temperature,
        },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini returned empty response');
  return text;
}

async function callOpenRouter(
  prompt: string,
  model: string,
  systemPrompt?: string,
  maxTokens = 800,
  temperature = 0.8
): Promise<string> {
  if (!OPENROUTER_API_KEY) throw new Error('OPENROUTER_API_KEY not configured');

  const messages: Array<{ role: string; content: string }> = [];
  if (systemPrompt) {
    messages.push({ role: 'system', content: systemPrompt });
  }
  messages.push({ role: 'user', content: prompt });

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: maxTokens,
      temperature,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenRouter API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error('OpenRouter returned empty response');
  return text;
}
