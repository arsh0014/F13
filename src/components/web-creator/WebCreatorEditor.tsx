import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  ArrowUp,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  FileJson,
  ImagePlus,
  Layers,
  Monitor,
  Palette,
  Plus,
  Redo2,
  Save,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { BrandWordmark } from '../BrandWordmark';
import type { WebCreatorProject } from '@/lib/web-creator-store';

interface WebCreatorEditorProps {
  project: WebCreatorProject;
  onChangeProject: (updated: WebCreatorProject) => void;
  onBackToLanding: () => void;
}

type ViewportMode = 'desktop' | 'tablet' | 'mobile';
type LeftTab = 'elements' | 'structure';
type RightTab = 'design' | 'css';

interface DomTreeNode {
  id: string;
  tag: string;
  friendlyName: string;
  label: string;
  depth: number;
}

interface SelectedElementState {
  id: string;
  tag: string;
  friendlyName: string;
  hasParentElement: boolean;
  text: string;
  canEditText: boolean;
  href: string;
  src: string;
  alt: string;
  color: string;
  backgroundColor: string;
  hasBackgroundColor: boolean;
  fontSizePx: number;
  fontWeight: string;
  textAlign: string;
  paddingPx: number;
  marginPx: number;
  borderRadiusPx: number;
  opacityPercent: number;
  boxShadowPreset: 'none' | 'soft' | 'medium' | 'strong';
  transitionPreset: 'none' | 'smooth' | 'lift' | 'scale';
  rect: { top: number; left: number; width: number; height: number } | null;
}

const HELPER_STYLE_ID = 'f13-editor-overlay-style';
const REVEAL_STYLE_ID = 'f13-anti-fouc-reveal-style';
const FX_STYLE_ID = 'f13-fx-transition-style';
const CUSTOM_CSS_ID = 'f13-user-custom-css';

const REVEAL_ANTI_FOUC_CSS = `
html, body { visibility: visible !important; opacity: 1 !important; }
[data-aos] { opacity: 1 !important; transform: none !important; }
`.trim();

const FX_TRANSITION_CSS = `
[data-f13-fx="smooth"] { transition: all 0.28s ease !important; }
[data-f13-fx="lift"] { transition: transform 0.28s ease, box-shadow 0.28s ease !important; }
[data-f13-fx="lift"]:hover { transform: translateY(-4px) !important; }
[data-f13-fx="scale"] { transition: transform 0.28s ease !important; }
[data-f13-fx="scale"]:hover { transform: scale(1.03) !important; }
`.trim();

const QUICK_COLOR_SWATCHES = [
  '#0A0A0A',
  '#FFFFFF',
  '#00C2A8',
  '#2563EB',
  '#DC2626',
  '#F59E0B',
  '#7C3AED',
  '#0F172A',
];

const SHADOW_VALUES: Record<SelectedElementState['boxShadowPreset'], string> = {
  none: 'none',
  soft: '0 4px 14px rgba(0, 0, 0, 0.12)',
  medium: '0 10px 28px rgba(0, 0, 0, 0.22)',
  strong: '0 20px 44px rgba(0, 0, 0, 0.35)',
};

const QUICK_ELEMENTS: Array<{ label: string; tagLabel: string; html: string }> = [
  {
    label: 'Heading',
    tagLabel: 'H2',
    html: '<h2 style="font-size: 32px; font-weight: 700; margin: 16px 0; color: #0f172a;">New Section Heading</h2>',
  },
  {
    label: 'Paragraph',
    tagLabel: 'P',
    html: '<p style="font-size: 16px; line-height: 1.6; margin: 12px 0; color: #475569;">Edit this paragraph text to describe your business, product, or service clearly for visitors.</p>',
  },
  {
    label: 'Button',
    tagLabel: 'BTN',
    html: '<a href="#contact" style="display: inline-block; padding: 12px 24px; background-color: #00C2A8; color: #050505; font-weight: 600; border-radius: 999px; text-decoration: none; margin: 12px 0; transition: all 0.25s ease;">Get Started</a>',
  },
  {
    label: 'Feature Section',
    tagLabel: 'SEC',
    html: `<section style="padding: 56px 24px; background: #f8fafc; text-align: center; font-family: system-ui, sans-serif;">
  <div style="max-width: 960px; margin: 0 auto;">
    <h2 style="font-size: 32px; font-weight: 700; color: #0f172a; margin: 0 0 12px;">Why Customers Choose Us</h2>
    <p style="font-size: 16px; color: #475569; max-width: 600px; margin: 0 auto 32px;">Highlight your core strengths, services, or popular offerings in a clean responsive grid.</p>
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 20px; text-align: left;">
      <div style="background: #ffffff; padding: 24px; border-radius: 16px; border: 1px solid #e2e8f0;">
        <h3 style="margin: 0 0 8px; font-size: 18px; color: #0f172a;">Quality First</h3>
        <p style="margin: 0; font-size: 14px; color: #64748b;">Crafted with attention to detail and reliable service every day.</p>
      </div>
      <div style="background: #ffffff; padding: 24px; border-radius: 16px; border: 1px solid #e2e8f0;">
        <h3 style="margin: 0 0 8px; font-size: 18px; color: #0f172a;">Fast Support</h3>
        <p style="margin: 0; font-size: 14px; color: #64748b;">Friendly guidance and transparent communication from start to finish.</p>
      </div>
      <div style="background: #ffffff; padding: 24px; border-radius: 16px; border: 1px solid #e2e8f0;">
        <h3 style="margin: 0 0 8px; font-size: 18px; color: #0f172a;">Trusted Locally</h3>
        <p style="margin: 0; font-size: 14px; color: #64748b;">Built to serve your customers smoothly on desktop and mobile.</p>
      </div>
    </div>
  </div>
</section>`,
  },
];

/**
 * Cross-realm safe check for DOM Elements inside an <iframe>.
 * Never use `instanceof HTMLElement` on iframe nodes because their prototype belongs to iframe.contentWindow.
 */
function isElementNode(node: unknown): node is HTMLElement {
  return Boolean(
    node &&
      typeof node === 'object' &&
      (node as Node).nodeType === 1 &&
      typeof (node as HTMLElement).tagName === 'string'
  );
}

