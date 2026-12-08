import * as THREE from 'three';

export function createFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0B1221';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle architectural dark slate tile seams
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 2;
  const step = 64;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Subtle brushed noise variation per tile
  for (let x = 0; x < 512; x += step) {
    for (let y = 0; y < 512; y += step) {
      const alpha = ((x * 7 + y * 13) % 5) * 0.008;
      ctx.fillStyle = `rgba(59, 130, 246, ${alpha})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 7);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSignTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090F1E';
  ctx.fillRect(0, 0, 512, 128);

  // Thin glowing top bar
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 6);

  // Border frame
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, 508, 124);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '600 28px "Outfit", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.slice(0, 32), 256, 54);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(subtitle.slice(0, 46), 256, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createMonitorScreenTexture(
  variant: 'analytics' | 'timeline' | 'ai' | 'executive',
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070C18';
  ctx.fillRect(0, 0, 256, 144);

  // Top chrome bar
  ctx.fillStyle = '#111B33';
  ctx.fillRect(0, 0, 256, 18);
  ctx.fillStyle = accentHex;
  ctx.fillRect(10, 6, 48, 6);

  if (variant === 'timeline') {
    // Video editing tracks
    ctx.fillStyle = '#142038';
    ctx.fillRect(12, 26, 130, 56);
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(12, 92, 95, 11);
    ctx.fillStyle = '#7C3AED';
    ctx.fillRect(112, 92, 85, 11);
    ctx.fillStyle = '#06B6D4';
    ctx.fillRect(24, 108, 140, 10);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(12, 122, 210, 8);
  } else if (variant === 'analytics') {
    // Bar chart + sparkline
    const bars = [24, 38, 32, 54, 48, 68, 76, 62];
    bars.forEach((h, i) => {
      ctx.fillStyle = i % 2 === 0 ? accentHex : '#3B82F6';
      ctx.fillRect(18 + i * 26, 126 - h, 16, h);
    });
  } else if (variant === 'executive') {
    ctx.fillStyle = '#A855F7';
    ctx.fillRect(16, 30, 72, 36);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(98, 30, 142, 36);
    ctx.fillStyle = '#0EA5E9';
    ctx.fillRect(16, 78, 224, 14);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(16, 100, 140, 28);
    ctx.fillStyle = '#3B82F6';
    ctx.fillRect(164, 100, 76, 28);
  } else {
    // AI content lines
    for (let r = 0; r < 6; r++) {
      ctx.fillStyle = r === 0 ? accentHex : 'rgba(148, 163, 184, 0.35)';
      ctx.fillRect(16, 28 + r * 17, 130 + ((r * 37) % 90), 8);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export interface SharedMaterials {
  deskTop: THREE.MeshStandardMaterial;
  executiveWood: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  brushedAluminum: THREE.MeshPhysicalMaterial;
  chairLeather: THREE.MeshStandardMaterial;
  glassWall: THREE.MeshPhysicalMaterial;
  partitionFrame: THREE.MeshStandardMaterial;
  monitorBezel: THREE.MeshStandardMaterial;
  plantLeaf: THREE.MeshStandardMaterial;
  potCeramic: THREE.MeshStandardMaterial;
}

export function createSharedMaterials(isSoftwareGl: boolean): SharedMaterials {
  return {
    deskTop: new THREE.MeshStandardMaterial({
      color: 0x162035,
      roughness: 0.42,
      metalness: 0.12,
    }),
    executiveWood: new THREE.MeshStandardMaterial({
      color: 0x2a1d17,
      roughness: 0.34,
      metalness: 0.08,
    }),
    darkMetal: new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.82,
    }),
    brushedAluminum: new THREE.MeshPhysicalMaterial({
      color: 0x94a3b8,
      roughness: 0.22,
      metalness: 0.9,
      clearcoat: 0.2,
    }),
    chairLeather: new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.62,
      metalness: 0.06,
    }),
    glassWall: new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      roughness: 0.08,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.24 : 0.42,
      ior: 1.5,
      thickness: 0.25,
      depthWrite: false,
    }),
    partitionFrame: new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.3,
      metalness: 0.85,
    }),
    monitorBezel: new THREE.MeshStandardMaterial({
      color: 0x090d16,
      roughness: 0.28,
      metalness: 0.6,
    }),
    plantLeaf: new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.72,
      metalness: 0.02,
    }),
    potCeramic: new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.48,
      metalness: 0.15,
    }),
  };
}

/**
 * Composite 8-part ergonomic office chair pivoted at bottom-center (y=0).
 */
export function buildChair(mats: SharedMaterials, executive = false): THREE.Group {
  const g = new THREE.Group();

  // Base star hub + 5 spokes
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.08, 12), mats.darkMetal);
  hub.position.y = 0.06;
  g.add(hub);

  for (let i = 0; i < 5; i++) {
    const angle = (i * Math.PI * 2) / 5;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.045), mats.darkMetal);
    leg.position.set(Math.cos(angle) * 0.15, 0.05, Math.sin(angle) * 0.15);
    leg.rotation.y = -angle;
    g.add(leg);
  }

  // Pneumatic stem
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.38, 10), mats.brushedAluminum);
  stem.position.y = 0.27;
  g.add(stem);

  // Seat cushion
  const seatW = executive ? 0.62 : 0.5;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(seatW, 0.08, 0.52), mats.chairLeather);
  seat.position.y = 0.48;
  seat.castShadow = true;
  g.add(seat);

  // Backrest
  const backH = executive ? 0.78 : 0.58;
  const back = new THREE.Mesh(new THREE.BoxGeometry(seatW * 0.94, backH, 0.08), mats.chairLeather);
  back.position.set(0, 0.48 + backH / 2, -0.24);
  back.rotation.x = -0.1;
  back.castShadow = true;
  g.add(back);

  // Armrests
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.36), mats.darkMetal);
    arm.position.set(side * (seatW / 2 + 0.02), 0.68, -0.02);
    g.add(arm);
  }

  return g;
}

/**
 * Composite workstation desk (10 parts: surface, legs, modesty panel, dual monitors, keyboard, chair, accent bar).
 */
export function buildWorkstation(
  mats: SharedMaterials,
  screenTexture: THREE.CanvasTexture,
  accentHex: string,
  dualMonitor = false
): THREE.Group {
  const g = new THREE.Group();

  // Desk tabletop
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.07, 0.88), mats.deskTop);
  top.position.y = 0.74;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  // Accent light strip along front desk lip
  const stripMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.02, 0.02), stripMat);
  strip.position.set(0, 0.73, 0.445);
  g.add(strip);

  // 4 metallic frame legs
  for (const lx of [-0.78, 0.78]) {
    for (const lz of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.72, 0.055), mats.darkMetal);
      leg.position.set(lx, 0.36, lz);
      leg.castShadow = true;
      g.add(leg);
    }
  }

  // Monitor(s)
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTexture,
    emissiveMap: screenTexture,
    emissive: 0xffffff,
    emissiveIntensity: 0.85,
    roughness: 0.18,
  });

  const offsets = dualMonitor ? [-0.38, 0.38] : [0];
  offsets.forEach((ox, idx) => {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.06), mats.brushedAluminum);
    stand.position.set(ox, 0.88, -0.24);
    g.add(stand);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.4, 0.035), mats.monitorBezel);
    frame.position.set(ox, 1.08, -0.22);
    if (dualMonitor) frame.rotation.y = idx === 0 ? 0.16 : -0.16;
    frame.castShadow = true;
    g.add(frame);

    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.63, 0.35), screenMat);
    screen.position.set(ox, 1.08, -0.2);
    if (dualMonitor) {
      screen.rotation.y = idx === 0 ? 0.16 : -0.16;
      screen.position.z += 0.002;
    }
    g.add(screen);
  });

  // Keyboard & mouse
  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.15), mats.monitorBezel);
  kb.position.set(-0.08, 0.785, 0.1);
  g.add(kb);

  const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, 0.11), mats.monitorBezel);
  mouse.position.set(0.24, 0.785, 0.1);
  g.add(mouse);

  // Chair tucked in front
  const chair = buildChair(mats, false);
  chair.position.set(0, 0, 0.62);
  chair.rotation.y = Math.PI;
  g.add(chair);

  return g;
}

/**
 * Lucky Sir's Private Executive Cabin (L-shaped executive desk, triple screens, laptop,
 * executive chair, bookshelf, glass cabin walls, and illuminated Founder nameplate).
 */
export function buildOwnerExecutiveCabin(
  mats: SharedMaterials,
  execScreenTex: THREE.CanvasTexture,
  ownerSignTex: THREE.CanvasTexture
): THREE.Group {
  const cabin = new THREE.Group();

  // Elevated obsidian executive floor plinth (offset > 0.02 on Y to prevent Z-fighting)
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(8.6, 0.08, 6.6),
    new THREE.MeshStandardMaterial({ color: 0x0e162a, roughness: 0.32, metalness: 0.25 })
  );
  plinth.position.y = 0.04;
  plinth.receiveShadow = true;
  cabin.add(plinth);

  // Purple architectural trim ring around executive suite
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xa855f7,
    emissive: 0xa855f7,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.04, 0.06), trimMat);
  frontTrim.position.set(0, 0.09, 3.28);
  cabin.add(frontTrim);

  // Glass partition walls (front left/right with wide doorway, right side wall)
  const glassH = 2.9;
  const wallSpecs: Array<[number, number, number, number, number]> = [
    [-2.5, glassH / 2 + 0.08, 3.25, 3.4, 0.08],
    [2.5, glassH / 2 + 0.08, 3.25, 3.4, 0.08],
    [4.25, glassH / 2 + 0.08, 0, 0.08, 6.5],
  ];
  for (const [x, y, z, w, d] of wallSpecs) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(w, glassH, d), mats.glassWall);
    pane.position.set(x, y, z);
    pane.renderOrder = 4;
    cabin.add(pane);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.08, d + 0.04), mats.partitionFrame);
    topRail.position.set(x, glassH + 0.1, z);
    cabin.add(topRail);
  }

  // Back feature wall with illuminated Lucky Sir — Founder & Owner plaque
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(8.6, glassH, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x10182d, roughness: 0.45, metalness: 0.2 })
  );
  backWall.position.set(0, glassH / 2 + 0.08, -3.22);
  backWall.receiveShadow = true;
  cabin.add(backWall);

  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.1),
    new THREE.MeshStandardMaterial({
      map: ownerSignTex,
      emissiveMap: ownerSignTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.7,
      roughness: 0.25,
    })
  );
  plaque.position.set(0, 2.05, -3.09);
  cabin.add(plaque);

  // Large L-shaped Executive Desk
  const mainDesk = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.1, 1.15), mats.executiveWood);
  mainDesk.position.set(0, 0.84, -0.3);
  mainDesk.castShadow = true;
  mainDesk.receiveShadow = true;
  cabin.add(mainDesk);

  const sideReturn = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 1.5), mats.executiveWood);
  sideReturn.position.set(1.55, 0.84, -1.1);
  sideReturn.castShadow = true;
  cabin.add(sideReturn);

  // Desk pedestals
  const leftPed = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.74, 0.98), mats.darkMetal);
  leftPed.position.set(-1.15, 0.45, -0.3);
  cabin.add(leftPed);

  const rightPed = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.74, 0.98), mats.darkMetal);
  rightPed.position.set(1.25, 0.45, -0.3);
  cabin.add(rightPed);

  // Triple monitors + sleek executive laptop
  const screenMat = new THREE.MeshStandardMaterial({
    map: execScreenTex,
    emissiveMap: execScreenTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.9,
    roughness: 0.15,
  });
  [-0.78, 0, 0.78].forEach((mx, i) => {
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.42, 0.035), mats.monitorBezel);
    mon.position.set(mx, 1.16, -0.05);
    mon.rotation.y = i === 0 ? -0.25 : i === 2 ? 0.25 : 0;
    cabin.add(mon);

    const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.67, 0.37), screenMat);
    disp.position.set(mx, 1.16, -0.07);
    disp.rotation.y = Math.PI + (i === 0 ? -0.25 : i === 2 ? 0.25 : 0);
    cabin.add(disp);
  });

  // Laptop on side return
  const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.28), mats.brushedAluminum);
  laptopBase.position.set(1.55, 0.9, -1.1);
  cabin.add(laptopBase);
  const laptopLid = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.015), mats.brushedAluminum);
  laptopLid.position.set(1.55, 1.03, -1.23);
  laptopLid.rotation.x = -0.22;
  cabin.add(laptopLid);

  // Executive Chair behind desk
  const execChair = buildChair(mats, true);
  execChair.position.set(0, 0.08, -1.35);
  cabin.add(execChair);

  // Two visitor chairs in front of desk
  for (const vx of [-0.85, 0.85]) {
    const guestChair = buildChair(mats, false);
    guestChair.position.set(vx, 0.08, 1.05);
    guestChair.rotation.y = Math.PI;
    cabin.add(guestChair);
  }

  // Executive Walnut Bookshelf along left wall
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.3, 2.6), mats.executiveWood);
  shelf.position.set(-3.9, 1.23, -0.6);
  shelf.castShadow = true;
  cabin.add(shelf);

  for (let row = 0; row < 4; row++) {
    for (let b = 0; b < 5; b++) {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.34, 0.14),
        new THREE.MeshStandardMaterial({
          color: [0x3b82f6, 0x7c3aed, 0x06b6d4, 0x334155, 0x1e3a8a][(row + b) % 5],
          roughness: 0.6,
        })
      );
      book.position.set(-3.75, 0.52 + row * 0.48, -1.45 + b * 0.42);
      cabin.add(book);
    }
  }

  // Potted architectural plant
  cabin.add(buildPlant(mats, 3.6, 0.08, -2.5));

  return cabin;
}

export function buildPlant(mats: SharedMaterials, x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.44, 12), mats.potCeramic);
  pot.position.y = 0.22;
  g.add(pot);

  const foliageCoords: [number, number, number, number][] = [
    [0, 0.65, 0, 0.28],
    [0.14, 0.8, 0.08, 0.2],
    [-0.14, 0.78, -0.1, 0.22],
    [0.05, 0.96, -0.05, 0.18],
  ];
  for (const [fx, fy, fz, r] of foliageCoords) {
    const frond = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mats.plantLeaf);
    frond.position.set(fx, fy, fz);
    g.add(frond);
  }
  return g;
}

export function buildMeetingRoom(mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();

  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.09, 24), mats.deskTop);
  tableTop.scale.set(1.25, 1, 0.72);
  tableTop.position.y = 0.76;
  tableTop.castShadow = true;
  g.add(tableTop);

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 0.72, 16), mats.darkMetal);
  pedestal.position.y = 0.36;
  g.add(pedestal);

  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI * 2) / 6;
    const chair = buildChair(mats, false);
    chair.position.set(Math.cos(angle) * 2.15, 0, Math.sin(angle) * 1.45);
    chair.rotation.y = -angle - Math.PI / 2;
    g.add(chair);
  }

  return g;
}

export function buildReceptionDesk(
  mats: SharedMaterials,
  signTex: THREE.CanvasTexture
): THREE.Group {
  const g = new THREE.Group();

  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.05, 0.95), mats.deskTop);
  counter.position.y = 0.525;
  counter.castShadow = true;
  g.add(counter);

  const glowBand = new THREE.Mesh(
    new THREE.BoxGeometry(3.7, 0.08, 0.04),
    new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.6,
    })
  );
  glowBand.position.set(0, 0.9, 0.49);
  g.add(glowBand);

  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 0.82),
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.65,
    })
  );
  sign.position.set(0, 0.48, 0.49);
  g.add(sign);

  return g;
}

/**
 * Distant illuminated night skyline skyscrapers built with InstancedMesh (1 draw call).
 */
export function buildCitySkyline(): THREE.Group {
  const g = new THREE.Group();
  const count = 48;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x0d1528,
    roughness: 0.45,
    metalness: 0.65,
    emissive: 0x1e3a8a,
    emissiveIntensity: 0.22,
  });

  const inst = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const radius = 36 + (i % 5) * 6.5;
    const h = 10 + ((i * 7) % 24);
    const w = 2.6 + (i % 3) * 1.4;
    const d = 2.6 + ((i + 1) % 3) * 1.2;

    dummy.position.set(Math.cos(angle) * radius, h / 2 - 4, Math.sin(angle) * radius);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);

    const tintPalette = [0x0f1b33, 0x131d38, 0x19183a, 0x0c1a2e];
    color.setHex(tintPalette[i % tintPalette.length]);
    inst.setColorAt(i, color);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  g.add(inst);

  return g;
}
