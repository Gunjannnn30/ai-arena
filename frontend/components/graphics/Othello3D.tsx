"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { Camera, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/primitives";

const SIZE = 8;
const CELL = 0.88;
const BOARD_SPAN = SIZE * CELL;

type PresetKey = "front" | "iso" | "closeup";
const PRESETS: Record<PresetKey, { pos: [number, number, number]; target: [number, number, number] }> = {
  front: { pos: [0, 8.8, 4.6], target: [0, 0, 0] },
  iso: { pos: [5.8, 7.6, 7.2], target: [0, 0, 0] },
  closeup: { pos: [3.2, 4.4, 4.5], target: [0, 0, 0] },
};

function OthelloDisc({
  r,
  c,
  player,
  isLast,
  reducedMotion,
}: {
  r: number;
  c: number;
  player: number;
  isLast: boolean;
  reducedMotion: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  const targetRotX = player === 1 ? 0 : Math.PI;
  const x = (c - (SIZE - 1) / 2) * CELL;
  const z = (r - (SIZE - 1) / 2) * CELL;

  useFrame((_, delta) => {
    if (!ref.current) return;
    if (reducedMotion) {
      ref.current.rotation.x = targetRotX;
      ref.current.position.y = 0.16;
      return;
    }
    const diff = targetRotX - ref.current.rotation.x;
    if (Math.abs(diff) > 0.01) {
      ref.current.rotation.x += diff * Math.min(1, delta * 10);
      ref.current.position.y = 0.16 + Math.sin((Math.PI * Math.abs(diff)) / Math.PI) * 0.25;
    } else {
      ref.current.rotation.x = targetRotX;
      ref.current.position.y = 0.16;
    }
  });

  return (
    <group ref={ref} position={[x, 0.16, z]}>
      {/* Black (top) half */}
      <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.34, 0.35, 0.08, 32]} />
        <meshStandardMaterial
          color="#1d2534"
          roughness={0.3}
          metalness={0.35}
          emissive={isLast && player === 1 ? "#30C5FF" : "#000000"}
          emissiveIntensity={isLast && player === 1 ? 0.28 : 0}
        />
      </mesh>
      {/* Ring mark on Black face */}
      <mesh position={[0, 0.083, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.14, 0.185, 28]} />
        <meshStandardMaterial color="#b4c2d9" roughness={0.35} />
      </mesh>

      {/* Ivory (bottom, revealed when rotated PI) half */}
      <mesh position={[0, -0.04, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.35, 0.34, 0.08, 32]} />
        <meshStandardMaterial
          color="#e7ecf4"
          roughness={0.28}
          metalness={0.12}
          emissive={isLast && player === 2 ? "#30C5FF" : "#000000"}
          emissiveIntensity={isLast && player === 2 ? 0.22 : 0}
        />
      </mesh>
      {/* Diamond mark on Ivory face */}
      <mesh position={[0, -0.083, 0]} rotation={[Math.PI / 2, Math.PI / 4, 0]}>
        <planeGeometry args={[0.2, 0.2]} />
        <meshStandardMaterial color="#243248" roughness={0.4} />
      </mesh>
    </group>
  );
}

function CameraRig({
  preset,
  controlsRef,
  resetTick,
}: {
  preset: PresetKey;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  resetTick: number;
}) {
  const { camera } = useThree();
  const desiredPos = useMemo(() => new THREE.Vector3(...PRESETS[preset].pos), [preset]);
  const desiredTarget = useMemo(() => new THREE.Vector3(...PRESETS[preset].target), [preset]);
  const anim = useRef(true);

  useEffect(() => {
    anim.current = true;
  }, [preset, resetTick]);

  useFrame((_, delta) => {
    if (!anim.current || !controlsRef.current) return;
    const t = Math.min(1, delta * 5.5);
    camera.position.lerp(desiredPos, t);
    controlsRef.current.target.lerp(desiredTarget, t);
    controlsRef.current.update();
    if (camera.position.distanceTo(desiredPos) < 0.04) anim.current = false;
  });

  return null;
}

