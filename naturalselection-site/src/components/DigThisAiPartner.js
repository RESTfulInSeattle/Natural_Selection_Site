'use client';

import { useState, useCallback } from 'react';
import { AI_PROVIDERS, AI_MODES } from '@/lib/digThisAi';

const AI_CONFIG_STORAGE_KEY = 'ns-dig-this-ai-config';
const AI_KEY_STORAGE_KEY = 'ns-dig-this-ai-key';

const VIBE_EXAMPLES = [
  '122 BPM smoky late-night Chicago house with dub chords for a 2am room',
  '172 BPM rolling liquid drum & bass with warm Rhodes and soulful vocals',
  '116 BPM cosmic nu-disco and boogie edits for a sunset rooftop warm-up',
  '130 BPM UK garage & broken beat heaters for a basement club',
];

function readStoredConfig() {
  if (typeof window === 'undefined') {
    return {
      provider: 'openai',
      model: AI_PROVIDERS.openai.defaultModel,
      baseUrl: AI_PROVIDERS['openai-compatible'].defaultBaseUrl,
      rememberKey: false,
    };
  }
  try {
    const raw = window.localStorage.getItem(AI_CONFIG_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const provider = AI_PROVIDERS[parsed?.provider] ? parsed.provider : 'openai';
    return {
      provider,
      model: parsed?.model || AI_PROVIDERS[provider].defaultModel,
      baseUrl: parsed?.baseUrl || AI_PROVIDERS['openai-compatible'].defaultBaseUrl,
      rememberKey: Boolean(parsed?.rememberKey),
    };
  } catch {
    return {
      provider: 'openai',
      model: AI_PROVIDERS.openai.defaultModel,
      baseUrl: AI_PROVIDERS['openai-compatible'].defaultBaseUrl,
      rememberKey: false,
    };
  }
}

function readStoredApiKey() {
  if (typeof window === 'undefined') return '';
  try {
    return (
      window.sessionStorage.getItem(AI_KEY_STORAGE_KEY) ||
      window.localStorage.getItem(AI_KEY_STORAGE_KEY) ||
      ''
    );
  } catch {
    return '';
  }
}

export default function DigThisAiPartner({
  id = 'dig-ai-partner',
  isOpen: controlledOpen,
  onToggleOpen,
  activeTrack = null,
  labels = [],
  credits = [],
  crateItems = [],
  isTrackInCrate,
  onToggleCrateItem,
  onDigTrack,
}) {
  const initialConfig = readStoredConfig();
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = typeof controlledOpen === 'boolean' ? controlledOpen : internalOpen;
  const toggleOpen = () => {
    if (onToggleOpen) {
      onToggleOpen(!isOpen);
    } else {
      setInternalOpen((prev) => !prev);
    }
  };
  const [showKeySettings, setShowKeySettings] = useState(() => !readStoredApiKey());

  const [provider, setProvider] = useState(initialConfig.provider);
  const [model, setModel] = useState(initialConfig.model);
  const [baseUrl, setBaseUrl] = useState(initialConfig.baseUrl);
  const [rememberKey, setRememberKey] = useState(initialConfig.rememberKey);
  const [apiKey, setApiKey] = useState(() => readStoredApiKey());
  const [showKeyText, setShowKeyText] = useState(false);

  const [mode, setMode] = useState('vibe');
  const [promptInput, setPromptInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [aiResult, setAiResult] = useState(null);

  const providerConfig = AI_PROVIDERS[provider] || AI_PROVIDERS.openai;
  const hasKey = Boolean(apiKey.trim());

  const persistSettings = useCallback(
    (nextProvider, nextModel, nextBaseUrl, nextRemember, nextKey) => {
      if (typeof window === 'undefined') return;
      try {
        window.localStorage.setItem(
          AI_CONFIG_STORAGE_KEY,
          JSON.stringify({
            provider: nextProvider,
            model: nextModel,
            baseUrl: nextBaseUrl,
            rememberKey: nextRemember,
          })
        );

        const cleanKey = String(nextKey || '').trim();
        window.sessionStorage.removeItem(AI_KEY_STORAGE_KEY);
        window.localStorage.removeItem(AI_KEY_STORAGE_KEY);

        if (cleanKey) {
          if (nextRemember) {
            window.localStorage.setItem(AI_KEY_STORAGE_KEY, cleanKey);
          } else {
            window.sessionStorage.setItem(AI_KEY_STORAGE_KEY, cleanKey);
          }
        }
      } catch {
        // Ignore storage quota errors
      }
    },
    []
  );

  const handleProviderChange = (nextProvider) => {
    const nextCfg = AI_PROVIDERS[nextProvider] || AI_PROVIDERS.openai;
    setProvider(nextProvider);
    setModel(nextCfg.defaultModel);
    persistSettings(nextProvider, nextCfg.defaultModel, baseUrl, rememberKey, apiKey);
  };

  const handleSaveKeySettings = (e) => {
    e.preventDefault();
    persistSettings(provider, model, baseUrl, rememberKey, apiKey);
    if (apiKey.trim()) {
      setShowKeySettings(false);
      setErrorMsg('');
    }
  };

  const handleClearKey = () => {
    setApiKey('');
    persistSettings(provider, model, baseUrl, false, '');
    setRememberKey(false);
    setShowKeySettings(true);
  };

  const runAiMode = async (requestedMode = mode, overridePrompt = null) => {
    const activePrompt = overridePrompt !== null ? overridePrompt : promptInput;
    if (!apiKey.trim()) {
      setShowKeySettings(true);
      setErrorMsg('Enter your own LLM API key above to run the AI Crate Partner.');
      return;
    }

    if (requestedMode === 'vibe' && !activePrompt.trim()) {
      setErrorMsg('Describe a vibe, BPM, room energy, or genre blend to search.');
      return;
    }

    if ((requestedMode === 'transitions' || requestedMode === 'liner-notes') && !activeTrack?.title) {
      setErrorMsg('Dig a track first, or switch to Vibe / Room Search.');
      return;
    }

    if (requestedMode === 'crate-gaps' && crateItems.length === 0) {
      setErrorMsg('Add at least one track to your Crate Bag before analyzing gaps.');
      return;
    }

    persistSettings(provider, model, baseUrl, rememberKey, apiKey);
    setIsLoading(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/dj-tools/dig-this/ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-llm-api-key': apiKey.trim(),
        },
        body: JSON.stringify({
          provider,
          model: model.trim() || providerConfig.defaultModel,
          baseUrl: provider === 'openai-compatible' ? baseUrl.trim() : '',
          mode: requestedMode,
          prompt: activePrompt.trim(),
          track: activeTrack
            ? {
                title: activeTrack.title,
                artist: activeTrack.artist,
                album: activeTrack.album,
                year: activeTrack.year,
                bpm: activeTrack.bpm,
              }
            : null,
          labels: labels.map((l) => l.name).filter(Boolean),
          tags: activeTrack?.tags || [],
          credits: credits.slice(0, 6),
          crateItems: crateItems.slice(0, 25),
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || 'AI Crate Partner request failed.');
      }

      setAiResult(payload);
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to reach your LLM provider right now.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div id={id} className="theme-card-glass rounded-2xl p-5 sm:p-6 scroll-mt-24">
      {/* Collapsible Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30">
            BYOK AI
          </span>
          <h2 className="text-base sm:text-lg font-bold theme-heading">
            AI Crate Partner
          </h2>
          {hasKey ? (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
              {providerConfig.label} Connected
            </span>
          ) : (
            <span className="text-xs theme-muted">
              Bring your own OpenAI, Claude, Gemini, or OpenRouter/Ollama key
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isOpen && (
            <button
              type="button"
              onClick={() => setShowKeySettings((prev) => !prev)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold theme-card-subtle theme-heading hover:opacity-85 cursor-pointer"
            >
              {showKeySettings ? 'Hide Key Settings' : 'API Key Settings'}
            </button>
          )}
          <button
            type="button"
            onClick={toggleOpen}
            aria-expanded={isOpen}
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold brand-icon-glass hover:opacity-85 cursor-pointer"
          >
            {isOpen ? 'Collapse' : 'Open AI Partner'}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="mt-5 pt-5 border-t border-slate-900/10 dark:border-white/10 space-y-5">
          {/* BYOK Settings Panel */}
          {showKeySettings && (
            <form
              onSubmit={handleSaveKeySettings}
              className="theme-card-subtle rounded-xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold theme-heading">
                    Your LLM API Key (Bring Your Own Key)
                  </h3>
                  <p className="text-xs theme-muted mt-0.5">
                    Stored only in your browser and forwarded per-request via header. Never persisted or logged on our servers.
                  </p>
                </div>
                {hasKey && (
                  <button
                    type="button"
                    onClick={handleClearKey}
                    className="text-xs font-semibold text-red-600 dark:text-red-400 underline hover:opacity-80 cursor-pointer"
                  >
                    Clear Saved Key
                  </button>
                )}
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="dig-ai-provider"
                    className="block text-[11px] font-semibold uppercase tracking-wider theme-muted mb-1"
                  >
                    Provider
                  </label>
                  <select
                    id="dig-ai-provider"
                    value={provider}
                    onChange={(e) => handleProviderChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white/85 dark:bg-black/45 border border-slate-900/15 dark:border-white/15 text-xs sm:text-sm theme-heading"
                  >
                    {Object.values(AI_PROVIDERS).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="dig-ai-model"
                    className="block text-[11px] font-semibold uppercase tracking-wider theme-muted mb-1"
                  >
                    Model
                  </label>
                  <input
                    id="dig-ai-model"
                    type="text"
                    list="dig-ai-model-suggestions"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder={providerConfig.defaultModel}
                    className="w-full px-3 py-2 rounded-lg bg-white/85 dark:bg-black/45 border border-slate-900/15 dark:border-white/15 text-xs sm:text-sm theme-heading"
                  />
                  <datalist id="dig-ai-model-suggestions">
                    {providerConfig.models.map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label
                    htmlFor="dig-ai-key"
                    className="block text-[11px] font-semibold uppercase tracking-wider theme-muted mb-1"
                  >
                    API Key
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      id="dig-ai-key"
                      type={showKeyText ? 'text' : 'password'}
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder={providerConfig.keyPlaceholder}
                      autoComplete="off"
                      className="min-w-0 flex-1 px-3 py-2 rounded-lg bg-white/85 dark:bg-black/45 border border-slate-900/15 dark:border-white/15 text-xs sm:text-sm theme-heading"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKeyText((prev) => !prev)}
                      className="px-2.5 py-2 rounded-lg text-xs font-semibold theme-card-subtle theme-muted cursor-pointer"
                    >
                      {showKeyText ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
              </div>

              {providerConfig.requiresBaseUrl && (
                <div>
                  <label
                    htmlFor="dig-ai-baseurl"
                    className="block text-[11px] font-semibold uppercase tracking-wider theme-muted mb-1"
                  >
                    OpenAI-Compatible Base URL
                  </label>
                  <input
                    id="dig-ai-baseurl"
                    type="url"
                    value={baseUrl}
                    onChange={(e) => setBaseUrl(e.target.value)}
                    placeholder="https://openrouter.ai/api/v1 or http://localhost:11434/v1"
                    className="w-full px-3 py-2 rounded-lg bg-white/85 dark:bg-black/45 border border-slate-900/15 dark:border-white/15 text-xs sm:text-sm theme-heading"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-xs theme-body cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberKey}
                    onChange={(e) => setRememberKey(e.target.checked)}
                    className="rounded"
                  />
                  <span>Remember key in localStorage (unchecked = session only)</span>
                </label>

                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl brand-btn-glass text-xs font-bold cursor-pointer"
                >
                  Save Key Settings
                </button>
              </div>
            </form>
          )}

          {/* Mode Selector Pills */}
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="AI digging modes">
            {Object.values(AI_MODES).map((m) => {
              const isSelected = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setMode(m.id);
                    setErrorMsg('');
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? 'brand-pill-active'
                      : 'theme-card-subtle theme-body hover:opacity-80'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          <p className="text-xs theme-muted">{AI_MODES[mode]?.description}</p>

          {/* Prompt & Run Row */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="dig-ai-prompt"
              aria-label="AI crate prompt"
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  runAiMode(mode);
                }
              }}
              placeholder={
                mode === 'vibe'
                  ? 'Describe room, BPM, mood, or genre blend (e.g. "124 BPM hypnotic Detroit house")...'
                  : mode === 'crate-gaps'
                    ? 'Optional goal for your Crate Bag (e.g. "smooth 2-hour opening set")...'
                    : `Optional direction for ${activeTrack?.title || 'active track'}...`
              }
              className="flex-1 px-4 py-2.5 rounded-xl bg-white/85 dark:bg-black/45 border border-slate-900/15 dark:border-white/15 text-xs sm:text-sm theme-heading placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
            <button
              type="button"
              disabled={isLoading}
              onClick={() => runAiMode(mode)}
              className="px-5 py-2.5 rounded-xl brand-btn-glass text-xs sm:text-sm font-bold disabled:opacity-60 shrink-0 cursor-pointer"
            >
              {isLoading ? 'Digging with AI...' : `Run ${AI_MODES[mode]?.label}`}
            </button>
          </div>

          {/* Example Vibe Chips */}
          {mode === 'vibe' && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="theme-muted font-semibold">Try a vibe:</span>
              {VIBE_EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => {
                    setPromptInput(example);
                    if (hasKey) {
                      runAiMode('vibe', example);
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg theme-card-subtle theme-body hover:opacity-80 cursor-pointer text-left"
                >
                  {example}
                </button>
              ))}
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl px-4 py-3 text-xs sm:text-sm bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          {/* AI Results Display */}
          {aiResult && !isLoading && (
            <div className="space-y-4 pt-2">
              {aiResult.summary && (
                <div className="theme-card-subtle rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono theme-muted">
                    <span>
                      {AI_MODES[aiResult.mode]?.label || 'AI Crate Notes'} • {aiResult.model}
                    </span>
                  </div>
                  <p className="text-sm theme-body leading-relaxed">{aiResult.summary}</p>
                  {Array.isArray(aiResult.notes) && aiResult.notes.length > 0 && (
                    <ul className="list-disc pl-5 space-y-1 text-xs theme-muted pt-1">
                      {aiResult.notes.map((note, idx) => (
                        <li key={idx}>{note}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {Array.isArray(aiResult.recommendations) && aiResult.recommendations.length > 0 && (
                <div className="grid sm:grid-cols-2 gap-3">
                  {aiResult.recommendations.map((rec) => {
                    const inCrate = isTrackInCrate?.(rec.artist, rec.title);
                    return (
                      <div
                        key={rec.id}
                        className="theme-card-subtle rounded-xl p-3.5 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30">
                              {rec.category}
                            </span>
                            {rec.bpmEstimate && (
                              <span className="text-[11px] font-mono theme-muted">
                                ~{rec.bpmEstimate} BPM
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-bold theme-heading">
                            {rec.artist ? `${rec.artist} – ${rec.title}` : rec.title}
                          </div>
                          {(rec.label || rec.year) && (
                            <div className="text-[11px] theme-muted">
                              {[rec.label, rec.year].filter(Boolean).join(' • ')}
                            </div>
                          )}
                          {rec.why && (
                            <p className="text-xs theme-body leading-relaxed pt-0.5">{rec.why}</p>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-900/10 dark:border-white/10">
                          <a
                            href={rec.bandcampSearchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-semibold text-cyan-700 dark:text-cyan-300 hover:underline"
                          >
                            Bandcamp ↗
                          </a>

                          <div className="flex items-center gap-1.5">
                            {onToggleCrateItem && (
                              <button
                                type="button"
                                onClick={() =>
                                  onToggleCrateItem({
                                    title: rec.title,
                                    artist: rec.artist,
                                    label: rec.label,
                                    year: rec.year,
                                    bpm: rec.bpmEstimate,
                                    bandcampUrl: rec.bandcampSearchUrl,
                                    discogsUrl: rec.discogsSearchUrl,
                                  })
                                }
                                className={`px-2 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                                  inCrate
                                    ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-500/35'
                                    : 'theme-card-subtle theme-heading hover:opacity-80'
                                }`}
                              >
                                {inCrate ? '✓ In Crate' : '+ Crate'}
                              </button>
                            )}
                            {onDigTrack && (
                              <button
                                type="button"
                                onClick={() => onDigTrack(rec.title, rec.artist)}
                                className="px-2.5 py-1 rounded-lg text-xs font-semibold brand-icon-glass hover:opacity-80 cursor-pointer"
                              >
                                Dig
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
