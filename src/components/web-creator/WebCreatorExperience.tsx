import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Globe,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { BrandWordmark } from '../BrandWordmark';
import {
  detectSearchInputKind,
  loadWebCreatorState,
  saveWebCreatorState,
  validateSearchInput,
  type WebCreatorPersistedState,
  type WebCreatorProject,
} from '@/lib/web-creator-store';
import { WebCreatorEditor } from './WebCreatorEditor';

interface WebCreatorExperienceProps {
  onBackToHome: () => void;
}

export const WebCreatorExperience: React.FC<WebCreatorExperienceProps> = ({
  onBackToHome,
}) => {
  const [persisted, setPersisted] = useState<WebCreatorPersistedState>(() =>
    loadWebCreatorState()
  );
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const stageTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveWebCreatorState(persisted);
  }, [persisted]);

  useEffect(() => {
    if (persisted.view === 'landing') {
      const timer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [persisted.view]);

  useEffect(() => {
    return () => {
      if (stageTimerRef.current) {
        window.clearTimeout(stageTimerRef.current);
      }
    };
  }, []);

  const clearStageTimers = () => {
    if (stageTimerRef.current) {
      window.clearTimeout(stageTimerRef.current);
      stageTimerRef.current = null;
    }
  };

  const processInput = async (mode: 'url' | 'prompt' | 'html', input: string) => {
    setIsLoading(true);
    setErrorMessage(null);
    clearStageTimers();

    if (mode === 'url') {
      setLoadingStage('Connecting to website...');
      stageTimerRef.current = window.setTimeout(() => {
        setLoadingStage('Importing layout and styles...');
      }, 1400);
    } else if (mode === 'html') {
      setLoadingStage('Preparing your HTML project...');
    } else {
      setLoadingStage('Understanding your requirements...');
      stageTimerRef.current = window.setTimeout(() => {
        setLoadingStage('Designing your website...');
      }, 1600);
    }

    try {
      const response = await fetch('/api/web-creator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, input }),
      });

      const data = await response.json().catch(() => ({}));
      clearStageTimers();

      if (!response.ok || !data?.ok || typeof data?.html !== 'string') {
        setErrorMessage(
          data?.error ||
            'Unable to process your request right now. Please check your input and try again.'
        );
        setIsLoading(false);
        setLoadingStage('');
        return;
      }

      setLoadingStage('Loading your editor...');

      const newProject: WebCreatorProject = {
        id: `wc_${Date.now()}`,
        title: typeof data.title === 'string' && data.title.trim() ? data.title.trim() : 'Untitled Website',
        mode: data.mode || mode,
        sourceUrl: typeof data.sourceUrl === 'string' ? data.sourceUrl : undefined,
        prompt: typeof data.prompt === 'string' ? data.prompt : undefined,
        html: data.html,
        customCss: '',
        updatedAt: Date.now(),
        savedAt: Date.now(),
      };

      setPersisted((prev) => ({
        ...prev,
        view: 'editor',
        activeProject: newProject,
      }));
      setIsLoading(false);
      setLoadingStage('');
    } catch (err: any) {
      clearStageTimers();
      setIsLoading(false);
      setLoadingStage('');
      setErrorMessage(
        err?.message
          ? `Connection error: ${err.message}. Please retry.`
          : 'Could not reach the Web Creator service. Please try again.'
      );
    }
  };

  const handleSearchSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isLoading) return;

    const validation = validateSearchInput(persisted.searchInput);
    if (!validation.valid) {
      setErrorMessage(validation.error);
      searchInputRef.current?.focus();
      return;
    }

    await processInput(validation.kind, validation.value);
  };

  const handleRetry = () => {
    void handleSearchSubmit();
  };

  const detectedKind = detectSearchInputKind(persisted.searchInput);

  return (
    <div
      data-lenis-prevent
      className="fixed inset-0 z-50 h-dvh w-screen overflow-hidden bg-[#050505] text-[#F1F3F4] font-sans"
    >
      <AnimatePresence mode="wait">
        {persisted.view === 'editor' && persisted.activeProject ? (
          <motion.div
            key="editor"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="h-full w-full"
          >
            <WebCreatorEditor
              project={persisted.activeProject}
              onChangeProject={(updated) =>
                setPersisted((prev) => ({
                  ...prev,
                  activeProject: updated,
                }))
              }
              onBackToLanding={() => {
                setErrorMessage(null);
                setPersisted((prev) => ({
                  ...prev,
                  view: 'landing',
                }));
              }}
            />
          </motion.div>
        ) : (
          <motion.div
            key="landing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex h-full w-full flex-col overflow-y-auto bg-[#050505]"
          >
            {/* Subtle ambient aurora background */}
            <div
              aria-hidden="true"
              className="pointer-events-none fixed inset-0 overflow-hidden"
            >
              <div className="f13-aurora-layer-ambient absolute -top-40 left-1/2 h-[520px] w-[780px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(0,194,168,0.14),rgba(23,154,157,0.05)_45%,transparent_72%)] blur-3xl" />
            </div>

            {/* Top Navigation Bar */}
            <header className="relative z-10 flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5 sm:px-8 lg:px-10">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={onBackToHome}
                  className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00C2A8]"
                  aria-label="Return to F13 Technologies homepage"
                >
                  <BrandWordmark tone="light" />
                </button>
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#00C2A8]/30 bg-[#00C2A8]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#5FB7BB]">
                  <Sparkles className="h-3 w-3 text-[#00C2A8]" />
                  Web Creator
                </span>
              </div>

              <div className="flex items-center gap-3">
                {persisted.activeProject && (
                  <button
                    type="button"
                    onClick={() =>
                      setPersisted((prev) => ({
                        ...prev,
                        view: 'editor',
                      }))
                    }
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#00C2A8]/40 bg-[#00C2A8]/15 px-3.5 py-1.5 text-xs font-medium text-[#5FB7BB] transition-colors hover:bg-[#00C2A8]/25 hover:text-white cursor-pointer"
                  >
                    <span>Resume Editor</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={onBackToHome}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-neutral-300 transition-colors hover:border-white/30 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>
              </div>
            </header>

            {/* Main Centered Search-First Experience */}
            <main className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-10 sm:px-6 sm:py-14">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="w-full text-center"
              >
                <h1 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-5xl">
                  What would you like to create today?
                </h1>
                <p className="mx-auto mt-3.5 max-w-xl text-sm leading-relaxed text-neutral-400 sm:text-base">
                  Describe your website idea or enter an existing website URL. F13 Web Creator will help you bring it to life.
                </p>
              </motion.div>

              {/* Main Search Bar */}
              <div className="mt-8 w-full sm:mt-10">
                <form onSubmit={handleSearchSubmit} noValidate className="w-full">
                  <div className="group relative">
                    {/* Animated gradient glow border around the search bar */}
                    <div
                      aria-hidden="true"
                      className={`f13-aurora-layer-wave1 absolute -inset-[1.5px] rounded-[28px] bg-gradient-to-r from-[#00C2A8]/55 via-[#5FB7BB]/35 to-[#00C2A8]/55 blur-sm transition-opacity duration-300 ${
                        isLoading
                          ? 'opacity-90'
                          : 'opacity-45 group-focus-within:opacity-95 group-hover:opacity-75'
                      }`}
                    />

                    <div className="relative flex items-center gap-2 rounded-[26px] border border-white/15 bg-[#0C0D0F]/95 px-4 py-2.5 shadow-[0_18px_50px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:px-5 sm:py-3">
                      <div className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/5 text-[#00C2A8]">
                        {detectedKind === 'url' && persisted.searchInput.trim() ? (
                          <Globe className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Sparkles className="h-4 w-4" aria-hidden="true" />
                        )}
                      </div>

                      <input
                        ref={searchInputRef}
                        type="text"
                        value={persisted.searchInput}
                        disabled={isLoading}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPersisted((prev) => ({
                            ...prev,
                            searchInput: val,
                          }));
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder="Enter a website URL or describe the website you want to create..."
                        aria-label="Enter a website URL or describe the website you want to create"
                        className="w-full bg-transparent py-2 text-sm text-white placeholder:text-neutral-500 focus:outline-none disabled:opacity-60 sm:text-base"
                      />

                      {persisted.searchInput.length > 0 && !isLoading && (
                        <button
                          type="button"
                          onClick={() => {
                            setPersisted((prev) => ({ ...prev, searchInput: '' }));
                            setErrorMessage(null);
                            searchInputRef.current?.focus();
                          }}
                          aria-label="Clear search input"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}

                      <button
                        type="submit"
                        disabled={isLoading}
                        aria-label="Submit website request"
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all duration-200 cursor-pointer disabled:cursor-not-allowed sm:h-11 sm:w-11 ${
                          persisted.searchInput.trim().length > 0 || isLoading
                            ? 'bg-[#00C2A8] text-[#050505] shadow-[0_0_20px_rgba(0,194,168,0.45)] hover:bg-[#19d6bc] hover:scale-[1.03]'
                            : 'bg-white/10 text-neutral-300 hover:bg-white/20 hover:text-white'
                        }`}
                      >
                        {isLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin sm:h-5 sm:w-5" />
                        ) : (
                          <ArrowRight className="h-4 w-4 stroke-[2.2] sm:h-5 sm:w-5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Loading Status */}
                  {isLoading && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="mt-4 flex items-center justify-center gap-2.5 text-sm text-[#5FB7BB]"
                    >
                      <Loader2 className="h-4 w-4 animate-spin text-[#00C2A8]" />
                      <span>{loadingStage || 'Preparing your website...'}</span>
                    </div>
                  )}

                  {/* Validation / API Error Banner */}
                  {errorMessage && !isLoading && (
                    <div
                      role="alert"
                      className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-left text-xs text-rose-200 sm:text-sm"
                    >
                      <div className="flex items-start gap-2.5">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                        <span>{errorMessage}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRetry}
                        className="inline-flex shrink-0 items-center gap-1.5 self-start sm:self-center rounded-full border border-rose-400/40 bg-rose-500/20 px-3 py-1 text-xs font-medium text-rose-100 hover:bg-rose-500/30 cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>Retry</span>
                      </button>
                    </div>
                  )}
                </form>
              </div>
            </main>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