function getFriendlyElementName(tag: string): string {
  switch (tag) {
    case 'h1':
    case 'h2':
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6':
      return 'Heading';
    case 'p':
      return 'Paragraph';
    case 'span':
    case 'strong':
    case 'em':
      return 'Text';
    case 'a':
      return 'Link / Button';
    case 'button':
      return 'Button';
    case 'img':
      return 'Image';
    case 'section':
      return 'Section';
    case 'header':
      return 'Header';
    case 'nav':
      return 'Navigation';
    case 'footer':
      return 'Footer';
    case 'ul':
    case 'ol':
      return 'List';
    case 'li':
      return 'List Item';
    case 'div':
      return 'Content Box';
    default:
      return tag.toUpperCase();
  }
}

function rgbToHex(rgb: string): { hex: string; isTransparent: boolean } {
  if (!rgb || rgb === 'transparent') {
    return { hex: '#ffffff', isTransparent: true };
  }
  if (rgb.startsWith('#')) {
    return { hex: rgb.length === 7 ? rgb : '#000000', isTransparent: false };
  }
  const match = rgb.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/i);
  if (!match) return { hex: '#000000', isTransparent: false };
  const alpha = match[4] !== undefined ? Number(match[4]) : 1;
  if (alpha === 0) {
    return { hex: '#ffffff', isTransparent: true };
  }
  const toHex = (n: string) => Number(n).toString(16).padStart(2, '0');
  return { hex: `#${toHex(match[1])}${toHex(match[2])}${toHex(match[3])}`, isTransparent: false };
}

function parsePxNumber(val: string | undefined, fallback: number): number {
  if (!val) return fallback;
  const num = parseFloat(val);
  return Number.isFinite(num) ? Math.round(num) : fallback;
}

function unwrapProxiedAssetUrl(raw: string): string {
  if (!raw || !raw.includes('/api/web-creator-asset')) return raw;
  try {
    const parsed = new URL(raw, 'http://localhost');
    const orig = parsed.searchParams.get('url');
    return orig || raw;
  } catch {
    return raw;
  }
}

function buildCleanExportHtml(rawDocHtml: string, customCss: string): string {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawDocHtml, 'text/html');
    doc.getElementById(HELPER_STYLE_ID)?.remove();
    doc.getElementById(REVEAL_STYLE_ID)?.remove();
    doc.querySelectorAll('[data-f13-id]').forEach((el) => el.removeAttribute('data-f13-id'));
    doc.querySelectorAll('[data-f13-selected]').forEach((el) => el.removeAttribute('data-f13-selected'));
    doc.querySelectorAll('[data-f13-proxied]').forEach((el) => el.removeAttribute('data-f13-proxied'));
    doc.querySelectorAll('img[src], video[src], source[src]').forEach((el) => {
      const src = el.getAttribute('src');
      if (src) el.setAttribute('src', unwrapProxiedAssetUrl(src));
    });
    doc.querySelectorAll('video[poster]').forEach((el) => {
      const poster = el.getAttribute('poster');
      if (poster) el.setAttribute('poster', unwrapProxiedAssetUrl(poster));
    });

    const existingFx = doc.getElementById(FX_STYLE_ID);
    if (doc.querySelector('[data-f13-fx]')) {
      if (!existingFx) {
        const fxEl = doc.createElement('style');
        fxEl.id = FX_STYLE_ID;
        fxEl.textContent = FX_TRANSITION_CSS;
        doc.head.appendChild(fxEl);
      }
    } else if (existingFx) {
      existingFx.remove();
    }

    const existingCss = doc.getElementById(CUSTOM_CSS_ID);
    if (customCss.trim()) {
      if (existingCss) {
        existingCss.textContent = customCss;
      } else {
        const styleEl = doc.createElement('style');
        styleEl.id = CUSTOM_CSS_ID;
        styleEl.textContent = customCss;
        doc.head.appendChild(styleEl);
      }
    } else if (existingCss) {
      existingCss.remove();
    }

    return `<!doctype html>\n${doc.documentElement.outerHTML}`;
  } catch {
    return rawDocHtml;
  }
}

