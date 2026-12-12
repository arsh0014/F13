import { useEffect, useRef, type ReactNode } from 'react';
import { gsap } from '../../utils/gsapSetup';

interface MaskRevealProps {
  children: ReactNode;
  direction?: 'up' | 'down' | 'left' | 'right';
  delay?: number;
  duration?: number;
  className?: string;
  triggerOnScroll?: boolean;
  ready?: boolean;
}

/**
 * Architectural clip-path + directional slide reveal for editorial blocks,
 * eyebrows, paragraphs, and interactive containers.
 */
export function MaskReveal({
  children,
  direction = 'up',
  delay = 0,
  duration = 0.72,
  className = '',
  triggerOnScroll = true,
  ready = true,
}: MaskRevealProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ready) return;
    const node = ref.current;
    if (!node) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.set(node, { x: 0, y: 0, opacity: 1, clipPath: 'none' });
      return;
    }

    const fromClip =
      direction === 'left'
        ? 'inset(0% 100% 0% 0%)'
        : direction === 'right'
          ? 'inset(0% 0% 0% 100%)'
          : direction === 'down'
            ? 'inset(0% 0% 100% 0%)'
            : 'inset(100% 0% 0% 0%)';

    const fromOffset =
      direction === 'left'
        ? { x: -18, y: 0 }
        : direction === 'right'
          ? { x: 18, y: 0 }
          : direction === 'down'
            ? { x: 0, y: -16 }
            : { x: 0, y: 20 };

    const ctx = gsap.context(() => {
      gsap.fromTo(
        node,
        { clipPath: fromClip, ...fromOffset, opacity: 0.35 },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          x: 0,
          y: 0,
          opacity: 1,
          duration,
          delay,
          ease: 'power3.out',
          ...(triggerOnScroll
            ? {
                scrollTrigger: {
                  trigger: node,
                  start: 'top 94%',
                  once: true,
                },
              }
            : {}),
        },
      );
    }, ref);

    return () => {
      ctx.revert();
    };
  }, [direction, delay, duration, triggerOnScroll, ready]);

  return (
    <div ref={ref} className={`will-change-transform ${className}`}>
      {children}
    </div>
  );
}

interface HairlineDrawProps {
  className?: string;
  origin?: 'left' | 'center' | 'right';
  delay?: number;
  duration?: number;
  triggerOnScroll?: boolean;
  ready?: boolean;
}

/**
 * Progressively draws a 1px architectural divider line along scaleX.
 */
export function HairlineDraw({
  className = 'h-[1px] w-full bg-[#0A0A0A]/12',
  origin = 'left',
  delay = 0,
  duration = 0.78,
  triggerOnScroll = true,
  ready = true,
}: HairlineDrawProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ready) return;
    const node = ref.current;
    if (!node) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.set(node, { scaleX: 1 });
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        node,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration,
          delay,
          ease: 'power3.out',
          ...(triggerOnScroll
            ? {
                scrollTrigger: {
                  trigger: node,
                  start: 'top 95%',
                  once: true,
                },
              }
            : {}),
        },
      );
    }, ref);

    return () => {
      ctx.revert();
    };
  }, [delay, duration, triggerOnScroll, ready]);

  const originClass =
    origin === 'center' ? 'origin-center' : origin === 'right' ? 'origin-right' : 'origin-left';

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`${originClass} will-change-transform ${className}`}
    />
  );
}

interface ParallaxDriftProps {
  children: ReactNode;
  distanceY?: number;
  className?: string;
}

/**
 * Subtle desktop-only scrubbed vertical drift for layered visual depth.
 */
export function ParallaxDrift({
  children,
  distanceY = 24,
  className = '',
}: ParallaxDriftProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (
      !node ||
      window.innerWidth < 768 ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        node,
        { y: -distanceY },
        {
          y: distanceY,
          ease: 'none',
          scrollTrigger: {
            trigger: node,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.4,
          },
        },
      );
    }, ref);

    return () => {
      ctx.revert();
    };
  }, [distanceY]);

  return (
    <div ref={ref} className={`will-change-transform ${className}`}>
      {children}
    </div>
  );
}
