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

// ─── Tool Use ─────────────────────────────────────────────────────

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  execute: (args: Record<string, string>) => string;
}

/**
 * Generate text with optional tool use.
 * The model may call tools 0+ times before producing a final text response.
 */
export async function generateWithTools(
  prompt: string,
  tools: ToolDefinition[],
  options: GenerateOptions = {}
): Promise<string> {
  if (tools.length === 0) return generateText(prompt, options);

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
      return callClaudeWithTools(prompt, modelId, tools, systemPrompt, maxTokens, temperature);
    case 'google':
      return callGeminiWithTools(prompt, modelId, tools, systemPrompt, maxTokens, temperature);
    case 'openrouter':
      return callOpenRouterWithTools(prompt, modelId, tools, systemPrompt, maxTokens, temperature);
  }
}

async function callClaudeWithTools(
  prompt: string,
  model: string,
  tools: ToolDefinition[],
  systemPrompt?: string,
  maxTokens = 800,
  temperature = 0.8
): Promise<string> {
  if (!ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY not configured');

  const claudeTools = tools.map(t => ({
    name: t.name,
    description: t.description,
    input_schema: { type: 'object' as const, properties: t.parameters },
  }));

  const messages: Array<{ role: string; content: unknown }> = [
    { role: 'user', content: prompt },
  ];

  try {
    // Tool loop — up to 3 rounds
    for (let i = 0; i < 3; i++) {
      const body: Record<string, unknown> = {
        model,
        max_tokens: maxTokens,
        temperature,
        messages,
        tools: claudeTools,
      };
      if (systemPrompt) body.system = systemPrompt;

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

      // Check if model wants to use a tool
      const toolUseBlock = data.content?.find((b: { type: string }) => b.type === 'tool_use');
      if (toolUseBlock) {
        const tool = tools.find(t => t.name === toolUseBlock.name);
        const toolResult = tool ? tool.execute(toolUseBlock.input) : 'Tool not found';

        // Add assistant response + tool result to messages
        messages.push({ role: 'assistant', content: data.content });
        messages.push({
          role: 'user',
          content: [{ type: 'tool_result', tool_use_id: toolUseBlock.id, content: toolResult }],
        });
        continue;
      }

      // No tool use — extract text
      const textBlock = data.content?.find((b: { type: string }) => b.type === 'text');
      return textBlock?.text || '';
    }
  } catch (e) {
    console.warn(`[Claude] Tool calling failed, falling back to plain text:`, e);
  }

  return callClaude(prompt, model, systemPrompt, maxTokens, temperature);
}

async function callGeminiWithTools(
  prompt: string,
  model: string,
  tools: ToolDefinition[],
  systemPrompt?: string,
  maxTokens = 800,
  temperature = 0.8
): Promise<string> {
  if (!GOOGLE_API_KEY) throw new Error('GOOGLE_API_KEY not configured');

  // Gemini requires fully-typed parameter schemas with required fields
  const functionDeclarations = tools.map(t => {
    const properties: Record<string, { type: string; description: string }> = {};
    for (const [key, val] of Object.entries(t.parameters)) {
      const v = val as { type?: string; description?: string };
      properties[key] = {
        type: (v.type || 'string').toUpperCase(),
        description: v.description || key,
      };
    }
    return {
      name: t.name,
      description: t.description,
      parameters: {
        type: 'OBJECT' as const,
        properties,
        required: Object.keys(properties),
      },
    };
  });

  const contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> = [];
  if (systemPrompt) {
    contents.push({ role: 'user', parts: [{ text: systemPrompt }] });
    contents.push({ role: 'model', parts: [{ text: 'Understood.' }] });
  }
  contents.push({ role: 'user', parts: [{ text: prompt }] });

  try {
    for (let i = 0; i < 3; i++) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GOOGLE_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents,
            tools: [{ functionDeclarations }],
            generationConfig: { maxOutputTokens: maxTokens, temperature },
          }),
        }
      );

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini API error ${res.status}: ${errText}`);
      }

      const data = await res.json();
      const parts = data.candidates?.[0]?.content?.parts || [];

      const fnCall = parts.find((p: { functionCall?: unknown }) => p.functionCall);
      if (fnCall) {
        const tool = tools.find(t => t.name === fnCall.functionCall.name);
        const toolResult = tool ? tool.execute(fnCall.functionCall.args || {}) : 'Tool not found';

        contents.push({ role: 'model', parts });
        contents.push({
          role: 'user',
          parts: [{ functionResponse: { name: fnCall.functionCall.name, response: { result: toolResult } } }],
        });
        continue;
      }

      const textPart = parts.find((p: { text?: string }) => p.text);
      return textPart?.text || '';
    }
  } catch (e) {
    // If tool calling fails for any reason, fall back to plain text generation
    console.warn(`[Gemini] Tool calling failed, falling back to plain text:`, e);
  }

  return callGemini(prompt, model, systemPrompt, maxTokens, temperature);
}

async function callOpenRouterWithTools(
  prompt: string,
  model: string,
  tools: ToolDefinition[],
  systemPrompt?: string,
  maxTokens = 800,
  temperature = 0.8
): Promise<string> {
  if (!OPENROUTER_API_KEY) throw new Error('OPENROUTER_API_KEY not configured');

  const openaiTools = tools.map(t => ({
    type: 'function' as const,
    function: {
      name: t.name,
      description: t.description,
      parameters: { type: 'object' as const, properties: t.parameters },
    },
  }));

  const messages: Array<{ role: string; content?: string; tool_calls?: unknown[]; tool_call_id?: string }> = [];
  if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
  messages.push({ role: 'user', content: prompt });

  try {
    for (let i = 0; i < 3; i++) {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature, tools: openaiTools }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`OpenRouter API error ${res.status}: ${errText}`);
      }

      const data = await res.json();
      const choice = data.choices?.[0];

      if (choice?.message?.tool_calls?.length) {
        const tc = choice.message.tool_calls[0];
        const tool = tools.find(t => t.name === tc.function.name);
        const args = JSON.parse(tc.function.arguments || '{}');
        const toolResult = tool ? tool.execute(args) : 'Tool not found';

        messages.push(choice.message);
        messages.push({ role: 'tool' as string, content: toolResult, tool_call_id: tc.id });
        continue;
      }

      return choice?.message?.content || '';
    }
  } catch (e) {
    console.warn(`[OpenRouter] Tool calling failed, falling back to plain text:`, e);
  }

  return callOpenRouter(prompt, model, systemPrompt, maxTokens, temperature);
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
