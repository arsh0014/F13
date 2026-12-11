export type WebCreatorProjectMode = 'url' | 'prompt' | 'html';

export interface WebCreatorProject {
  id: string;
  title: string;
  mode: WebCreatorProjectMode;
  sourceUrl?: string;
  prompt?: string;
  html: string;
  customCss: string;
  updatedAt: number;
  savedAt?: number;
}

export interface WebCreatorPersistedState {
  view: 'landing' | 'editor';
  searchInput: string;
  htmlInput: string;
  activeProject: WebCreatorProject | null;
}

const STORAGE_KEY = 'f13_web_creator_state_v1';

const DEFAULT_STATE: WebCreatorPersistedState = {
  view: 'landing',
  searchInput: '',
  htmlInput: '',
  activeProject: null,
};

function isCachedBotGate(html: string): boolean {
  const lower = html.toLowerCase();
  const hasPhrase =
    lower.includes("verify that you're not a robot") ||
    lower.includes('verify you are human') ||
    lower.includes('enable javascript and cookies to continue');
  if (!hasPhrase) return false;
  const textOnly = html
    .replace(/<style\b[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return textOnly.length < 800;
}

export function loadWebCreatorState(): WebCreatorPersistedState {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<WebCreatorPersistedState>;
    let activeProject =
      parsed.activeProject && typeof parsed.activeProject.html === 'string'
        ? {
            ...parsed.activeProject,
            html: parsed.activeProject.html
              .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, '')
              .replace(/\bloading\s*=\s*(["'])lazy\1/gi, 'loading="eager"')
              .replace(
                /<style[^>]*>\s*(?:html|body)\s*\{\s*(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0)\s*;?\s*\}\s*<\/style>/gi,
                ''
              ),
          }
        : null;
    if (activeProject && isCachedBotGate(activeProject.html)) {
      activeProject = null;
    }
    const view = parsed.view === 'editor' && activeProject ? 'editor' : 'landing';
    return {
      view,
      searchInput: typeof parsed.searchInput === 'string' ? parsed.searchInput : '',
      htmlInput: typeof parsed.htmlInput === 'string' ? parsed.htmlInput : '',
      activeProject,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveWebCreatorState(state: WebCreatorPersistedState): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function detectSearchInputKind(raw: string): 'url' | 'prompt' {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return 'prompt';
  if (/^https?:\/\//i.test(trimmed)) return 'url';
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(trimmed)) return 'url';
  return 'prompt';
}

export function validateSearchInput(
  raw: string
):
  | { valid: true; kind: 'url' | 'prompt'; value: string }
  | { valid: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      valid: false,
      error: 'Please enter a website URL or describe the website you want to create.',
    };
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (!parsed.hostname || !parsed.hostname.includes('.')) {
        return {
          valid: false,
          error: 'Please enter a complete website URL (for example, https://example.com).',
        };
      }
      return { valid: true, kind: 'url', value: trimmed };
    } catch {
      return {
        valid: false,
        error: 'That URL looks incomplete. Try a format like https://example.com.',
      };
    }
  }

  const kind = detectSearchInputKind(trimmed);
  if (kind === 'url') {
    return { valid: true, kind: 'url', value: trimmed };
  }

  if (trimmed.length < 5) {
    return {
      valid: false,
      error: 'Please enter a few more words describing your website or a valid URL.',
    };
  }

  return { valid: true, kind: 'prompt', value: trimmed };
}
