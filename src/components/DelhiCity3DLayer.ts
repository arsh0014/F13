import * as THREE from 'three';
import {
  DELHI_LANDMARKS,
  DELHI_NETWORK_PATHS,
  YAMUNA_RIVER_COORDS,
  generateDelhiUrbanFootprints,
  projectDelhiLonLat,
  type DelhiLandmarkId,
} from '../data/delhiDigitalTwinData';

export interface DelhiLandmarkVisual {
  id: DelhiLandmarkId;
  x: number;
  z: number;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  edgeMat: THREE.LineBasicMaterial;
  haloMat: THREE.MeshBasicMaterial;
  haloMesh: THREE.Mesh;
  beaconOrb: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
}

export interface DelhiCityRig {
  group: THREE.Group;
  hitMeshes: THREE.Mesh[];
  landmarkVisuals: Map<DelhiLandmarkId, DelhiLandmarkVisual>;
  update: (
    elapsed: number,
    revealFactor: number,
    combinedAlpha: number,
    hoveredId: DelhiLandmarkId | null,
    selectedId: DelhiLandmarkId | null,
    prefersReduced: boolean,
  ) => void;
  dispose: () => void;
}

const GROUND_Y = -0.68;

/**
 * Builds a geographically grounded 3D Digital Twin of New Delhi featuring:
 * - Solid extruded district massing via InstancedMesh (Connaught Place radial ring,
 *   Barakhamba, Old Delhi, ITO, Lutyens core, Chanakyapuri, Hauz Khas, Nehru Place)
 * - Eastern Yamuna River channel curve
 * - Illuminated arterial road grid (Kartavya Path, Janpath, Ring Road, Mehrauli)
 *   and Delhi Metro Yellow & Violet corridor tubes with animated light packets
 * - Five interactive recognizable architectural landmarks at verified coordinates
 */
