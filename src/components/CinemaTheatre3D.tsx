import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { getRowLabel, getSeatPrice, getSeatTier } from '../types';
import type { Movie, Showtime } from '../types';

export type CameraPreset = 'overview' | 'enter' | 'front' | 'back' | 'left' | 'right' | 'pov';

interface CinemaTheatre3DProps {
  movie: Movie;
  showtime: Showtime;
  rowsCount: number;
  seatsPerRow: number;
  aisleAfterSeat: number;
  bookedSeats: Set<string>;
  lockedByOthers: Set<string>;
  selectedSeats: string[];
  activePreset: CameraPreset;
  presetTrigger: number;
  onToggleSeat: (seatCode: string) => void;
  onHoverSeat: (info: { code: string; tier: string; price: number; status: string } | null) => void;
}

const SEAT_SPACING_X = 1.02;
const AISLE_WIDTH = 1.45;
const ROW_DEPTH = 1.38;
const STEP_HEIGHT = 0.36;
const FIRST_ROW_Z = -1.6;
const SCREEN_Z = -7.8;

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
})();

function getSeatX(seatIdx: number, seatsPerRow: number, aisleAfterSeat: number): number {
  const half = (seatsPerRow - 1) / 2;
  const base = (seatIdx - half) * SEAT_SPACING_X;
  const aisleShift = seatIdx >= aisleAfterSeat ? AISLE_WIDTH / 2 : -AISLE_WIDTH / 2;
  return base + aisleShift;
}

function getRowY(rowIndex: number): number {
  return rowIndex * STEP_HEIGHT;
}

function getRowZ(rowIndex: number): number {
  return FIRST_ROW_Z + rowIndex * ROW_DEPTH;
}

