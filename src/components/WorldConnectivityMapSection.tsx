import { useEffect, useMemo, useRef, useState } from 'react';
import { Globe2, RotateCcw, ShieldCheck } from 'lucide-react';
import {
  ILLUSTRATIVE_CONNECTIVITY_NODES,
  ILLUSTRATIVE_CONNECTIVITY_ROUTES,
  type ConnectivityNode,
} from '../data/siteContent';
import { gsap } from '../utils/gsapSetup';
import { HairlineDraw, MaskReveal } from './motion/RevealBlock';
import { SplitText } from './motion/SplitText';

const MAP_WIDTH = 1000;
const MAP_HEIGHT = 500;

function projectLonLat(lon: number, lat: number): { x: number; y: number } {
  const x = ((lon + 180) / 360) * MAP_WIDTH;
  const y = ((90 - lat) / 180) * MAP_HEIGHT;
  return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
}

function toSvgPolygonPath(coords: Array<[number, number]>): string {
  return (
    coords
      .map(([lon, lat], idx) => {
        const { x, y } = projectLonLat(lon, lat);
        return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
      })
      .join(' ') + ' Z'
  );
}

// Accurate equirectangular continent contours in [lon, lat] pairs
const CONTINENT_PATHS: Array<{ id: string; label: string; d: string }> = [
  {
    id: 'north-america',
    label: 'North America',
    d: toSvgPolygonPath([
      [-168, 66],
      [-162, 71],
      [-136, 69],
      [-124, 71],
      [-96, 70],
      [-82, 65],
      [-79, 53],
      [-64, 60],
      [-55, 52],
      [-66, 44],
      [-75, 36],
      [-80, 26],
      [-82, 30],
      [-90, 29],
      [-97, 26],
      [-96, 19],
      [-87, 21],
      [-84, 11],
      [-78, 8],
      [-83, 9],
      [-92, 14],
      [-105, 20],
      [-110, 24],
      [-117, 32],
      [-124, 41],
      [-125, 49],
      [-136, 58],
      [-151, 60],
      [-162, 56],
      [-166, 61],
    ]),
  },
  {
    id: 'greenland',
    label: 'Greenland',
    d: toSvgPolygonPath([
      [-56, 68],
      [-68, 76],
      [-52, 82],
      [-24, 82],
      [-18, 75],
      [-22, 70],
      [-37, 65],
      [-44, 60],
      [-52, 63],
    ]),
  },
  {
    id: 'south-america',
    label: 'South America',
    d: toSvgPolygonPath([
      [-78, 9],
      [-72, 12],
      [-62, 10],
      [-51, 2],
      [-44, -2],
      [-35, -6],
      [-39, -15],
      [-41, -22],
      [-48, -28],
      [-53, -34],
      [-62, -41],
      [-66, -48],
      [-68, -55],
      [-73, -53],
      [-75, -45],
      [-72, -33],
      [-70, -18],
      [-77, -12],
      [-81, -5],
      [-79, 2],
    ]),
  },
  {
    id: 'europe',
    label: 'Europe',
    d: toSvgPolygonPath([
      [-9, 37],
      [-9, 43],
      [-2, 43],
      [-4, 48],
      [2, 51],
      [8, 54],
      [8, 57],
      [11, 58],
      [5, 61],
      [13, 68],
      [28, 71],
      [42, 68],
      [58, 69],
      [60, 56],
      [48, 46],
      [39, 45],
      [33, 45],
      [29, 41],
      [24, 38],
      [20, 39],
      [16, 40],
      [12, 44],
      [8, 44],
      [3, 42],
      [-5, 36],
    ]),
  },
  {
    id: 'uk-ireland',
    label: 'British Isles',
    d: toSvgPolygonPath([
      [-6, 50],
      [-5, 55],
      [-3, 58],
      [1, 53],
      [-1, 50],
    ]),
  },
  {
    id: 'africa',
    label: 'Africa',
    d: toSvgPolygonPath([
      [-6, 36],
      [10, 37],
      [15, 32],
      [25, 32],
      [33, 31],
      [43, 12],
      [51, 11],
      [45, 2],
      [40, -10],
      [35, -24],
      [28, -33],
      [18, -35],
      [14, -22],
      [12, -12],
      [9, 4],
      [2, 6],
      [-8, 5],
      [-17, 14],
      [-16, 22],
      [-10, 30],
    ]),
  },
  {
    id: 'madagascar',
    label: 'Madagascar',
    d: toSvgPolygonPath([
      [49, -12],
      [50, -19],
      [46, -25],
      [44, -21],
      [46, -15],
    ]),
  },
  {
    id: 'asia',
    label: 'Asia',
    d: toSvgPolygonPath([
      [27, 41],
      [36, 37],
      [35, 31],
      [43, 13],
      [59, 22],
      [52, 26],
      [57, 27],
      [67, 24],
      [73, 19],
      [77, 8],
      [82, 16],
      [88, 22],
      [93, 21],
      [98, 16],
      [103, 2],
      [105, 10],
      [109, 13],
      [108, 21],
      [115, 22],
      [121, 25],
      [122, 31],
      [119, 37],
      [124, 40],
      [129, 35],
      [129, 41],
      [136, 45],
      [141, 53],
      [158, 53],
      [162, 60],
      [176, 66],
      [162, 70],
      [136, 72],
      [104, 76],
      [82, 73],
      [60, 69],
      [58, 56],
      [48, 46],
      [40, 42],
    ]),
  },
  {
    id: 'japan',
    label: 'Japan',
    d: toSvgPolygonPath([
      [130, 32],
      [136, 35],
      [140, 38],
      [144, 44],
      [140, 44],
      [138, 37],
      [132, 34],
    ]),
  },
  {
    id: 'australia',
    label: 'Australia',
    d: toSvgPolygonPath([
      [114, -22],
      [123, -16],
      [131, -12],
      [137, -13],
      [142, -11],
      [146, -18],
      [153, -27],
      [150, -37],
      [141, -38],
      [132, -32],
      [122, -34],
      [115, -34],
      [113, -27],
    ]),
  },
  {
    id: 'new-zealand',
    label: 'New Zealand',
    d: toSvgPolygonPath([
      [173, -35],
      [178, -38],
      [172, -44],
      [167, -46],
      [170, -42],
      [174, -39],
    ]),
  },
];

