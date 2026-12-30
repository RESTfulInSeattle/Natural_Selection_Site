export const AI_PROVIDERS = {
  openai: {
    id: 'openai',
    label: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    models: ['gpt-4o-mini', 'gpt-4o', 'o4-mini'],
    keyPlaceholder: 'sk-...',
    requiresBaseUrl: false,
  },
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic (Claude)',
    defaultModel: 'claude-3-5-haiku-latest',
    models: ['claude-3-5-haiku-latest', 'claude-3-5-sonnet-latest'],
    keyPlaceholder: 'sk-ant-...',
    requiresBaseUrl: false,
  },
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-2.5-flash', 'gemini-2.5-pro'],
    keyPlaceholder: 'AIza...',
    requiresBaseUrl: false,
  },
  'openai-compatible': {
    id: 'openai-compatible',
    label: 'OpenAI-Compatible (OpenRouter / Ollama)',
    defaultModel: 'openai/gpt-4o-mini',
    models: ['openai/gpt-4o-mini', 'anthropic/claude-3.5-haiku', 'llama3.2'],
    keyPlaceholder: 'sk-or-... (or any token for local Ollama)',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    requiresBaseUrl: true,
  },
};

export const AI_MODES = {
  transitions: {
    id: 'transitions',
    label: 'Before & After',
    description: 'Suggest warm-up lead-ins, peak follow-ups, and left-field pivots for the active track.',
  },
  vibe: {
    id: 'vibe',
    label: 'Vibe / Room Search',
    description: 'Describe a room, BPM, mood, or genre blend to generate diggable track picks.',
  },
  'liner-notes': {
    id: 'liner-notes',
    label: 'Label & Scene Notes',
    description: 'Get crate-digger context on the label, scene lineage, and sister imprints.',
  },
  'crate-gaps': {
    id: 'crate-gaps',
    label: 'Crate Gap Analyzer',
    description: 'Analyze your session Crate Bag for energy/BPM gaps and suggest bridge tracks.',
  },
};

const BLOCKED_METADATA_HOSTS = new Set([
  '169.254.169.254',
  'metadata.google.internal',
  'metadata.goog',
]);

/**
 * Validates an optional custom OpenAI-compatible base URL.
 * Allows https:// endpoints and http://localhost or http://127.0.0.1 for local Ollama.
 */
export function validateCustomBaseUrl(rawUrl = '') {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) {
    return { valid: false, error: 'A base URL is required for OpenAI-compatible providers.' };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Base URL must be a valid http(s) URL.' };
  }

  const protocol = parsed.protocol.toLowerCase();
  const hostname = parsed.hostname.toLowerCase();

  if (BLOCKED_METADATA_HOSTS.has(hostname)) {
    return { valid: false, error: 'That base URL host is not allowed.' };
  }

  if (protocol === 'https:') {
    return { valid: true, url: trimmed };
  }

  if (protocol === 'http:' && (hostname === 'localhost' || hostname === '127.0.0.1')) {
    return { valid: true, url: trimmed };
  }

  return {
    valid: false,
    error: 'Base URL must use https:// (or http://localhost for local Ollama).',
  };
}

/**
 * Builds the system and user prompts for a DJ crate-digging AI request.
 */
