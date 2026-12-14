import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Search, X } from 'lucide-react';

interface SearchPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToAi: (query: string) => void;
}

export function SearchPanel({ isOpen, onClose, onNavigateToAi }: SearchPanelProps) {
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setError(null);
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 60);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(timer);
    };
  }, [isOpen, onClose]);

  const handleSubmitQuery = (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
      setError('Please describe your business problem or challenge.');
      inputRef.current?.focus();
      return;
    }

    setError(null);
    onClose();
    onNavigateToAi(trimmed);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSubmitQuery(query);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="f13-search-panel-heading"
          data-lenis-prevent
          className="fixed inset-0 z-[80] flex items-start justify-center pt-12 sm:pt-24 md:pt-28 px-4 sm:px-6 overflow-y-auto"
        >
          {/* Backdrop blur overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-md cursor-pointer"
          />

          {/* Centered Modern Search Panel Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-2xl max-h-[calc(100dvh-4rem)] overflow-y-auto bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-[#0A0A0A]/10"
          >
            {/* Header: Title, Subtitle, and Close Button */}
            <div className="flex items-start justify-between px-6 sm:px-8 pt-6 sm:pt-8 pb-3">
              <div className="space-y-1 pr-6">
                <div className="inline-flex items-center gap-2 mb-1.5">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00C2A8] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#00C2A8]" />
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#00C2A8]">
                    F13 AI Consultation
                  </span>
                </div>
                <h2
                  id="f13-search-panel-heading"
                  className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0A0A0A]"
                >
                  How can we help your business?
                </h2>
                <p className="text-xs sm:text-sm text-neutral-500 leading-relaxed font-normal">
                  Describe your challenge and let F13 AI find the right solution.
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close search panel"
                className="p-2 -mr-2 rounded-full text-neutral-400 hover:text-[#0A0A0A] hover:bg-neutral-100 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00C2A8]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Main Search Input Form */}
            <form onSubmit={handleFormSubmit} className="px-6 sm:px-8 pt-2 pb-6 sm:pb-7">
              <div className="relative flex items-center bg-neutral-50 rounded-xl sm:rounded-2xl border border-neutral-200/90 px-4 py-3.5 transition-all focus-within:border-[#00C2A8] focus-within:ring-2 focus-within:ring-[#00C2A8]/20 focus-within:bg-white shadow-xs">
                <Search className="w-5 h-5 text-neutral-400 shrink-0 mr-3" aria-hidden="true" />

                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Describe your business problem or the solution you are looking for..."
                  className="w-full bg-transparent text-[#0A0A0A] text-sm sm:text-base placeholder:text-neutral-400 focus:outline-none font-medium tracking-normal"
                  aria-label="Describe your business problem or question"
                />

                {query.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setError(null);
                      inputRef.current?.focus();
                    }}
                    aria-label="Clear input"
                    className="p-1 mr-1.5 text-neutral-400 hover:text-neutral-700 rounded-full hover:bg-neutral-200/60 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="submit"
                  aria-label="Send query to F13 AI"
                  className={`inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full transition-all duration-200 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00C2A8] ${
                    query.trim().length > 0
                      ? 'bg-[#00C2A8] text-white hover:bg-[#00A38D] hover:scale-105 shadow-[0_2px_10px_rgba(0,194,168,0.35)]'
                      : 'bg-[#0A0A0A] text-white hover:bg-[#00C2A8]'
                  }`}
                >
                  <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.2]" />
                </button>
              </div>

              {error && (
                <p className="mt-2 text-xs text-rose-500 font-medium flex items-center gap-1.5 pl-1 animate-fadeIn">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block" />
                  {error}
                </p>
              )}
            </form>

            {/* Keyboard & Footer */}
            <div className="bg-neutral-50 px-6 sm:px-8 py-2.5 border-t border-neutral-100 flex items-center justify-between text-[11px] text-neutral-400">
              <span>Press <kbd className="px-1.5 py-0.5 text-[10px] bg-white border border-neutral-200 rounded font-mono text-neutral-600">Enter</kbd> to ask F13 AI</span>
              <span><kbd className="px-1.5 py-0.5 text-[10px] bg-white border border-neutral-200 rounded font-mono text-neutral-600">Esc</kbd> to close</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
