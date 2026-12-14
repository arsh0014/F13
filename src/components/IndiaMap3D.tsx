import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from 'react';
import { ArrowLeft, Compass, MapPin } from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  DELHI_LANDMARKS,
  projectDelhiLonLat,
  type DelhiLandmark,
  type DelhiLandmarkId,
} from '../data/delhiDigitalTwinData';
import {
  ANDAMAN_NICOBAR_ISLANDS_COORDS,
  INDIA_MAINLAND_COORDS,
  LAKSHADWEEP_ISLANDS_COORDS,
  NEW_DELHI_COORDS,
  projectIndiaLonLat,
} from '../data/indiaMapGeometry';
import { gsap } from '../utils/gsapSetup';
import { createDelhiCityRig, type DelhiCityRig } from './DelhiCity3DLayer';

export type IndiaMapViewState =
  | 'INDIA_VIEW'
  | 'TRANSITION_TO_DELHI'
  | 'DELHI_DIGITAL_TWIN'
  | 'TRANSITION_TO_INDIA';

interface IndiaMap3DProps {
  ready?: boolean;
  wipeProgressRef?: MutableRefObject<number>;
}

const EXTRUDE_DEPTH = 0.4;
const BEVEL_THICKNESS = 0.044;
const BEVEL_SIZE = 0.014;
const FRONT_FACE_Z = EXTRUDE_DEPTH + BEVEL_THICKNESS;
const CAMERA_FOV_DEG = 36;
const HALF_FOV_TAN = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV_DEG * 0.5));
const INDIA_BASE_LOOK_Y = 0.025;
const INDIA_BASE_CAM_Y = -0.18;

/**
 * Computes a responsive contain-fit camera distance (~10% closer framing while
 * keeping the complete Survey of India mainland and islands unclipped across
 * desktop, laptop, tablet, and mobile hero viewports).
 */
function computeContainIndiaZ(aspect: number): number {
  const safeAspect = THREE.MathUtils.clamp(aspect || 1.6, 0.42, 3.2);
  const vertDistance = 2.04 / HALF_FOV_TAN + 0.4;
  const horizDistance = 1.98 / (HALF_FOV_TAN * safeAspect) + 0.28;
  return Math.max(vertDistance, horizDistance);
}