export function buildDigAiPrompt({
  mode = 'transitions',
  track = null,
  labels = [],
  tags = [],
  credits = [],
  crateItems = [],
  prompt = '',
} = {}) {
  const systemPrompt = [
    'You are an encyclopedic underground & club DJ crate-digging partner for Natural Selection.',
    'Always recommend real, well-known or respected underground tracks (never invent fake songs).',
    'Return ONLY valid JSON matching this exact schema:',
    '{',
    '  "summary": "2-4 sentence DJ-focused briefing",',
    '  "notes": ["Up to 4 concise mixing tips, scene notes, or sister label leads"],',
    '  "recommendations": [',
    '    {',
    '      "category": "Warm-Up Lead-In | Peak Follow-Up | Left-Field Pivot | Vibe Pick | Bridge Track | Sister Label Cut",',
    '      "artist": "Artist Name",',
    '      "title": "Track Title",',
    '      "label": "Record Label (or empty string if unsure)",',
    '      "year": "YYYY (or empty string)",',
    '      "bpmEstimate": 124,',
    '      "why": "1 concise sentence explaining why it works in a DJ set"',
    '    }',
    '  ]',
    '}',
  ].join('\n');

  const labelNames = (Array.isArray(labels) ? labels : [])
    .map((l) => (typeof l === 'string' ? l : l?.name))
    .filter(Boolean);
  const tagList = (Array.isArray(tags) ? tags : []).filter(Boolean).slice(0, 8);
  const creditList = (Array.isArray(credits) ? credits : [])
    .map((c) => `${c.role}: ${c.name}`)
    .slice(0, 6);

  const trackContext = track?.title
    ? [
        `Active Track: ${track.artist || 'Unknown Artist'} – ${track.title}`,
        track.album ? `Release: ${track.album}` : '',
        track.year ? `Year: ${track.year}` : '',
        track.bpm ? `BPM: ${track.bpm}` : '',
        labelNames.length > 0 ? `Record Label(s): ${labelNames.join(', ')}` : '',
        tagList.length > 0 ? `Tags/Genres: ${tagList.join(', ')}` : '',
        creditList.length > 0 ? `Credits: ${creditList.join('; ')}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  if (mode === 'vibe') {
    const userPrompt = [
      `DJ Crate Request: "${String(prompt || '').trim()}"`,
      trackContext ? `\nOptional reference track currently loaded:\n${trackContext}` : '',
      '\nRecommend 6–8 real, diggable tracks (favoring Bandcamp/vinyl/club-friendly pressings) that nail this vibe, room energy, and tempo.',
    ]
      .filter(Boolean)
      .join('\n');
    return { systemPrompt, userPrompt };
  }

  if (mode === 'liner-notes') {
    const userPrompt = [
      trackContext || `Topic: ${String(prompt || '').trim()}`,
      '\nWrite concise crate-digger liner notes explaining the musical lineage, label identity, city/scene context, and sister labels to dig next.',
      'Include 5–6 real "Sister Label Cut" or era-defining companion tracks from adjacent imprints or collaborators.',
    ].join('\n');
    return { systemPrompt, userPrompt };
  }

  if (mode === 'crate-gaps') {
    const formattedCrate = (Array.isArray(crateItems) ? crateItems : [])
      .slice(0, 25)
      .map((item, idx) => {
        const meta = [item.label, item.year, item.bpm ? `${item.bpm} BPM` : '']
          .filter(Boolean)
          .join(', ');
        return `${idx + 1}. ${item.artist || 'Unknown'} – ${item.title}${meta ? ` (${meta})` : ''}`;
      })
      .join('\n');

    const userPrompt = [
      'Current Session Crate Bag:',
      formattedCrate || '(empty)',
      prompt ? `\nDJ Note: ${String(prompt).trim()}` : '',
      '\nAnalyze the flow, tempo range, and energy arc of this crate. Identify gaps or abrupt jumps, and recommend 5–6 real "Bridge Track" picks that connect these records smoothly in a DJ set.',
    ]
      .filter(Boolean)
      .join('\n');
    return { systemPrompt, userPrompt };
  }

  // Default: 'transitions' ("Before & After")
  const userPrompt = [
    trackContext,
    prompt ? `\nExtra DJ direction: ${String(prompt).trim()}` : '',
    '\nPlan DJ set transitions around this track. Return exactly 6–9 recommendations split across:',
    '- 2–3 "Warm-Up Lead-In" tracks that mix cleanly into it',
    '- 2–3 "Peak Follow-Up" tracks that lift or sustain energy out of it',
    '- 2–3 "Left-Field Pivot" tracks for an unexpected but mixable genre/vibe turn',
  ]
    .filter(Boolean)
    .join('\n');

  return { systemPrompt, userPrompt };
}

/**
 * Parses LLM output into a normalized crate suggestion payload,
 * stripping markdown fences and falling back gracefully to plain text.
 */
export function parseAiCrateResponse(rawText = '') {
  const cleaned = String(rawText || '').trim();
  if (!cleaned) {
    return { summary: '', notes: [], recommendations: [] };
  }

  let candidate = cleaned;
  const fencedMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch && fencedMatch[1]) {
    candidate = fencedMatch[1].trim();
  } else {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      candidate = cleaned.slice(firstBrace, lastBrace + 1);
    }
  }

  try {
    const parsed = JSON.parse(candidate);
    const summary = typeof parsed?.summary === 'string' ? parsed.summary.trim() : '';
    const notes = Array.isArray(parsed?.notes)
      ? parsed.notes
          .map((n) => String(n || '').trim())
          .filter(Boolean)
          .slice(0, 6)
      : [];
    const recommendations = Array.isArray(parsed?.recommendations)
      ? parsed.recommendations
          .filter((r) => r && typeof r.title === 'string' && r.title.trim())
          .slice(0, 10)
          .map((r, idx) => {
            const artist = String(r.artist || '').trim();
            const title = String(r.title || '').trim();
            const combined = [artist, title].filter(Boolean).join(' ');
            const bpmNum = Number(r.bpmEstimate || r.bpm || 0);
            return {
              id: `ai-rec-${idx}-${artist.toLowerCase()}-${title.toLowerCase()}`.replace(
                /[^a-z0-9-]+/g,
                '-'
              ),
              category: String(r.category || 'Crate Pick').trim(),
              artist,
              title,
              label: String(r.label || '').trim(),
              year: String(r.year || '').trim().slice(0, 4),
              bpmEstimate: Number.isFinite(bpmNum) && bpmNum > 40 && bpmNum < 240 ? Math.round(bpmNum) : null,
              why: String(r.why || '').trim(),
              bandcampSearchUrl: `https://bandcamp.com/search?q=${encodeURIComponent(combined)}&item_type=t`,
              discogsSearchUrl: `https://www.discogs.com/search/?q=${encodeURIComponent(combined)}&type=all`,
            };
          })
      : [];

    return { summary, notes, recommendations };
  } catch {
    return {
      summary: cleaned.slice(0, 1500),
      notes: [],
      recommendations: [],
    };
  }
}

