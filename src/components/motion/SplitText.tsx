import { useEffect, useRef } from 'react';
import { gsap } from '../../utils/gsapSetup';

interface SplitTextProps {
  text: string;
  accentSuffix?: string;
  accentClassName?: string;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span';
  className?: string;
  style?: React.CSSProperties;
  mode?: 'words' | 'chars' | 'lines';
  direction?: 'up' | 'down' | 'left';
  triggerOnScroll?: boolean;
  ready?: boolean;
  delay?: number;
  stagger?: number;
  duration?: number;
}

export function SplitText({
  text,
  accentSuffix = '',
  accentClassName = 'text-[#00C2A8]',
  as: Tag = 'h2',
  className = '',
  style,
  mode = 'words',
  direction = 'up',
  triggerOnScroll = true,
  ready = true,
  delay = 0,
  stagger = 0.028,
  duration = 0.62,
}: SplitTextProps) {
  const rootRef = useRef<HTMLElement>(null);
  const itemRefs = useRef<HTMLSpanElement[]>([]);

  useEffect(() => {
    if (!ready) return;
    const root = rootRef.current;
    const targets = itemRefs.current.filter(Boolean);
    if (!root || targets.length === 0) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.set(targets, { xPercent: 0, yPercent: 0, rotationX: 0, opacity: 1, clipPath: 'none' });
      return;
    }

    const fromVars: gsap.TweenVars =
      direction === 'down'
        ? {
            yPercent: -110,
            rotationX: -10,
            transformPerspective: 900,
            transformOrigin: '50% 0%',
          }
        : direction === 'left'
          ? {
              xPercent: -28,
              opacity: 0,
              clipPath: 'inset(0% 100% 0% 0%)',
            }
          : {
              yPercent: 112,
              rotationX: 12,
              transformPerspective: 900,
              transformOrigin: '50% 100%',
            };

    const toVars: gsap.TweenVars = {
      xPercent: 0,
      yPercent: 0,
      rotationX: 0,
      opacity: 1,
      ...(direction === 'left' ? { clipPath: 'inset(0% 0% 0% 0%)' } : {}),
      duration,
      delay,
      stagger: Math.min(stagger, mode === 'chars' ? 0.022 : 0.045),
      ease: 'power3.out',
      ...(triggerOnScroll
        ? {
            scrollTrigger: {
              trigger: root,
              start: 'top 95%',
              once: true,
            },
          }
        : {}),
    };

    const ctx = gsap.context(() => {
      gsap.fromTo(targets, fromVars, toVars);
    }, rootRef);

    return () => {
      ctx.revert();
    };
  }, [ready, triggerOnScroll, delay, stagger, duration, direction, mode, text, accentSuffix]);

  const tokens =
    mode === 'lines' ? [text] : mode === 'chars' ? text.split('') : text.split(' ');
  itemRefs.current = [];

  return (
    <Tag
      ref={rootRef as never}
      aria-label={`${text}${accentSuffix}`}
      className={className}
      style={style}
    >
      {tokens.map((token, idx) => {
        const isLast = idx === tokens.length - 1;
        return (
          <span
            key={`${token}-${idx}`}
            aria-hidden="true"
            className={`${mode === 'lines' ? 'block' : 'inline-block'} overflow-hidden align-top [perspective:900px]`}
          >
            <span
              ref={(el) => {
                if (el) itemRefs.current.push(el);
              }}
              className={`${mode === 'lines' ? 'block' : 'inline-block'} will-change-transform`}
            >
              {token === ' ' ? '\u00A0' : token}
              {isLast && accentSuffix ? (
                <span className={accentClassName}>{accentSuffix}</span>
              ) : null}
              {mode === 'words' && !isLast ? '\u00A0' : ''}
            </span>
          </span>
        );
      })}
    </Tag>
  );
}
