import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Grid2x2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  AiAgent,
  CompanyDepartmentId,
  DepartmentMeta,
  UserProfile,
} from '../../types/domain';
import { COMPANY_DEPARTMENTS, HOMEPAGE_DEMO_DEPARTMENT_IDS } from '../../types/domain';
import {
  buildCitySkyline,
  buildMeetingRoom,
  buildOwnerExecutiveCabin,
  buildPlant,
  buildReceptionDesk,
  buildWorkstation,
  createFloorTexture,
  createMonitorScreenTexture,
  createSharedMaterials,
  createSignTexture,
} from './officeGeometry';

interface VirtualOffice3DProps {
  mode: 'company' | 'customer' | 'demo';
  selectedDepartmentId: CompanyDepartmentId | null;
  onSelectDepartment: (id: CompanyDepartmentId) => void;
  onSwitchTo2D: () => void;
  employees: UserProfile[];
  aiAgents: AiAgent[];
  customerName?: string;
}

const OVERVIEW_POS = new THREE.Vector3(0, 26, 33);
const OVERVIEW_TARGET = new THREE.Vector3(0, 0.8, 2);

const _tmpVec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const VirtualOffice3D: React.FC<VirtualOffice3DProps> = ({
  mode,
  selectedDepartmentId,
  onSelectDepartment,
  onSwitchTo2D,
  employees,
  aiAgents,
  customerName,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hoveredDept, setHoveredDept] = useState<DepartmentMeta | null>(null);
  const [dockOpen, setDockOpen] = useState(true);
  const [webglFailed, setWebglFailed] = useState(false);

  const visibleDepartments = COMPANY_DEPARTMENTS.filter((d) =>
    mode === 'demo'
      ? HOMEPAGE_DEMO_DEPARTMENT_IDS.includes(d.id)
      : mode === 'customer'
        ? d.customerVisible
        : true
  );

  // Refs to avoid tearing down WebGL on React prop updates
  const onSelectRef = useRef(onSelectDepartment);
  onSelectRef.current = onSelectDepartment;

  const cameraFlightRef = useRef<{
    active: boolean;
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
  }>({
    active: false,
    targetPos: OVERVIEW_POS.clone(),
    targetLook: OVERVIEW_TARGET.clone(),
  });

  const requestRenderRef = useRef<() => void>(() => {});
  const zoomFnRef = useRef<(deltaFactor: number) => void>(() => {});

  const flyToDepartment = (deptId: CompanyDepartmentId | 'overview') => {
    if (deptId === 'overview') {
      cameraFlightRef.current = {
        active: true,
        targetPos: OVERVIEW_POS.clone(),
        targetLook: OVERVIEW_TARGET.clone(),
      };
      requestRenderRef.current();
      return;
    }
    const meta = COMPANY_DEPARTMENTS.find((d) => d.id === deptId);
    if (!meta) return;
    cameraFlightRef.current = {
      active: true,
      targetPos: new THREE.Vector3(...meta.cameraPreset.pos),
      targetLook: new THREE.Vector3(...meta.cameraPreset.target),
    };
    requestRenderRef.current();
  };

  useEffect(() => {
    if (selectedDepartmentId) {
      flyToDepartment(selectedDepartmentId);
    }
  }, [selectedDepartmentId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'h') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060a14);
    scene.fog = new THREE.FogExp2(0x060a14, 0.011);

    // Mandatory studio environment map via RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.5, 180);
    camera.position.copy(OVERVIEW_POS);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(OVERVIEW_TARGET);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.minPolarAngle = 0.25;
    controls.minDistance = 7;
    controls.maxDistance = 58;
    controls.update();

    // Warm/cool architectural 3-point lighting
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1e0, 1.5);
    keyLight.position.set(16, 28, 18);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -26;
      keyLight.shadow.camera.right = 26;
      keyLight.shadow.camera.top = 24;
      keyLight.shadow.camera.bottom = -24;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7c3aed, 0.75);
    rimLight.position.set(-22, 16, -18);
    scene.add(rimLight);

    const cyanFill = new THREE.PointLight(0x06b6d4, 14, 34, 1.8);
    cyanFill.position.set(-10, 6, 4);
    scene.add(cyanFill);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const mats = createSharedMaterials(isSoftwareGl);

    // Main architectural office floor slab
    const floorTex = createFloorTexture(maxAniso);
    const floorSlab = new THREE.Mesh(
      new THREE.BoxGeometry(44, 0.6, 34),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.42,
        metalness: 0.22,
      })
    );
    floorSlab.position.set(2, -0.3, 3);
    floorSlab.receiveShadow = true;
    scene.add(floorSlab);

    // Outer glass building perimeter curb & glowing architectural edge
    const perimeterCurb = new THREE.Mesh(
      new THREE.BoxGeometry(44.4, 0.14, 34.4),
      new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        emissive: 0x2563eb,
        emissiveIntensity: 0.65,
        roughness: 0.25,
      })
    );
    perimeterCurb.position.set(2, -0.58, 3);
    scene.add(perimeterCurb);

    // Back panoramic glass curtain wall facing night city skyline
    const backGlass = new THREE.Mesh(new THREE.BoxGeometry(44, 3.8, 0.1), mats.glassWall);
    backGlass.position.set(2, 1.9, -14);
    backGlass.renderOrder = 5;
    scene.add(backGlass);

    for (let mx = -18; mx <= 22; mx += 5) {
      const mullion = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 3.8, 0.16),
        mats.partitionFrame
      );
      mullion.position.set(mx, 1.9, -14);
      scene.add(mullion);
    }

    // Distant night skyline towers
    scene.add(buildCitySkyline());

    // Pre-generate screen textures
    const screenAnalytics = createMonitorScreenTexture('analytics', '#0EA5E9', maxAniso);
    const screenTimeline = createMonitorScreenTexture('timeline', '#3B82F6', maxAniso);
    const screenAi = createMonitorScreenTexture('ai', '#06B6D4', maxAniso);
    const screenExec = createMonitorScreenTexture('executive', '#A855F7', maxAniso);

    // Clickable hitboxes on dedicated raycaster layer 1
    const clickables: THREE.Object3D[] = [];
    const zoneGlowRings = new Map<CompanyDepartmentId, THREE.MeshStandardMaterial>();

    const deptList = COMPANY_DEPARTMENTS.filter((d) =>
      mode === 'demo'
        ? HOMEPAGE_DEMO_DEPARTMENT_IDS.includes(d.id)
        : mode === 'customer'
          ? d.customerVisible
          : true
    );

    for (const dept of deptList) {
      const { x, z, w, d } = dept.floorCoords;
      const group = new THREE.Group();
      group.position.set(x, 0, z);

      // Department floor zone carpet/mat (Y = 0.025 prevents Z-fighting)
      const zoneMat = new THREE.MeshStandardMaterial({
        color: 0x111a2e,
        roughness: 0.6,
        metalness: 0.15,
      });
      const zonePad = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.03, d - 0.3), zoneMat);
      zonePad.position.y = 0.015;
      zonePad.receiveShadow = true;
      group.add(zonePad);

      // Subtle glowing accent border strip along front of zone
      const glowMat = new THREE.MeshStandardMaterial({
        color: dept.accentHex,
        emissive: dept.accentHex,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      });
      zoneGlowRings.set(dept.id, glowMat);

      const borderFront = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.035, 0.08), glowMat);
      borderFront.position.set(0, 0.035, (d - 0.3) / 2);
      group.add(borderFront);

      // Department architectural signage pylon
      const signTex = createSignTexture(
        dept.id === 'reception' && mode === 'customer' && customerName
          ? `${customerName}'s Office`
          : dept.shortName,
        dept.id === 'owner_cabin'
          ? 'Lucky Sir · Founder & Owner'
          : dept.id === 'reception'
            ? 'SocialPilot AI Virtual HQ'
            : dept.name,
        dept.accentHex,
        maxAniso
      );

      if (dept.id === 'owner_cabin') {
        const ownerCabin = buildOwnerExecutiveCabin(mats, screenExec, signTex);
        group.add(ownerCabin);
      } else if (dept.id === 'reception') {
        const reception = buildReceptionDesk(mats, signTex);
        group.add(reception);
        group.add(buildPlant(mats, -2.8, 0, 0.2));
        group.add(buildPlant(mats, 2.8, 0, 0.2));
      } else if (dept.id === 'meeting_room') {
        const meeting = buildMeetingRoom(mats);
        group.add(meeting);
        // Glass walls around meeting room
        const mGlass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, 2.5, 0.08), mats.glassWall);
        mGlass.position.set(0, 1.25, -d / 2 + 0.2);
        group.add(mGlass);
      } else {
        // Department Workstation Cluster (2–3 realistic desks depending on room width)
        const deskCount = w >= 8 ? 3 : 2;
        const screenTex =
          dept.id === 'human_video_editing' || dept.id === 'quality_review'
            ? screenTimeline
            : dept.id === 'instagram_analytics' || dept.id === 'payment_subscription'
              ? screenAnalytics
              : screenAi;
        const dual =
          dept.id === 'human_video_editing' ||
          dept.id === 'ai_content_studio' ||
          dept.id === 'instagram_analytics';

        const spacing = (w - 1.6) / deskCount;
        const startX = -((deskCount - 1) * spacing) / 2;
        for (let i = 0; i < deskCount; i++) {
          const ws = buildWorkstation(mats, screenTex, dept.accentHex, dual);
          ws.position.set(startX + i * spacing, 0.03, -0.4);
          group.add(ws);
        }

        // Low frosted divider at rear + floating department sign board
        const signStand = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 0.08), mats.partitionFrame);
        signStand.position.set(0, 1.95, -d / 2 + 0.35);
        group.add(signStand);

        const signFace = new THREE.Mesh(
          new THREE.PlaneGeometry(2.5, 0.58),
          new THREE.MeshStandardMaterial({
            map: signTex,
            emissiveMap: signTex,
            emissive: 0xffffff,
            emissiveIntensity: 0.6,
          })
        );
        signFace.position.set(0, 1.95, -d / 2 + 0.4);
        group.add(signFace);

        // Corner plant for human warmth
        group.add(buildPlant(mats, w / 2 - 0.65, 0.03, -d / 2 + 0.7));
      }

      // Invisible proxy hitbox on Layer 1 for fast raycasting
      const hitBox = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.2, 2.6, d - 0.2),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitBox.position.set(0, 1.3, 0);
      hitBox.layers.set(1);
      hitBox.userData = { department: dept };
      group.add(hitBox);
      clickables.push(hitBox);

      scene.add(group);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Coalesced on-demand rendering loop with software-WebGL fence pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const delta = Math.min(clock.getDelta(), 0.1);

        // Smooth camera flight damping
        const flight = cameraFlightRef.current;
        let stillMoving = false;
        if (flight.active) {
          const lambda = 6.5;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, flight.targetPos.x, lambda, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, flight.targetPos.y, lambda, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, flight.targetPos.z, lambda, delta);

          controls.target.x = THREE.MathUtils.damp(controls.target.x, flight.targetLook.x, lambda, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, flight.targetLook.y, lambda, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, flight.targetLook.z, lambda, delta);

          const distPos = camera.position.distanceTo(flight.targetPos);
          const distLook = controls.target.distanceTo(flight.targetLook);
          if (distPos < 0.08 && distLook < 0.08) {
            flight.active = false;
          } else {
            stillMoving = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (stillMoving || renderDirty) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;

    zoomFnRef.current = (factor: number) => {
      cameraFlightRef.current.active = false;
      _tmpVec.subVectors(camera.position, controls.target);
      const nextLen = THREE.MathUtils.clamp(_tmpVec.length() * factor, 8, 56);
      _tmpVec.setLength(nextLen);
      camera.position.copy(controls.target).add(_tmpVec);
      controls.update();
      requestRender();
    };

    // Cancel scripted camera flight as soon as user starts manual drag/zoom
    controls.addEventListener('start', () => {
      cameraFlightRef.current.active = false;
    });
    controls.addEventListener('change', () => {
      requestRender();
    });

    // Raycasting for hover & click
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverTime = 0;
    let activeHoverId: CompanyDepartmentId | null = null;

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 45) return;
      lastHoverTime = now;

      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickables, false);
      const dept = (hits[0]?.object?.userData?.department as DepartmentMeta | undefined) || null;

      if (dept?.id !== activeHoverId) {
        if (activeHoverId) {
          const prevMat = zoneGlowRings.get(activeHoverId);
          if (prevMat) prevMat.emissiveIntensity = 0.9;
        }
        activeHoverId = dept?.id ?? null;
        if (activeHoverId) {
          const nextMat = zoneGlowRings.get(activeHoverId);
          if (nextMat) nextMat.emissiveIntensity = 2.4;
          renderer.domElement.style.cursor = 'pointer';
        } else {
          renderer.domElement.style.cursor = 'grab';
        }
        setHoveredDept(dept);
        requestRender();
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      const moved = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (moved > 7) return; // Ignore orbit drags

      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickables, false);
      const dept = hits[0]?.object?.userData?.department as DepartmentMeta | undefined;
      if (dept) {
        onSelectRef.current(dept.id);
        flyToDepartment(dept.id);
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 320);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      envRT.dispose();
      floorTex.dispose();
      screenAnalytics.dispose();
      screenTimeline.dispose();
      screenAi.dispose();
      screenExec.dispose();
      renderer.dispose();
    };
  }, [mode, customerName]);

  if (webglFailed) {
    return (
      <div className="flex h-full min-h-[520px] flex-col items-center justify-center rounded-xl border border-white/10 bg-[#0A1120] p-8 text-center">
        <p className="text-lg font-semibold text-white">3D WebGL Context Unavailable</p>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          Your device graphics context is unavailable or paused. Switch to the interactive 2D
          Architectural Floorplan for full department navigation.
        </p>
        <button
          onClick={onSwitchTo2D}
          className="mt-5 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500 transition-colors"
        >
          Open Interactive 2D Floorplan
        </button>
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-[560px] w-full overflow-hidden rounded-xl border border-white/10 bg-[#060A14]">
      {/* Isolated WebGL canvas mount */}
      <div ref={mountRef} className="h-full w-full" />

      {/* Minimal Top-Left Context Label (solid dark backing, NO backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-4 left-4 z-10 max-w-sm rounded-lg border border-white/10 bg-[#0A1122]/95 px-4 py-2.5">
        <div className="text-xs font-medium text-cyan-400">
          {mode === 'demo'
            ? 'Interactive 3D Office Demo · Preview Only'
            : mode === 'company'
              ? 'SocialPilot AI Headquarters · 3D Office'
              : 'Personal 3D Virtual Office'}
        </div>
        <div className="mt-0.5 text-sm font-semibold text-white">
          {hoveredDept
            ? hoveredDept.name
            : selectedDepartmentId
              ? COMPANY_DEPARTMENTS.find((d) => d.id === selectedDepartmentId)?.name
              : mode === 'demo'
                ? 'Click any department to see how your workflow is managed'
                : mode === 'company'
                  ? 'Click any department, workstation, or Lucky Sir’s Cabin'
                  : 'Click any of your 6 dedicated departments'}
        </div>
        <div className="mt-1 flex items-center gap-2 text-xs text-slate-400 tabular-nums">
          {mode === 'demo' ? (
            <span>{visibleDepartments.length} Spaces · Demo Preview (Not Live Operations)</span>
          ) : (
            <>
              <span>{visibleDepartments.length} Spaces</span>
              <span aria-hidden="true">·</span>
              <span>{employees.length} Staff</span>
              <span aria-hidden="true">·</span>
              <span>{aiAgents.length} Configured AI Agents</span>
            </>
          )}
        </div>
      </div>

      {/* Unified Collapsible Bottom Control Dock (Zero Viewport Occlusion, no backdrop-filter) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex flex-col items-center px-3">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="pointer-events-auto mb-1.5 flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/10 bg-[#0B1224]/95 px-3 py-1 text-xs font-medium text-slate-300 hover:text-white transition-colors"
        >
          {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          <span>{dockOpen ? 'Hide Controls' : 'Show Controls'}</span>
        </button>

        {dockOpen && (
          <div className="pointer-events-auto flex w-full max-w-[960px] flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0B1224]/95 px-3 py-2.5 shadow-2xl">
            {/* Department quick-navigation buttons */}
            <div className="flex flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => flyToDepartment('overview')}
                className="shrink-0 whitespace-nowrap rounded-md border border-white/10 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors"
              >
                Overview
              </button>
              {visibleDepartments.map((dept) => {
                const active = selectedDepartmentId === dept.id;
                return (
                  <button
                    key={dept.id}
                    type="button"
                    onClick={() => {
                      onSelectDepartment(dept.id);
                      flyToDepartment(dept.id);
                    }}
                    className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-blue-600 text-white'
                        : dept.id === 'owner_cabin'
                          ? 'border border-purple-500/40 bg-purple-950/60 text-purple-200 hover:bg-purple-900/70'
                          : 'bg-slate-900/90 text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {dept.shortName}
                  </button>
                );
              })}
            </div>

            {/* Camera & View Controls */}
            <div className="flex shrink-0 items-center gap-1.5 border-l border-white/10 pl-2">
              <button
                type="button"
                onClick={() => zoomFnRef.current(0.82)}
                title="Zoom In"
                className="rounded-md bg-slate-900 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => zoomFnRef.current(1.22)}
                title="Zoom Out"
                className="rounded-md bg-slate-900 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => flyToDepartment('overview')}
                title="Recenter Camera"
                className="flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Compass className="h-3.5 w-3.5" />
                <span>Recenter</span>
              </button>
              <button
                type="button"
                onClick={onSwitchTo2D}
                className="flex items-center gap-1 rounded-md bg-cyan-600/20 border border-cyan-500/30 px-2.5 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-600/30 transition-colors whitespace-nowrap shrink-0"
              >
                <Grid2x2 className="h-3.5 w-3.5" />
                <span>2D View</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
