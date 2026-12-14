import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { MotionConfig } from 'motion/react';
import { BrandStorySection } from './components/BrandStorySection';
import { AboutUsSection } from './components/AboutUsSection';
import { CinematicHeroSequence } from './components/CinematicHeroSequence';
import { ContactSection } from './components/ContactSection';
import { Footer } from './components/Footer';
import { FullScreenMenu } from './components/FullScreenMenu';
import { ImpactSection } from './components/ImpactSection';
import { InsightsSection } from './components/InsightsSection';
import { Navbar } from './components/Navbar';
import { ProcessSection } from './components/ProcessSection';
import { ProjectsSection } from './components/ProjectsSection';
import { ServicesSection } from './components/ServicesSection';
import { StudioSection } from './components/StudioSection';
import { TestimonialsSection } from './components/TestimonialsSection';
import { WhyUsSection } from './components/WhyUsSection';
import { CustomCursor } from './components/motion/CustomCursor';
import { PageTransitionCurtain } from './components/motion/PageTransitionCurtain';
import { SearchPanel } from './components/SearchPanel';
import { SERVICES } from './data/siteContent';
import { ScrollTrigger, gsap } from './utils/gsapSetup';

const AssistantView = lazy(() =>
  import('./components/AssistantView').then((mod) => ({ default: mod.AssistantView }))
);
const WebCreatorExperience = lazy(() =>
  import('./components/web-creator/WebCreatorExperience').then((mod) => ({
    default: mod.WebCreatorExperience,
  }))
);

const SECTION_LABELS: Record<string, string> = {
  hero: 'Home',
  'digital-hero': 'Digital Reality',
  impact: 'Impact',
  about: 'About Us',
  projects: 'Projects',
  services: 'Services',
  programs: 'Programs',
  method: 'Method',
  insights: 'Insights',
  testimonials: 'Voices',
  studio: 'Studio',
  contact: 'Let’s Talk',
};