function coordsToSvgSubpath(coords: ReadonlyArray<readonly [number, number]>): string {
  return (
    coords
      .map(([lon, lat], idx) => {
        const { x, y } = projectIndiaLonLat(lon, lat);
        const sx = 220 + x * 82;
        const sy = 220 - y * 82;
        return `${idx === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
      })
      .join(' ') + ' Z'
  );
}

function buildFallbackIndiaSvgPath(): string {
  return [
    coordsToSvgSubpath(INDIA_MAINLAND_COORDS),
    ...ANDAMAN_NICOBAR_ISLANDS_COORDS.map(coordsToSvgSubpath),
    ...LAKSHADWEEP_ISLANDS_COORDS.map(coordsToSvgSubpath),
  ].join(' ');
}

/**
 * Interactive solid extruded 3D India relief layered behind the F13 white hero.
 * Clicking the geographically accurate New Delhi beacon (28.6139° N, 77.2090° E)
 * lazily mounts and transitions into the New Delhi 3D Digital Twin with
 * interactive landmarks, smooth camera fly-to, and double-click / return controls.
 */
export function IndiaMap3D({ ready = true, wipeProgressRef }: IndiaMap3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const markerBtnRef = useRef<HTMLButtonElement>(null);

  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [viewState, setViewState] = useState<IndiaMapViewState>('INDIA_VIEW');
  const [markerHovered, setMarkerHovered] = useState(false);
  const [hoveredLandmarkId, setHoveredLandmarkId] = useState<DelhiLandmarkId | null>(null);
  const [selectedLandmarkId, setSelectedLandmarkId] = useState<DelhiLandmarkId | null>(null);
  const [heroWiped, setHeroWiped] = useState(false);

  const viewStateRef = useRef<IndiaMapViewState>('INDIA_VIEW');
  viewStateRef.current = viewState;
  const markerHoveredRef = useRef(false);
  markerHoveredRef.current = markerHovered;
  const hoveredLandmarkRef = useRef<DelhiLandmarkId | null>(null);
  hoveredLandmarkRef.current = hoveredLandmarkId;
  const selectedLandmarkRef = useRef<DelhiLandmarkId | null>(null);
  selectedLandmarkRef.current = selectedLandmarkId;

  const activeTransitionTlRef = useRef<gsap.core.Timeline | null>(null);
  const landmarkFlyTlRef = useRef<gsap.core.Tween | null>(null);

  // Lazy scene builder refs (Delhi assets created only on demand)
  const ensureDelhiRigRef = useRef<(() => DelhiCityRig | null) | null>(null);
  const delhiRigRef = useRef<DelhiCityRig | null>(null);

  const revealRef = useRef({
    scale: 0.78,
    opacity: 0,
    elevationY: -0.35,
    lightFactor: 0.35,
    markerProgress: 0,
  });

  // 4-State Transition Animation Driver
  const morphRef = useRef({
    cameraFocus: 0,
    indiaOpacity: 1,
    indiaScale: 1,
    markerFlare: 0,
    energyWaveScale: 1,
    energyWaveOpacity: 0,
    delhiReveal: 0,
    delhiCameraBlend: 0,
    delhiGroupScale: 0.28,
  });

  // Smooth Landmark Focus Offset within DELHI_DIGITAL_TWIN
  const landmarkCamRef = useRef({
    offsetX: 0,
    offsetY: 0,
    offsetZ: 0,
    lookX: 0,
    lookZ: 0,
  });

  const delhiProjectedPoint = useMemo(
    () => projectIndiaLonLat(NEW_DELHI_COORDS.longitude, NEW_DELHI_COORDS.latitude),
    [],
  );

  const flyToLandmark = useCallback((landmarkId: DelhiLandmarkId | null) => {
    landmarkFlyTlRef.current?.kill();
    setSelectedLandmarkId(landmarkId);
    selectedLandmarkRef.current = landmarkId;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!landmarkId) {
      if (prefersReduced) {
        landmarkCamRef.current = { offsetX: 0, offsetY: 0, offsetZ: 0, lookX: 0, lookZ: 0 };
        return;
      }
      landmarkFlyTlRef.current = gsap.to(landmarkCamRef.current, {
        offsetX: 0,
        offsetY: 0,
        offsetZ: 0,
        lookX: 0,
        lookZ: 0,
        duration: 0.85,
        ease: 'power3.out',
      });
      return;
    }

    const lm = DELHI_LANDMARKS.find((item) => item.id === landmarkId);
    if (!lm) return;
    const { x, z } = projectDelhiLonLat(lm.lon, lm.lat);
    const goal = {
      offsetX: x * 0.85 + lm.cameraOffset[0],
      offsetY: lm.cameraOffset[1] - 1.38,
      offsetZ: z * 0.85 + lm.cameraOffset[2] - 4.75,
      lookX: x * 0.85,
      lookZ: z * 0.85,
    };

    if (prefersReduced) {
      landmarkCamRef.current = goal;
      return;
    }

    landmarkFlyTlRef.current = gsap.to(landmarkCamRef.current, {
      ...goal,
      duration: 0.95,
      ease: 'power3.inOut',
    });
  }, []);

  // State 1 -> 2 -> 3: INDIA_VIEW -> TRANSITION_TO_DELHI -> DELHI_DIGITAL_TWIN
  const handleEnterDelhi = useCallback(() => {
    if (viewStateRef.current !== 'INDIA_VIEW') return;

    // Lazy-construct the 3D New Delhi Digital Twin only when user initiates entry
    ensureDelhiRigRef.current?.();

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    activeTransitionTlRef.current?.kill();
    landmarkFlyTlRef.current?.kill();
    landmarkCamRef.current = { offsetX: 0, offsetY: 0, offsetZ: 0, lookX: 0, lookZ: 0 };
    setHoveredLandmarkId(null);
    setSelectedLandmarkId(null);

    if (prefersReduced) {
      morphRef.current = {
        cameraFocus: 1,
        indiaOpacity: 0,
        indiaScale: 2.75,
        markerFlare: 0,
        energyWaveScale: 1,
        energyWaveOpacity: 0,
        delhiReveal: 1,
        delhiCameraBlend: 1,
        delhiGroupScale: 1,
      };
      viewStateRef.current = 'DELHI_DIGITAL_TWIN';
      setViewState('DELHI_DIGITAL_TWIN');
      return;
    }

    viewStateRef.current = 'TRANSITION_TO_DELHI';
    setViewState('TRANSITION_TO_DELHI');

    const tl = gsap.timeline({
      onComplete: () => {
        viewStateRef.current = 'DELHI_DIGITAL_TWIN';
        setViewState('DELHI_DIGITAL_TWIN');
        activeTransitionTlRef.current = null;
      },
    });
    activeTransitionTlRef.current = tl;

    // Steps 1-2: Marker brightens & emerald energy ring expands
    tl.to(
      morphRef.current,
      {
        markerFlare: 1,
        energyWaveScale: 11.5,
        energyWaveOpacity: 0.88,
        duration: 0.48,
        ease: 'power2.out',
      },
      0,
    )
      .to(
        morphRef.current,
        {
          energyWaveOpacity: 0,
          duration: 0.45,
          ease: 'power2.in',
        },
        0.4,
      )
      // Steps 3-4: Camera glides toward New Delhi; India relief moves cleanly out of focus
      .to(
        morphRef.current,
        {
          cameraFocus: 1,
          indiaScale: 2.85,
          duration: 1.1,
          ease: 'power3.inOut',
        },
        0.14,
      )
      .to(
        morphRef.current,
        {
          indiaOpacity: 0,
          markerFlare: 0,
          duration: 0.58,
          ease: 'power2.inOut',
        },
        0.62,
      )
      // Steps 5-7: Geographical city terrain, extruded districts, green roads/metro & landmarks emerge progressively
      .to(
        morphRef.current,
        {
          delhiCameraBlend: 1,
          delhiReveal: 1,
          delhiGroupScale: 1,
          duration: 1.25,
          ease: 'power3.out',
        },
        0.68,
      );
  }, []);

  // State 3 -> 4 -> 1: DELHI_DIGITAL_TWIN -> TRANSITION_TO_INDIA -> INDIA_VIEW
  const handleReturnToIndia = useCallback(() => {
    if (viewStateRef.current !== 'DELHI_DIGITAL_TWIN') return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    activeTransitionTlRef.current?.kill();
    landmarkFlyTlRef.current?.kill();
    setHoveredLandmarkId(null);
    setSelectedLandmarkId(null);
    hoveredLandmarkRef.current = null;
    selectedLandmarkRef.current = null;

    if (prefersReduced) {
      landmarkCamRef.current = { offsetX: 0, offsetY: 0, offsetZ: 0, lookX: 0, lookZ: 0 };
      morphRef.current = {
        cameraFocus: 0,
        indiaOpacity: 1,
        indiaScale: 1,
        markerFlare: 0,
        energyWaveScale: 1,
        energyWaveOpacity: 0,
        delhiReveal: 0,
        delhiCameraBlend: 0,
        delhiGroupScale: 0.28,
      };
      viewStateRef.current = 'INDIA_VIEW';
      setViewState('INDIA_VIEW');
      return;
    }

    viewStateRef.current = 'TRANSITION_TO_INDIA';
    setViewState('TRANSITION_TO_INDIA');

    const tl = gsap.timeline({
      onComplete: () => {
        viewStateRef.current = 'INDIA_VIEW';
        setViewState('INDIA_VIEW');
        activeTransitionTlRef.current = null;
      },
    });
    activeTransitionTlRef.current = tl;

    tl.to(
      landmarkCamRef.current,
      {
        offsetX: 0,
        offsetY: 0,
        offsetZ: 0,
        lookX: 0,
        lookZ: 0,
        duration: 0.55,
        ease: 'power2.inOut',
      },
      0,
    )
      .to(
        morphRef.current,
        {
          delhiReveal: 0,
          delhiGroupScale: 0.18,
          delhiCameraBlend: 0,
          duration: 0.78,
          ease: 'power3.in',
        },
        0.05,
      )
      .to(
        morphRef.current,
        {
          indiaOpacity: 1,
          indiaScale: 1,
          cameraFocus: 0,
          duration: 1.08,
          ease: 'power3.out',
        },
        0.46,
      )
      .fromTo(
        morphRef.current,
        { energyWaveScale: 6.5, energyWaveOpacity: 0 },
        { energyWaveScale: 1, energyWaveOpacity: 0.75, duration: 0.45, ease: 'power2.out' },
        0.95,
      )
      .to(
        morphRef.current,
        { energyWaveOpacity: 0, duration: 0.35, ease: 'power2.in' },
        1.3,
      );
  }, []);

  // Cinematic GSAP initial entrance behind hero typography
  useEffect(() => {
    if (!ready) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      revealRef.current = {
        scale: 1,
        opacity: 1,
        elevationY: 0,
        lightFactor: 1,
        markerProgress: 1,
      };
      return;
    }

    const tl = gsap.timeline();
    tl.fromTo(
      revealRef.current,
      { scale: 0.76, opacity: 0, elevationY: -0.45, lightFactor: 0.25, markerProgress: 0 },
      {
        scale: 1,
        opacity: 1,
        elevationY: 0,
        lightFactor: 1,
        duration: 1.35,
        ease: 'power3.out',
      },
      0.05,
    ).to(
      revealRef.current,
      {
        markerProgress: 1,
        duration: 0.75,
        ease: 'back.out(1.6)',
      },
      0.55,
    );

    return () => {
      tl.kill();
    };
  }, [ready]);

  useEffect(() => {
    return () => {
      activeTransitionTlRef.current?.kill();
      landmarkFlyTlRef.current?.kill();
    };
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    let isSoftwareGl = false;

    try {
      const probe =
        document.createElement('canvas').getContext('webgl2') ||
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
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const scene = new THREE.Scene();
    const width = mount.clientWidth || 1024;
    const height = mount.clientHeight || 720;

    const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, width / height, 0.1, 100);
    camera.position.set(0, INDIA_BASE_CAM_Y, computeContainIndiaZ(width / height));
    camera.lookAt(0, INDIA_BASE_LOOK_Y, 0);

    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(
      isSoftwareGl
        ? 1
        : isMobile
          ? Math.min(window.devicePixelRatio, 1.5)
          : Math.min(window.devicePixelRatio, 2),
    );
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl && !isMobile;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xd1fae5, 0x064e3b, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
    keyLight.position.set(3.6, 4.2, 5.4);
    if (!isSoftwareGl && !isMobile) {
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

    const emeraldRimLight = new THREE.DirectionalLight(0x00e5a3, 1.65);
    emeraldRimLight.position.set(-4.0, -1.8, 2.4);
    scene.add(emeraldRimLight);

    const movingAccentLight = new THREE.PointLight(0x10b981, 3.6, 12, 1.5);
    movingAccentLight.position.set(2.2, 1.2, 2.5);
    scene.add(movingAccentLight);

    // Master India Solid Extruded Relief
    const masterGroup = new THREE.Group();
    scene.add(masterGroup);

    const mapGroup = new THREE.Group();
    mapGroup.position.z = -(EXTRUDE_DEPTH * 0.5);
    masterGroup.add(mapGroup);

    const mainlandShape = new THREE.Shape();
    INDIA_MAINLAND_COORDS.forEach(([lon, lat], idx) => {
      const { x, y } = projectIndiaLonLat(lon, lat);
      if (idx === 0) mainlandShape.moveTo(x, y);
      else mainlandShape.lineTo(x, y);
    });
    mainlandShape.closePath();

    const extrudeSettings: THREE.ExtrudeGeometryOptions = {
      depth: EXTRUDE_DEPTH,
      bevelEnabled: true,
      bevelSegments: isMobile ? 2 : 4,
      steps: 1,
      bevelSize: BEVEL_SIZE,
      bevelThickness: BEVEL_THICKNESS,
      curveSegments: isMobile ? 2 : 3,
    };

    const mainlandGeo = new THREE.ExtrudeGeometry(mainlandShape, extrudeSettings);

    const islandFrontZ = EXTRUDE_DEPTH * 0.78 + 0.024;
    const islandGeos: THREE.BufferGeometry[] = [];
    const buildIslandPoly = (
      coords: ReadonlyArray<readonly [number, number]>,
      depth: number,
      bevelSize: number,
    ) => {
      const shape = new THREE.Shape();
      coords.forEach(([lon, lat], idx) => {
        const { x, y } = projectIndiaLonLat(lon, lat);
        if (idx === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      });
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelSegments: isMobile ? 1 : 3,
        steps: 1,
        bevelSize,
        bevelThickness: 0.024,
        curveSegments: 2,
      });
      islandGeos.push(geo);
      return geo;
    };

    const frontFaceMat = new THREE.MeshPhysicalMaterial({
      color: 0x059669,
      emissive: new THREE.Color(0x00c2a8),
      emissiveIntensity: 0.24,
      metalness: 0.24,
      roughness: 0.2,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
      transparent: true,
      opacity: 0.34,
    });

    const sideBevelMat = new THREE.MeshPhysicalMaterial({
      color: 0x064e3b,
      emissive: new THREE.Color(0x047857),
      emissiveIntensity: 0.18,
      metalness: 0.58,
      roughness: 0.26,
      clearcoat: 0.55,
      transparent: true,
      opacity: 0.78,
    });

    const mainlandMesh = new THREE.Mesh(mainlandGeo, [frontFaceMat, sideBevelMat]);
    mainlandMesh.castShadow = !isSoftwareGl && !isMobile;
    mainlandMesh.receiveShadow = false;
    mapGroup.add(mainlandMesh);

    const frontRimPts = INDIA_MAINLAND_COORDS.map(([lon, lat]) => {
      const { x, y } = projectIndiaLonLat(lon, lat);
      return new THREE.Vector3(x, y, FRONT_FACE_Z + 0.008);
    });
    const frontRimGeo = new THREE.BufferGeometry().setFromPoints(frontRimPts);
    const frontRimMat = new THREE.LineBasicMaterial({
      color: 0x00c2a8,
      transparent: true,
      opacity: 0.72,
    });
    mapGroup.add(new THREE.LineLoop(frontRimGeo, frontRimMat));

    const backRimPts = INDIA_MAINLAND_COORDS.map(([lon, lat]) => {
      const { x, y } = projectIndiaLonLat(lon, lat);
      return new THREE.Vector3(x, y, -BEVEL_THICKNESS - 0.006);
    });
    const backRimGeo = new THREE.BufferGeometry().setFromPoints(backRimPts);
    const backRimMat = new THREE.LineBasicMaterial({
      color: 0x065f46,
      transparent: true,
      opacity: 0.38,
    });
    mapGroup.add(new THREE.LineLoop(backRimGeo, backRimMat));

    // Andaman & Nicobar island chain (southeast) + Lakshadweep island group (southwest)
    [
      ...ANDAMAN_NICOBAR_ISLANDS_COORDS.map((poly) => ({ poly, bevel: 0.007 })),
      ...LAKSHADWEEP_ISLANDS_COORDS.map((poly) => ({ poly, bevel: 0.009 })),
    ].forEach(({ poly, bevel }) => {
      const geo = buildIslandPoly(poly, EXTRUDE_DEPTH * 0.78, bevel);
      const mesh = new THREE.Mesh(geo, [frontFaceMat, sideBevelMat]);
      mesh.castShadow = !isSoftwareGl && !isMobile;
      mapGroup.add(mesh);

      const rimPts = poly.map(([lon, lat]) => {
        const { x, y } = projectIndiaLonLat(lon, lat);
        return new THREE.Vector3(x, y, islandFrontZ + 0.006);
      });
      const rimGeo = new THREE.BufferGeometry().setFromPoints(rimPts);
      islandGeos.push(rimGeo);
      mapGroup.add(new THREE.LineLoop(rimGeo, frontRimMat));
    });

    // Interactive New Delhi 3D Geographical Beacon attached inside mapGroup (28.6139° N, 77.2090° E)
    const delhiMarkerGroup = new THREE.Group();
    delhiMarkerGroup.position.set(
      delhiProjectedPoint.x,
      delhiProjectedPoint.y,
      FRONT_FACE_Z + 0.006,
    );
    mapGroup.add(delhiMarkerGroup);

    const beaconStemGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.16, 12);
    const beaconBeamGeo = new THREE.CylinderGeometry(0.005, 0.03, 0.45, 16, 1, true);
    const beaconOrbGeo = new THREE.SphereGeometry(0.056, 20, 20);
    const beaconPulseGeo = new THREE.RingGeometry(0.075, 0.11, 36);
    const beaconEnergyGeo = new THREE.RingGeometry(0.09, 0.135, 42);
    const beaconHitGeo = new THREE.SphereGeometry(0.24, 12, 12);

    const beaconOrbMat = new THREE.MeshStandardMaterial({
      color: 0xd1fae5,
      emissive: new THREE.Color(0x00e5a3),
      emissiveIntensity: 1.4,
      metalness: 0.2,
      roughness: 0.15,
      transparent: true,
      opacity: 1,
    });

    const beaconBeamMat = new THREE.MeshBasicMaterial({
      color: 0x00e5a3,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const beaconPulseMat = new THREE.MeshBasicMaterial({
      color: 0x00c2a8,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const beaconEnergyMat = new THREE.MeshBasicMaterial({
      color: 0x00e5a3,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const beaconHitMat = new THREE.MeshBasicMaterial({ visible: false });

    const beaconStem = new THREE.Mesh(beaconStemGeo, beaconOrbMat);
    beaconStem.rotation.x = Math.PI / 2;
    beaconStem.position.z = 0.08;
    delhiMarkerGroup.add(beaconStem);

    const beaconBeam = new THREE.Mesh(beaconBeamGeo, beaconBeamMat);
    beaconBeam.rotation.x = Math.PI / 2;
    beaconBeam.position.z = 0.22;
    delhiMarkerGroup.add(beaconBeam);

    const beaconOrb = new THREE.Mesh(beaconOrbGeo, beaconOrbMat);
    beaconOrb.position.z = 0.16;
    delhiMarkerGroup.add(beaconOrb);

    const beaconPulseRing = new THREE.Mesh(beaconPulseGeo, beaconPulseMat);
    beaconPulseRing.position.z = 0.01;
    delhiMarkerGroup.add(beaconPulseRing);

    const beaconEnergyRing = new THREE.Mesh(beaconEnergyGeo, beaconEnergyMat);
    beaconEnergyRing.position.z = 0.014;
    delhiMarkerGroup.add(beaconEnergyRing);

    const beaconHitMesh = new THREE.Mesh(beaconHitGeo, beaconHitMat);
    beaconHitMesh.position.z = 0.14;
    delhiMarkerGroup.add(beaconHitMesh);

    // Register lazy on-demand builder for New Delhi 3D Digital Twin
    ensureDelhiRigRef.current = () => {
      if (delhiRigRef.current) return delhiRigRef.current;
      const rig = createDelhiCityRig(isMobile, isSoftwareGl);
      rig.group.visible = false;
      scene.add(rig.group);
      delhiRigRef.current = rig;
      return rig;
    };

    const shadowPlaneGeo = new THREE.PlaneGeometry(12, 10);
    const shadowPlaneMat = new THREE.ShadowMaterial({
      color: 0x064e3b,
      opacity: 0.12,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.position.set(0, -0.2, -1.25);
    shadowPlane.receiveShadow = !isSoftwareGl && !isMobile;
    scene.add(shadowPlane);

    // Raycaster & Controlled Pointer Orbit
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(99, 99);
    const pointer = {
      targetX: 0,
      targetY: 0,
      currentX: 0,
      currentY: 0,
      delhiOrbitYaw: 0,
      delhiOrbitPitch: 0,
      dragging: false,
      moved: false,
      lastX: 0,
      lastY: 0,
    };

    const getNdc = (clientX: number, clientY: number) => {
      const rect = mount.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      const nx = (clientX - rect.left) / rect.width;
      const ny = (clientY - rect.top) / rect.height;
      pointerNdc.set(nx * 2 - 1, -(ny * 2 - 1));
      raycaster.setFromCamera(pointerNdc, camera);
      return true;
    };

    const checkIndiaMarkerHit = (clientX: number, clientY: number): boolean => {
      if (viewStateRef.current !== 'INDIA_VIEW') return false;
      if (!getNdc(clientX, clientY)) return false;
      return raycaster.intersectObject(beaconHitMesh, false).length > 0;
    };

    const checkDelhiLandmarkHit = (clientX: number, clientY: number): DelhiLandmarkId | null => {
      const rig = delhiRigRef.current;
      if (viewStateRef.current !== 'DELHI_DIGITAL_TWIN' || !rig) return null;
      if (!getNdc(clientX, clientY)) return null;
      const hits = raycaster.intersectObjects(rig.hitMeshes, false);
      const id = hits[0]?.object?.userData?.landmarkId as DelhiLandmarkId | undefined;
      return id ?? null;
    };

    let lastHoverCheckMs = 0;

    const onWindowMouseMove = (e: MouseEvent) => {
      if (isMobile || prefersReduced) return;
      const nx = e.clientX / Math.max(1, window.innerWidth) - 0.5;
      const ny = e.clientY / Math.max(1, window.innerHeight) - 0.5;
      pointer.targetX = nx * 0.24;
      pointer.targetY = ny * 0.16;

      if (pointer.dragging && viewStateRef.current === 'DELHI_DIGITAL_TWIN') {
        const dx = e.clientX - pointer.lastX;
        const dy = e.clientY - pointer.lastY;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) pointer.moved = true;
        pointer.delhiOrbitYaw = THREE.MathUtils.clamp(
          pointer.delhiOrbitYaw + dx * 0.0042,
          -0.48,
          0.48,
        );
        pointer.delhiOrbitPitch = THREE.MathUtils.clamp(
          pointer.delhiOrbitPitch + dy * 0.0028,
          -0.16,
          0.22,
        );
        pointer.lastX = e.clientX;
        pointer.lastY = e.clientY;
        return;
      }

      const now = performance.now();
      if (now - lastHoverCheckMs < 55) return;
      lastHoverCheckMs = now;

      if ((wipeProgressRef?.current ?? 0) >= 0.35 && viewStateRef.current === 'INDIA_VIEW') {
        if (markerHoveredRef.current) setMarkerHovered(false);
        mount.style.cursor = 'default';
        return;
      }

      if (viewStateRef.current === 'INDIA_VIEW') {
        const hit = checkIndiaMarkerHit(e.clientX, e.clientY);
        if (hit !== markerHoveredRef.current) setMarkerHovered(hit);
        mount.style.cursor = hit ? 'pointer' : 'default';
      } else if (viewStateRef.current === 'DELHI_DIGITAL_TWIN') {
        const lmHit = checkDelhiLandmarkHit(e.clientX, e.clientY);
        if (lmHit !== hoveredLandmarkRef.current) setHoveredLandmarkId(lmHit);
        mount.style.cursor = lmHit ? 'pointer' : 'grab';
      } else {
        mount.style.cursor = 'default';
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (viewStateRef.current !== 'DELHI_DIGITAL_TWIN' || e.pointerType !== 'mouse') return;
      pointer.dragging = true;
      pointer.moved = false;
      pointer.lastX = e.clientX;
      pointer.lastY = e.clientY;
      mount.style.cursor = 'grabbing';
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasCleanClick = !pointer.moved;
      pointer.dragging = false;

      if (viewStateRef.current === 'INDIA_VIEW' && wasCleanClick) {
        if (checkIndiaMarkerHit(e.clientX, e.clientY)) {
          handleEnterDelhi();
        }
        return;
      }

      if (viewStateRef.current === 'DELHI_DIGITAL_TWIN' && wasCleanClick) {
        const lmHit = checkDelhiLandmarkHit(e.clientX, e.clientY);
        if (lmHit) {
          flyToLandmark(lmHit);
        }
        mount.style.cursor = lmHit ? 'pointer' : 'grab';
      }
    };

    window.addEventListener('mousemove', onWindowMouseMove, { passive: true });
    mount.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });

    const onResize = () => {
      const w = mount.clientWidth || 1024;
      const h = mount.clientHeight || 720;
      const narrow = w < 768;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(
        isSoftwareGl
          ? 1
          : narrow
            ? Math.min(window.devicePixelRatio, 1.5)
            : Math.min(window.devicePixelRatio, 2),
      );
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
    let lastWipedFlag = false;
    const delhiTipWorldPos = new THREE.Vector3();
    const lookTarget = new THREE.Vector3(0, INDIA_BASE_LOOK_Y, 0);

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
          frameId = window.setTimeout(cb, 75);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    function tick() {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      const wipe = wipeProgressRef ? wipeProgressRef.current : 0;
      const isWipedNow = wipe >= 0.25;
      if (isWipedNow !== lastWipedFlag) {
        lastWipedFlag = isWipedNow;
        setHeroWiped(isWipedNow);
      }

      const visible = wipe < 0.96 && !document.hidden;

      if (visible || !renderedInitial || prefersReduced) {
        renderedInitial = true;
        elapsed += dt;

        const reveal = revealRef.current;
        const morph = morphRef.current;
        const lmCam = landmarkCamRef.current;
        const exitFade = THREE.MathUtils.clamp(1 - wipe * 1.45, 0, 1);
        const combinedAlpha = reveal.opacity * exitFade;

        pointer.currentX = THREE.MathUtils.damp(pointer.currentX, pointer.targetX, 4.5, dt);
        pointer.currentY = THREE.MathUtils.damp(pointer.currentY, pointer.targetY, 4.5, dt);

        // 1. India 3D Relief Motion
        const autoSwayY = prefersReduced ? -0.12 : Math.sin(elapsed * 0.34) * 0.16;
        const floatY = prefersReduced ? 0 : Math.sin(elapsed * 0.72) * 0.022;
        const floatPitch = prefersReduced ? -0.09 : -0.09 + Math.cos(elapsed * 0.48) * 0.025;

        const focusDamp = 1 - morph.cameraFocus;
        masterGroup.rotation.y =
          (autoSwayY + pointer.currentX) * focusDamp + wipe * 0.42;
        masterGroup.rotation.x =
          (floatPitch + pointer.currentY) * focusDamp - wipe * 0.16;
        masterGroup.position.y = reveal.elevationY + floatY * focusDamp + wipe * 0.55;
        masterGroup.scale.setScalar(reveal.scale * morph.indiaScale * (1 + wipe * 0.14));

        const indiaCombinedAlpha = combinedAlpha * morph.indiaOpacity;
        masterGroup.visible = indiaCombinedAlpha > 0.01;

        frontFaceMat.opacity = 0.34 * indiaCombinedAlpha;
        sideBevelMat.opacity = 0.78 * indiaCombinedAlpha;
        frontRimMat.opacity = 0.72 * indiaCombinedAlpha;
        backRimMat.opacity = 0.38 * indiaCombinedAlpha;

        // 2. New Delhi Geographical Marker Pulse & Shockwave
        const hoverBoost = markerHoveredRef.current ? 0.35 : 0;
        const markerAppear = reveal.markerProgress;
        delhiMarkerGroup.scale.setScalar(markerAppear * (1 + hoverBoost * 0.35));

        beaconOrbMat.emissiveIntensity = 1.35 + morph.markerFlare * 2.1 + hoverBoost * 1.1;
        beaconOrbMat.opacity = indiaCombinedAlpha;
        beaconBeamMat.opacity = (0.3 + morph.markerFlare * 0.4) * indiaCombinedAlpha;

        if (!prefersReduced) {
          const pulseT = (elapsed * 0.85) % 1;
          beaconPulseRing.scale.setScalar(1 + pulseT * (markerHoveredRef.current ? 1.8 : 1.35));
          beaconPulseMat.opacity = (1 - pulseT) * 0.78 * indiaCombinedAlpha;
        } else {
          beaconPulseRing.scale.setScalar(1.25);
          beaconPulseMat.opacity = 0.55 * indiaCombinedAlpha;
        }

        beaconEnergyRing.scale.setScalar(morph.energyWaveScale);
        beaconEnergyMat.opacity = morph.energyWaveOpacity * combinedAlpha;

        // Project 3D New Delhi Marker Tip to sync floating DOM label
        if (markerBtnRef.current) {
          if (
            viewStateRef.current === 'INDIA_VIEW' &&
            wipe < 0.2 &&
            markerAppear > 0.15 &&
            indiaCombinedAlpha > 0.25
          ) {
            beaconOrb.getWorldPosition(delhiTipWorldPos);
            delhiTipWorldPos.project(camera);
            const sx = (delhiTipWorldPos.x * 0.5 + 0.5) * (mountRef.current?.clientWidth || width);
            const sy = (-delhiTipWorldPos.y * 0.5 + 0.5) * (mountRef.current?.clientHeight || height);
            markerBtnRef.current.style.opacity = String(
              THREE.MathUtils.clamp(markerAppear * (1 - wipe * 5), 0, 1),
            );
            markerBtnRef.current.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
            markerBtnRef.current.style.pointerEvents = 'auto';
          } else {
            markerBtnRef.current.style.opacity = '0';
            markerBtnRef.current.style.pointerEvents = 'none';
          }
        }

        // 3. Sweeping Green Accent Light
        if (!prefersReduced) {
          const lightAngle = elapsed * 0.65;
          movingAccentLight.position.set(
            Math.cos(lightAngle) * 2.8,
            Math.sin(lightAngle * 0.75) * 2.1,
            2.45,
          );
          movingAccentLight.intensity = (3.6 + morph.markerFlare * 1.4) * reveal.lightFactor;
        }

        // 4. Delhi Digital Twin Update (if mounted)
        const rig = delhiRigRef.current;
        if (rig) {
          const autoCityYaw = prefersReduced ? 0.06 : Math.sin(elapsed * 0.16) * 0.1;
          rig.group.rotation.y =
            autoCityYaw + pointer.currentX * 0.28 + pointer.delhiOrbitYaw;
          rig.group.rotation.x =
            0.06 + pointer.currentY * 0.16 + pointer.delhiOrbitPitch - wipe * 0.1;
          rig.group.position.y = wipe * 0.35;
          rig.group.scale.setScalar(morph.delhiGroupScale * (1 + wipe * 0.08));
          rig.update(
            elapsed,
            morph.delhiReveal,
            combinedAlpha,
            hoveredLandmarkRef.current,
            selectedLandmarkRef.current,
            prefersReduced,
          );
        }

        // 5. Choreographed 3D Camera Transition (India -> Zoom New Delhi -> City Overview / Landmark)
        const baseZ = computeContainIndiaZ(camera.aspect) + wipe * 1.2;
        const focusX = delhiProjectedPoint.x * 0.78 * reveal.scale;
        const focusY = delhiProjectedPoint.y * 0.72 * reveal.scale;

        const zoomCamX = THREE.MathUtils.lerp(0, focusX, morph.cameraFocus);
        const zoomCamY = THREE.MathUtils.lerp(
          INDIA_BASE_CAM_Y,
          focusY - 0.18,
          morph.cameraFocus,
        );
        const zoomCamZ = THREE.MathUtils.lerp(baseZ, 2.35, morph.cameraFocus);

        const cityOverviewZ = (window.innerWidth < 768 ? 6.1 : 4.75) + wipe * 0.9;
        const targetCityX = lmCam.offsetX * morph.delhiCameraBlend;
        const targetCityY = (1.38 + lmCam.offsetY);
        const targetCityZ = cityOverviewZ + lmCam.offsetZ;

        const finalCamX = THREE.MathUtils.lerp(zoomCamX, targetCityX, morph.delhiCameraBlend);
        const finalCamY = THREE.MathUtils.lerp(zoomCamY, targetCityY, morph.delhiCameraBlend);
        const finalCamZ = THREE.MathUtils.lerp(zoomCamZ, targetCityZ, morph.delhiCameraBlend);

        camera.position.set(finalCamX, finalCamY, finalCamZ);
        lookTarget.set(
          THREE.MathUtils.lerp(
            focusX * 0.45 * morph.cameraFocus,
            lmCam.lookX,
            morph.delhiCameraBlend,
          ),
          THREE.MathUtils.lerp(
            INDIA_BASE_LOOK_Y + focusY * 0.45 * morph.cameraFocus,
            -0.38,
            morph.delhiCameraBlend,
          ),
          THREE.MathUtils.lerp(0, lmCam.lookZ, morph.delhiCameraBlend),
        );
        camera.lookAt(lookTarget);

        shadowPlaneMat.opacity = 0.12 * combinedAlpha;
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
      ensureDelhiRigRef.current = null;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('mousemove', onWindowMouseMove);
      mount.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);

      mainlandGeo.dispose();
      islandGeos.forEach((g) => g.dispose());
      frontRimGeo.dispose();
      backRimGeo.dispose();
      beaconStemGeo.dispose();
      beaconBeamGeo.dispose();
      beaconOrbGeo.dispose();
      beaconPulseGeo.dispose();
      beaconEnergyGeo.dispose();
      beaconHitGeo.dispose();
      shadowPlaneGeo.dispose();

      frontFaceMat.dispose();
      sideBevelMat.dispose();
      frontRimMat.dispose();
      backRimMat.dispose();
      beaconOrbMat.dispose();
      beaconBeamMat.dispose();
      beaconPulseMat.dispose();
      beaconEnergyMat.dispose();
      beaconHitMat.dispose();
      shadowPlaneMat.dispose();

      delhiRigRef.current?.dispose();
      delhiRigRef.current = null;
      envRT.dispose();

      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [delhiProjectedPoint, flyToLandmark, handleEnterDelhi, wipeProgressRef]);

  const fallbackSvgPath = useMemo(() => buildFallbackIndiaSvgPath(), []);
  const delhiDotFallback = useMemo(() => {
    const sx = 220 + delhiProjectedPoint.x * 82;
    const sy = 220 - delhiProjectedPoint.y * 82;
    return { sx, sy };
  }, [delhiProjectedPoint]);

  const activeLandmarkInfo: DelhiLandmark | null = useMemo(() => {
    const id = hoveredLandmarkId ?? selectedLandmarkId;
    if (!id) return null;
    return DELHI_LANDMARKS.find((l) => l.id === id) ?? null;
  }, [hoveredLandmarkId, selectedLandmarkId]);

  const showDelhiUi = viewState === 'DELHI_DIGITAL_TWIN' && !heroWiped;
  const lastTapRef = useRef<{ time: number; x: number; y: number }>({ time: 0, x: 0, y: 0 });

  return (
    <>
      <div
        ref={containerRef}
        onMouseDown={(e) => {
          if (e.detail > 1) e.preventDefault();
        }}
        onPointerUp={(e) => {
          if (e.pointerType === 'mouse' || viewStateRef.current !== 'DELHI_DIGITAL_TWIN') return;
          const now = performance.now();
          const dt = now - lastTapRef.current.time;
          const dx = Math.abs(e.clientX - lastTapRef.current.x);
          const dy = Math.abs(e.clientY - lastTapRef.current.y);
          lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
          if (dt > 40 && dt < 340 && dx < 28 && dy < 28) {
            handleReturnToIndia();
          }
        }}
        onDoubleClick={(e) => {
          e.preventDefault();
          if (viewStateRef.current === 'DELHI_DIGITAL_TWIN') {
            handleReturnToIndia();
          }
        }}
        className="pointer-events-auto absolute inset-0 z-[2] overflow-hidden select-none touch-manipulation"
      >
        {/* Soft emerald atmospheric halo behind hero typography */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(92vw,760px)] h-[min(78vh,640px)] rounded-full blur-3xl opacity-45"
          style={{
            background:
              'radial-gradient(circle, rgba(0, 194, 168, 0.22) 0%, rgba(16, 185, 129, 0.08) 48%, rgba(255, 255, 255, 0) 74%)',
          }}
        />

        {webglUnavailable ? (
          <div className="w-full h-full flex items-center justify-center px-3 pt-10 pb-3">
            <svg viewBox="20 15 410 415" className="max-h-[94vh] max-w-[96vw] w-auto h-auto opacity-30">
              <path
                d={fallbackSvgPath}
                fill="rgba(5, 150, 105, 0.35)"
                stroke="#00C2A8"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              {viewState === 'INDIA_VIEW' && (
                <circle
                  cx={delhiDotFallback.sx}
                  cy={delhiDotFallback.sy}
                  r="6"
                  fill="#00E5A3"
                  className="cursor-pointer"
                  onClick={handleEnterDelhi}
                />
              )}
            </svg>
          </div>
        ) : (
          <div
            ref={mountRef}
            data-testid="hero-india-3d-canvas"
            className="w-full h-full"
          />
        )}
      </div>

      {/* Synced Floating Interactive New Delhi Marker (Projected from 28.6139° N, 77.2090° E) */}
      <button
        ref={markerBtnRef}
        type="button"
        data-testid="new-delhi-marker-btn"
        aria-label="Explore 3D New Delhi Digital Twin — New Delhi, India (28.6139° N, 77.2090° E)"
        onClick={handleEnterDelhi}
        onMouseEnter={() => setMarkerHovered(true)}
        onMouseLeave={() => setMarkerHovered(false)}
        style={{ opacity: 0, pointerEvents: 'none', left: 0, top: 0 }}
        className="group absolute z-[15] flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#008774] cursor-pointer touch-manipulation"
      >
        <span className="relative flex h-5 w-5 items-center justify-center">
          <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00C2A8]/55" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#00C2A8] ring-2 ring-white shadow-[0_0_12px_rgba(0,194,168,0.8)] transition-transform duration-200 group-hover:scale-125" />
        </span>

        <span className="inline-flex flex-col items-start rounded-xl bg-white/92 backdrop-blur-md border border-[#008774]/35 px-2.5 py-1 shadow-sm transition-all duration-200 group-hover:border-[#008774] group-hover:bg-[#050505] group-hover:text-white text-[#0A0A0A]">
          <span className="inline-flex items-center gap-1 font-mono text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.1em] whitespace-nowrap">
            <MapPin className="w-2.5 h-2.5 text-[#008774] group-hover:text-[#00C2A8] shrink-0" aria-hidden="true" />
            <span>{NEW_DELHI_COORDS.label}</span>
          </span>
          <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-[#008774] group-hover:text-[#00E5A3] leading-tight">
            EXPLORE LOCATION
          </span>
        </span>
      </button>

      {/* Delhi Digital Twin UI Controls & Compact Landmark Info Panel (Never blocks hero text) */}
      {showDelhiUi && (
        <>
          {/* Bottom-Left: Minimal BACK TO INDIA Control + Landmark Selector Chips */}
          <div className="absolute bottom-5 left-5 sm:bottom-7 sm:left-10 z-[18] flex flex-wrap items-center gap-3 pointer-events-auto max-w-[calc(100%-2.5rem)]">
            <button
              type="button"
              data-testid="back-to-india-btn"
              onClick={handleReturnToIndia}
              className="group inline-flex items-center gap-1.5 text-[10px] font-mono font-semibold uppercase tracking-[0.1em] text-[#0A0A0A] pb-0.5 border-b border-[#0A0A0A] hover:text-[#008774] hover:border-[#008774] transition-colors cursor-pointer touch-manipulation bg-white/75 backdrop-blur-sm px-1.5 py-0.5 rounded-t"
            >
              <ArrowLeft className="w-3 h-3 transition-transform duration-200 group-hover:-translate-x-0.5" aria-hidden="true" />
              <span>BACK TO INDIA</span>
            </button>

            <div className="hidden md:flex flex-wrap items-center gap-1.5">
              {DELHI_LANDMARKS.map((lm) => {
                const isSel = selectedLandmarkId === lm.id;
                return (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => flyToLandmark(isSel ? null : lm.id)}
                    onMouseEnter={() => setHoveredLandmarkId(lm.id)}
                    onMouseLeave={() => setHoveredLandmarkId(null)}
                    className={`px-2 py-0.5 rounded-full font-mono text-[9px] uppercase tracking-[0.07em] border transition-colors cursor-pointer touch-manipulation ${
                      isSel
                        ? 'bg-[#050505] text-[#00C2A8] border-[#050505]'
                        : 'bg-white/85 text-[#404040] border-[#0A0A0A]/15 hover:border-[#008774] hover:text-[#008774]'
                    }`}
                  >
                    {lm.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom-Right: Compact Non-Blocking Landmark Info Panel */}
          {activeLandmarkInfo && (
            <aside
              data-testid="delhi-landmark-info-panel"
              className="absolute bottom-5 right-5 sm:bottom-7 sm:right-10 z-[18] w-[min(86vw,290px)] rounded-xl bg-white/92 backdrop-blur-md border border-[#008774]/30 p-3.5 shadow-lg pointer-events-auto"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-[#008774]">
                    {activeLandmarkInfo.location} &middot; {activeLandmarkInfo.coordinatesLabel}
                  </div>
                  <h3 className="mt-0.5 font-display text-sm font-semibold tracking-tight text-[#0A0A0A]">
                    {activeLandmarkInfo.name}
                  </h3>
                </div>
                {selectedLandmarkId && (
                  <button
                    type="button"
                    onClick={() => flyToLandmark(null)}
                    aria-label="Reset city camera overview"
                    className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.06em] text-[#008774] hover:text-[#0A0A0A] cursor-pointer shrink-0"
                  >
                    <Compass className="w-3 h-3" aria-hidden="true" />
                    <span>Overview</span>
                  </button>
                )}
              </div>
              <p className="mt-1.5 text-[11px] text-[#525252] leading-snug">
                {activeLandmarkInfo.summary}
              </p>
            </aside>
          )}
        </>
      )}
    </>
  );
}
