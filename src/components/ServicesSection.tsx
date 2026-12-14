import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bot,
  Cloud,
  Code2,
  Compass,
  Database,
  Layers,
  Lock,
  MonitorSmartphone,
  ServerCog,
  Workflow,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { SERVICES, type ServiceItem } from '../data/siteContent';
import { gsap } from '../utils/gsapSetup';
import { ResilientImage } from './ResilientImage';
import { KineticText } from './motion/KineticLink';
import { SplitText } from './motion/SplitText';

interface ServicesSectionProps {
  activeServiceId: string;
  onSelectActiveService: (id: string) => void;
  onInquireService: (serviceTitle: string) => void;
}

interface BentoCardConfig {
  spanClass: string;
  variant: 'hero-wide' | 'visual-tall' | 'standard' | 'horizontal-wide';
}

const BENTO_LAYOUT: Record<string, BentoCardConfig> = {
  'it-consulting': {
    spanClass: 'md:col-span-6 lg:col-span-7',
    variant: 'hero-wide',
  },
  cybersecurity: {
    spanClass: 'md:col-span-6 lg:col-span-5',
    variant: 'visual-tall',
  },
  'web-design-dev': {
    spanClass: 'md:col-span-3 lg:col-span-4',
    variant: 'standard',
  },
  'ai-ml': {
    spanClass: 'md:col-span-3 lg:col-span-4',
    variant: 'visual-tall',
  },
  'cloud-computing': {
    spanClass: 'md:col-span-6 lg:col-span-4',
    variant: 'standard',
  },
  'software-dev': {
    spanClass: 'md:col-span-3 lg:col-span-5',
    variant: 'standard',
  },
  'ui-ux-design': {
    spanClass: 'md:col-span-3 lg:col-span-3',
    variant: 'standard',
  },
  'process-automation': {
    spanClass: 'md:col-span-3 lg:col-span-4',
    variant: 'standard',
  },
  'data-analytics': {
    spanClass: 'md:col-span-3 lg:col-span-6',
    variant: 'horizontal-wide',
  },
  'it-infrastructure': {
    spanClass: 'md:col-span-6 lg:col-span-6',
    variant: 'horizontal-wide',
  },
};

function ServiceIcon({ id }: { id: string }) {
  const cls = 'w-4 h-4 text-[#00C2A8]';
  switch (id) {
    case 'it-consulting':
      return <Compass className={cls} aria-hidden="true" />;
    case 'cybersecurity':
      return <Lock className={cls} aria-hidden="true" />;
    case 'web-design-dev':
      return <MonitorSmartphone className={cls} aria-hidden="true" />;
    case 'ai-ml':
      return <Bot className={cls} aria-hidden="true" />;
    case 'cloud-computing':
      return <Cloud className={cls} aria-hidden="true" />;
    case 'software-dev':
      return <Code2 className={cls} aria-hidden="true" />;
    case 'ui-ux-design':
      return <Layers className={cls} aria-hidden="true" />;
    case 'process-automation':
      return <Workflow className={cls} aria-hidden="true" />;
    case 'data-analytics':
      return <Database className={cls} aria-hidden="true" />;
    default:
      return <ServerCog className={cls} aria-hidden="true" />;
  }
}