export function createDelhiCityRig(isMobile: boolean, isSoftwareGl: boolean): DelhiCityRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const hitMeshes: THREE.Mesh[] = [];
  const landmarkVisuals = new Map<DelhiLandmarkId, DelhiLandmarkVisual>();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Solid emerald surfaces (balanced for clarity behind light hero typography)
  const terrainMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x064e3b,
      emissive: new THREE.Color(0x022c22),
      emissiveIntensity: 0.25,
      metalness: 0.35,
      roughness: 0.72,
      transparent: true,
      opacity: 0,
    }),
  );

  const cityBlockMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x059669,
      emissive: new THREE.Color(0x047857),
      emissiveIntensity: 0.16,
      metalness: 0.32,
      roughness: 0.28,
      clearcoat: 0.65,
      transparent: true,
      opacity: 0,
    }),
  );

  const landmarkBodyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x059669,
      emissive: new THREE.Color(0x00c2a8),
      emissiveIntensity: 0.26,
      metalness: 0.28,
      roughness: 0.22,
      clearcoat: 0.82,
      transparent: true,
      opacity: 0,
    }),
  );

  const landmarkTrimMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x064e3b,
      emissive: new THREE.Color(0x047857),
      emissiveIntensity: 0.2,
      metalness: 0.56,
      roughness: 0.26,
      transparent: true,
      opacity: 0,
    }),
  );

  const gridLineMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x00c2a8,
      transparent: true,
      opacity: 0,
    }),
  );

  const roadLineMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x00c2a8,
      transparent: true,
      opacity: 0,
    }),
  );

  const metroLineMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0,
    }),
  );

  const riverLineMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x00e5a3,
      transparent: true,
      opacity: 0,
    }),
  );

  const packetMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xa7f3d0,
      transparent: true,
      opacity: 0,
    }),
  );

  const invisibleHitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

  // 1. Geographical Ground Slab + Subtle Coordinate Hairline Grid
  const terrainGeo = trackGeo(new THREE.CylinderGeometry(3.35, 3.45, 0.05, 64));
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.position.set(0, GROUND_Y - 0.025, 0.05);
  terrainMesh.receiveShadow = !isSoftwareGl && !isMobile;
  group.add(terrainMesh);

  const gridLinesPts: THREE.Vector3[] = [];
  for (let g = -2.4; g <= 2.41; g += 0.6) {
    gridLinesPts.push(new THREE.Vector3(g, GROUND_Y + 0.004, -2.5), new THREE.Vector3(g, GROUND_Y + 0.004, 2.5));
    gridLinesPts.push(new THREE.Vector3(-2.5, GROUND_Y + 0.004, g), new THREE.Vector3(2.5, GROUND_Y + 0.004, g));
  }
  const gridGeo = trackGeo(new THREE.BufferGeometry().setFromPoints(gridLinesPts));
  const gridLines = new THREE.LineSegments(gridGeo, gridLineMat);
  group.add(gridLines);

  // Outer perimeter datum ring
  const outerRingGeo = trackGeo(new THREE.RingGeometry(3.32, 3.36, 72));
  const outerRing = new THREE.Mesh(outerRingGeo, packetMat);
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.set(0, GROUND_Y + 0.005, 0.05);
  group.add(outerRing);

  // 2. Eastern Yamuna River Ribbon Curve
  const riverCurvePts = YAMUNA_RIVER_COORDS.map(([lon, lat]) => {
    const { x, z } = projectDelhiLonLat(lon, lat);
    return new THREE.Vector3(x, GROUND_Y + 0.012, z);
  });
  const riverCurve = new THREE.CatmullRomCurve3(riverCurvePts);
  const riverSampled = riverCurve.getPoints(40);
  const riverGeo = trackGeo(new THREE.BufferGeometry().setFromPoints(riverSampled));
  const riverLine = new THREE.Line(riverGeo, riverLineMat);
  group.add(riverLine);

  const riverBankRightPts = riverSampled.map((p) => new THREE.Vector3(p.x + 0.14, p.y, p.z));
  const riverBankRightGeo = trackGeo(new THREE.BufferGeometry().setFromPoints(riverBankRightPts));
  group.add(new THREE.Line(riverBankRightGeo, riverLineMat));

  // 3. Geographically Grounded 3D City Districts (Single InstancedMesh)
  const footprints = generateDelhiUrbanFootprints(isMobile);
  const unitBoxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const cityInstanced = new THREE.InstancedMesh(unitBoxGeo, cityBlockMat, footprints.length);
  cityInstanced.castShadow = !isSoftwareGl && !isMobile;
  cityInstanced.receiveShadow = !isSoftwareGl && !isMobile;
  group.add(cityInstanced);

  const dummy = new THREE.Object3D();

  // 4. Arterial Road & Verified Metro Network Curves + Animated Packets
  const networkCurves: Array<{ curve: THREE.CatmullRomCurve3; kind: 'road' | 'metro'; packet: THREE.Mesh }> = [];
  const packetGeo = trackGeo(new THREE.SphereGeometry(0.022, 10, 10));

  DELHI_NETWORK_PATHS.forEach((net) => {
    const pts = net.points.map(([lon, lat]) => {
      const { x, z } = projectDelhiLonLat(lon, lat);
      return new THREE.Vector3(x, GROUND_Y + (net.kind === 'metro' ? 0.032 : 0.014), z);
    });
    const curve = new THREE.CatmullRomCurve3(pts);
    const sampled = curve.getPoints(36);
    const lineGeo = trackGeo(new THREE.BufferGeometry().setFromPoints(sampled));
    const line = new THREE.Line(lineGeo, net.kind === 'metro' ? metroLineMat : roadLineMat);
    group.add(line);

    const packet = new THREE.Mesh(packetGeo, packetMat);
    group.add(packet);
    networkCurves.push({ curve, kind: net.kind, packet });
  });

  // 5. Recognizable Interactive New Delhi Landmarks at Verified WGS84 Positions
  const beaconHitGeo = trackGeo(new THREE.SphereGeometry(0.28, 12, 12));
  const beaconOrbGeo = trackGeo(new THREE.SphereGeometry(0.038, 14, 14));
  const beaconStemGeo = trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 8));
  const haloRingGeo = trackGeo(new THREE.RingGeometry(0.16, 0.21, 32));

  DELHI_LANDMARKS.forEach((lm) => {
    const { x, z } = projectDelhiLonLat(lm.lon, lm.lat);
    const lmGroup = new THREE.Group();
    lmGroup.position.set(x, GROUND_Y, z);
    group.add(lmGroup);

    const edgeMat = trackMat(
      new THREE.LineBasicMaterial({
        color: 0x00c2a8,
        transparent: true,
        opacity: 0,
      }),
    );

    const addEdges = (parent: THREE.Object3D, sourceGeo: THREE.BufferGeometry, threshold = 24) => {
      const eGeo = trackGeo(new THREE.EdgesGeometry(sourceGeo, threshold));
      parent.add(new THREE.LineSegments(eGeo, edgeMat));
    };

    let beaconTopY = 0.72;

    if (lm.id === 'india-gate') {
      // Aligned along Kartavya Path WNW-ESE angle (~ -0.05 rad)
      const gatePivot = new THREE.Group();
      gatePivot.rotation.y = Math.PI * 0.48;

      const gateShape = new THREE.Shape();
      gateShape.moveTo(-0.22, 0);
      gateShape.lineTo(0.22, 0);
      gateShape.lineTo(0.2, 0.44);
      gateShape.lineTo(0.17, 0.44);
      gateShape.lineTo(0.17, 0.5);
      gateShape.lineTo(-0.17, 0.5);
      gateShape.lineTo(-0.17, 0.44);
      gateShape.lineTo(-0.2, 0.44);
      gateShape.closePath();

      const hole = new THREE.Path();
      hole.moveTo(-0.085, 0);
      hole.lineTo(-0.085, 0.23);
      hole.absarc(0, 0.23, 0.085, Math.PI, 0, true);
      hole.lineTo(0.085, 0);
      hole.closePath();
      gateShape.holes.push(hole);

      const gateGeo = trackGeo(
        new THREE.ExtrudeGeometry(gateShape, {
          depth: 0.14,
          bevelEnabled: true,
          bevelThickness: 0.012,
          bevelSize: 0.01,
          bevelSegments: isMobile ? 2 : 3,
          curveSegments: 14,
        }),
      );
      gateGeo.translate(0, 0.03, -0.07);
      const gateMesh = new THREE.Mesh(gateGeo, [landmarkBodyMat, landmarkTrimMat]);
      addEdges(gateMesh, gateGeo, 28);
      gatePivot.add(gateMesh);

      const plinthGeo = trackGeo(new THREE.BoxGeometry(0.54, 0.04, 0.28));
      const plinth = new THREE.Mesh(plinthGeo, landmarkTrimMat);
      plinth.position.y = 0.02;
      addEdges(plinth, plinthGeo, 26);
      gatePivot.add(plinth);

      const canopyGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 0.06, 12));
      const canopy = new THREE.Mesh(canopyGeo, landmarkTrimMat);
      canopy.position.y = 0.55;
      addEdges(canopy, canopyGeo, 26);
      gatePivot.add(canopy);

      lmGroup.add(gatePivot);
      beaconTopY = 0.78;
    } else if (lm.id === 'rashtrapati-bhavan') {
      // Raisina Hill tiered plinth + H-plan wings + prominent copper-emerald dome
      const hillPlinthGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.05, 0.44));
      const hillPlinth = new THREE.Mesh(hillPlinthGeo, landmarkTrimMat);
      hillPlinth.position.y = 0.025;
      addEdges(hillPlinth, hillPlinthGeo, 24);
      lmGroup.add(hillPlinth);

      const mainHallGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.18, 0.28));
      const mainHall = new THREE.Mesh(mainHallGeo, landmarkBodyMat);
      mainHall.position.y = 0.14;
      addEdges(mainHall, mainHallGeo, 24);
      lmGroup.add(mainHall);

      const drumGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.125, 0.1, 20));
      const drum = new THREE.Mesh(drumGeo, landmarkTrimMat);
      drum.position.y = 0.28;
      addEdges(drum, drumGeo, 28);
      lmGroup.add(drum);

      const domeGeo = trackGeo(new THREE.SphereGeometry(0.115, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55));
      const dome = new THREE.Mesh(domeGeo, landmarkBodyMat);
      dome.position.y = 0.33;
      addEdges(dome, domeGeo, 30);
      lmGroup.add(dome);

      beaconTopY = 0.62;
    } else if (lm.id === 'connaught-place') {
      // Concentric Central Park + Inner/Outer Georgian colonnade rings
      const parkGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.12, 0.03, 24));
      const park = new THREE.Mesh(parkGeo, landmarkTrimMat);
      park.position.y = 0.015;
      addEdges(park, parkGeo, 28);
      lmGroup.add(park);

      const innerRingGeo = trackGeo(new THREE.TorusGeometry(0.18, 0.028, 10, 28));
      const innerRing = new THREE.Mesh(innerRingGeo, landmarkBodyMat);
      innerRing.rotation.x = Math.PI / 2;
      innerRing.position.y = 0.04;
      lmGroup.add(innerRing);

      const outerRingGeo = trackGeo(new THREE.TorusGeometry(0.28, 0.032, 10, 32));
      const outerRingCp = new THREE.Mesh(outerRingGeo, landmarkTrimMat);
      outerRingCp.rotation.x = Math.PI / 2;
      outerRingCp.position.y = 0.035;
      lmGroup.add(outerRingCp);

      beaconTopY = 0.38;
    } else if (lm.id === 'lotus-temple') {
      // Sculptural 27-petal expressionist shell cluster around water plinth
      const plinthGeo = trackGeo(new THREE.CylinderGeometry(0.26, 0.28, 0.03, 24));
      const plinth = new THREE.Mesh(plinthGeo, landmarkTrimMat);
      plinth.position.y = 0.015;
      lmGroup.add(plinth);

      const petalShape = new THREE.Shape();
      petalShape.moveTo(0, 0);
      petalShape.quadraticCurveTo(0.11, 0.16, 0.02, 0.34);
      petalShape.quadraticCurveTo(-0.04, 0.18, 0, 0);
      const petalGeo = trackGeo(
        new THREE.ExtrudeGeometry(petalShape, {
          depth: 0.014,
          bevelEnabled: false,
        }),
      );
      const count = isMobile ? 7 : 9;
      for (let i = 0; i < count; i++) {
        const pivot = new THREE.Group();
        pivot.rotation.y = (i / count) * Math.PI * 2;
        const p = new THREE.Mesh(petalGeo, i % 2 === 0 ? landmarkBodyMat : landmarkTrimMat);
        p.position.set(0.08, 0.03, 0);
        p.rotation.z = -0.32;
        addEdges(p, petalGeo, 30);
        pivot.add(p);
        lmGroup.add(pivot);
      }
      beaconTopY = 0.56;
    } else {
      // Qutub Minar 4-tier tapering fluted victory tower + heritage base
      const courtGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.03, 0.32));
      const court = new THREE.Mesh(courtGeo, landmarkTrimMat);
      court.position.y = 0.015;
      addEdges(court, courtGeo, 24);
      lmGroup.add(court);

      const tiers = [
        { rB: 0.08, rT: 0.068, h: 0.24, y: 0.15 },
        { rB: 0.064, rT: 0.052, h: 0.2, y: 0.37 },
        { rB: 0.048, rT: 0.038, h: 0.17, y: 0.55 },
        { rB: 0.035, rT: 0.024, h: 0.14, y: 0.7 },
      ];
      tiers.forEach((t, idx) => {
        const geo = trackGeo(new THREE.CylinderGeometry(t.rT, t.rB, t.h, 12));
        const mesh = new THREE.Mesh(geo, idx % 2 === 0 ? landmarkBodyMat : landmarkTrimMat);
        mesh.position.y = t.y;
        addEdges(mesh, geo, 26);
        lmGroup.add(mesh);
      });
      beaconTopY = 0.96;
    }

    // Interactive pulse halo + elevated beacon orb + Raycaster hit target
    const haloMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x00e5a3,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const haloMesh = new THREE.Mesh(haloRingGeo, haloMat);
    haloMesh.rotation.x = -Math.PI / 2;
    haloMesh.position.y = 0.015;
    lmGroup.add(haloMesh);

    const beaconMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd1fae5,
        emissive: new THREE.Color(0x00e5a3),
        emissiveIntensity: 1.25,
        transparent: true,
        opacity: 0,
      }),
    );

    const stem = new THREE.Mesh(beaconStemGeo, beaconMat);
    stem.position.y = beaconTopY - 0.12;
    lmGroup.add(stem);

    const beaconOrb = new THREE.Mesh(beaconOrbGeo, beaconMat);
    beaconOrb.position.y = beaconTopY;
    lmGroup.add(beaconOrb);

    const hitMesh = new THREE.Mesh(beaconHitGeo, invisibleHitMat);
    hitMesh.position.y = beaconTopY * 0.6;
    hitMesh.userData = { landmarkId: lm.id };
    lmGroup.add(hitMesh);
    hitMeshes.push(hitMesh);

    landmarkVisuals.set(lm.id, {
      id: lm.id,
      x,
      z,
      group: lmGroup,
      hitMesh,
      edgeMat,
      haloMat,
      haloMesh,
      beaconOrb,
      beaconMat,
    });
  });

  const update = (
    elapsed: number,
    revealFactor: number,
    combinedAlpha: number,
    hoveredId: DelhiLandmarkId | null,
    selectedId: DelhiLandmarkId | null,
    prefersReduced: boolean,
  ) => {
    const clampedReveal = THREE.MathUtils.clamp(revealFactor, 0, 1);
    const visibility = clampedReveal * combinedAlpha;

    group.visible = visibility > 0.005;
    if (!group.visible) return;

    // Progressive layered reveal: Terrain & Grid -> Extruded Districts -> Glowing Roads/Metro -> Landmarks
    const terrainT = THREE.MathUtils.clamp(clampedReveal * 2.2, 0, 1);
    const blocksT = THREE.MathUtils.clamp((clampedReveal - 0.12) / 0.68, 0, 1);
    const roadsT = THREE.MathUtils.clamp((clampedReveal - 0.25) / 0.65, 0, 1);
    const landmarksT = THREE.MathUtils.clamp((clampedReveal - 0.32) / 0.68, 0, 1);

    terrainMat.opacity = 0.42 * terrainT * combinedAlpha;
    cityBlockMat.opacity = 0.56 * blocksT * combinedAlpha;
    landmarkBodyMat.opacity = 0.54 * landmarksT * combinedAlpha;
    landmarkTrimMat.opacity = 0.78 * landmarksT * combinedAlpha;
    gridLineMat.opacity = 0.12 * terrainT * combinedAlpha;
    roadLineMat.opacity = 0.58 * roadsT * combinedAlpha;
    metroLineMat.opacity = 0.78 * roadsT * combinedAlpha;
    riverLineMat.opacity = 0.52 * terrainT * combinedAlpha;
    packetMat.opacity = 0.88 * roadsT * combinedAlpha;

    // Update extruded city blocks heights smoothly during staggered intro
    const easedBlocks = 1 - Math.pow(1 - blocksT, 3);
    footprints.forEach((b, i) => {
      const localH = Math.max(0.004, b.h * easedBlocks);
      dummy.position.set(b.x, GROUND_Y + localH * 0.5, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.w, localH, b.d);
      dummy.updateMatrix();
      cityInstanced.setMatrixAt(i, dummy.matrix);
    });
    cityInstanced.instanceMatrix.needsUpdate = true;

    // Move subtle light packets along road & metro corridors
    networkCurves.forEach((nc, idx) => {
      if (prefersReduced) {
        nc.packet.visible = false;
        return;
      }
      nc.packet.visible = roadsT > 0.2;
      const speed = nc.kind === 'metro' ? 0.24 : 0.15;
      const t = (elapsed * speed + idx * 0.19) % 1;
      nc.packet.position.copy(nc.curve.getPoint(t));
    });

    // Update interactive landmark glow, rise scale, and pulse rings
    const easedLm = 1 - Math.pow(1 - landmarksT, 3);
    let idx = 0;
    landmarkVisuals.forEach((lv) => {
      const isHighlighted = lv.id === hoveredId || lv.id === selectedId;
      lv.group.scale.setScalar(0.35 + easedLm * 0.65);
      lv.group.position.y = GROUND_Y - (1 - easedLm) * 0.28;

      lv.edgeMat.opacity = (isHighlighted ? 0.98 : 0.58) * landmarksT * combinedAlpha;
      lv.edgeMat.color.setHex(isHighlighted ? 0x7efce8 : 0x00c2a8);

      lv.beaconMat.opacity = landmarksT * combinedAlpha;
      lv.beaconMat.emissiveIntensity = isHighlighted ? 2.4 : 1.1;
      lv.beaconOrb.scale.setScalar(isHighlighted ? 1.38 : 1);

      if (prefersReduced) {
        lv.haloMesh.scale.setScalar(isHighlighted ? 1.5 : 1.0);
        lv.haloMat.opacity = (isHighlighted ? 0.72 : 0.28) * landmarksT * combinedAlpha;
      } else {
        const pt = (elapsed * 0.8 + idx * 0.2) % 1;
        lv.haloMesh.scale.setScalar((isHighlighted ? 1.25 : 0.95) + pt * (isHighlighted ? 1.3 : 0.75));
        lv.haloMat.opacity = (1 - pt) * (isHighlighted ? 0.85 : 0.42) * landmarksT * combinedAlpha;
      }
      idx++;
    });
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return {
    group,
    hitMeshes,
    landmarkVisuals,
    update,
    dispose,
  };
}