function buildCurvedArc(from: { x: number; y: number }, to: { x: number; y: number }): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2 - Math.min(72, Math.max(18, dist * 0.24));
  return `M ${from.x} ${from.y} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${to.x} ${to.y}`;
}

export function WorldConnectivityMapSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const mapStageRef = useRef<HTMLDivElement>(null);
  const cameraGroupRef = useRef<SVGGElement>(null);
  const continentGroupRef = useRef<SVGGElement>(null);
  const clipRectRef = useRef<SVGRectElement>(null);
  const arcRefs = useRef<Record<string, SVGPathElement | null>>({});
  const particleRefs = useRef<Record<string, SVGCircleElement | null>>({});
  const markerGroupRefs = useRef<Record<string, SVGGElement | null>>({});

  const [selectedNodeId, setSelectedNodeId] = useState<string>('eu-central');
  const [cameraFocused, setCameraFocused] = useState(false);
  const [isVisibleInViewport, setIsVisibleInViewport] = useState(false);

  const projectedNodes = useMemo(() => {
    const map = new Map<string, ConnectivityNode & { x: number; y: number }>();
    ILLUSTRATIVE_CONNECTIVITY_NODES.forEach((node) => {
      const { x, y } = projectLonLat(node.lon, node.lat);
      map.set(node.id, { ...node, x, y });
    });
    return map;
  }, []);

  const routes = useMemo(() => {
    return ILLUSTRATIVE_CONNECTIVITY_ROUTES.map((route) => {
      const a = projectedNodes.get(route.from);
      const b = projectedNodes.get(route.to);
      if (!a || !b) return null;
      return {
        ...route,
        fromNode: a,
        toNode: b,
        d: buildCurvedArc(a, b),
      };
    }).filter((r): r is NonNullable<typeof r> => Boolean(r));
  }, [projectedNodes]);

  const activeNode =
    projectedNodes.get(selectedNodeId) ?? projectedNodes.get('eu-central')!;

  const connectedRoutesForActive = useMemo(
    () => routes.filter((r) => r.from === activeNode.id || r.to === activeNode.id),
    [routes, activeNode.id],
  );

  // Track section visibility so telemetry particle RAF loop runs only while visible
  useEffect(() => {
    const stage = mapStageRef.current;
    if (!stage || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        setIsVisibleInViewport(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.08 },
    );
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // GSAP Scroll-triggered choreography + subtle map parallax
  useEffect(() => {
    const section = sectionRef.current;
    const stage = mapStageRef.current;
    if (!section || !stage) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pathEls = Object.values(arcRefs.current).filter(Boolean) as SVGPathElement[];
    const markerEls = Object.values(markerGroupRefs.current).filter(Boolean) as SVGGElement[];

    if (reducedMotion) {
      if (clipRectRef.current) clipRectRef.current.setAttribute('width', String(MAP_WIDTH));
      pathEls.forEach((p) => {
        p.style.strokeDasharray = 'none';
        p.style.strokeDashoffset = '0';
      });
      gsap.set(markerEls, { scale: 1, opacity: 1 });
      return;
    }

    // Prepare arc dashoffsets for crisp progressive draw
    pathEls.forEach((p) => {
      const len = p.getTotalLength();
      p.style.strokeDasharray = `${len}`;
      p.style.strokeDashoffset = `${len}`;
    });

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: stage,
          start: 'top 82%',
          once: true,
        },
      });

      if (clipRectRef.current) {
        tl.fromTo(
          clipRectRef.current,
          { attr: { width: 0 } },
          { attr: { width: MAP_WIDTH }, duration: 1.05, ease: 'power3.inOut' },
          0,
        );
      }

      if (continentGroupRef.current) {
        tl.fromTo(
          continentGroupRef.current,
          { opacity: 0.2 },
          { opacity: 1, duration: 0.9, ease: 'power2.out' },
          0.05,
        );
      }

      if (markerEls.length) {
        tl.fromTo(
          markerEls,
          { scale: 0, opacity: 0, transformOrigin: 'center center' },
          {
            scale: 1,
            opacity: 1,
            duration: 0.5,
            stagger: 0.06,
            ease: 'back.out(1.6)',
          },
          0.35,
        );
      }

      if (pathEls.length) {
        tl.to(
          pathEls,
          {
            strokeDashoffset: 0,
            duration: 0.9,
            stagger: 0.065,
            ease: 'power2.out',
          },
          0.52,
        );
      }

      // Subtle scrubbed map stage parallax on desktop
      if (window.innerWidth >= 1024) {
        gsap.fromTo(
          stage,
          { y: -12 },
          {
            y: 12,
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.45,
            },
          },
        );
      }
    }, sectionRef);

    return () => {
      ctx.revert();
    };
  }, [routes.length]);

  // Subtle camera zoom transition when focusing a region
  useEffect(() => {
    const cam = cameraGroupRef.current;
    if (!cam) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.set(cam, { x: 0, y: 0, scale: 1 });
      return;
    }

    if (!cameraFocused) {
      gsap.to(cam, {
        x: 0,
        y: 0,
        scale: 1,
        duration: 0.65,
        ease: 'power3.out',
      });
      return;
    }

    const scale = window.innerWidth < 768 ? 1.12 : 1.24;
    const centerX = 500;
    const centerY = 225;
    const rawTx = (centerX - activeNode.x) * 0.45;
    const rawTy = (centerY - activeNode.y) * 0.45;
    const tx = Math.max(-120, Math.min(120, rawTx));
    const ty = Math.max(-60, Math.min(60, rawTy));

    gsap.to(cam, {
      x: tx,
      y: ty,
      scale,
      transformOrigin: '50% 45%',
      duration: 0.72,
      ease: 'power3.out',
    });
  }, [activeNode.x, activeNode.y, cameraFocused]);

  // Lightweight particle travel along connected routes while section is visible
  useEffect(() => {
    if (!isVisibleInViewport) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsedSec = (now - startTime) / 1000;
      routes.forEach((route, idx) => {
        const pathEl = arcRefs.current[route.id];
        const dotEl = particleRefs.current[route.id];
        if (!pathEl || !dotEl) return;

        const isConnected =
          route.from === activeNode.id || route.to === activeNode.id;
        if (!isConnected && route.tier !== 'primary') {
          dotEl.setAttribute('opacity', '0');
          return;
        }

        const totalLen = pathEl.getTotalLength();
        if (!totalLen) return;
        const speed = isConnected ? 0.34 : 0.18;
        const t = (elapsedSec * speed + idx * 0.21) % 1;
        const pt = pathEl.getPointAtLength(t * totalLen);
        dotEl.setAttribute('cx', pt.x.toFixed(1));
        dotEl.setAttribute('cy', pt.y.toFixed(1));
        dotEl.setAttribute('opacity', isConnected ? '0.95' : '0.45');
      });

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [isVisibleInViewport, activeNode.id, routes]);

  const handleSelectNode = (nodeId: string, focusCamera = true) => {
    setSelectedNodeId(nodeId);
    if (focusCamera) setCameraFocused(true);
  };

  return (
    <section
      id="connectivity"
      ref={sectionRef}
      data-nav-theme="dark"
      aria-label="Illustrative global technology connectivity visualization"
      className="scroll-mt-12 py-20 sm:py-28 lg:py-36 bg-[#050505] text-white border-t border-white/10 overflow-hidden"
    >
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
        {/* Top Editorial Header + Illustrative Disclosure */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-10 lg:mb-14 items-end">
          <div className="lg:col-span-7">
            <MaskReveal direction="left" className="mb-4">
              <div className="inline-flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[#00C2A8]">
                <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>/ Connectivity · Illustrative Cloud Topology</span>
              </div>
            </MaskReveal>
            <SplitText
              as="h2"
              text="Engineered for borderless reach"
              accentSuffix="."
              mode="words"
              className="font-display font-semibold tracking-[-0.04em] text-white leading-[0.98]"
              style={{ fontSize: 'clamp(2.4rem, 5.2vw, 4.5rem)' }}
            />
          </div>

          <div className="lg:col-span-5 space-y-3">
            <MaskReveal direction="up" delay={0.12}>
              <p className="text-sm sm:text-base text-white/65 leading-relaxed max-w-md lg:ml-auto">
                Interactive architectural simulation of multi-region cloud corridors, low-latency
                edge peering, and sovereign data routing. Hover or select any region node to
                inspect topology pathways.
              </p>
            </MaskReveal>
            <p className="text-[11px] font-mono uppercase tracking-[0.07em] text-white/45 max-w-md lg:ml-auto">
              Illustrative Technology Connectivity Visualization (not physical F13 offices)
            </p>
          </div>
        </div>

        <HairlineDraw className="h-[1px] w-full bg-white/12 mb-10" />

        {/* Main Interactive Map Stage + Telemetry Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Vector World Map Viewport */}
          <div
            ref={mapStageRef}
            className="lg:col-span-8 relative rounded-2xl border border-white/12 bg-[#090B0C] overflow-hidden will-change-transform"
          >
            {/* Subtle top bar inside map canvas */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-white/10 bg-black/35">
              <div className="flex items-center gap-2.5 text-[11px] font-mono uppercase tracking-[0.08em] text-white/65">
                <span className="w-2 h-2 rounded-full bg-[#00C2A8] motion-safe:animate-pulse" />
                <span>Topology Mesh · {ILLUSTRATIVE_CONNECTIVITY_NODES.length} Zones</span>
              </div>
              {cameraFocused && (
                <button
                  type="button"
                  onClick={() => setCameraFocused(false)}
                  className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.08em] text-[#00C2A8] hover:text-white px-2.5 py-1 rounded-full border border-[#00C2A8]/35 hover:border-white/40 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reset View</span>
                </button>
              )}
            </div>

            <div className="relative aspect-[16/9] sm:aspect-[2/1] w-full bg-[radial-gradient(ellipse_at_center,rgba(0,194,168,0.06)_0%,rgba(5,5,5,0)_70%)]">
              <svg
                viewBox="25 18 955 415"
                role="img"
                aria-label="Illustrative world technology connectivity map"
                className="w-full h-full select-none"
              >
                <defs>
                  <clipPath id="f13-world-reveal-clip">
                    <rect ref={clipRectRef} x="0" y="0" width={MAP_WIDTH} height={MAP_HEIGHT} />
                  </clipPath>
                  <radialGradient id="f13-node-glow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#00C2A8" stopOpacity="0.6" />
                    <stop offset="100%" stopColor="#00C2A8" stopOpacity="0" />
                  </radialGradient>
                </defs>

                <g ref={cameraGroupRef}>
                  {/* Equirectangular Architectural Graticule Grid */}
                  <g stroke="rgba(255,255,255,0.055)" strokeWidth="0.6">
                    {[-120, -60, 0, 60, 120].map((lon) => {
                      const { x } = projectLonLat(lon, 0);
                      return <line key={`lon-${lon}`} x1={x} y1="18" x2={x} y2="433" />;
                    })}
                    {[-30, 0, 30, 60].map((lat) => {
                      const { y } = projectLonLat(0, lat);
                      return <line key={`lat-${lat}`} x1="25" y1={y} x2="980" y2={y} />;
                    })}
                  </g>

                  {/* Progressive Clipped Continents Layer */}
                  <g
                    ref={continentGroupRef}
                    clipPath="url(#f13-world-reveal-clip)"
                  >
                    {CONTINENT_PATHS.map((continent) => (
                      <path
                        key={continent.id}
                        d={continent.d}
                        fill="#101517"
                        stroke="rgba(0, 194, 168, 0.24)"
                        strokeWidth="0.85"
                        strokeLinejoin="round"
                      />
                    ))}
                  </g>

                  {/* Curved Route Corridors & Traveling Telemetry Particles */}
                  <g>
                    {routes.map((route) => {
                      const isConnected =
                        route.from === activeNode.id || route.to === activeNode.id;
                      return (
                        <g key={route.id}>
                          <path
                            ref={(el) => {
                              arcRefs.current[route.id] = el;
                            }}
                            d={route.d}
                            fill="none"
                            stroke={
                              isConnected
                                ? '#00C2A8'
                                : 'rgba(255, 255, 255, 0.14)'
                            }
                            strokeWidth={isConnected ? '1.65' : '0.85'}
                            strokeOpacity={isConnected ? '0.9' : '0.45'}
                            style={{ transition: 'stroke 0.28s ease, stroke-opacity 0.28s ease' }}
                          />
                          <circle
                            ref={(el) => {
                              particleRefs.current[route.id] = el;
                            }}
                            r={isConnected ? 2.6 : 1.6}
                            fill={isConnected ? '#7EFCE8' : '#00C2A8'}
                            opacity="0"
                            style={{ pointerEvents: 'none' }}
                          />
                        </g>
                      );
                    })}
                  </g>

                  {/* Interactive Cloud Zone Markers */}
                  <g>
                    {Array.from(projectedNodes.values()).map((node) => {
                      const isActive = node.id === activeNode.id;
                      const isPeer = connectedRoutesForActive.some(
                        (r) => r.from === node.id || r.to === node.id,
                      );
                      return (
                        <g
                          key={node.id}
                          ref={(el) => {
                            markerGroupRefs.current[node.id] = el;
                          }}
                          role="button"
                          tabIndex={0}
                          aria-label={`Select ${node.label}`}
                          onMouseEnter={() => handleSelectNode(node.id, false)}
                          onClick={() => handleSelectNode(node.id, true)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleSelectNode(node.id, true);
                            }
                          }}
                          className="cursor-pointer focus:outline-none"
                        >
                          {/* Enlarged transparent touch hit target */}
                          <circle cx={node.x} cy={node.y} r="14" fill="transparent" />
                          {isActive && (
                            <circle
                              cx={node.x}
                              cy={node.y}
                              r="18"
                              fill="url(#f13-node-glow)"
                            />
                          )}
                          {isActive && (
                            <circle
                              cx={node.x}
                              cy={node.y}
                              r="9"
                              fill="none"
                              stroke="#00C2A8"
                              strokeWidth="0.9"
                              strokeOpacity="0.65"
                              className="motion-safe:animate-ping"
                              style={{ transformOrigin: `${node.x}px ${node.y}px`, animationDuration: '2.4s' }}
                            />
                          )}
                          <circle
                            cx={node.x}
                            cy={node.y}
                            r={isActive ? 4.4 : isPeer ? 3.4 : 2.8}
                            fill={isActive ? '#00C2A8' : isPeer ? '#E2F8F4' : '#64748B'}
                            stroke="#050505"
                            strokeWidth="1.2"
                            style={{ transition: 'all 0.25s ease' }}
                          />
                          {(isActive || isPeer) && (
                            <text
                              x={node.x}
                              y={node.y - 10}
                              textAnchor="middle"
                              fill={isActive ? '#00C2A8' : 'rgba(255,255,255,0.72)'}
                              fontSize="8.5"
                              fontFamily="JetBrains Mono, monospace"
                              fontWeight={isActive ? '600' : '400'}
                              style={{ pointerEvents: 'none', letterSpacing: '0.06em' }}
                            >
                              {node.code}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </g>
                </g>
              </svg>
            </div>

            {/* Mobile/Desktop Accessible Touch Node Strip */}
            <div className="px-4 sm:px-6 py-3.5 border-t border-white/10 flex flex-wrap items-center gap-2 bg-black/30">
              {ILLUSTRATIVE_CONNECTIVITY_NODES.map((node) => {
                const isActive = node.id === activeNode.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => handleSelectNode(node.id, true)}
                    className={`px-2.5 py-1 rounded-full font-mono text-[10px] uppercase tracking-[0.06em] border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#00C2A8] text-[#050505] border-[#00C2A8] font-semibold'
                        : 'bg-white/[0.03] text-white/65 border-white/12 hover:border-[#00C2A8]/50 hover:text-white'
                    }`}
                  >
                    {node.code}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Editorial Location / Topology Inspector Panel */}
          <aside className="lg:col-span-4 rounded-2xl border border-white/12 bg-[#0E0E10] p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-[11px] uppercase tracking-[0.09em] text-[#00C2A8]">
                  {activeNode.code} &middot; {activeNode.regionTag}
                </span>
                <ShieldCheck className="w-4 h-4 text-[#00C2A8] shrink-0" aria-hidden="true" />
              </div>

              <div>
                <h3 className="font-display text-2xl sm:text-[1.65rem] font-semibold tracking-tight text-white">
                  {activeNode.label}
                </h3>
                <p className="mt-2.5 text-sm text-white/70 leading-relaxed">
                  {activeNode.resilienceNote}
                </p>
              </div>

              <div className="pt-4 border-t border-white/10 space-y-3.5 text-xs">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-white/45 mb-1">
                    Topology Role
                  </div>
                  <div className="text-white/90 font-medium">{activeNode.topologyRole}</div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-white/45 mb-1">
                    Transport &amp; Security
                  </div>
                  <div className="text-white/80">{activeNode.protocol}</div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-white/45 mb-1.5">
                    Connected Corridors ({connectedRoutesForActive.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {connectedRoutesForActive.map((r) => {
                      const peer = r.from === activeNode.id ? r.toNode : r.fromNode;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => handleSelectNode(peer.id, true)}
                          className="px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/12 font-mono text-[10px] text-[#00C2A8] hover:border-[#00C2A8] transition-colors cursor-pointer"
                        >
                          {activeNode.code} &rarr; {peer.code}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 text-[11px] text-white/45 leading-relaxed">
              Coordinates and routes above represent illustrative multi-region cloud connectivity
              patterns rather than physical office locations.
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