export default function Othello3D({
  board,
  legalMoves = [],
  lastMove = null,
  interactive = true,
  disabled = false,
  reducedMotion = false,
  onSelectCell,
  onWebGLFallback,
}: {
  board: number[][];
  legalMoves?: number[][];
  lastMove?: { row: number; col: number } | null;
  interactive?: boolean;
  disabled?: boolean;
  reducedMotion?: boolean;
  onSelectCell?: (row: number, col: number) => void;
  onWebGLFallback?: () => void;
}) {
  const [preset, setPreset] = useState<PresetKey>("iso");
  const [resetTick, setResetTick] = useState(0);
  const [contextLost, setContextLost] = useState(false);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const legalSet = useMemo(() => new Set(legalMoves.map(([r, c]) => `${r},${c}`)), [legalMoves]);

  if (contextLost) {
    return (
      <div className="card-elevated flex h-[400px] flex-col items-center justify-center p-6 text-center">
        <p className="text-sm text-text-secondary">WebGL context lost. Switch to accessible 2D Othello.</p>
        {onWebGLFallback ? (
          <Button className="mt-3" onClick={onWebGLFallback}>
            Switch to 2D
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="relative h-[420px] w-full overflow-hidden rounded-2xl border border-border bg-[#0b1220] sm:h-[490px]">
      <Canvas
        shadows="percentage"
        dpr={[1, 1.5]}
        camera={{ position: PRESETS.iso.pos, fov: 36 }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener(
            "webglcontextlost",
            (e) => {
              e.preventDefault();
              setContextLost(true);
            },
            false
          );
        }}
      >
        <color attach="background" args={["#0b1220"]} />
        <hemisphereLight args={["#cce2e0", "#101827", 0.9]} />
        <ambientLight intensity={0.85} />
        <directionalLight position={[7, 13, 8]} intensity={2.2} castShadow shadow-mapSize={[1024, 1024]} />
        <directionalLight position={[-8, 6, -6]} intensity={0.9} color="#30C5FF" />

        {/* Beveled strategy cabinet */}
        <RoundedBox args={[BOARD_SPAN + 0.85, 0.36, BOARD_SPAN + 0.85]} radius={0.1} position={[0, -0.14, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#182436" roughness={0.4} metalness={0.4} />
        </RoundedBox>

        {/* Deep emerald-teal felt playfield */}
        <RoundedBox args={[BOARD_SPAN + 0.14, 0.1, BOARD_SPAN + 0.14]} radius={0.04} position={[0, 0.04, 0]} receiveShadow>
          <meshStandardMaterial color="#114842" roughness={0.78} metalness={0.05} />
        </RoundedBox>

        {/* Subtle engraved grid tiles + click targets */}
        {Array.from({ length: SIZE }).map((_, r) =>
          Array.from({ length: SIZE }).map((__, c) => {
            const x = (c - (SIZE - 1) / 2) * CELL;
            const z = (r - (SIZE - 1) / 2) * CELL;
            const isLegal = interactive && !disabled && legalSet.has(`${r},${c}`);
            const isLast = lastMove?.row === r && lastMove?.col === c;
            return (
              <group key={`sq-${r}-${c}`} position={[x, 0.095, z]}>
                <mesh
                  rotation={[-Math.PI / 2, 0, 0]}
                  receiveShadow
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isLegal) onSelectCell?.(r, c);
                  }}
                >
                  <planeGeometry args={[CELL * 0.94, CELL * 0.94]} />
                  <meshStandardMaterial
                    color={isLast ? "#1e6e68" : (r + c) % 2 === 0 ? "#14534c" : "#10443e"}
                    roughness={0.72}
                  />
                </mesh>
                {isLegal ? (
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
                    <ringGeometry args={[0.14, 0.21, 24]} />
                    <meshBasicMaterial color="#30C5FF" transparent opacity={0.85} />
                  </mesh>
                ) : null}
              </group>
            );
          })
        )}

        {/* Placed discs */}
        {board.map((rowArr, r) =>
          rowArr.map((cell, c) =>
            cell === 1 || cell === 2 ? (
              <OthelloDisc
                key={`d-${r}-${c}`}
                r={r}
                c={c}
                player={cell}
                isLast={lastMove?.row === r && lastMove?.col === c}
                reducedMotion={reducedMotion}
              />
            ) : null
          )
        )}

        <ContactShadows position={[0, -0.34, 0]} opacity={0.55} scale={14} blur={2.2} far={6} color="#02050c" />
        <OrbitControls ref={controlsRef} enablePan={false} minDistance={5} maxDistance={16} maxPolarAngle={Math.PI * 0.44} />
        <CameraRig preset={preset} controlsRef={controlsRef} resetTick={resetTick} />
      </Canvas>

      {/* Camera Presets Bar */}
      <div className="pointer-events-auto absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-xl border border-border/80 bg-bg/80 p-1 backdrop-blur">
          <Camera className="mx-1.5 h-3.5 w-3.5 text-text-muted" />
          {(["front", "iso", "closeup"] as PresetKey[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPreset(p)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium capitalize cursor-pointer ${
                preset === p ? "bg-accent text-white" : "text-text-secondary hover:bg-surface-elevated"
              }`}
            >
              {p === "iso" ? "Isometric" : p === "closeup" ? "Close-up" : "Top"}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setPreset("iso");
              setResetTick((t) => t + 1);
            }}
            aria-label="Reset camera"
            className="rounded-lg p-1 text-text-secondary hover:bg-surface-elevated cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="hidden rounded-lg border border-border/70 bg-bg/75 px-2.5 py-1 text-[11px] text-text-muted backdrop-blur sm:block">
          Drag to orbit · Cyan rings mark legal moves
        </div>
      </div>
    </div>
  );
}