function createLabelTexture(text: string, bg: string, fg: string, width = 128, height = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, width - 8, height - 8);
  ctx.fillStyle = fg;
  ctx.font = `700 ${Math.round(height * 0.52)}px "Outfit", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, height / 2 + 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSeatNumberTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 96, 64);
  ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
  ctx.font = '700 34px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 48, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCarpetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0d0b1a';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = (i * 73) % 256;
    const y = (i * 151) % 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(91, 33, 182, 0.08)' : 'rgba(59, 130, 246, 0.05)';
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function CinemaScreenMesh({ movieTitle, format, posterUrl }: { movieTitle: string; format: string; posterUrl: string }) {
  const materialRef = useRef<THREE.MeshStandardMaterial>(null);
  const topTrimRef = useRef<THREE.MeshStandardMaterial>(null);
  const bottomTrimRef = useRef<THREE.MeshStandardMaterial>(null);

  const screenTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 480;
    const ctx = canvas.getContext('2d')!;

    const drawBase = (img?: HTMLImageElement) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, '#0f0728');
      grad.addColorStop(0.5, '#1e1b4b');
      grad.addColorStop(1, '#082f49');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (img) {
        const scale = Math.max(canvas.width / img.width, canvas.height / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.globalAlpha = 0.78;
        ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
        ctx.globalAlpha = 1;
      }

      // Vignette overlay for screen legibility
      const vignette = ctx.createRadialGradient(512, 240, 90, 512, 240, 560);
      vignette.addColorStop(0, 'rgba(5, 5, 18, 0.15)');
      vignette.addColorStop(1, 'rgba(5, 5, 18, 0.72)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = 'rgba(96, 165, 250, 0.92)';
      ctx.font = '600 22px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`NOW SHOWING  ·  ${format.toUpperCase()}`, 512, 185);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 66px "Outfit", sans-serif';
      ctx.fillText(movieTitle.toUpperCase(), 512, 258);

      ctx.fillStyle = 'rgba(203, 213, 225, 0.85)';
      ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('CINEVERSE 3D AUDITORIUM', 512, 314);
    };

    drawBase();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;

    if (posterUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        drawBase(img);
        tex.needsUpdate = true;
      };
      img.src = posterUrl;
    }

    return tex;
  }, [movieTitle, format, posterUrl]);

  useEffect(() => {
    return () => {
      screenTexture.dispose();
    };
  }, [screenTexture]);

  useFrame(({ clock }) => {
    if (isSoftwareGl) return;
    const t = clock.getElapsedTime();
    if (materialRef.current) {
      materialRef.current.emissiveIntensity = 0.8 + Math.sin(t * 1.15) * 0.08 + Math.sin(t * 2.7) * 0.025;
    }
    if (topTrimRef.current) {
      topTrimRef.current.emissiveIntensity = 1.65 + Math.sin(t * 1.6) * 0.35;
    }
    if (bottomTrimRef.current) {
      bottomTrimRef.current.emissiveIntensity = 1.45 + Math.sin(t * 1.6 + Math.PI) * 0.35;
    }
  });

  // Slightly curved cinema screen geometry
  const screenGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(11.8, 5.2, 32, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const curveZ = (x * x) * 0.018;
      pos.setZ(i, curveZ);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => screenGeo.dispose();
  }, [screenGeo]);

  return (
    <group position={[0, 4.1, SCREEN_Z]}>
      {/* Dark matte bezel frame */}
      <mesh position={[0, 0, -0.14]} scale={[1.03, 1.06, 1]}>
        <boxGeometry args={[12.1, 5.4, 0.25]} />
        <meshStandardMaterial color="#07070c" roughness={0.65} metalness={0.35} />
      </mesh>
      {/* Curved luminous projection surface */}
      <mesh geometry={screenGeo}>
        <meshStandardMaterial
          ref={materialRef}
          map={screenTexture}
          emissiveMap={screenTexture}
          emissive="#ffffff"
          emissiveIntensity={0.82}
          roughness={0.28}
          metalness={0.05}
        />
      </mesh>
      {/* Subtle electric blue top/bottom edge trim */}
      <mesh position={[0, 2.75, 0.08]}>
        <boxGeometry args={[11.6, 0.05, 0.06]} />
        <meshStandardMaterial ref={topTrimRef} color="#38bdf8" emissive="#3b82f6" emissiveIntensity={1.65} />
      </mesh>
      <mesh position={[0, -2.75, 0.08]}>
        <boxGeometry args={[11.6, 0.05, 0.06]} />
        <meshStandardMaterial ref={bottomTrimRef} color="#a855f7" emissive="#7c3aed" emissiveIntensity={1.45} />
      </mesh>
    </group>
  );
}

interface CinemaChairProps {
  seatCode: string;
  position: [number, number, number];
  status: 'available' | 'selected' | 'locked' | 'booked';
  tier: 'standard' | 'premium' | 'vip';
  price: number;
  labelTex: THREE.CanvasTexture;
  onToggle: (code: string) => void;
  onHover: (info: { code: string; tier: string; price: number; status: string } | null) => void;
}

const CinemaChair = React.memo(function CinemaChair({
  seatCode,
  position,
  status,
  tier,
  price,
  labelTex,
  onToggle,
  onHover,
}: CinemaChairProps) {
  const groupRef = useRef<THREE.Group>(null);
  const cushionMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const backMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const headrestMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const haloMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const [hovered, setHovered] = useState(false);

  const isInteractive = status === 'available' || status === 'selected';
  const isVip = tier === 'vip';
  const seatWidth = isVip ? 0.72 : 0.64;

  const colors = useMemo(() => {
    if (status === 'booked') {
      return { base: '#b91c1c', emissive: '#7f1d1d', intensity: 0.42 };
    }
    if (status === 'locked') {
      return { base: '#d97706', emissive: '#92400e', intensity: 0.4 };
    }
    if (status === 'selected') {
      return { base: '#2563eb', emissive: '#38bdf8', intensity: 1.05 };
    }
    return hovered
      ? { base: '#34d399', emissive: '#10b981', intensity: 0.72 }
      : { base: '#059669', emissive: '#047857', intensity: 0.28 };
  }, [status, hovered]);

  useFrame(({ clock }, delta) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    const bob = status === 'selected' && !isSoftwareGl ? Math.sin(t * 2.8 + position[0] * 0.5) * 0.018 : 0;
    const targetY =
      position[1] + (status === 'selected' ? 0.1 : hovered && isInteractive ? 0.05 : 0) + bob;
    groupRef.current.position.y = THREE.MathUtils.damp(
      groupRef.current.position.y,
      targetY,
      10,
      Math.min(delta, 0.05),
    );

    if (status === 'selected' && !isSoftwareGl) {
      const pulse = 1.05 + Math.sin(t * 3.4 + position[0] * 0.6) * 0.28;
      if (cushionMatRef.current) cushionMatRef.current.emissiveIntensity = pulse;
      if (backMatRef.current) backMatRef.current.emissiveIntensity = pulse;
      if (headrestMatRef.current) headrestMatRef.current.emissiveIntensity = pulse * 1.15;
      if (haloMatRef.current) haloMatRef.current.emissiveIntensity = 2.0 + Math.sin(t * 3.8) * 0.8;
    } else {
      if (cushionMatRef.current) cushionMatRef.current.emissiveIntensity = colors.intensity;
      if (backMatRef.current) backMatRef.current.emissiveIntensity = colors.intensity;
      if (headrestMatRef.current) headrestMatRef.current.emissiveIntensity = colors.intensity * 1.1;
    }
  });

  return (
    <group
      ref={groupRef}
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        if (isInteractive) onToggle(seatCode);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = isInteractive ? 'pointer' : 'not-allowed';
        onHover({ code: seatCode, tier, price, status });
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        setHovered(false);
        document.body.style.cursor = 'auto';
        onHover(null);
      }}
    >
      {/* Heavy pedestal base flush on riser */}
      <mesh position={[0, 0.04, 0]} castShadow={!isSoftwareGl} receiveShadow>
        <cylinderGeometry args={[0.21, 0.26, 0.08, 12]} />
        <meshStandardMaterial color="#181822" roughness={0.4} metalness={0.78} />
      </mesh>
      <mesh position={[0, 0.19, 0]}>
        <cylinderGeometry args={[0.075, 0.1, 0.24, 10]} />
        <meshStandardMaterial color="#1f2030" roughness={0.38} metalness={0.82} />
      </mesh>

      {/* Seat cushion */}
      <mesh position={[0, 0.34, -0.02]} castShadow={!isSoftwareGl} receiveShadow>
        <boxGeometry args={[seatWidth, 0.14, 0.62]} />
        <meshStandardMaterial
          ref={cushionMatRef}
          color={colors.base}
          emissive={colors.emissive}
          emissiveIntensity={colors.intensity}
          roughness={0.62}
          metalness={0.08}
        />
      </mesh>

      {/* Backrest angled slightly backward (facing screen at -Z) */}
      <mesh position={[0, 0.72, 0.26]} rotation={[0.16, 0, 0]} castShadow={!isSoftwareGl} receiveShadow>
        <boxGeometry args={[seatWidth, 0.72, 0.14]} />
        <meshStandardMaterial
          ref={backMatRef}
          color={colors.base}
          emissive={colors.emissive}
          emissiveIntensity={colors.intensity}
          roughness={0.6}
          metalness={0.08}
        />
      </mesh>

      {/* Raised headrest bolster */}
      <mesh position={[0, 1.07, 0.3]} rotation={[0.12, 0, 0]}>
        <boxGeometry args={[seatWidth * 0.82, 0.16, 0.15]} />
        <meshStandardMaterial
          ref={headrestMatRef}
          color={colors.base}
          emissive={colors.emissive}
          emissiveIntensity={colors.intensity * 1.1}
          roughness={0.5}
          metalness={0.12}
        />
      </mesh>

      {/* Side armrests */}
      <mesh position={[-(seatWidth / 2 + 0.055), 0.5, 0.02]} castShadow={!isSoftwareGl}>
        <boxGeometry args={[0.09, 0.07, 0.56]} />
        <meshStandardMaterial color="#14141f" roughness={0.32} metalness={0.65} />
      </mesh>
      <mesh position={[seatWidth / 2 + 0.055, 0.5, 0.02]} castShadow={!isSoftwareGl}>
        <boxGeometry args={[0.09, 0.07, 0.56]} />
        <meshStandardMaterial color="#14141f" roughness={0.32} metalness={0.65} />
      </mesh>
      {/* Armrest supports */}
      <mesh position={[-(seatWidth / 2 + 0.055), 0.36, 0.18]}>
        <boxGeometry args={[0.07, 0.28, 0.09]} />
        <meshStandardMaterial color="#1e1f2d" roughness={0.35} metalness={0.75} />
      </mesh>
      <mesh position={[seatWidth / 2 + 0.055, 0.36, 0.18]}>
        <boxGeometry args={[0.07, 0.28, 0.09]} />
        <meshStandardMaterial color="#1e1f2d" roughness={0.35} metalness={0.75} />
      </mesh>

      {/* Selection halo strip along headrest top */}
      {status === 'selected' && (
        <mesh position={[0, 1.17, 0.3]}>
          <boxGeometry args={[seatWidth * 0.72, 0.035, 0.06]} />
          <meshStandardMaterial
            ref={haloMatRef}
            color="#7dd3fc"
            emissive="#38bdf8"
            emissiveIntensity={2.2}
          />
        </mesh>
      )}

      {/* Seat number printed on front & back of headrest */}
      <mesh position={[0, 0.88, 0.185]} rotation={[-0.16, Math.PI, 0]}>
        <planeGeometry args={[0.36, 0.24]} />
        <meshBasicMaterial map={labelTex} transparent depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.88, 0.338]} rotation={[0.16, 0, 0]}>
        <planeGeometry args={[0.36, 0.24]} />
        <meshBasicMaterial map={labelTex} transparent depthWrite={false} />
      </mesh>
    </group>
  );
});

function CameraRig({
  activePreset,
  presetTrigger,
  rowsCount,
  seatsPerRow,
  aisleAfterSeat,
  selectedSeats,
}: {
  activePreset: CameraPreset;
  presetTrigger: number;
  rowsCount: number;
  seatsPerRow: number;
  aisleAfterSeat: number;
  selectedSeats: string[];
}) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const animatingRef = useRef(false);
  const targetPosRef = useRef(new THREE.Vector3(0, 7.2, 13.4));
  const targetLookRef = useRef(new THREE.Vector3(0, 2.2, -2.5));

  const lastRowZ = getRowZ(rowsCount - 1);
  const lastRowY = getRowY(rowsCount - 1);

  useEffect(() => {
    const pos = targetPosRef.current;
    const look = targetLookRef.current;

    if (activePreset === 'enter') {
      // Inside the center aisle looking across the seating tiers toward the giant screen
      pos.set(0, lastRowY * 0.55 + 2.0, lastRowZ - 0.6);
      look.set(0, 3.6, SCREEN_Z + 0.4);
    } else if (activePreset === 'front') {
      pos.set(0, 3.6, -5.8);
      look.set(0, 1.8, lastRowZ * 0.45);
    } else if (activePreset === 'back') {
      pos.set(0, lastRowY + 2.8, lastRowZ + 3.2);
      look.set(0, 3.4, SCREEN_Z + 0.5);
    } else if (activePreset === 'left') {
      pos.set(-10.8, lastRowY * 0.9 + 3.6, lastRowZ * 0.35);
      look.set(0, 2.1, lastRowZ * 0.28);
    } else if (activePreset === 'right') {
      pos.set(10.8, lastRowY * 0.9 + 3.6, lastRowZ * 0.35);
      look.set(0, 2.1, lastRowZ * 0.28);
    } else if (activePreset === 'pov' && selectedSeats.length > 0) {
      const code = selectedSeats[0];
      const rowIdx = Math.max(0, Math.min(rowsCount - 1, code.charCodeAt(0) - 65));
      const seatNum = Math.max(1, Math.min(seatsPerRow, Number.parseInt(code.slice(1), 10) || 1));
      const x = getSeatX(seatNum - 1, seatsPerRow, aisleAfterSeat);
      const y = getRowY(rowIdx) + 1.32;
      const z = getRowZ(rowIdx) - 0.1;
      pos.set(x, y, z);
      look.set(0, 3.9, SCREEN_Z);
    } else {
      // Overview angled 3/4 view showing screen, all seats, walls, and aisle lights
      pos.set(7.6, lastRowY + 5.6, lastRowZ + 4.8);
      look.set(0, 2.0, -1.0);
    }
    animatingRef.current = true;
  }, [activePreset, presetTrigger, rowsCount, seatsPerRow, aisleAfterSeat, lastRowZ, lastRowY, selectedSeats]);

  useFrame((_, delta) => {
    if (!animatingRef.current || !controlsRef.current) return;
    const d = Math.min(delta, 0.05);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, targetPosRef.current.x, 5.5, d);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, targetPosRef.current.y, 5.5, d);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, targetPosRef.current.z, 5.5, d);

    controlsRef.current.target.x = THREE.MathUtils.damp(
      controlsRef.current.target.x,
      targetLookRef.current.x,
      5.5,
      d,
    );
    controlsRef.current.target.y = THREE.MathUtils.damp(
      controlsRef.current.target.y,
      targetLookRef.current.y,
      5.5,
      d,
    );
    controlsRef.current.target.z = THREE.MathUtils.damp(
      controlsRef.current.target.z,
      targetLookRef.current.z,
      5.5,
      d,
    );
    controlsRef.current.update();

    if (
      camera.position.distanceTo(targetPosRef.current) < 0.04 &&
      controlsRef.current.target.distanceTo(targetLookRef.current) < 0.04
    ) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={!isSoftwareGl}
      dampingFactor={0.07}
      minDistance={3.2}
      maxDistance={26}
      maxPolarAngle={Math.PI * 0.49}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
}

function MovingSpotlights({ ceilingY, hallWidth }: { ceilingY: number; hallWidth: number }) {
  const leftBeamRef = useRef<THREE.Group>(null);
  const rightBeamRef = useRef<THREE.Group>(null);
  const leftLightRef = useRef<THREE.SpotLight>(null);
  const rightLightRef = useRef<THREE.SpotLight>(null);
  const leftTarget = useMemo(() => new THREE.Object3D(), []);
  const rightTarget = useMemo(() => new THREE.Object3D(), []);
  const { scene } = useThree();

  useEffect(() => {
    leftTarget.position.set(-2.5, 1.4, -1.2);
    rightTarget.position.set(2.5, 1.4, -1.2);
    scene.add(leftTarget, rightTarget);
    return () => {
      scene.remove(leftTarget, rightTarget);
    };
  }, [scene, leftTarget, rightTarget]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const swayL = isSoftwareGl ? 0 : Math.sin(t * 0.55) * 0.22;
    const swayR = isSoftwareGl ? 0 : Math.cos(t * 0.48) * 0.22;
    const pitch = isSoftwareGl ? 0 : Math.sin(t * 0.37) * 0.1;

    if (leftBeamRef.current) {
      leftBeamRef.current.rotation.z = -0.34 + swayL;
      leftBeamRef.current.rotation.x = 0.18 + pitch;
    }
    if (rightBeamRef.current) {
      rightBeamRef.current.rotation.z = 0.34 + swayR;
      rightBeamRef.current.rotation.x = 0.18 - pitch;
    }
    leftTarget.position.set(-2.6 + (isSoftwareGl ? 0 : Math.sin(t * 0.55) * 3.0), 1.4, -1.5 + (isSoftwareGl ? 0 : Math.cos(t * 0.37) * 1.8));
    rightTarget.position.set(2.6 + (isSoftwareGl ? 0 : Math.cos(t * 0.48) * 3.0), 1.4, -1.5 + (isSoftwareGl ? 0 : Math.sin(t * 0.37) * 1.8));
    leftTarget.updateMatrixWorld();
    rightTarget.updateMatrixWorld();
  });

  const fixtureX = Math.min(hallWidth * 0.36, 5.4);
  const fixtureY = ceilingY - 0.5;
  const beamHeight = Math.max(8, ceilingY + 1.5);

  return (
    <group>
      {/* Left moving violet spotlight */}
      <group position={[-fixtureX, fixtureY, 1.4]} ref={leftBeamRef}>
        <spotLight
          ref={leftLightRef}
          color="#a855f7"
          intensity={isSoftwareGl ? 22 : 34}
          distance={24}
          angle={0.44}
          penumbra={0.85}
          decay={1.8}
          target={leftTarget}
        />
        <mesh position={[0, -beamHeight / 2, 0]}>
          <coneGeometry args={[2.8, beamHeight, 18, 1, true]} />
          <meshBasicMaterial
            color="#a855f7"
            transparent
            opacity={0.05}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Right moving electric blue spotlight */}
      <group position={[fixtureX, fixtureY, 1.4]} ref={rightBeamRef}>
        <spotLight
          ref={rightLightRef}
          color="#38bdf8"
          intensity={isSoftwareGl ? 22 : 34}
          distance={24}
          angle={0.44}
          penumbra={0.85}
          decay={1.8}
          target={rightTarget}
        />
        <mesh position={[0, -beamHeight / 2, 0]}>
          <coneGeometry args={[2.8, beamHeight, 18, 1, true]} />
          <meshBasicMaterial
            color="#38bdf8"
            transparent
            opacity={0.05}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}

function AuditoriumScene({
  movie,
  showtime,
  rowsCount,
  seatsPerRow,
  aisleAfterSeat,
  bookedSeats,
  lockedByOthers,
  selectedSeats,
  activePreset,
  presetTrigger,
  onToggleSeat,
  onHoverSeat,
}: CinemaTheatre3DProps) {
  const selectedSet = useMemo(() => new Set(selectedSeats), [selectedSeats]);
  const carpetTex = useMemo(() => createCarpetTexture(), []);

  const hallWidth = seatsPerRow * SEAT_SPACING_X + AISLE_WIDTH + 4.4;
  const backWallZ = getRowZ(rowsCount - 1) + 4.0;
  const hallDepth = backWallZ - SCREEN_Z + 1.4;
  const hallCenterZ = (SCREEN_Z + backWallZ) / 2;
  const ceilingY = getRowY(rowsCount - 1) + 6.4;

  const rowLabelTextures = useMemo(() => {
    return Array.from({ length: rowsCount }).map((_, idx) =>
      createLabelTexture(getRowLabel(idx), '#111022', '#c4b5fd', 96, 96),
    );
  }, [rowsCount]);

  const seatNumberTextures = useMemo(() => {
    const map = new Map<string, THREE.CanvasTexture>();
    for (let r = 0; r < rowsCount; r++) {
      const rl = getRowLabel(r);
      for (let s = 1; s <= seatsPerRow; s++) {
        const code = `${rl}${s}`;
        map.set(code, createSeatNumberTexture(code));
      }
    }
    return map;
  }, [rowsCount, seatsPerRow]);

  useEffect(() => {
    return () => {
      carpetTex.dispose();
      rowLabelTextures.forEach((t) => t.dispose());
      seatNumberTextures.forEach((t) => t.dispose());
    };
  }, [carpetTex, rowLabelTextures, seatNumberTextures]);

  return (
    <>
      <color attach="background" args={['#05050b']} />
      <fog attach="fog" args={['#05050b', 22, 46]} />

      {/* Warm/cool cinema lighting rig */}
      <hemisphereLight args={['#a5b4fc', '#1e1b4b', 0.72]} />
      <ambientLight intensity={0.28} />
      <directionalLight
        position={[6, ceilingY - 1, 8]}
        intensity={1.15}
        color="#e0e7ff"
        castShadow={!isSoftwareGl}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
      />
      {/* Screen ambient spill light */}
      <pointLight position={[0, 4.2, SCREEN_Z + 2.4]} intensity={28} distance={22} decay={2} color="#60a5fa" />
      <pointLight position={[-5.5, 5.2, 2.5]} intensity={14} distance={18} decay={2} color="#8b5cf6" />
      <pointLight position={[5.5, 5.2, 2.5]} intensity={14} distance={18} decay={2} color="#3b82f6" />

      {/* Moving cinematic spotlights & subtle volumetric cones */}
      <MovingSpotlights ceilingY={ceilingY} hallWidth={hallWidth} />

      {/* Camera rig */}
      <CameraRig
        activePreset={activePreset}
        presetTrigger={presetTrigger}
        rowsCount={rowsCount}
        seatsPerRow={seatsPerRow}
        aisleAfterSeat={aisleAfterSeat}
        selectedSeats={selectedSeats}
      />

      {/* Base floor & screen stage apron */}
      <mesh position={[0, -0.08, hallCenterZ]} receiveShadow>
        <boxGeometry args={[hallWidth + 0.6, 0.16, hallDepth + 0.6]} />
        <meshStandardMaterial map={carpetTex} roughness={0.92} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0.35, SCREEN_Z + 1.1]} receiveShadow>
        <boxGeometry args={[hallWidth - 1.2, 0.7, 2.4]} />
        <meshStandardMaterial color="#0b0b16" roughness={0.75} metalness={0.2} />
      </mesh>
      {/* Front stage electric edge strip */}
      <mesh position={[0, 0.71, SCREEN_Z + 2.3]}>
        <boxGeometry args={[hallWidth - 1.8, 0.04, 0.06]} />
        <meshStandardMaterial color="#60a5fa" emissive="#3b82f6" emissiveIntensity={1.5} />
      </mesh>

      {/* Subwoofer towers flanking screen */}
      <mesh position={[-(hallWidth / 2 - 1.3), 1.4, SCREEN_Z + 0.9]}>
        <boxGeometry args={[1.1, 2.1, 0.9]} />
        <meshStandardMaterial color="#0f101a" roughness={0.6} metalness={0.4} />
      </mesh>
      <mesh position={[hallWidth / 2 - 1.3, 1.4, SCREEN_Z + 0.9]}>
        <boxGeometry args={[1.1, 2.1, 0.9]} />
        <meshStandardMaterial color="#0f101a" roughness={0.6} metalness={0.4} />
      </mesh>

      {/* Large curved movie screen */}
      <CinemaScreenMesh movieTitle={movie.title} format={showtime.format} posterUrl={movie.posterUrl} />

      {/* Left, Right, Front, Back Acoustic Walls (semi-open top/low opacity when outside) */}
      <mesh position={[-(hallWidth / 2), ceilingY / 2, hallCenterZ]} receiveShadow>
        <boxGeometry args={[0.35, ceilingY, hallDepth]} />
        <meshStandardMaterial color="#0c0b16" roughness={0.88} metalness={0.12} />
      </mesh>
      <mesh position={[hallWidth / 2, ceilingY / 2, hallCenterZ]} receiveShadow>
        <boxGeometry args={[0.35, ceilingY, hallDepth]} />
        <meshStandardMaterial color="#0c0b16" roughness={0.88} metalness={0.12} />
      </mesh>
      {/* Front screen wall */}
      <mesh position={[0, ceilingY / 2, SCREEN_Z - 0.55]}>
        <boxGeometry args={[hallWidth, ceilingY, 0.35]} />
        <meshStandardMaterial color="#080710" roughness={0.92} metalness={0.08} />
      </mesh>
      {/* Back projection wall */}
      <mesh position={[0, ceilingY / 2, backWallZ]}>
        <boxGeometry args={[hallWidth, ceilingY, 0.35]} />
        <meshStandardMaterial color="#0a0914" roughness={0.88} metalness={0.1} />
      </mesh>
      {/* Projection booth window */}
      <mesh position={[0, ceilingY - 1.7, backWallZ - 0.2]}>
        <boxGeometry args={[3.2, 0.95, 0.08]} />
        <meshStandardMaterial color="#1e1b4b" emissive="#6366f1" emissiveIntensity={0.65} roughness={0.1} metalness={0.9} />
      </mesh>

      {/* Ceiling beams & ambient light strips (spaced so top overview remains clear) */}
      {Array.from({ length: 4 }).map((_, i) => {
        const z = SCREEN_Z + 3.2 + i * ((backWallZ - SCREEN_Z - 5) / 3);
        return (
          <group key={`beam-${i}`} position={[0, ceilingY - 0.12, z]}>
            <mesh>
              <boxGeometry args={[hallWidth - 0.2, 0.24, 0.55]} />
              <meshStandardMaterial color="#0b0a15" roughness={0.8} metalness={0.25} />
            </mesh>
            <mesh position={[0, -0.14, 0]}>
              <boxGeometry args={[hallWidth - 2.4, 0.04, 0.08]} />
              <meshStandardMaterial color="#6d28d9" emissive="#5b21b6" emissiveIntensity={1.1} />
            </mesh>
          </group>
        );
      })}

      {/* Acoustic vertical wall ribs & subtle sconces */}
      {Array.from({ length: 6 }).map((_, i) => {
        const z = SCREEN_Z + 2.6 + i * ((backWallZ - SCREEN_Z - 4.2) / 5);
        return (
          <React.Fragment key={`rib-${i}`}>
            <mesh position={[-(hallWidth / 2 - 0.22), ceilingY / 2, z]}>
              <boxGeometry args={[0.18, ceilingY - 0.4, 0.28]} />
              <meshStandardMaterial color="#17142b" roughness={0.72} metalness={0.2} />
            </mesh>
            <mesh position={[-(hallWidth / 2 - 0.32), ceilingY * 0.55, z]}>
              <boxGeometry args={[0.04, 1.8, 0.06]} />
              <meshStandardMaterial color="#a855f7" emissive="#7c3aed" emissiveIntensity={1.35} />
            </mesh>
            <mesh position={[hallWidth / 2 - 0.22, ceilingY / 2, z]}>
              <boxGeometry args={[0.18, ceilingY - 0.4, 0.28]} />
              <meshStandardMaterial color="#17142b" roughness={0.72} metalness={0.2} />
            </mesh>
            <mesh position={[hallWidth / 2 - 0.32, ceilingY * 0.55, z]}>
              <boxGeometry args={[0.04, 1.8, 0.06]} />
              <meshStandardMaterial color="#60a5fa" emissive="#2563eb" emissiveIntensity={1.35} />
            </mesh>
          </React.Fragment>
        );
      })}

      {/* Tiered Risers, Aisle Lights, Row Labels & 3D Cinema Seats */}
      {Array.from({ length: rowsCount }).map((_, rowIndex) => {
        const rowLabel = getRowLabel(rowIndex);
        const y = getRowY(rowIndex);
        const z = getRowZ(rowIndex);
        const riserDepth = ROW_DEPTH + (rowIndex === rowsCount - 1 ? 2.6 : 0.02);
        const riserZ = z + (rowIndex === rowsCount - 1 ? 1.25 : 0);
        const riserHeight = y + 0.02;
        const leftLabelX = -(hallWidth / 2 - 1.15);
        const rightLabelX = hallWidth / 2 - 1.15;

        return (
          <group key={rowLabel}>
            {/* Tiered step riser */}
            <mesh position={[0, riserHeight / 2 - 0.01, riserZ]} receiveShadow>
              <boxGeometry args={[hallWidth - 0.4, riserHeight, riserDepth]} />
              <meshStandardMaterial
                color={rowIndex >= rowsCount - 2 ? '#15102b' : '#0f0d1e'}
                roughness={0.86}
                metalness={0.08}
              />
            </mesh>

            {/* Glowing step edge aisle guide lights */}
            <mesh position={[-(aisleAfterSeat > 0 ? 0 : 1.5), y + 0.02, z - ROW_DEPTH / 2 + 0.04]}>
              <boxGeometry args={[hallWidth - 2.6, 0.03, 0.05]} />
              <meshStandardMaterial color="#38bdf8" emissive="#2563eb" emissiveIntensity={1.35} />
            </mesh>

            {/* Row label plaques at both ends */}
            <mesh position={[leftLabelX, y + 0.56, z]} rotation={[-0.2, 0.35, 0]}>
              <planeGeometry args={[0.62, 0.62]} />
              <meshBasicMaterial map={rowLabelTextures[rowIndex]} />
            </mesh>
            <mesh position={[rightLabelX, y + 0.56, z]} rotation={[-0.2, -0.35, 0]}>
              <planeGeometry args={[0.62, 0.62]} />
              <meshBasicMaterial map={rowLabelTextures[rowIndex]} />
            </mesh>

            {/* Individual clickable 3D chairs */}
            {Array.from({ length: seatsPerRow }).map((__, seatIdx) => {
              const seatNum = seatIdx + 1;
              const seatCode = `${rowLabel}${seatNum}`;
              const x = getSeatX(seatIdx, seatsPerRow, aisleAfterSeat);
              const tier = getSeatTier(rowIndex, rowsCount);
              const price = getSeatPrice(rowIndex, rowsCount, showtime);

              let status: 'available' | 'selected' | 'locked' | 'booked' = 'available';
              if (bookedSeats.has(seatCode)) {
                status = 'booked';
              } else if (lockedByOthers.has(seatCode)) {
                status = 'locked';
              } else if (selectedSet.has(seatCode)) {
                status = 'selected';
              }

              const labelTex = seatNumberTextures.get(seatCode);
              if (!labelTex) return null;

              return (
                <CinemaChair
                  key={seatCode}
                  seatCode={seatCode}
                  position={[x, y, z]}
                  status={status}
                  tier={tier}
                  price={price}
                  labelTex={labelTex}
                  onToggle={onToggleSeat}
                  onHover={onHoverSeat}
                />
              );
            })}
          </group>
        );
      })}
    </>
  );
}

class SceneErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[#06060e] p-6 text-center">
          <p className="font-display text-lg font-semibold text-white">
            3D View Unavailable on This Device
          </p>
          <p className="mt-2 max-w-md text-sm text-slate-400">
            Switch to the 2D Map button above to continue selecting your seats in real time.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

export function CinemaTheatre3D(props: CinemaTheatre3DProps) {
  const [contextLost, setContextLost] = useState(false);

  if (contextLost) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#06060e] p-6 text-center">
        <p className="font-display text-lg font-semibold text-white">
          Graphics context paused
        </p>
        <p className="mt-2 text-sm text-slate-400">
          Use the 2D Map toggle or refresh to restore the interactive 3D auditorium.
        </p>
      </div>
    );
  }

  return (
    <SceneErrorBoundary>
      <div className="h-full w-full">
        <Canvas
          shadows={!isSoftwareGl}
          dpr={isSoftwareGl ? 1 : [1, 2]}
          camera={{ position: [7.6, 7.6, 11.4], fov: 48, near: 0.2, far: 100 }}
          gl={{
            antialias: !isSoftwareGl,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
          }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', (e) => {
              e.preventDefault();
              setContextLost(true);
            });
            gl.domElement.addEventListener('webglcontextrestored', () => {
              setContextLost(false);
            });
          }}
        >
          <AuditoriumScene {...props} />
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
}
