import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Globe2, RotateCcw, ShieldCheck } from 'lucide-react';
import {
  ANDAMAN_ISLANDS_COORDS,
  INDIA_ILLUSTRATIVE_NODES,
  INDIA_ILLUSTRATIVE_ROUTES,
  INDIA_MAINLAND_COORDS,
  projectIndiaLonLat,
} from '../data/indiaMapGeometry';
import { gsap } from '../utils/gsapSetup';
import { HairlineDraw, MaskReveal } from './motion/RevealBlock';
import { SplitText } from './motion/SplitText';

const EXTRUDE_DEPTH = 0.36;
const BEVEL_THICKNESS = 0.045;
const BEVEL_SIZE = 0.032;
const TOP_SURFACE_Z = EXTRUDE_DEPTH + BEVEL_THICKNESS;

function buildSvgFallbackPath(): string {
  return (
    INDIA_MAINLAND_COORDS.map(([lon, lat], idx) => {
      const { x, y } = projectIndiaLonLat(lon, lat);
      const sx = 220 + x * 82;
      const sy = 220 - y * 82;
      return `${idx === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
    }).join(' ') + ' Z'
  );
}

export function IndiaMap3DSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);

  const [selectedNodeId, setSelectedNodeId] = useState<string>('blr');
  const [cameraFocused, setCameraFocused] = useState(false);
  const [nearViewport, setNearViewport] = useState(false);
  const [isVisibleInViewport, setIsVisibleInViewport] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const selectedNodeIdRef = useRef(selectedNodeId);
  selectedNodeIdRef.current = selectedNodeId;
  const cameraFocusedRef = useRef(cameraFocused);
  cameraFocusedRef.current = cameraFocused;
  const isVisibleRef = useRef(isVisibleInViewport);
  isVisibleRef.current = isVisibleInViewport;

  const scrollProgressRef = useRef(0.35);
  const revealStateRef = useRef({
    scale: 0.84,
    liftY: -0.75,
    markerProgress: 0,
    edgeOpacity: 0,
  });

  const nodeMap = useMemo(() => {
    const m = new Map<string, (typeof INDIA_ILLUSTRATIVE_NODES)[number] & { x: number; y: number }>();
    INDIA_ILLUSTRATIVE_NODES.forEach((n) => {
      const { x, y } = projectIndiaLonLat(n.lon, n.lat);
      m.set(n.id, { ...n, x, y });
    });
    return m;
  }, []);

  const activeNode = nodeMap.get(selectedNodeId) ?? nodeMap.get('blr')!;

  const connectedRoutesForActive = useMemo(
    () =>
      INDIA_ILLUSTRATIVE_ROUTES.filter(
        (r) => r.from === activeNode.id || r.to === activeNode.id,
      ).map((r) => ({
        ...r,
        peer: r.from === activeNode.id ? nodeMap.get(r.to)! : nodeMap.get(r.from)!,
      })),
    [activeNode.id, nodeMap],
  );

  // Lazy mount near viewport + pause RAF loop when offscreen
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof IntersectionObserver === 'undefined') {
      setNearViewport(true);
      setIsVisibleInViewport(true);
      return;
    }

    const mountObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNearViewport(true);
          mountObserver.disconnect();
        }
      },
      { rootMargin: '700px 0px' },
    );
    mountObserver.observe(stage);

    const visibilityObserver = new IntersectionObserver(
      (entries) => {
        setIsVisibleInViewport(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.05 },
    );
    visibilityObserver.observe(stage);

    return () => {
      mountObserver.disconnect();
      visibilityObserver.disconnect();
    };
  }, []);

  // GSAP ScrollTrigger initial reveal + scrubbed scroll camera transformation
  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      revealStateRef.current = { scale: 1, liftY: 0, markerProgress: 1, edgeOpacity: 0.85 };
      scrollProgressRef.current = 0.5;
      return;
    }

    const ctx = gsap.context(() => {
      const revealTl = gsap.timeline({
        scrollTrigger: {
          trigger: stage,
          start: 'top 84%',
          once: true,
        },
      });

      revealTl
        .fromTo(
          revealStateRef.current,
          { scale: 0.82, liftY: -0.85, edgeOpacity: 0 },
          {
            scale: 1,
            liftY: 0,
            edgeOpacity: 0.88,
            duration: 1.15,
            ease: 'power3.out',
          },
          0,
        )
        .fromTo(
          revealStateRef.current,
          { markerProgress: 0 },
          {
            markerProgress: 1,
            duration: 0.95,
            ease: 'power2.out',
          },
          0.35,
        );

      gsap.to(scrollProgressRef, {
        current: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.45,
          onUpdate: (self) => {
            scrollProgressRef.current = self.progress;
          },
        },
      });
    }, sectionRef);

    return () => {
      ctx.revert();
    };
  }, []);

  // Three.js Extruded 3D Solid India Map Scene
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || !nearViewport) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    let isSoftwareGl = false;

    try {
      const probe = document.createElement('canvas').getContext('webgl2') ||
        document.createElement('canvas').getContext('webgl');
      if (!probe) {
        setWebglUnavailable(true);
        return;
      }
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param) || '');
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#060809');
    scene.fog = new THREE.Fog('#060809', 9.5, 20);

    const width = mount.clientWidth || 720;
    const height = mount.clientHeight || 460;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, -1.15, 6.1);
    camera.lookAt(0, 0.05, 0);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    // Multi-layered studio lighting: soft hemisphere, shadow-casting key light, moving accent rim light
    const hemiLight = new THREE.HemisphereLight(0xa7f3d0, 0x090b0d, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.35);
    keyLight.position.set(3.8, 3.2, 5.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 16;
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 4;
      keyLight.shadow.camera.bottom = -4;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const staticRimLight = new THREE.DirectionalLight(0x00c2a8, 1.45);
    staticRimLight.position.set(-4.2, -2.5, 2.2);
    scene.add(staticRimLight);

    const sweepingLight = new THREE.PointLight(0x00e5a3, 4.2, 11, 1.6);
    sweepingLight.position.set(2.4, 1.5, 2.1);
    scene.add(sweepingLight);

    // Master tilted sculptural group
    const rootGroup = new THREE.Group();
    rootGroup.rotation.x = -0.60;
    scene.add(rootGroup);

    const mapBodyGroup = new THREE.Group();
    rootGroup.add(mapBodyGroup);

    // 1. Extruded Mainland India 3D Solid Relief
    const mainlandShape = new THREE.Shape();
    INDIA_MAINLAND_COORDS.forEach(([lon, lat], idx) => {
      const { x, y } = projectIndiaLonLat(lon, lat);
      if (idx === 0) mainlandShape.moveTo(x, y);
      else mainlandShape.lineTo(x, y);
    });
    mainlandShape.closePath();

    const andamanShape = new THREE.Shape();
    ANDAMAN_ISLANDS_COORDS.forEach(([lon, lat], idx) => {
      const { x, y } = projectIndiaLonLat(lon, lat);
      if (idx === 0) andamanShape.moveTo(x, y);
      else andamanShape.lineTo(x, y);
    });
    andamanShape.closePath();

    const extrudeSettings: THREE.ExtrudeGeometryOptions = {
      depth: EXTRUDE_DEPTH,
      bevelEnabled: true,
      bevelSegments: 5,
      steps: 1,
      bevelSize: BEVEL_SIZE,
      bevelThickness: BEVEL_THICKNESS,
      curveSegments: 8,
    };

    const mainlandGeo = new THREE.ExtrudeGeometry(mainlandShape, extrudeSettings);
    const andamanGeo = new THREE.ExtrudeGeometry(andamanShape, {
      ...extrudeSettings,
      depth: EXTRUDE_DEPTH * 0.85,
      bevelThickness: BEVEL_THICKNESS * 0.7,
      bevelSize: BEVEL_SIZE * 0.65,
    });

    const indiaSlabMat = new THREE.MeshPhysicalMaterial({
      color: 0x14191c,
      metalness: 0.76,
      roughness: 0.24,
      clearcoat: 0.72,
      clearcoatRoughness: 0.18,
      emissive: new THREE.Color(0x021714),
      emissiveIntensity: 0.35,
    });

    const mainlandMesh = new THREE.Mesh(mainlandGeo, indiaSlabMat);
    mainlandMesh.castShadow = !isSoftwareGl;
    mainlandMesh.receiveShadow = !isSoftwareGl;
    mapBodyGroup.add(mainlandMesh);

    const andamanMesh = new THREE.Mesh(andamanGeo, indiaSlabMat);
    andamanMesh.castShadow = !isSoftwareGl;
    mapBodyGroup.add(andamanMesh);

    // 2. Razor-sharp illuminated perimeter lines tracing top coastline & mid-relief edge
    const perimeterPts = INDIA_MAINLAND_COORDS.map(([lon, lat]) => {
      const { x, y } = projectIndiaLonLat(lon, lat);
      return new THREE.Vector3(x, y, TOP_SURFACE_Z + 0.008);
    });
    const perimeterGeo = new THREE.BufferGeometry().setFromPoints(perimeterPts);
    const perimeterMat = new THREE.LineBasicMaterial({
      color: 0x00c2a8,
      transparent: true,
      opacity: 0.86,
    });
    const perimeterLine = new THREE.LineLoop(perimeterGeo, perimeterMat);
    mapBodyGroup.add(perimeterLine);

    const midRimPts = INDIA_MAINLAND_COORDS.map(([lon, lat]) => {
      const { x, y } = projectIndiaLonLat(lon, lat);
      return new THREE.Vector3(x, y, EXTRUDE_DEPTH * 0.35);
    });
    const midRimGeo = new THREE.BufferGeometry().setFromPoints(midRimPts);
    const midRimMat = new THREE.LineBasicMaterial({
      color: 0x008774,
      transparent: true,
      opacity: 0.32,
    });
    const midRimLine = new THREE.LineLoop(midRimGeo, midRimMat);
    mapBodyGroup.add(midRimLine);

    // 3. Soft Shadow-Catcher Pedestal & Concentric Architectural Rings beneath the relief
    const plinthGeo = new THREE.CircleGeometry(3.55, 64);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x07090a,
      metalness: 0.25,
      roughness: 0.85,
    });
    const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
    plinthMesh.position.set(0, 0.05, -0.18);
    plinthMesh.receiveShadow = !isSoftwareGl;
    rootGroup.add(plinthMesh);

    const ringGeos: THREE.BufferGeometry[] = [];
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00c2a8,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
    });
    [2.35, 2.95, 3.45].forEach((r) => {
      const rg = new THREE.RingGeometry(r, r + 0.012, 72);
      ringGeos.push(rg);
      const rm = new THREE.Mesh(rg, ringMat);
      rm.position.set(0, 0.05, -0.17);
      rootGroup.add(rm);
    });

    // 4. 3D Location Markers + Glowing Pulse Rings
    const markerStemsGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.14, 12);
    const markerHeadGeo = new THREE.SphereGeometry(0.055, 16, 16);
    const markerHitGeo = new THREE.SphereGeometry(0.18, 12, 12);
    const pulseRingGeo = new THREE.RingGeometry(0.075, 0.105, 32);

    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    interface MarkerVisual {
      id: string;
      x: number;
      y: number;
      group: THREE.Group;
      hitMesh: THREE.Mesh;
      headMesh: THREE.Mesh;
      headMat: THREE.MeshStandardMaterial;
      pulseMesh: THREE.Mesh;
      pulseMat: THREE.MeshBasicMaterial;
    }

    const markerVisuals: MarkerVisual[] = [];
    const hitMeshes: THREE.Mesh[] = [];

    INDIA_ILLUSTRATIVE_NODES.forEach((node) => {
      const { x, y } = projectIndiaLonLat(node.lon, node.lat);
      const mGroup = new THREE.Group();
      mGroup.position.set(x, y, TOP_SURFACE_Z);
      mapBodyGroup.add(mGroup);

      const headMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(0x00c2a8),
        emissiveIntensity: 0.85,
        metalness: 0.3,
        roughness: 0.2,
      });

      const stemMesh = new THREE.Mesh(markerStemsGeo, headMat);
      stemMesh.rotation.x = Math.PI / 2;
      stemMesh.position.z = 0.07;
      mGroup.add(stemMesh);

      const headMesh = new THREE.Mesh(markerHeadGeo, headMat);
      headMesh.position.z = 0.15;
      mGroup.add(headMesh);

      const hitMesh = new THREE.Mesh(markerHitGeo, hitMat);
      hitMesh.position.z = 0.14;
      hitMesh.userData = { nodeId: node.id };
      mGroup.add(hitMesh);
      hitMeshes.push(hitMesh);

      const pulseMat = new THREE.MeshBasicMaterial({
        color: 0x00c2a8,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
      });
      const pulseMesh = new THREE.Mesh(pulseRingGeo, pulseMat);
      pulseMesh.position.z = 0.012;
      mGroup.add(pulseMesh);

      markerVisuals.push({
        id: node.id,
        x,
        y,
        group: mGroup,
        hitMesh,
        headMesh,
        headMat,
        pulseMesh,
        pulseMat,
      });
    });

    // 5. Curved 3D Bezier Routes + Traveling Telemetry Beads
    const beadGeo = new THREE.SphereGeometry(0.028, 12, 12);
    const routeVisuals: Array<{
      from: string;
      to: string;
      curve: THREE.QuadraticBezierCurve3;
      line: THREE.Line;
      lineMat: THREE.LineBasicMaterial;
      bead: THREE.Mesh;
      beadMat: THREE.MeshBasicMaterial;
    }> = [];

    const routeGeos: THREE.BufferGeometry[] = [];
    INDIA_ILLUSTRATIVE_ROUTES.forEach((route) => {
      const fromNode = INDIA_ILLUSTRATIVE_NODES.find((n) => n.id === route.from);
      const toNode = INDIA_ILLUSTRATIVE_NODES.find((n) => n.id === route.to);
      if (!fromNode || !toNode) return;
      const a = projectIndiaLonLat(fromNode.lon, fromNode.lat);
      const b = projectIndiaLonLat(toNode.lon, toNode.lat);
      const dist = Math.hypot(b.x - a.x, b.y - a.y);

      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(a.x, a.y, TOP_SURFACE_Z + 0.05),
        new THREE.Vector3(
          (a.x + b.x) / 2,
          (a.y + b.y) / 2,
          TOP_SURFACE_Z + 0.24 + dist * 0.22,
        ),
        new THREE.Vector3(b.x, b.y, TOP_SURFACE_Z + 0.05),
      );

      const curvePts = curve.getPoints(32);
      const curveGeo = new THREE.BufferGeometry().setFromPoints(curvePts);
      routeGeos.push(curveGeo);

      const lineMat = new THREE.LineBasicMaterial({
        color: 0x00c2a8,
        transparent: true,
        opacity: 0.42,
      });
      const line = new THREE.Line(curveGeo, lineMat);
      mapBodyGroup.add(line);

      const beadMat = new THREE.MeshBasicMaterial({
        color: 0x99f6e4,
        transparent: true,
        opacity: 0.9,
      });
      const bead = new THREE.Mesh(beadGeo, beadMat);
      mapBodyGroup.add(bead);

      routeVisuals.push({ from: route.from, to: route.to, curve, line, lineMat, bead, beadMat });
    });

    // Pointer drag orbit + Raycaster marker hover/click
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(99, 99);
    let lastRaycastMs = 0;

    const pointer = {
      hoverX: 0,
      hoverY: 0,
      dampedX: 0,
      dampedY: 0,
      dragYaw: 0,
      dragPitch: 0,
      dragging: false,
      moved: false,
      lastX: 0,
      lastY: 0,
    };

    const pickNodeAt = (clientX: number, clientY: number): string | null => {
      const rect = mount.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const nx = (clientX - rect.left) / rect.width;
      const ny = (clientY - rect.top) / rect.height;
      pointerNdc.set(nx * 2 - 1, -(ny * 2 - 1));
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      const hitId = hits[0]?.object?.userData?.nodeId;
      return typeof hitId === 'string' ? hitId : null;
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = mount.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      pointer.hoverX = (nx - 0.5) * 0.24;
      pointer.hoverY = (ny - 0.5) * 0.16;

      if (pointer.dragging) {
        const dx = e.clientX - pointer.lastX;
        const dy = e.clientY - pointer.lastY;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) pointer.moved = true;
        pointer.dragYaw = THREE.MathUtils.clamp(pointer.dragYaw + dx * 0.0055, -0.55, 0.55);
        pointer.dragPitch = THREE.MathUtils.clamp(pointer.dragPitch + dy * 0.004, -0.32, 0.32);
        pointer.lastX = e.clientX;
        pointer.lastY = e.clientY;
        return;
      }

      const now = performance.now();
      if (now - lastRaycastMs >= 65) {
        lastRaycastMs = now;
        const picked = pickNodeAt(e.clientX, e.clientY);
        mount.style.cursor = picked ? 'pointer' : 'grab';
        if (picked && picked !== selectedNodeIdRef.current) {
          setSelectedNodeId(picked);
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointer.dragging = true;
      pointer.moved = false;
      pointer.lastX = e.clientX;
      pointer.lastY = e.clientY;
      mount.style.cursor = 'grabbing';
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasClick = pointer.dragging && !pointer.moved;
      pointer.dragging = false;
      mount.style.cursor = 'grab';
      if (wasClick) {
        const picked = pickNodeAt(e.clientX, e.clientY);
        if (picked) {
          setSelectedNodeId(picked);
          setCameraFocused(true);
        }
      }
    };

    const onPointerLeave = () => {
      pointer.dragging = false;
      pointer.hoverX = 0;
      pointer.hoverY = 0;
      mount.style.cursor = 'grab';
    };

    mount.addEventListener('pointermove', onPointerMove, { passive: true });
    mount.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    mount.addEventListener('pointerleave', onPointerLeave, { passive: true });

    const onResize = () => {
      const w = mount.clientWidth || 720;
      const h = mount.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let renderedInitial = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let scrollDamped = scrollProgressRef.current;
    let camTargetX = 0;
    let camTargetY = -1.15;
    let camTargetZ = 6.1;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 70);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 70);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    function tick() {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      // Pause scene updates smoothly when scrolled offscreen after first frame
      if (isVisibleRef.current || prefersReduced || !renderedInitial) {
        renderedInitial = true;
        elapsed += dt;

        const reveal = revealStateRef.current;
        const activeId = selectedNodeIdRef.current;
        const isFocused = cameraFocusedRef.current;
        const activeMarker = markerVisuals.find((m) => m.id === activeId);

        scrollDamped = THREE.MathUtils.damp(scrollDamped, scrollProgressRef.current, 4.5, dt);
        pointer.dampedX = THREE.MathUtils.damp(pointer.dampedX, pointer.hoverX, 5, dt);
        pointer.dampedY = THREE.MathUtils.damp(pointer.dampedY, pointer.hoverY, 5, dt);

        // Apply initial reveal transform
        rootGroup.scale.setScalar(reveal.scale);
        rootGroup.position.y = reveal.liftY;
        perimeterMat.opacity = reveal.edgeOpacity;

        // Subtle bounded breathing 3D tilt + scroll perspective shift
        const breatheYaw = prefersReduced ? 0 : Math.sin(elapsed * 0.42) * 0.09;
        const scrollTwist = prefersReduced ? 0 : (scrollDamped - 0.5) * 0.28;
        rootGroup.rotation.z = breatheYaw + pointer.dampedX + pointer.dragYaw + scrollTwist;
        rootGroup.rotation.x =
          -0.60 + pointer.dampedY + pointer.dragPitch + (prefersReduced ? 0 : (scrollDamped - 0.5) * 0.12);

        // Moving rim accent light gliding smoothly across beveled edges
        if (!prefersReduced) {
          const lightAngle = elapsed * 0.55;
          sweepingLight.position.set(
            Math.cos(lightAngle) * 2.9,
            Math.sin(lightAngle * 0.75) * 2.1,
            2.15,
          );
        }

        // Scroll-linked camera choreography + optional node focus zoom
        const baseCamY = prefersReduced ? -1.05 : THREE.MathUtils.lerp(-1.38, -0.58, scrollDamped);
        const baseCamZ = prefersReduced ? 5.95 : THREE.MathUtils.lerp(6.25, 5.35, scrollDamped);

        const goalX = isFocused && activeMarker ? activeMarker.x * 0.35 : 0;
        const goalY = isFocused && activeMarker ? baseCamY + activeMarker.y * 0.25 : baseCamY;
        const goalZ = isFocused ? baseCamZ - 0.95 : baseCamZ;

        camTargetX = THREE.MathUtils.damp(camTargetX, goalX, 4.5, dt);
        camTargetY = THREE.MathUtils.damp(camTargetY, goalY, 4.5, dt);
        camTargetZ = THREE.MathUtils.damp(camTargetZ, goalZ, 4.5, dt);
        camera.position.set(camTargetX, camTargetY, camTargetZ);
        camera.lookAt(camTargetX * 0.5, 0.05, 0);

        // Progressive markers + pulse rings
        markerVisuals.forEach((mv, idx) => {
          const isAct = mv.id === activeId;
          const threshold = idx / markerVisuals.length;
          const appear = THREE.MathUtils.clamp(
            (reveal.markerProgress - threshold * 0.65) / 0.35,
            0,
            1,
          );
          const targetScale = appear * (isAct ? 1.32 : 0.94);
          mv.group.scale.setScalar(targetScale);
          mv.headMat.emissiveIntensity = isAct ? 1.55 : 0.72;
          mv.headMat.color.setHex(isAct ? 0x7efce8 : 0xffffff);

          if (prefersReduced) {
            mv.pulseMesh.scale.setScalar(isAct ? 1.4 : 1);
            mv.pulseMat.opacity = isAct ? 0.55 : 0.2;
          } else {
            const pulseT = (elapsed * 0.85 + idx * 0.19) % 1;
            const pulseScale = isAct ? 1 + pulseT * 1.45 : 1 + pulseT * 0.75;
            mv.pulseMesh.scale.setScalar(pulseScale);
            mv.pulseMat.opacity = (1 - pulseT) * (isAct ? 0.72 : 0.28) * appear;
          }
        });

        // Highlight connected arcs & advance traveling light beads
        routeVisuals.forEach((rv, idx) => {
          const isConnected = rv.from === activeId || rv.to === activeId;
          rv.lineMat.opacity = isConnected ? 0.92 : 0.22;
          rv.lineMat.color.setHex(isConnected ? 0x00e5a3 : 0x008774);

          if (prefersReduced) {
            rv.beadMat.opacity = 0;
          } else {
            const speed = isConnected ? 0.34 : 0.16;
            const t = (elapsed * speed + idx * 0.17) % 1;
            const pos = rv.curve.getPoint(t);
            rv.bead.position.copy(pos);
            rv.beadMat.opacity = isConnected ? 0.95 : 0.3;
          }
        });

        renderer.render(scene, camera);
      }

      if (prefersReduced) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      mount.removeEventListener('pointermove', onPointerMove);
      mount.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      mount.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', onResize);

      mainlandGeo.dispose();
      andamanGeo.dispose();
      perimeterGeo.dispose();
      midRimGeo.dispose();
      plinthGeo.dispose();
      markerStemsGeo.dispose();
      markerHeadGeo.dispose();
      markerHitGeo.dispose();
      pulseRingGeo.dispose();
      beadGeo.dispose();
      ringGeos.forEach((g) => g.dispose());
      routeGeos.forEach((g) => g.dispose());

      indiaSlabMat.dispose();
      perimeterMat.dispose();
      midRimMat.dispose();
      plinthMat.dispose();
      ringMat.dispose();
      hitMat.dispose();
      markerVisuals.forEach((mv) => {
        mv.headMat.dispose();
        mv.pulseMat.dispose();
      });
      routeVisuals.forEach((rv) => {
        rv.lineMat.dispose();
        rv.beadMat.dispose();
      });
      envRT.dispose();

      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [nearViewport]);

  const svgFallbackPath = useMemo(() => buildSvgFallbackPath(), []);

  const handleSelectNode = (id: string, focus = true) => {
    setSelectedNodeId(id);
    if (focus) setCameraFocused(true);
  };

  return (
    <section
      id="connectivity"
      ref={sectionRef}
      data-nav-theme="dark"
      aria-label="3D solid India technology topology visualization"
      className="scroll-mt-12 py-20 sm:py-28 lg:py-36 bg-[#050505] text-white border-t border-white/10 overflow-hidden"
    >
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
        {/* Top Editorial Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-10 lg:mb-14 items-end">
          <div className="lg:col-span-7">
            <MaskReveal direction="left" className="mb-4">
              <div className="inline-flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[#00C2A8]">
                <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>/ India Topology &middot; 3D Architectural Relief</span>
              </div>
            </MaskReveal>
            <SplitText
              as="h2"
              text="Built for national scale"
              accentSuffix="."
              mode="words"
              className="font-display font-semibold tracking-[-0.04em] text-white leading-[0.98]"
              style={{ fontSize: 'clamp(2.4rem, 5.2vw, 4.5rem)' }}
            />
          </div>

          <div className="lg:col-span-5 space-y-3">
            <MaskReveal direction="up" delay={0.1}>
              <p className="text-sm sm:text-base text-white/65 leading-relaxed max-w-md lg:ml-auto">
                Interactive 3D solid India relief illustrating multi-zone cloud corridors, edge
                routing, and resilient national infrastructure. Drag to orbit or select any
                corridor beacon.
              </p>
            </MaskReveal>
            <p className="text-[11px] font-mono uppercase tracking-[0.07em] text-white/45 max-w-md lg:ml-auto">
              Illustrative India Technology Visualization (not physical F13 office claims)
            </p>
          </div>
        </div>

        <HairlineDraw className="h-[1px] w-full bg-white/12 mb-10" />

        {/* Main 3D India Canvas + Telemetry Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div
            ref={stageRef}
            className="lg:col-span-8 relative rounded-2xl border border-white/12 bg-[#060809] overflow-hidden flex flex-col justify-between"
          >
            {/* Top Status Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-white/10 bg-black/45">
              <div className="flex items-center gap-2.5 text-[11px] font-mono uppercase tracking-[0.08em] text-white/70">
                <span className="w-2 h-2 rounded-full bg-[#00C2A8] motion-safe:animate-pulse" />
                <span>3D Solid India Mesh &middot; Drag or Tap Markers</span>
              </div>

              {cameraFocused && (
                <button
                  type="button"
                  onClick={() => setCameraFocused(false)}
                  className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.08em] text-[#00C2A8] hover:text-white px-2.5 py-1 rounded-full border border-[#00C2A8]/35 hover:border-white/40 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reset Camera</span>
                </button>
              )}
            </div>

            {/* 3D WebGL Mount or Static Fallback */}
            <div className="relative h-[380px] sm:h-[480px] lg:h-[520px] w-full">
              {webglUnavailable ? (
                <div className="w-full h-full flex items-center justify-center p-6">
                  <svg viewBox="30 30 380 390" className="max-h-full w-auto" role="img" aria-label="India architectural map fallback">
                    <path
                      d={svgFallbackPath}
                      fill="#14191c"
                      stroke="#00C2A8"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    />
                    {Array.from(nodeMap.values()).map((n) => {
                      const sx = 220 + n.x * 82;
                      const sy = 220 - n.y * 82;
                      const isAct = n.id === activeNode.id;
                      return (
                        <g
                          key={n.id}
                          onClick={() => handleSelectNode(n.id, true)}
                          className="cursor-pointer"
                        >
                          <circle cx={sx} cy={sy} r={isAct ? 6 : 4} fill={isAct ? '#00C2A8' : '#FFFFFF'} />
                          <text
                            x={sx}
                            y={sy - 9}
                            textAnchor="middle"
                            fill="#00C2A8"
                            fontSize="9"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {n.code}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              ) : (
                <div
                  ref={mountRef}
                  data-testid="three-india-map-canvas"
                  data-cursor-label="Drag 3D Map"
                  className="w-full h-full cursor-grab active:cursor-grabbing"
                />
              )}
            </div>

            {/* Bottom Touch/Keyboard Corridor Pills */}
            <div className="px-4 sm:px-6 py-3.5 border-t border-white/10 flex flex-wrap items-center gap-2 bg-black/40">
              {INDIA_ILLUSTRATIVE_NODES.map((node) => {
                const isAct = node.id === activeNode.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => handleSelectNode(node.id, true)}
                    className={`px-3 py-1 rounded-full font-mono text-[10px] uppercase tracking-[0.06em] border transition-colors cursor-pointer ${
                      isAct
                        ? 'bg-[#00C2A8] text-[#050505] border-[#00C2A8] font-semibold'
                        : 'bg-white/[0.03] text-white/65 border-white/12 hover:border-[#00C2A8]/50 hover:text-white'
                    }`}
                  >
                    {node.code} &middot; {node.cityLabel.split(' ')[0]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Corridor Inspector Card */}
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
                  {activeNode.cityLabel}
                </h3>
                <p className="mt-2.5 text-sm text-white/70 leading-relaxed">
                  {activeNode.architectureNote}
                </p>
              </div>

              <div className="pt-4 border-t border-white/10 space-y-4 text-xs">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-white/45 mb-1">
                    Topology Role
                  </div>
                  <div className="text-white/90 font-medium">{activeNode.topologyRole}</div>
                </div>

                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-white/45 mb-1.5">
                    Connected Corridors ({connectedRoutesForActive.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {connectedRoutesForActive.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => handleSelectNode(r.peer.id, true)}
                        className="px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/12 font-mono text-[10px] text-[#00C2A8] hover:border-[#00C2A8] transition-colors cursor-pointer"
                      >
                        {activeNode.code} &rarr; {r.peer.code}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 text-[11px] text-white/45 leading-relaxed">
              Extruded 3D relief with bevelled edges, moving rim lighting, and illustrative national
              corridors rather than claimed physical F13 office locations.
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