export const WebCreatorEditor: React.FC<WebCreatorEditorProps> = ({
  project,
  onChangeProject,
  onBackToLanding,
}) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const fileUploadInputRef = useRef<HTMLInputElement>(null);

  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [previewOnly, setPreviewOnly] = useState(false);
  const [leftTab, setLeftTab] = useState<LeftTab>('elements');
  const [rightTab, setRightTab] = useState<RightTab>('design');
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  // Only increment when we intentionally reload the iframe (Undo/Redo/Project switch),
  // so in-place DOM edits never flicker or lose scroll position.
  const [iframeReloadVersion, setIframeReloadVersion] = useState(0);
  const [loadedHtml, setLoadedHtml] = useState(() =>
    buildCleanExportHtml(project.html, project.customCss)
  );

  const [history, setHistory] = useState<Array<{ html: string; customCss: string }>>([
    { html: project.html, customCss: project.customCss },
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const [domTree, setDomTree] = useState<DomTreeNode[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedEl, setSelectedEl] = useState<SelectedElementState | null>(null);

  const projectRef = useRef(project);
  projectRef.current = project;
  const previewOnlyRef = useRef(previewOnly);
  previewOnlyRef.current = previewOnly;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;

  const srcDoc = useMemo(() => {
    void iframeReloadVersion;
    return loadedHtml;
  }, [loadedHtml, iframeReloadVersion]);

  const pushSnapshot = useCallback(
    (nextHtml: string, nextCss: string) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const updated = [...sliced, { html: nextHtml, customCss: nextCss }].slice(-25);
        setHistoryIndex(updated.length - 1);
        return updated;
      });
      onChangeProject({
        ...projectRef.current,
        html: nextHtml,
        customCss: nextCss,
        updatedAt: Date.now(),
      });
    },
    [historyIndex, onChangeProject]
  );

  const syncDomFromIframe = useCallback(
    (saveSnapshot: boolean) => {
      const doc = iframeRef.current?.contentDocument;
      if (!doc || !doc.body) return;
      const cleanHtml = buildCleanExportHtml(
        `<!doctype html>\n${doc.documentElement.outerHTML}`,
        projectRef.current.customCss
      );
      if (saveSnapshot) {
        pushSnapshot(cleanHtml, projectRef.current.customCss);
      } else {
        onChangeProject({
          ...projectRef.current,
          html: cleanHtml,
          updatedAt: Date.now(),
        });
      }
    },
    [onChangeProject, pushSnapshot]
  );

  const extractSelectedState = useCallback(
    (el: HTMLElement, id: string): SelectedElementState => {
      const doc = el.ownerDocument;
      const win = doc.defaultView;
      const computed = win ? win.getComputedStyle(el) : null;
      const tag = el.tagName.toLowerCase();
      const hasOnlyText = el.children.length === 0;
      const colorParsed = rgbToHex(computed?.color || '#000000');
      const bgParsed = rgbToHex(computed?.backgroundColor || 'transparent');
      const rect = el.getBoundingClientRect();
      const fx = el.getAttribute('data-f13-fx') as SelectedElementState['transitionPreset'] | null;

      let boxShadowPreset: SelectedElementState['boxShadowPreset'] = 'none';
      const shadowStr = el.style.boxShadow || computed?.boxShadow || '';
      if (shadowStr && shadowStr !== 'none') {
        if (shadowStr.includes('20px') || shadowStr.includes('44px')) boxShadowPreset = 'strong';
        else if (shadowStr.includes('10px') || shadowStr.includes('28px')) boxShadowPreset = 'medium';
        else boxShadowPreset = 'soft';
      }

      return {
        id,
        tag,
        friendlyName: getFriendlyElementName(tag),
        hasParentElement:
          Boolean(el.parentElement) &&
          el.parentElement !== doc.body &&
          el.parentElement !== doc.documentElement,
        text: hasOnlyText ? el.textContent || '' : '',
        canEditText: hasOnlyText && tag !== 'img' && tag !== 'svg' && tag !== 'hr',
        href: el.getAttribute('href') || '',
        src: unwrapProxiedAssetUrl(
          el.getAttribute('src') ||
            el.querySelector('source')?.getAttribute('src') ||
            ''
        ),
        alt: el.getAttribute('alt') || '',
        color: colorParsed.hex,
        backgroundColor: bgParsed.hex,
        hasBackgroundColor: !bgParsed.isTransparent,
        fontSizePx: parsePxNumber(el.style.fontSize || computed?.fontSize, 16),
        fontWeight: String(el.style.fontWeight || computed?.fontWeight || '400'),
        textAlign: el.style.textAlign || computed?.textAlign || 'left',
        paddingPx: parsePxNumber(el.style.padding || computed?.paddingTop, 0),
        marginPx: parsePxNumber(el.style.margin || computed?.marginTop, 0),
        borderRadiusPx: parsePxNumber(el.style.borderRadius || computed?.borderRadius, 0),
        opacityPercent: Math.round(
          parseFloat(el.style.opacity || computed?.opacity || '1') * 100
        ),
        boxShadowPreset,
        transitionPreset: fx || (el.style.transition ? 'smooth' : 'none'),
        rect: {
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
        },
      };
    },
    []
  );

  const rebuildTreeAndBindings = useCallback(() => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc || !doc.body) return;

    // Reveal pages that used anti-FOUC hiding (`body { display: none }` / `visibility: hidden`)
    // before scripts were stripped.
    if (!doc.getElementById(REVEAL_STYLE_ID)) {
      const revealStyle = doc.createElement('style');
      revealStyle.id = REVEAL_STYLE_ID;
      revealStyle.textContent = REVEAL_ANTI_FOUC_CSS;
      doc.head.appendChild(revealStyle);
    }

    const win = doc.defaultView;
    if (win) {
      if (win.getComputedStyle(doc.documentElement).display === 'none') {
        doc.documentElement.style.display = 'block';
      }
      if (win.getComputedStyle(doc.body).display === 'none') {
        doc.body.style.display = 'block';
      }

      // Activate the first slide of JS-driven hero/carousel sliders whose slides start hidden
      const slideSelectors = [
        '.hero-banner-slide',
        '[data-slide-index="0"]',
        '.carousel-item',
        '.swiper-slide',
        '.slick-slide',
        '.owl-item',
      ];
      slideSelectors.forEach((sel) => {
        const candidates = Array.from(doc.querySelectorAll(sel));
        if (candidates.length === 0) return;
        const firstSlide = candidates[0];
        if (!isElementNode(firstSlide)) return;

        const parent = firstSlide.parentElement;
        const hasActiveSibling = parent
          ? Array.from(parent.children).some((sib) =>
              sib.classList.contains('active-slide') ||
              sib.classList.contains('active') ||
              sib.classList.contains('is-active') ||
              sib.classList.contains('slick-active') ||
              sib.classList.contains('swiper-slide-active')
            )
          : false;

        if (!hasActiveSibling) {
          const cs = win.getComputedStyle(firstSlide);
          if (cs.opacity === '0' || cs.width === '0px' || cs.display === 'none') {
            firstSlide.classList.add('active-slide', 'active', 'is-active');
            firstSlide.style.opacity = '1';
            if (cs.width === '0px') firstSlide.style.width = '100%';
            if (cs.display === 'none') firstSlide.style.display = 'block';
            firstSlide.querySelectorAll('*').forEach((child) => {
              if (isElementNode(child) && win.getComputedStyle(child).opacity === '0') {
                child.style.opacity = '1';
              }
            });
          }
        }
      });
    }

    // Ensure lazy images load eagerly and company videos play cleanly
    doc.querySelectorAll('img').forEach((imgEl) => {
      if (imgEl.getAttribute('loading') === 'lazy') {
        imgEl.setAttribute('loading', 'eager');
      }
      const lazySrc =
        imgEl.getAttribute('data-src') ||
        imgEl.getAttribute('data-lazy-src') ||
        imgEl.getAttribute('data-original');
      const curSrc = imgEl.getAttribute('src') || '';
      if (lazySrc && (!curSrc || curSrc.startsWith('data:image/gif') || curSrc.startsWith('data:image/svg+xml'))) {
        imgEl.setAttribute('src', lazySrc);
      }
    });

    doc.querySelectorAll('video').forEach((videoEl) => {
      const hasAutoplay = videoEl.hasAttribute('autoplay');
      if (hasAutoplay) {
        videoEl.muted = true;
        videoEl.defaultMuted = true;
        videoEl.setAttribute('muted', '');
        videoEl.setAttribute('playsinline', '');
        if (typeof videoEl.play === 'function') {
          videoEl.play().catch(() => {});
        }
      }
    });

    if (!doc.getElementById(HELPER_STYLE_ID)) {
      const helperStyle = doc.createElement('style');
      helperStyle.id = HELPER_STYLE_ID;
      helperStyle.textContent = `
        [data-f13-id]:hover { outline: 2px dashed #00C2A8 !important; outline-offset: 2px; cursor: pointer !important; }
        [data-f13-selected="true"] { outline: 2px solid #00C2A8 !important; outline-offset: 2px; box-shadow: 0 0 0 4px rgba(0, 194, 168, 0.18); }
      `;
      doc.head.appendChild(helperStyle);
    }

    if (!doc.getElementById(FX_STYLE_ID)) {
      const fxStyle = doc.createElement('style');
      fxStyle.id = FX_STYLE_ID;
      fxStyle.textContent = FX_TRANSITION_CSS;
      doc.head.appendChild(fxStyle);
    }

    const nodes: DomTreeNode[] = [];
    let counter = 0;

    const walk = (el: HTMLElement, depth: number) => {
      if (nodes.length >= 220) return;
      const tag = el.tagName.toLowerCase();
      if (tag === 'script' || tag === 'style' || tag === 'noscript') return;

      let id = el.getAttribute('data-f13-id');
      if (!id) {
        id = `f13_el_${++counter}`;
        el.setAttribute('data-f13-id', id);
      } else {
        counter += 1;
      }

      const friendlyName = getFriendlyElementName(tag);
      const rawText = (el.textContent || '').replace(/\s+/g, ' ').trim();
      const previewText = rawText
        ? `: ${rawText.slice(0, 24)}${rawText.length > 24 ? '…' : ''}`
        : '';
      nodes.push({
        id,
        tag,
        friendlyName,
        label: `${friendlyName} <${tag}>${previewText}`,
        depth,
      });

      Array.from(el.children).forEach((child) => {
        if (isElementNode(child)) {
          walk(child, depth + 1);
        }
      });
    };

    Array.from(doc.body.children).forEach((child) => {
      if (isElementNode(child)) {
        walk(child, 0);
      }
    });

    setDomTree(nodes);

    if (selectedIdRef.current) {
      const current = doc.querySelector(`[data-f13-id="${selectedIdRef.current}"]`);
      if (isElementNode(current)) {
        current.setAttribute('data-f13-selected', 'true');
        setSelectedEl(extractSelectedState(current, selectedIdRef.current));
      }
    }
  }, [extractSelectedState]);

  const selectElementById = useCallback(
    (id: string) => {
      const doc = iframeRef.current?.contentDocument;
      if (!doc) return;
      doc.querySelectorAll('[data-f13-selected]').forEach((node) => {
        node.removeAttribute('data-f13-selected');
      });
      const target = doc.querySelector(`[data-f13-id="${id}"]`);
      if (isElementNode(target)) {
        target.setAttribute('data-f13-selected', 'true');
        target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        setSelectedId(id);
        setSelectedEl(extractSelectedState(target, id));
        setRightTab('design');
      }
    },
    [extractSelectedState]
  );

  const handleIframeLoad = useCallback(() => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc || !doc.body) return;

    rebuildTreeAndBindings();

    // Fallback proxy for any company images/videos blocked by hotlinking or CORS
    const onMediaError = (event: Event) => {
      const target = event.target as Element | null;
      if (!isElementNode(target)) return;
      const tag = target.tagName.toLowerCase();
      if (tag !== 'img' && tag !== 'source' && tag !== 'video') return;
      if (target.getAttribute('data-f13-proxied') === 'true') return;

      const rawSrc = target.getAttribute('src') || '';
      if (!/^https?:\/\//i.test(rawSrc)) return;

      target.setAttribute('data-f13-proxied', 'true');
      const refParam = projectRef.current.sourceUrl
        ? `&ref=${encodeURIComponent(projectRef.current.sourceUrl)}`
        : '';
      const proxied = `${window.location.origin}/api/web-creator-asset?url=${encodeURIComponent(rawSrc)}${refParam}`;
      target.setAttribute('src', proxied);

      if (tag === 'source' && target.parentElement?.tagName.toLowerCase() === 'video') {
        const videoParent = target.parentElement as HTMLVideoElement;
        if (typeof videoParent.load === 'function') {
          videoParent.load();
          videoParent.play?.().catch(() => {});
        }
      }
    };

    doc.addEventListener('error', onMediaError, true);

    const onDocClick = (event: MouseEvent) => {
      if (previewOnlyRef.current) return;
      const rawTarget = event.target as Element | null;
      if (!rawTarget || typeof rawTarget.closest !== 'function') return;

      const editableTarget = rawTarget.closest('[data-f13-id]');
      if (!isElementNode(editableTarget)) return;

      event.preventDefault();
      event.stopPropagation();

      const id = editableTarget.getAttribute('data-f13-id');
      if (id) {
        selectElementById(id);
      }
    };

    doc.addEventListener('click', onDocClick, true);
  }, [rebuildTreeAndBindings, selectElementById]);

  useEffect(() => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc) return;
    let cssEl = doc.getElementById(CUSTOM_CSS_ID);
    if (!cssEl) {
      cssEl = doc.createElement('style');
      cssEl.id = CUSTOM_CSS_ID;
      doc.head.appendChild(cssEl);
    }
    cssEl.textContent = project.customCss;
  }, [project.customCss]);

  const getSelectedDomNode = (): HTMLElement | null => {
    if (!selectedId) return null;
    const node = iframeRef.current?.contentDocument?.querySelector(
      `[data-f13-id="${selectedId}"]`
    );
    return isElementNode(node) ? node : null;
  };

  const applySelectedStyle = (prop: keyof CSSStyleDeclaration, value: string) => {
    const node = getSelectedDomNode();
    if (!node || !selectedId) return;
    (node.style as any)[prop] = value;
    setSelectedEl(extractSelectedState(node, selectedId));
    syncDomFromIframe(true);
  };

  const applyTransitionPreset = (preset: SelectedElementState['transitionPreset']) => {
    const node = getSelectedDomNode();
    if (!node || !selectedId) return;
    if (preset === 'none') {
      node.removeAttribute('data-f13-fx');
      node.style.transition = '';
    } else {
      node.setAttribute('data-f13-fx', preset);
      node.style.transition = 'all 0.28s ease';
    }
    setSelectedEl(extractSelectedState(node, selectedId));
    syncDomFromIframe(true);
  };

  const applySelectedText = (value: string) => {
    const node = getSelectedDomNode();
    if (!node || !selectedId) return;
    node.textContent = value;
    setSelectedEl(extractSelectedState(node, selectedId));
    rebuildTreeAndBindings();
    syncDomFromIframe(true);
  };

  const applySelectedAttr = (attr: 'href' | 'src' | 'alt', value: string) => {
    const node = getSelectedDomNode();
    if (!node || !selectedId) return;
    node.setAttribute(attr, value);
    setSelectedEl(extractSelectedState(node, selectedId));
    syncDomFromIframe(true);
  };

  const handleSelectParent = () => {
    const node = getSelectedDomNode();
    if (!node || !node.parentElement) return;
    const parentId = node.parentElement.getAttribute('data-f13-id');
    if (parentId) {
      selectElementById(parentId);
    }
  };

  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        applySelectedAttr('src', reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleInsertElement = (snippetHtml: string) => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc || !doc.body) return;
    const wrapper = doc.createElement('div');
    wrapper.innerHTML = snippetHtml.trim();
    const inserted = wrapper.firstElementChild;
    if (!isElementNode(inserted)) return;

    const selectedNode = getSelectedDomNode();
    if (selectedNode && selectedNode.parentElement && selectedNode !== doc.body) {
      selectedNode.parentElement.insertBefore(inserted, selectedNode.nextSibling);
    } else {
      doc.body.appendChild(inserted);
    }

    rebuildTreeAndBindings();
    const newId = inserted.getAttribute('data-f13-id');
    if (newId) selectElementById(newId);
    syncDomFromIframe(true);
  };

  const handleDuplicateSelected = () => {
    const node = getSelectedDomNode();
    if (!node || !node.parentElement) return;
    const clone = node.cloneNode(true) as HTMLElement;
    clone.removeAttribute('data-f13-id');
    clone.removeAttribute('data-f13-selected');
    clone.querySelectorAll('[data-f13-id]').forEach((n) => n.removeAttribute('data-f13-id'));
    node.parentElement.insertBefore(clone, node.nextSibling);
    rebuildTreeAndBindings();
    const newId = clone.getAttribute('data-f13-id');
    if (newId) selectElementById(newId);
    syncDomFromIframe(true);
  };

  const handleDeleteSelected = () => {
    const node = getSelectedDomNode();
    if (!node) return;
    node.remove();
    setSelectedId(null);
    setSelectedEl(null);
    rebuildTreeAndBindings();
    syncDomFromIframe(true);
  };

  const handleUndo = () => {
    if (historyIndex <= 0) return;
    const target = history[historyIndex - 1];
    setHistoryIndex(historyIndex - 1);
    setSelectedId(null);
    setSelectedEl(null);
    setLoadedHtml(buildCleanExportHtml(target.html, target.customCss));
    setIframeReloadVersion((v) => v + 1);
    onChangeProject({
      ...project,
      html: target.html,
      customCss: target.customCss,
      updatedAt: Date.now(),
    });
  };

  const handleRedo = () => {
    if (historyIndex >= history.length - 1) return;
    const target = history[historyIndex + 1];
    setHistoryIndex(historyIndex + 1);
    setSelectedId(null);
    setSelectedEl(null);
    setLoadedHtml(buildCleanExportHtml(target.html, target.customCss));
    setIframeReloadVersion((v) => v + 1);
    onChangeProject({
      ...project,
      html: target.html,
      customCss: target.customCss,
      updatedAt: Date.now(),
    });
  };

  const handleSave = () => {
    onChangeProject({
      ...project,
      savedAt: Date.now(),
      updatedAt: Date.now(),
    });
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1800);
  };

  const triggerDownload = (filename: string, content: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setDownloadMenuOpen(false);
  };

  const slugName =
    project.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'f13-website';

  const iframeWidthClass =
    viewport === 'mobile'
      ? 'w-[390px] max-w-full'
      : viewport === 'tablet'
      ? 'w-[768px] max-w-full'
      : 'w-full';

  const renderDesignControls = () => {
    if (!selectedEl) {
      return (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-center space-y-2">
          <SlidersHorizontal className="mx-auto h-5 w-5 text-[#00C2A8]" />
          <p className="text-xs font-medium text-white">Click any part of the website</p>
          <p className="text-[11px] leading-relaxed text-neutral-400">
            Tap any heading, paragraph, button, image, or section in the preview to edit its text, colors, spacing, corners, or transition effects.
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-4 text-xs">
        {/* Selected Element Header + Parent Selector */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="rounded-md bg-[#00C2A8]/20 px-2 py-0.5 font-medium text-[#00C2A8]">
              {selectedEl.friendlyName}
            </span>
            <span className="font-mono text-[10px] text-neutral-500">
              &lt;{selectedEl.tag}&gt;
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {selectedEl.hasParentElement && (
              <button
                type="button"
                onClick={handleSelectParent}
                title="Select parent section / box"
                className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10px] text-neutral-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <ArrowUp className="h-3 w-3" />
                <span>Parent</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleDuplicateSelected}
              title="Duplicate element"
              className="rounded p-1 text-neutral-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleDeleteSelected}
              title="Delete element"
              className="rounded p-1 text-neutral-400 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Text & Link */}
        {selectedEl.canEditText && (
          <div className="space-y-2">
            <label className="flex items-center gap-1.5 font-medium text-neutral-300">
              <Type className="h-3.5 w-3.5 text-[#00C2A8]" />
              <span>Edit Text</span>
            </label>
            <textarea
              rows={3}
              value={selectedEl.text}
              onChange={(e) => applySelectedText(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-black/50 p-2 text-xs text-white focus:border-[#00C2A8] focus:outline-none"
            />
          </div>
        )}

        {selectedEl.tag === 'a' && (
          <div>
            <label className="mb-1.5 block font-medium text-neutral-300">Button / Link Destination</label>
            <input
              type="text"
              value={selectedEl.href}
              onChange={(e) => applySelectedAttr('href', e.target.value)}
              placeholder="https://... or #contact"
              className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-xs text-white focus:border-[#00C2A8] focus:outline-none"
            />
          </div>
        )}

        {/* Image / Video Media Editor */}
        {selectedEl.tag === 'video' && (
          <div className="space-y-2.5 rounded-xl border border-white/10 bg-white/[0.02] p-2.5">
            <span className="block font-medium text-neutral-200">Company Video</span>
            <div>
              <label className="mb-1 block text-[11px] text-neutral-400">Video URL</label>
              <input
                type="text"
                value={selectedEl.src}
                onChange={(e) => {
                  const node = getSelectedDomNode();
                  if (!node || !selectedId) return;
                  const sourceChild = node.querySelector('source');
                  if (sourceChild) {
                    sourceChild.setAttribute('src', e.target.value);
                    (node as HTMLVideoElement).load?.();
                    (node as HTMLVideoElement).play?.().catch(() => {});
                  } else {
                    node.setAttribute('src', e.target.value);
                  }
                  setSelectedEl(extractSelectedState(node, selectedId));
                  syncDomFromIframe(true);
                }}
                className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-xs text-white focus:border-[#00C2A8] focus:outline-none"
              />
            </div>
          </div>
        )}

        {selectedEl.tag === 'img' && (
          <div className="space-y-2.5 rounded-xl border border-white/10 bg-white/[0.02] p-2.5">
            <div className="flex items-center justify-between">
              <span className="font-medium text-neutral-200">Replace Image</span>
              <button
                type="button"
                onClick={() => fileUploadInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-md bg-[#00C2A8]/20 px-2 py-1 text-[11px] font-medium text-[#00C2A8] hover:bg-[#00C2A8]/30 cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Upload</span>
              </button>
              <input
                ref={fileUploadInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageFileUpload}
                className="hidden"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-neutral-400">Image URL</label>
              <input
                type="text"
                value={selectedEl.src}
                onChange={(e) => applySelectedAttr('src', e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-xs text-white focus:border-[#00C2A8] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-neutral-400">Description (Alt text)</label>
              <input
                type="text"
                value={selectedEl.alt}
                onChange={(e) => applySelectedAttr('alt', e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-xs text-white focus:border-[#00C2A8] focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Colors */}
        <div className="space-y-2.5 border-t border-white/10 pt-3">
          <div className="font-medium text-neutral-300">Colors</div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] text-neutral-400">Text color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={selectedEl.color}
                  onChange={(e) => applySelectedStyle('color', e.target.value)}
                  className="h-8 w-full cursor-pointer rounded border border-white/15 bg-transparent"
                />
              </div>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-[11px] text-neutral-400">Background</label>
                {selectedEl.hasBackgroundColor && (
                  <button
                    type="button"
                    onClick={() => applySelectedStyle('backgroundColor', 'transparent')}
                    className="text-[10px] text-neutral-400 hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <input
                type="color"
                value={selectedEl.backgroundColor}
                onChange={(e) => applySelectedStyle('backgroundColor', e.target.value)}
                className="h-8 w-full cursor-pointer rounded border border-white/15 bg-transparent"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {QUICK_COLOR_SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                title={`Set text color ${swatch}`}
                onClick={() => applySelectedStyle('color', swatch)}
                style={{ backgroundColor: swatch }}
                className="h-5 w-5 rounded-full border border-white/25 transition-transform hover:scale-110 cursor-pointer"
              />
            ))}
          </div>
        </div>

        {/* Text Style */}
        <div className="space-y-2.5 border-t border-white/10 pt-3">
          <div className="flex items-center justify-between">
            <span className="font-medium text-neutral-300">Text size</span>
            <span className="font-mono text-[11px] text-[#5FB7BB]">{selectedEl.fontSizePx}px</span>
          </div>
          <input
            type="range"
            min={10}
            max={72}
            value={selectedEl.fontSizePx}
            onChange={(e) => applySelectedStyle('fontSize', `${e.target.value}px`)}
            className="w-full accent-[#00C2A8]"
          />

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] text-neutral-400">Text thickness</label>
              <select
                value={
                  Number(selectedEl.fontWeight) >= 700 || selectedEl.fontWeight === 'bold'
                    ? '700'
                    : Number(selectedEl.fontWeight) >= 500
                    ? '500'
                    : '400'
                }
                onChange={(e) => applySelectedStyle('fontWeight', e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-black/70 px-2 py-1.5 text-xs text-white focus:border-[#00C2A8] focus:outline-none"
              >
                <option value="400">Normal</option>
                <option value="500">Medium</option>
                <option value="700">Bold</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-neutral-400">Alignment</label>
              <div className="grid grid-cols-3 rounded-lg border border-white/15 bg-black/50 p-0.5">
                {[
                  { val: 'left', Icon: AlignLeft },
                  { val: 'center', Icon: AlignCenter },
                  { val: 'right', Icon: AlignRight },
                ].map(({ val, Icon }) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => applySelectedStyle('textAlign', val)}
                    className={`flex items-center justify-center rounded py-1 cursor-pointer ${
                      selectedEl.textAlign === val
                        ? 'bg-[#00C2A8]/25 text-[#00C2A8]'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Spacing, Corners & Transparency */}
        <div className="space-y-3 border-t border-white/10 pt-3">
          <div>
            <div className="mb-1 flex justify-between">
              <span className="text-neutral-300">Space inside</span>
              <span className="font-mono text-[11px] text-[#5FB7BB]">{selectedEl.paddingPx}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={80}
              value={selectedEl.paddingPx}
              onChange={(e) => applySelectedStyle('padding', `${e.target.value}px`)}
              className="w-full accent-[#00C2A8]"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between">
              <span className="text-neutral-300">Corner roundness</span>
              <span className="font-mono text-[11px] text-[#5FB7BB]">{selectedEl.borderRadiusPx}px</span>
            </div>
            <div className="grid grid-cols-4 gap-1 mb-1.5">
              {[
                { label: 'Square', val: 0 },
                { label: 'Soft', val: 8 },
                { label: 'Round', val: 18 },
                { label: 'Pill', val: 999 },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => applySelectedStyle('borderRadius', `${opt.val}px`)}
                  className={`rounded-md border py-1 text-[10px] cursor-pointer ${
                    selectedEl.borderRadiusPx === opt.val
                      ? 'border-[#00C2A8] bg-[#00C2A8]/15 text-[#00C2A8]'
                      : 'border-white/10 bg-white/[0.03] text-neutral-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between">
              <span className="text-neutral-300">Transparency</span>
              <span className="font-mono text-[11px] text-[#5FB7BB]">{selectedEl.opacityPercent}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={selectedEl.opacityPercent}
              onChange={(e) => applySelectedStyle('opacity', String(Number(e.target.value) / 100))}
              className="w-full accent-[#00C2A8]"
            />
          </div>
        </div>

        {/* Transitions & Shadow Effects */}
        <div className="space-y-2.5 border-t border-white/10 pt-3">
          <div>
            <label className="mb-1.5 block font-medium text-neutral-300">
              Hover &amp; Transition Effect
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { id: 'none', label: 'None' },
                { id: 'smooth', label: 'Smooth' },
                { id: 'lift', label: 'Lift Up' },
                { id: 'scale', label: 'Zoom' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    applyTransitionPreset(opt.id as SelectedElementState['transitionPreset'])
                  }
                  className={`rounded-lg border px-2 py-1.5 text-[11px] cursor-pointer ${
                    selectedEl.transitionPreset === opt.id
                      ? 'border-[#00C2A8] bg-[#00C2A8]/15 text-[#00C2A8]'
                      : 'border-white/10 bg-white/[0.03] text-neutral-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block font-medium text-neutral-300">Shadow Effect</label>
            <div className="grid grid-cols-4 gap-1">
              {(['none', 'soft', 'medium', 'strong'] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => applySelectedStyle('boxShadow', SHADOW_VALUES[preset])}
                  className={`rounded-md border py-1 text-[10px] capitalize cursor-pointer ${
                    selectedEl.boxShadowPreset === preset
                      ? 'border-[#00C2A8] bg-[#00C2A8]/15 text-[#00C2A8]'
                      : 'border-white/10 bg-white/[0.03] text-neutral-300 hover:text-white'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full w-full flex-col bg-[#07080A] text-[#F1F3F4]">
      {/* Top Toolbar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0B0C0F] px-3 sm:px-5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="hidden md:flex items-center pr-1">
            <BrandWordmark tone="light" />
          </div>

          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-neutral-200 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>

          <input
            type="text"
            value={project.title}
            onChange={(e) =>
              onChangeProject({
                ...project,
                title: e.target.value,
                updatedAt: Date.now(),
              })
            }
            aria-label="Project title"
            className="w-32 sm:w-48 truncate rounded-lg border border-transparent bg-transparent px-2 py-1 text-xs sm:text-sm font-medium text-white hover:border-white/15 focus:border-[#00C2A8] focus:bg-black/50 focus:outline-none"
          />
        </div>

        {/* Center Undo/Redo + Viewport Switches */}
        <div className="hidden sm:flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyIndex <= 0}
            title="Undo"
            aria-label="Undo"
            className="rounded-lg p-1.5 text-neutral-300 hover:bg-white/10 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyIndex >= history.length - 1}
            title="Redo"
            aria-label="Redo"
            className="rounded-lg p-1.5 text-neutral-300 hover:bg-white/10 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <div className="mx-1.5 h-4 w-px bg-white/15" />

          {([
            { id: 'desktop', Icon: Monitor, label: 'Desktop preview' },
            { id: 'tablet', Icon: Tablet, label: 'Tablet preview' },
            { id: 'mobile', Icon: Smartphone, label: 'Mobile preview' },
          ] as const).map(({ id, Icon, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setViewport(id)}
              aria-label={label}
              title={label}
              className={`rounded-lg p-1.5 transition-colors cursor-pointer ${
                viewport === id
                  ? 'bg-[#00C2A8]/20 text-[#00C2A8]'
                  : 'text-neutral-400 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>

        {/* Right Actions: Preview, Save, Download */}
        <div className="relative flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
              previewOnly
                ? 'border-[#00C2A8] bg-[#00C2A8]/15 text-[#00C2A8]'
                : 'border-white/15 bg-white/5 text-neutral-200 hover:bg-white/10'
            }`}
          >
            {previewOnly ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span className="hidden md:inline">{previewOnly ? 'Exit Preview' : 'Preview'}</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-neutral-200 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            {justSaved ? (
              <Check className="h-3.5 w-3.5 text-[#00C2A8]" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span className="hidden md:inline">{justSaved ? 'Saved' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={() => setDownloadMenuOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00C2A8] px-3 py-1.5 text-xs font-semibold text-[#050505] hover:bg-[#19d6bc] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download</span>
          </button>

          {downloadMenuOpen && (
            <div className="absolute right-0 top-11 z-40 w-56 rounded-xl border border-white/15 bg-[#111317] p-1.5 shadow-2xl">
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    `${slugName}.html`,
                    buildCleanExportHtml(project.html, project.customCss),
                    'text/html;charset=utf-8'
                  )
                }
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-neutral-200 hover:bg-white/10 cursor-pointer"
              >
                <FileCode2 className="h-4 w-4 text-[#00C2A8]" />
                <div>
                  <div className="font-medium text-white">Download Website (HTML)</div>
                  <div className="text-[11px] text-neutral-400">Self-contained webpage</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    `${slugName}.json`,
                    JSON.stringify(project, null, 2),
                    'application/json;charset=utf-8'
                  )
                }
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-neutral-200 hover:bg-white/10 cursor-pointer"
              >
                <FileJson className="h-4 w-4 text-[#5FB7BB]" />
                <div>
                  <div className="font-medium text-white">Download Config (JSON)</div>
                  <div className="text-[11px] text-neutral-400">Project structure &amp; styles</div>
                </div>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Editor Workspace */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        {/* Left Sidebar */}
        {!previewOnly && (
          <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-white/10 bg-[#0B0C0F]">
            <div className="grid grid-cols-2 border-b border-white/10 text-xs font-medium">
              <button
                type="button"
                onClick={() => setLeftTab('elements')}
                className={`flex items-center justify-center gap-1.5 py-2.5 cursor-pointer ${
                  leftTab === 'elements'
                    ? 'border-b-2 border-[#00C2A8] text-white'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Elements</span>
              </button>
              <button
                type="button"
                onClick={() => setLeftTab('structure')}
                className={`flex items-center justify-center gap-1.5 py-2.5 cursor-pointer ${
                  leftTab === 'structure'
                    ? 'border-b-2 border-[#00C2A8] text-white'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Structure</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              {leftTab === 'elements' ? (
                <div className="space-y-2">
                  <p className="text-[11px] text-neutral-400 mb-2">
                    Click to add elements to your page:
                  </p>
                  {QUICK_ELEMENTS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => handleInsertElement(item.html)}
                      className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-left text-xs text-neutral-200 transition-colors hover:border-[#00C2A8]/50 hover:bg-[#00C2A8]/10 cursor-pointer"
                    >
                      <span className="font-medium">{item.label}</span>
                      <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-[#5FB7BB]">
                        {item.tagLabel}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-1">
                  {domTree.map((node) => (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => selectElementById(node.id)}
                      style={{ paddingLeft: `${8 + Math.min(node.depth, 5) * 10}px` }}
                      className={`block w-full truncate rounded-lg py-1.5 pr-2 text-left font-mono text-[11px] cursor-pointer ${
                        selectedId === node.id
                          ? 'bg-[#00C2A8]/20 text-[#00C2A8]'
                          : 'text-neutral-400 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      {node.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Center Preview Canvas + Floating Quick Action Bar */}
        <main className="relative flex-1 overflow-auto bg-[#12141A] p-3 sm:p-6 flex flex-col items-center">
          {/* Floating Contextual Toolbar when an element is selected */}
          {!previewOnly && selectedEl && (
            <div className="sticky top-2 z-30 mb-3 flex flex-wrap items-center gap-1.5 rounded-full border border-[#00C2A8]/40 bg-[#0B0C0F]/95 px-3 py-1.5 text-xs shadow-[0_10px_30px_rgba(0,0,0,0.6)] backdrop-blur-md">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#00C2A8]/20 px-2 py-0.5 text-[11px] font-medium text-[#00C2A8]">
                <Sparkles className="h-3 w-3" />
                {selectedEl.friendlyName}
              </span>

              {selectedEl.hasParentElement && (
                <button
                  type="button"
                  onClick={handleSelectParent}
                  className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] text-neutral-300 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <ArrowUp className="h-3 w-3" />
                  <span>Select Parent</span>
                </button>
              )}

              <div className="h-3.5 w-px bg-white/15" />

              <label className="inline-flex items-center gap-1.5 px-1.5 text-[11px] text-neutral-300 cursor-pointer">
                <span>Text</span>
                <input
                  type="color"
                  value={selectedEl.color}
                  onChange={(e) => applySelectedStyle('color', e.target.value)}
                  className="h-5 w-5 cursor-pointer rounded-full border border-white/20 bg-transparent"
                />
              </label>

              <label className="inline-flex items-center gap-1.5 px-1.5 text-[11px] text-neutral-300 cursor-pointer">
                <span>Bg</span>
                <input
                  type="color"
                  value={selectedEl.backgroundColor}
                  onChange={(e) => applySelectedStyle('backgroundColor', e.target.value)}
                  className="h-5 w-5 cursor-pointer rounded-full border border-white/20 bg-transparent"
                />
              </label>

              <button
                type="button"
                onClick={() =>
                  applyTransitionPreset(
                    selectedEl.transitionPreset === 'none' ? 'lift' : 'none'
                  )
                }
                className={`rounded-full px-2 py-1 text-[11px] cursor-pointer ${
                  selectedEl.transitionPreset !== 'none'
                    ? 'bg-[#00C2A8]/20 text-[#00C2A8]'
                    : 'text-neutral-300 hover:bg-white/10'
                }`}
              >
                {selectedEl.transitionPreset !== 'none' ? 'Transition: On' : 'Add Transition'}
              </button>

              <div className="h-3.5 w-px bg-white/15" />

              <button
                type="button"
                onClick={handleDuplicateSelected}
                title="Duplicate"
                className="rounded-full p-1 text-neutral-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleDeleteSelected}
                title="Delete"
                className="rounded-full p-1 text-neutral-300 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  iframeRef.current?.contentDocument
                    ?.querySelectorAll('[data-f13-selected]')
                    .forEach((n) => n.removeAttribute('data-f13-selected'));
                  setSelectedId(null);
                  setSelectedEl(null);
                }}
                title="Deselect"
                className="rounded-full p-1 text-neutral-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div
            className={`${iframeWidthClass} flex-1 min-h-[540px] rounded-xl overflow-hidden border border-white/10 bg-white shadow-2xl transition-all duration-200`}
          >
            <iframe
              ref={iframeRef}
              title="Web Creator Live Preview"
              srcDoc={srcDoc}
              onLoad={handleIframeLoad}
              sandbox="allow-same-origin"
              className="h-full w-full border-0 bg-white"
            />
          </div>
        </main>

        {/* Right Inspector Sidebar (Desktop/Tablet) */}
        {!previewOnly && (
          <aside className="hidden md:flex w-72 shrink-0 flex-col border-l border-white/10 bg-[#0B0C0F]">
            <div className="grid grid-cols-2 border-b border-white/10 text-xs font-medium">
              <button
                type="button"
                onClick={() => setRightTab('design')}
                className={`flex items-center justify-center gap-1.5 py-2.5 cursor-pointer ${
                  rightTab === 'design'
                    ? 'border-b-2 border-[#00C2A8] text-white'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Palette className="h-3.5 w-3.5" />
                <span>Design</span>
              </button>
              <button
                type="button"
                onClick={() => setRightTab('css')}
                className={`flex items-center justify-center gap-1.5 py-2.5 cursor-pointer ${
                  rightTab === 'css'
                    ? 'border-b-2 border-[#00C2A8] text-white'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>CSS</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5">
              {rightTab === 'css' ? (
                <div className="flex h-full flex-col gap-2">
                  <label className="text-xs font-medium text-neutral-300">
                    Custom CSS Stylesheet
                  </label>
                  <textarea
                    value={project.customCss}
                    onChange={(e) =>
                      onChangeProject({
                        ...project,
                        customCss: e.target.value,
                        updatedAt: Date.now(),
                      })
                    }
                    placeholder="/* Example:\nh1 { letter-spacing: -0.02em; }\n*/"
                    className="min-h-[280px] flex-1 resize-none rounded-xl border border-white/10 bg-black/60 p-3 font-mono text-xs text-neutral-200 focus:border-[#00C2A8] focus:outline-none"
                  />
                </div>
              ) : (
                renderDesignControls()
              )}
            </div>
          </aside>
        )}

        {/* Mobile Bottom Edit Drawer when an element is selected on small screens */}
        {!previewOnly && selectedEl && (
          <div className="md:hidden fixed inset-x-0 bottom-0 z-40 max-h-[55dvh] overflow-y-auto rounded-t-2xl border-t border-white/15 bg-[#0B0C0F] p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-white">
                Editing {selectedEl.friendlyName}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedId(null);
                  setSelectedEl(null);
                }}
                className="rounded-full p-1 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderDesignControls()}
          </div>
        )}
      </div>
    </div>
  );
};