async function fetchWithTimeout(url, options, timeoutMs, fetchImpl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Executes a BYOK LLM request against OpenAI, Anthropic, Google Gemini, or an OpenAI-compatible endpoint.
 * Never logs or persists the caller's API key.
 */
export async function runDigThisAi({
  provider = 'openai',
  apiKey = '',
  model = '',
  baseUrl = '',
  mode = 'transitions',
  track = null,
  labels = [],
  tags = [],
  credits = [],
  crateItems = [],
  prompt = '',
  timeoutMs = 25000,
  fetchImpl = fetch,
} = {}) {
  const providerConfig = AI_PROVIDERS[provider];
  if (!providerConfig) {
    throw new Error(`Unsupported AI provider: ${provider}`);
  }

  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('An LLM API key is required.');
  }

  if (!AI_MODES[mode]) {
    throw new Error(`Unsupported AI digging mode: ${mode}`);
  }

  const resolvedModel = String(model || '').trim() || providerConfig.defaultModel;
  const { systemPrompt, userPrompt } = buildDigAiPrompt({
    mode,
    track,
    labels,
    tags,
    credits,
    crateItems,
    prompt,
  });

  let rawText = '';

  if (provider === 'openai' || provider === 'openai-compatible') {
    let endpointBase = 'https://api.openai.com/v1';
    if (provider === 'openai-compatible') {
      const check = validateCustomBaseUrl(baseUrl || providerConfig.defaultBaseUrl);
      if (!check.valid) {
        throw new Error(check.error);
      }
      endpointBase = check.url;
    }

    const body = {
      model: resolvedModel,
      temperature: 0.7,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    };
    if (provider === 'openai') {
      body.response_format = { type: 'json_object' };
    }

    const res = await fetchWithTimeout(
      `${endpointBase}/chat/completions`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cleanKey}`,
        },
        body: JSON.stringify(body),
      },
      timeoutMs,
      fetchImpl
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const upstreamMsg = data?.error?.message || `Provider returned HTTP ${res.status}`;
      throw new Error(upstreamMsg);
    }

    rawText = data?.choices?.[0]?.message?.content || '';
  } else if (provider === 'anthropic') {
    const res = await fetchWithTimeout(
      'https://api.anthropic.com/v1/messages',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': cleanKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: resolvedModel,
          max_tokens: 1400,
          system: systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
        }),
      },
      timeoutMs,
      fetchImpl
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const upstreamMsg = data?.error?.message || `Anthropic returned HTTP ${res.status}`;
      throw new Error(upstreamMsg);
    }

    rawText = Array.isArray(data?.content)
      ? data.content
          .filter((block) => block?.type === 'text')
          .map((block) => block.text)
          .join('\n')
      : '';
  } else if (provider === 'gemini') {
    const res = await fetchWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        resolvedModel
      )}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': cleanKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.7,
            responseMimeType: 'application/json',
          },
        }),
      },
      timeoutMs,
      fetchImpl
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const upstreamMsg = data?.error?.message || `Gemini returned HTTP ${res.status}`;
      throw new Error(upstreamMsg);
    }

    rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  }

  const parsed = parseAiCrateResponse(rawText);
  return {
    provider,
    model: resolvedModel,
    mode,
    ...parsed,
  };
}