export function ServicesSection({
  activeServiceId,
  onSelectActiveService,
  onInquireService,
}: ServicesSectionProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const [modalService, setModalService] = useState<ServiceItem | null>(null);

  useEffect(() => {
    if (!modalService) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalService(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalService]);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      const cards = grid.querySelectorAll('[data-bento-card]');
      gsap.fromTo(
        cards,
        { y: 24, clipPath: 'inset(8% 0% 0% 0%)', opacity: 0.4 },
        {
          y: 0,
          clipPath: 'inset(0% 0% 0% 0%)',
          opacity: 1,
          duration: 0.62,
          stagger: 0.045,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: grid,
            start: 'top 92%',
            once: true,
          },
        },
      );
    }, gridRef);

    return () => {
      ctx.revert();
    };
  }, []);

  return (
    <section
      id="services"
      data-nav-theme="dark"
      className="scroll-mt-12 py-20 sm:py-28 lg:py-36 bg-[#050505] text-white border-t border-white/10"
    >
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-14 lg:mb-20 items-end">
          <div className="lg:col-span-7">
            <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#00C2A8] mb-4">
              / Services · Capabilities
            </div>
            <SplitText
              as="h2"
              text="Defining the direction"
              accentSuffix="."
              mode="words"
              className="font-display font-semibold tracking-[-0.04em] text-white leading-[0.98]"
              style={{ fontSize: 'clamp(2.05rem, 5.4vw, 4.75rem)' }}
            />
          </div>
          <div className="lg:col-span-5">
            <p className="text-sm sm:text-base text-white/65 leading-relaxed max-w-md lg:ml-auto">
              Ten integrated advisory, design, and engineering disciplines built to turn strategic
              ambiguity into resilient production platforms.
            </p>
          </div>
        </div>

        {/* Responsive 12-Column Bento Box Grid */}
        <div
          ref={gridRef}
          className="grid grid-cols-1 md:grid-cols-6 lg:grid-cols-12 gap-4 sm:gap-5 auto-rows-fr"
        >
          {SERVICES.map((service) => {
            const config = BENTO_LAYOUT[service.id] ?? {
              spanClass: 'md:col-span-3 lg:col-span-4',
              variant: 'standard',
            };
            const isActive = service.id === activeServiceId;
            const showBackdropImage =
              config.variant === 'hero-wide' || config.variant === 'visual-tall';
            const showInsetThumb = config.variant === 'horizontal-wide';

            return (
              <article
                key={service.id}
                data-bento-card
                onMouseEnter={() => onSelectActiveService(service.id)}
                onClick={() => onSelectActiveService(service.id)}
                className={`${config.spanClass} group relative overflow-hidden rounded-2xl border p-6 sm:p-7 flex flex-col justify-between gap-6 cursor-pointer transition-all duration-300 ease-out hover:-translate-y-1 ${isActive
                    ? 'bg-[#101214] border-[#00C2A8]/55 shadow-[0_12px_36px_rgba(0,194,168,0.08)]'
                    : 'bg-[#0E0E10] border-white/12 hover:border-[#00C2A8]/40 hover:bg-[#121316]'
                  }`}
              >
                {/* Subtle Editorial Background Visual on Featured Bento Cards */}
                {showBackdropImage && (
                  <div className="pointer-events-none absolute inset-0 overflow-hidden">
                    <ResilientImage
                      src={service.image}
                      alt={service.imageAlt}
                      loading="lazy"
                      className="w-full h-full object-cover opacity-20 group-hover:opacity-30 group-hover:scale-[1.03] transition-all duration-500 ease-out"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505]/85 to-[#050505]/55" />
                  </div>
                )}

                {/* Top Meta Bar: Index + Icon */}
                <div className="relative z-10 flex items-center justify-between gap-4">
                  <span
                    className={`font-mono text-[11px] uppercase tracking-[0.08em] tabular-nums transition-colors ${isActive ? 'text-[#00C2A8]' : 'text-white/50 group-hover:text-[#00C2A8]'
                      }`}
                  >
                    {service.index} · {service.engagementModel}
                  </span>
                  <span className="w-8 h-8 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center shrink-0 group-hover:border-[#00C2A8]/40 transition-colors">
                    <ServiceIcon id={service.id} />
                  </span>
                </div>

                {/* Middle Content + Optional Horizontal Thumbnail */}
                <div
                  className={`relative z-10 flex ${showInsetThumb ? 'flex-col sm:flex-row sm:items-center gap-5' : 'flex-col gap-3'
                    }`}
                >
                  <div className="flex-1 space-y-2.5">
                    <h3
                      className={`font-display font-semibold tracking-tight leading-[1.15] transition-colors ${config.variant === 'hero-wide'
                          ? 'text-2xl sm:text-3xl'
                          : 'text-xl sm:text-[1.35rem]'
                        } ${isActive ? 'text-[#00C2A8]' : 'text-white group-hover:text-[#00C2A8]'}`}
                    >
                      {service.title}
                    </h3>
                    <p className="text-sm text-white/68 leading-relaxed max-w-xl">
                      {service.shortTagline}
                    </p>
                  </div>

                  {showInsetThumb && (
                    <div className="w-full sm:w-36 aspect-[16/10] sm:aspect-[4/3] rounded-xl overflow-hidden border border-white/10 bg-neutral-900 shrink-0">
                      <ResilientImage
                        src={service.image}
                        alt={service.imageAlt}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                      />
                    </div>
                  )}
                </div>

                {/* Bottom Deliverables Pills + Actions */}
                <div className="relative z-10 space-y-4 pt-4 border-t border-white/10">
                  {(config.variant === 'hero-wide' || config.variant === 'horizontal-wide') && (
                    <div className="flex flex-wrap gap-2">
                      {service.deliverables.slice(0, 3).map((item) => (
                        <span
                          key={item}
                          className="text-[11px] text-white/70 bg-white/[0.04] border border-white/10 rounded-full px-3 py-1"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectActiveService(service.id);
                        setModalService(service);
                      }}
                      aria-label={`Explore ${service.title}`}
                      className="group/btn inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#00C2A8] pb-0.5 border-b border-[#00C2A8] hover:text-white hover:border-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <KineticText>EXPLORE</KineticText>
                      <ArrowUpRight
                        className="w-3.5 h-3.5 transition-transform duration-200 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectActiveService(service.id);
                        onInquireService(service.title);
                      }}
                      className="text-[11px] font-medium uppercase tracking-[0.08em] text-white/70 hover:text-[#00C2A8] pb-0.5 border-b border-white/25 hover:border-[#00C2A8] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <KineticText>START PROJECT</KineticText>
                    </button>
                  </div>
                </div>

                {/* Animated hover accent border along card base */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-[#00C2A8] to-transparent origin-center scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out"
                />
              </article>
            );
          })}
        </div>
      </div>

      {/* Service Detail Modal */}
      <AnimatePresence>
        {modalService && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            data-lenis-prevent
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
            onClick={() => setModalService(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="service-modal-title"
              onClick={(e) => e.stopPropagation()}
              className="bg-[#0E0E10] text-white border border-white/15 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
            >
              <div className="aspect-[16/9] overflow-hidden bg-neutral-900 relative">
                <ResilientImage
                  src={modalService.image}
                  alt={modalService.imageAlt}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setModalService(null)}
                  aria-label="Close service details"
                  className="absolute top-4 right-4 w-10 h-10 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-[#00C2A8] hover:text-[#050505] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                <div className="flex items-center justify-between gap-4">
                  <span className="font-mono text-[11px] uppercase tracking-[0.07em] text-[#00C2A8] tabular-nums">
                    {modalService.index} · {modalService.engagementModel}
                  </span>
                  <ServiceIcon id={modalService.id} />
                </div>

                <div>
                  <h3
                    id="service-modal-title"
                    className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white"
                  >
                    {modalService.title}
                  </h3>
                  <p className="mt-3 text-base text-white/75 leading-relaxed">
                    {modalService.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-white/10">
                  <h4 className="text-[11px] uppercase tracking-[0.08em] text-white/50 mb-3">
                    Typical Deliverables
                  </h4>
                  <ul className="space-y-2">
                    {modalService.deliverables.map((item) => (
                      <li
                        key={item}
                        className="text-sm text-white/80 flex items-center justify-between py-2 border-b border-white/8 last:border-b-0"
                      >
                        <span>{item}</span>
                        <span className="font-mono text-xs text-[#00C2A8]">Included</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-end gap-4">
                  <button
                    type="button"
                    onClick={() => setModalService(null)}
                    className="text-xs font-medium uppercase tracking-[0.08em] text-white/70 hover:text-white border-b border-white/25 pb-0.5 cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const title = modalService.title;
                      setModalService(null);
                      onInquireService(title);
                    }}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#00C2A8] text-[#050505] text-xs font-semibold uppercase tracking-[0.07em] hover:bg-white transition-colors cursor-pointer"
                  >
                    <span>Discuss This Service</span>
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