export default function App() {
  const lenisRef = useRef<Lenis | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const transitionTimerRef = useRef<number | null>(null);

  const introComplete = true;
  const [menuOpen, setMenuOpen] = useState(false);

  const [curtainActive, setCurtainActive] = useState(false);
  const [curtainLabel, setCurtainLabel] = useState('');

  const [activeServiceId, setActiveServiceId] = useState<string>(SERVICES[0].id);
  const [preselectedService, setPreselectedService] = useState<string>('');
  const [preselectedContextNote, setPreselectedContextNote] = useState<string>('');

  const [currentPath, setCurrentPath] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [currentSearch, setCurrentSearch] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.search : ''
  );
  const [searchPanelOpen, setSearchPanelOpen] = useState(false);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
      setCurrentSearch(window.location.search);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = useCallback((url: string) => {
    window.history.pushState({}, '', url);
    setCurrentPath(window.location.pathname);
    setCurrentSearch(window.location.search);
    window.scrollTo(0, 0);
  }, []);

  const isAiRoute = currentPath.startsWith('/ai');
  const isWebCreatorRoute = currentPath.startsWith('/web-creator');

  // Lock outer window scroll when in full-screen AI consultation or Web Creator interface
  useEffect(() => {
    if (isAiRoute || isWebCreatorRoute) {
      const prevBodyOverflow = document.body.style.overflow;
      const prevHtmlOverflow = document.documentElement.style.overflow;
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevBodyOverflow;
        document.documentElement.style.overflow = prevHtmlOverflow;
      };
    }
  }, [isAiRoute, isWebCreatorRoute]);

  // Sync single responsive Lenis instance with GSAP ScrollTrigger for immediate touchpad control
  useEffect(() => {
    if (isAiRoute || isWebCreatorRoute || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const lenis = new Lenis({
      lerp: 0.14,
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.2,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    let refreshTimer: number | null = null;
    const scheduleRefresh = () => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        lenis.resize();
        ScrollTrigger.refresh();
      }, 160);
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && mainRef.current
        ? new ResizeObserver(scheduleRefresh)
        : null;
    if (resizeObserver && mainRef.current) {
      resizeObserver.observe(mainRef.current);
    }

    document.fonts?.ready?.then(() => {
      scheduleRefresh();
    });

    return () => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      resizeObserver?.disconnect();
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [isAiRoute, isWebCreatorRoute]);

  // Pause Lenis cleanly while overlay dialogs are open without trapping scroll after close
  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (menuOpen || searchPanelOpen) {
      lenis.stop();
    } else {
      lenis.start();
    }
  }, [menuOpen, searchPanelOpen]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const handleScrollToY = useCallback((targetY: number) => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (lenisRef.current && !reducedMotion) {
      lenisRef.current.scrollTo(targetY, { duration: 0.9 });
    } else {
      window.scrollTo({ top: targetY, behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  }, []);

  const jumpToSection = useCallback((sectionId: string, useCurtain = false) => {
    const resolvedId = sectionId === 'home' ? 'hero' : sectionId === 'work' ? 'projects' : sectionId;
    const target = resolvedId === 'hero' ? document.body : document.getElementById(resolvedId);
    if (!target) return;

    const performScroll = () => {
      if (resolvedId === 'hero') {
        if (lenisRef.current) {
          lenisRef.current.scrollTo(0, { immediate: useCurtain });
        } else {
          window.scrollTo({ top: 0, behavior: useCurtain ? 'auto' : 'smooth' });
        }
        return;
      }

      if (lenisRef.current) {
        lenisRef.current.scrollTo(target, { immediate: useCurtain });
      } else {
        target.scrollIntoView({ behavior: useCurtain ? 'auto' : 'smooth', block: 'start' });
      }
    };

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!useCurtain || reducedMotion) {
      performScroll();
      return;
    }

    if (transitionTimerRef.current) {
      window.clearTimeout(transitionTimerRef.current);
    }

    setCurtainLabel(SECTION_LABELS[resolvedId] ?? 'Arkon');
    setCurtainActive(true);

    transitionTimerRef.current = window.setTimeout(() => {
      performScroll();
      transitionTimerRef.current = window.setTimeout(() => {
        setCurtainActive(false);
        window.requestAnimationFrame(() => {
          lenisRef.current?.resize();
          ScrollTrigger.refresh();
        });
      }, 240);
    }, 340);
  }, []);

  const handleInquireService = useCallback(
    (serviceTitle: string) => {
      setPreselectedService(serviceTitle);
      setPreselectedContextNote(`Interested in learning more about ${serviceTitle}.`);
      jumpToSection('contact', false);
    },
    [jumpToSection],
  );

  const handleStartProjectFromCase = useCallback(
    (projectTitle: string) => {
      setPreselectedService('Software Development');
      setPreselectedContextNote(
        `Exploring a project inspired by the ${projectTitle} concept showcase.`,
      );
      jumpToSection('contact', false);
    },
    [jumpToSection],
  );

  const handleSelectServiceFromFooter = useCallback(
    (serviceId: string) => {
      setActiveServiceId(serviceId);
      jumpToSection('services', true);
    },
    [jumpToSection],
  );

  if (isWebCreatorRoute) {
    return (
      <Suspense
        fallback={
          <div className="fixed inset-0 flex items-center justify-center bg-[#050505] text-sm text-neutral-400">
            Loading Web Creator...
          </div>
        }
      >
        <WebCreatorExperience onBackToHome={() => navigateTo('/')} />
      </Suspense>
    );
  }

  if (isAiRoute) {
    const params = new URLSearchParams(currentSearch);
    const initialQuery = params.get('query') || params.get('q');
    return (
      <Suspense
        fallback={
          <div className="fixed inset-0 flex items-center justify-center bg-black text-sm text-neutral-400">
            Loading F13 Technology-AI...
          </div>
        }
      >
        <AssistantView
          onBackToHome={() => navigateTo('/')}
          initialQuery={initialQuery}
        />
      </Suspense>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-white text-[#0A0A0A] overflow-x-clip">
        <CustomCursor />

        <PageTransitionCurtain isActive={curtainActive} targetLabel={curtainLabel} />

        <Navbar
          introComplete={introComplete}
          onNavigateSection={(id) => jumpToSection(id, true)}
          onOpenMenu={() => setMenuOpen(true)}
          menuOpen={menuOpen}
          onOpenSearch={() => setSearchPanelOpen(true)}
          onNavigateWebCreator={() => navigateTo('/web-creator')}
        />

        <SearchPanel
          isOpen={searchPanelOpen}
          onClose={() => setSearchPanelOpen(false)}
          onNavigateToAi={(query) => {
            setSearchPanelOpen(false);
            navigateTo(`/ai?query=${encodeURIComponent(query)}`);
          }}
        />

        <FullScreenMenu
          isOpen={menuOpen}
          onClose={() => setMenuOpen(false)}
          onNavigateSection={(id) => jumpToSection(id, true)}
          onNavigateWebCreator={() => navigateTo('/web-creator')}
        />

        <main ref={mainRef}>
          <CinematicHeroSequence
            introComplete={introComplete}
            menuOpen={menuOpen}
            onExploreImpact={() => jumpToSection('impact', false)}
            onRequestScrollToY={handleScrollToY}
          />

          <ImpactSection onViewResults={() => jumpToSection('projects', false)} />

          <BrandStorySection introComplete={introComplete} />

          <AboutUsSection
            onExploreServices={() => jumpToSection('services', false)}
            onStartConversation={() => jumpToSection('contact', false)}
          />

          <ProjectsSection onStartProjectInquiry={handleStartProjectFromCase} />

          <ServicesSection
            activeServiceId={activeServiceId}
            onSelectActiveService={setActiveServiceId}
            onInquireService={handleInquireService}
          />

          <ProcessSection />

          <WhyUsSection introComplete={introComplete} />

          <InsightsSection />

          <TestimonialsSection />

          <StudioSection onStartConversation={() => jumpToSection('contact', false)} />

          <ContactSection
            preselectedService={preselectedService}
            preselectedContextNote={preselectedContextNote}
          />
        </main>

        <Footer
          onNavigateSection={(id) => jumpToSection(id, true)}
          onSelectServiceFromFooter={handleSelectServiceFromFooter}
          onNavigateWebCreator={() => navigateTo('/web-creator')}
        />
      </div>
    </MotionConfig>
  );
}
