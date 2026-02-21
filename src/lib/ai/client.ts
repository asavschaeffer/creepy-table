const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || '';
const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY || '';
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || '';

export type ModelProvider = 'claude' | 'gemini' | 'openrouter';

export const AVAILABLE_MODELS: { id: ModelProvider; label: string }[] = [
  { id: 'claude', label: 'Claude Sonnet 4.6' },
  { id: 'gemini', label: 'Gemini 2.5 Flash' },
  { id: 'openrouter', label: 'Gemini Flash (OpenRouter)' },
];

const MODELS = {
  claude: 'claude-sonnet-4-6',
  gemini: 'gemini-2.5-flash',
  openrouter: 'google/gemini-2.5-flash-preview-05-20', // free on openrouter
} as const;

// Round-robin between providers for variety
let callCount = 0;

function pickProvider(): ModelProvider {
  const providers: ModelProvider[] = [];
  if (ANTHROPIC_API_KEY) providers.push('claude');
  if (GOOGLE_API_KEY) providers.push('gemini');
  if (OPENROUTER_API_KEY) providers.push('openrouter');
  if (providers.length === 0) return 'claude'; // will hit fallback
  const provider = providers[callCount % providers.length];
  callCount++;
  return provider;
}

export async function generateText(
  prompt: string,
  provider?: ModelProvider
): Promise<string> {
  const chosen = provider || pickProvider();

  switch (chosen) {
    case 'claude':
      return await callClaude(prompt);
    case 'gemini':
      return await callGemini(prompt);
    case 'openrouter':
      return await callOpenRouter(prompt);
    default:
      return await callClaude(prompt);
  }
}

async function callClaude(prompt: string): Promise<string> {
  if (!ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY not configured');

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODELS.claude,
      max_tokens: 500,
      messages: [{ role: 'user', content: prompt }],
    }),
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

async function callGemini(prompt: string): Promise<string> {
  if (!GOOGLE_API_KEY) throw new Error('GOOGLE_API_KEY not configured');

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODELS.gemini}:generateContent?key=${GOOGLE_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          maxOutputTokens: 500,
          temperature: 0.8,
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

async function callOpenRouter(prompt: string): Promise<string> {
  if (!OPENROUTER_API_KEY) throw new Error('OPENROUTER_API_KEY not configured');

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODELS.openrouter,
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 500,
      temperature: 0.8,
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
