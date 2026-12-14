import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { IMPACT_METRICS, IMAGES } from '../data/siteContent';
import { gsap } from '../utils/gsapSetup';
import { MagneticButton } from './MagneticButton';
import { ResilientImage } from './ResilientImage';
import { KineticText } from './motion/KineticLink';
import { SplitText } from './motion/SplitText';

function ScrollAnimatedCounter({ target, suffix }: { target: number; suffix: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(target);
      return;
    }

    const counter = { value: 0 };
    const ctx = gsap.context(() => {
      gsap.fromTo(
        counter,
        { value: 0 },
        {
          value: target,
          duration: 1.25,
          ease: 'power3.out',
          immediateRender: false,
          scrollTrigger: {
            trigger: el,
            start: 'top 95%',
            once: true,
          },
          onUpdate: () => {
            setDisplay(Math.round(counter.value));
          },
        },
      );
    }, ref);

    return () => {
      ctx.revert();
    };
  }, [target]);

  return (
    <span ref={ref} className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
}

interface ImpactSectionProps {
  onViewResults: () => void;
}

export function ImpactSection({ onViewResults }: ImpactSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const bgGridRef = useRef<HTMLDivElement>(null);
  const imageIntroRef = useRef<HTMLDivElement>(null);
  const impactCopyRef = useRef<HTMLDivElement>(null);
  const clusterRef = useRef<HTMLDivElement>(null);
  const topLineRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const imageIntro = imageIntroRef.current;
    const impactCopy = impactCopyRef.current;
    const cluster = clusterRef.current;
    const line = topLineRef.current;
    const grid = gridRef.current;
    if (
      !section ||
      !imageIntro ||
      !impactCopy ||
      !cluster ||
      !line ||
      !grid ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const getClusterMetrics = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (vw < 640) {
        const gap = Math.max(6, Math.round(vw * 0.02));
        const unit = Math.min(220, Math.floor((vw * 0.9 - gap * 2) / 3.18));
        const sideW = unit;
        const centerW = Math.round(unit * 1.18);
        const sideH = Math.round(sideW * 1.2);
        const centerH = Math.round(centerW * 1.22);
        return {
          gap,
          widths: [sideW, centerW, sideW],
          heights: [sideH, centerH, sideH],
          endWidths: [48, 56, 48],
          endHeight: 48,
          endX: 0,
          endY: 105,
        };
      }
      const gap = Math.round(Math.min(18, vw * 0.015));
      const scale = Math.min(1, (vw * 0.9) / (1400 + gap * 2), (vh * 0.72) / 650);
      return {
        gap,
        widths: [440, 520, 440].map((v) => Math.round(v * scale)),
        heights: [530, 650, 530].map((v) => Math.round(v * scale)),
        endWidths: [64, 80, 64],
        endHeight: 64,
        endX: Math.min(vw * 0.2, 300),
        endY: -42,
      };
    };

    const ctx = gsap.context(() => {
      const clusterCards = cluster.querySelectorAll<HTMLElement>('[data-cluster-card]');
      const initMetrics = getClusterMetrics();

      // This is one shared cluster, not two versions that fade between each other.
      // It starts oversized in the centre and physically travels to its compact
      // place beside the heading as the visitor scrolls.
      gsap.set(impactCopy, { autoAlpha: 0, y: 24 });
      gsap.set(cluster, {
        xPercent: -50,
        yPercent: -50,
        gap: initMetrics.gap,
      });
      gsap.set(clusterCards, {
        width: (index) => initMetrics.widths[index],
        height: (index) => initMetrics.heights[index],
      });

      const introTimeline = gsap.timeline({
        scrollTrigger: {
          trigger: imageIntro,
          start: 'top top',
          end: '+=68%',
          scrub: true,
          pin: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onRefresh: () => {
            const refreshed = getClusterMetrics();
            gsap.set(cluster, { gap: refreshed.gap });
          },
        },
      });

      introTimeline
        .fromTo(
          cluster,
          { gap: () => getClusterMetrics().gap },
          {
            x: () => getClusterMetrics().endX,
            y: () => getClusterMetrics().endY,
            gap: 8,
            ease: 'power3.inOut',
          },
          0,
        )
        .fromTo(
          clusterCards,
          {
            width: (index) => getClusterMetrics().widths[index],
            height: (index) => getClusterMetrics().heights[index],
          },
          {
            width: (index) => getClusterMetrics().endWidths[index],
            height: () => getClusterMetrics().endHeight,
            ease: 'power3.inOut',
          },
          0,
        )
        .fromTo(
          impactCopy,
          { autoAlpha: 0, y: 42 },
          { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' },
          0.3,
        );

      gsap.fromTo(
        line,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: line,
            start: 'top 95%',
            end: 'bottom 2%',
            toggleActions: 'play none play none',
          },
        },
      );

      const cols = grid.querySelectorAll('[data-impact-col]');
      gsap.fromTo(
        cols,
        { y: 24, clipPath: 'inset(0% 0% 100% 0%)', opacity: 0.3 },
        {
          y: 0,
          clipPath: 'inset(0% 0% 0% 0%)',
          opacity: 1,
          duration: 0.65,
          stagger: 0.08,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: grid,
            start: 'top 95%',
            once: true,
          },
        },
      );

      if (bgGridRef.current && window.innerWidth >= 1024) {
        gsap.fromTo(
          bgGridRef.current,
          { yPercent: -3 },
          {
            yPercent: 3,
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.5,
            },
          },
        );
      }
    }, sectionRef);

    return () => {
      ctx.revert();
    };
  }, []);

  return (
    <section
      id="impact"
      data-nav-theme="light"
      ref={sectionRef}
      aria-label="Clarity and impact metrics"
      className="relative scroll-mt-12 py-24 sm:py-32 lg:py-40 bg-white text-[#0A0A0A] overflow-x-clip"
    >
      {/* Subtle isometric blueprint pattern with gentle scroll drift */}
      <div
        ref={bgGridRef}
        aria-hidden="true"
        className="pointer-events-none absolute -inset-y-12 inset-x-0 opacity-[0.35] will-change-transform"
        style={{
          backgroundImage:
            'linear-gradient(30deg, transparent 49.25%, rgba(10,10,10,0.09) 49.7%, rgba(10,10,10,0.09) 50.3%, transparent 50.75%), linear-gradient(150deg, transparent 49.25%, rgba(10,10,10,0.09) 49.7%, rgba(10,10,10,0.09) 50.3%, transparent 50.75%), linear-gradient(to right, rgba(10,10,10,0.06) 1px, transparent 1px)',
          backgroundSize: '176px 102px, 176px 102px, 88px 102px',
        }}
      />

      <div className="relative z-10 max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12">
        {/* The original three-card treatment is a single shared element throughout the scroll. */}
        <div
          ref={imageIntroRef}
          aria-label="Selected Arkon work"
          className="relative min-h-[100svh] flex items-center justify-center"
        >
          {/* Copy is underneath the cards at first, then becomes visible while they land beside it. */}
          <div ref={impactCopyRef} className="absolute inset-x-0 top-1/2 -translate-y-1/2 max-w-4xl mx-auto text-center">
            <h2
              className="font-display font-semibold tracking-[-0.045em] text-[#0A0A0A] leading-[0.95]"
              style={{ fontSize: 'clamp(2.45rem, 8.8vw, 7.75rem)' }}
            >
              <SplitText as="span" text="We bring" mode="words" className="block" />
              <SplitText as="span" text="clarity" accentSuffix="." mode="words" />
            </h2>

            <p className="mt-7 sm:mt-9 text-sm sm:text-base lg:text-[17px] text-[#525252] max-w-lg mx-auto leading-relaxed">
              Growth raises complex technical questions. We help align executive priorities and turn
              structural challenges into clear decisions, resilient platforms, and measurable velocity.
            </p>

            <div className="mt-7 flex justify-center">
              <MagneticButton
                onClick={onViewResults}
                strength={0.2}
                className="group inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.09em] text-[#0A0A0A] pb-1 border-b border-[#0A0A0A] hover:text-[#009B86] hover:border-[#009B86] transition-colors cursor-pointer"
              >
                <KineticText>SEE OUR RESULTS</KineticText>
                <ArrowRight
                  className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </MagneticButton>
            </div>
          </div>

          <div
            ref={clusterRef}
            aria-hidden="true"
            className="absolute left-1/2 top-1/2 z-10 inline-flex items-start gap-2 motion-reduce:hidden"
          >
            <div data-cluster-card className="w-12 h-12 sm:w-16 sm:h-16 rounded-lg overflow-hidden shadow-md rotate-[-3deg]">
              <ResilientImage src={IMAGES.heroStudio} alt="" className="w-full h-full object-cover" />
            </div>
            <div data-cluster-card className="w-14 h-12 sm:w-20 sm:h-16 rounded-lg overflow-hidden shadow-md">
              <ResilientImage src={IMAGES.insightGlass} alt="" className="w-full h-full object-cover" />
            </div>
            <div data-cluster-card className="w-12 h-12 sm:w-16 sm:h-16 rounded-lg overflow-hidden shadow-md rotate-[3deg]">
              <ResilientImage src={IMAGES.approachTeam} alt="" className="w-full h-full object-cover" />
            </div>
          </div>
        </div>

        {/* Hairline Divider & Clean Editorial Numbers Strip matching 00:08-00:09 */}
        <div className="mt-20 sm:mt-24">
          <div
            ref={topLineRef}
            aria-hidden="true"
            className="h-[1px] w-full bg-[#0A0A0A]/12 origin-left will-change-transform"
          />

          <div
            ref={gridRef}
            className="pt-12 sm:pt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 items-start"
          >
            <div className="lg:col-span-3 text-xs text-[#525252] leading-relaxed max-w-[200px]">
              / What shifts when clear strategy meets production engineering.
            </div>

            <div className="lg:col-span-9 grid grid-cols-2 lg:grid-cols-4 gap-8">
              {IMPACT_METRICS.map((metric) => (
                <div
                  key={metric.id}
                  data-impact-col
                  className="group relative pb-5 space-y-2 will-change-transform"
                >
                  <div
                    className="font-display font-medium tracking-tight text-[#0A0A0A] leading-none transition-colors duration-200 group-hover:text-[#009B86]"
                    style={{ fontSize: 'clamp(2.85rem, 4.8vw, 4.15rem)' }}
                  >
                    <ScrollAnimatedCounter target={metric.value} suffix={metric.suffix} />
                  </div>
                  <div className="text-[11px] uppercase tracking-[0.06em] font-medium text-[#0A0A0A]">
                    {metric.label}
                  </div>
                  <div className="text-xs text-[#737373]">{metric.note}</div>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-0 inset-x-0 h-[1px] bg-[#0A0A0A]/10"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-0 inset-x-0 h-[1.5px] bg-[#00C2A8] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
