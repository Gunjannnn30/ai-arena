"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { Camera, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/primitives";

const ROWS = 6;
const COLS = 7;
const CELL = 1.06;
const BOARD_W = COLS * CELL + 0.6;
const BOARD_H = ROWS * CELL + 0.6;
const BOARD_D = 0.56;
const HOLE_R = 0.43;

export type CameraPreset = "front" | "iso" | "closeup";

const PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  front: { pos: [0, 0.25, 13.8], target: [0, -0.05, 0] },
  iso: { pos: [7.4, 3.4, 12.6], target: [0, -0.1, 0] },
  closeup: { pos: [3.2, 1.2, 8.6], target: [0, -0.25, 0] },
};

function colToX(col: number): number {
  return (col - (COLS - 1) / 2) * CELL;
}

function rowToY(row: number): number {
  return ((ROWS - 1) / 2 - row) * CELL;
}

function DiscMesh({
  row,
  col,
  player,
  isWin,
  isLast,
  reducedMotion,
  instant,
}: {
  row: number;
  col: number;
  player: number;
  isWin: boolean;
  isLast: boolean;
  reducedMotion: boolean;
  instant: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const targetY = rowToY(row);
  const startY = reducedMotion || instant ? targetY : targetY + (row + 2.2) * CELL * 0.55;
  const yRef = useRef(startY);
  const velRef = useRef(0);
  const settledRef = useRef(reducedMotion || instant);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!groupRef.current) return;

    if (!settledRef.current) {
      velRef.current -= 34 * dt;
      yRef.current += velRef.current * dt;
      if (yRef.current <= targetY) {
        yRef.current = targetY;
        if (Math.abs(velRef.current) < 3.0) {
          settledRef.current = true;
        } else {
          velRef.current = -velRef.current * 0.24;
        }
      }
      groupRef.current.position.y = yRef.current;
    }

    if (isWin && !reducedMotion) {
      const s = 1 + Math.sin(state.clock.elapsedTime * 5) * 0.06;
      groupRef.current.scale.set(s, s, 1);
    } else {
      groupRef.current.scale.set(1, 1, 1);
    }
  });

  const color = player === 1 ? "#6D5EF9" : "#F5B942";
  const emissive = isWin ? (player === 1 ? "#4b3ad4" : "#b87f12") : isLast ? color : "#000000";
  const emissiveIntensity = isWin ? 0.8 : isLast ? 0.28 : 0.0;

  return (
    <group ref={groupRef} position={[colToX(col), startY, 0]}>
      {/* Main thick disc */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.415, 0.415, 0.34, 36]} />
        <meshStandardMaterial
          color={color}
          roughness={0.28}
          metalness={0.22}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
        />
      </mesh>
      {/* Color-vision-accessible geometric emblem on front & back faces */}
      {player === 1 ? (
        <>
          <mesh position={[0, 0, 0.176]}>
            <torusGeometry args={[0.2, 0.04, 12, 32]} />
            <meshStandardMaterial color="#E0DCFF" roughness={0.35} metalness={0.15} />
          </mesh>
          <mesh position={[0, 0, -0.176]}>
            <torusGeometry args={[0.2, 0.04, 12, 32]} />
            <meshStandardMaterial color="#E0DCFF" roughness={0.35} metalness={0.15} />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[0, 0, 0.176]} rotation={[0, 0, Math.PI / 4]}>
            <boxGeometry args={[0.26, 0.26, 0.035]} />
            <meshStandardMaterial color="#FFF3D0" roughness={0.35} metalness={0.15} />
          </mesh>
          <mesh position={[0, 0, -0.176]} rotation={[0, 0, Math.PI / 4]}>
            <boxGeometry args={[0.26, 0.26, 0.035]} />
            <meshStandardMaterial color="#FFF3D0" roughness={0.35} metalness={0.15} />
          </mesh>
        </>
      )}
    </group>
  );
}

function PerforatedBoard() {
  const geometry = useMemo(() => {
    const hw = BOARD_W / 2;
    const hh = BOARD_H / 2;
    const r = 0.42;

    const shape = new THREE.Shape();
    shape.moveTo(-hw + r, -hh);
    shape.lineTo(hw - r, -hh);
    shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
    shape.lineTo(hw, hh - r);
    shape.quadraticCurveTo(hw, hh, hw - r, hh);
    shape.lineTo(-hw + r, hh);
    shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
    shape.lineTo(-hw, -hh + r);
    shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const hole = new THREE.Path();
        hole.absarc(colToX(col), rowToY(row), HOLE_R, 0, Math.PI * 2, true);
        shape.holes.push(hole);
      }
    }

    const extrude = new THREE.ExtrudeGeometry(shape, {
      depth: BOARD_D,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 4,
      curveSegments: 24,
    });
    extrude.center();
    return extrude;
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  return (
    <group>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#243656"
          roughness={0.32}
          metalness={0.32}
          clearcoat={0.42}
          clearcoatRoughness={0.24}
        />
      </mesh>
      {/* Left & right machined aluminum legs */}
      {[-BOARD_W / 2 - 0.14, BOARD_W / 2 + 0.14].map((x, idx) => (
        <group key={idx} position={[x, -0.35, 0]}>
          <RoundedBox args={[0.26, BOARD_H + 0.72, 0.72]} radius={0.08} smoothness={3} castShadow receiveShadow>
            <meshStandardMaterial color="#18253d" roughness={0.38} metalness={0.62} />
          </RoundedBox>
          <RoundedBox
            args={[0.48, 0.24, 2.3]}
            radius={0.07}
            smoothness={3}
            position={[0, -(BOARD_H + 0.72) / 2 + 0.12, 0]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial color="#273a5a" roughness={0.35} metalness={0.65} />
          </RoundedBox>
        </group>
      ))}
      {/* Subtle accent rail along base */}
      <mesh position={[0, -BOARD_H / 2 - 0.12, 0]}>
        <boxGeometry args={[BOARD_W + 0.02, 0.06, BOARD_D + 0.16]} />
        <meshStandardMaterial color="#30C5FF" emissive="#30C5FF" emissiveIntensity={0.6} roughness={0.25} />
      </mesh>
    </group>
  );
}

function CameraController({
  preset,
  controlsRef,
  resetTick,
}: {
  preset: CameraPreset;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  resetTick: number;
}) {
  const { camera } = useThree();
  const desiredPos = useMemo(() => new THREE.Vector3(...PRESETS[preset].pos), [preset]);
  const desiredTarget = useMemo(() => new THREE.Vector3(...PRESETS[preset].target), [preset]);
  const animatingRef = useRef(true);

  useEffect(() => {
    animatingRef.current = true;
  }, [preset, resetTick]);

  useFrame((_, delta) => {
    if (!animatingRef.current || !controlsRef.current) return;
    const t = Math.min(1, delta * 5.5);
    camera.position.lerp(desiredPos, t);
    controlsRef.current.target.lerp(desiredTarget, t);
    controlsRef.current.update();
    if (camera.position.distanceTo(desiredPos) < 0.04) {
      animatingRef.current = false;
    }
  });

  return null;
}

export interface ConnectFour3DProps {
  board: number[][];
  winningCells?: number[][];
  lastMove?: { row: number; col: number; player: number } | null;
  currentPlayer?: 1 | 2;
  interactive?: boolean;
  disabled?: boolean;
  legalMoves?: number[];
  onSelectColumn?: (col: number) => void;
  reducedMotion?: boolean;
  initialPreset?: CameraPreset;
  compact?: boolean;
  showControls?: boolean;
  instantPieces?: boolean;
  onWebGLFallback?: () => void;
}

export default function ConnectFour3D({
  board,
  winningCells = [],
  lastMove = null,
  currentPlayer = 1,
  interactive = true,
  disabled = false,
  legalMoves = [0, 1, 2, 3, 4, 5, 6],
  onSelectColumn,
  reducedMotion = false,
  initialPreset = "iso",
  compact = false,
  showControls = true,
  instantPieces = false,
  onWebGLFallback,
}: ConnectFour3DProps) {
  const [hoveredCol, setHoveredCol] = useState<number | null>(null);
  const [preset, setPreset] = useState<CameraPreset>(initialPreset);
  const [resetTick, setResetTick] = useState(0);
  const [contextLost, setContextLost] = useState(false);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const winSet = useMemo(() => new Set(winningCells.map(([r, c]) => `${r},${c}`)), [winningCells]);

  if (contextLost) {
    return (
      <div className="card-elevated flex h-[400px] flex-col items-center justify-center p-6 text-center">
        <p className="text-sm text-text-secondary">
          WebGL rendering context was lost. Switching to the accessible 2D board keeps gameplay uninterrupted.
        </p>
        {onWebGLFallback ? (
          <Button className="mt-4" onClick={onWebGLFallback}>
            Switch to 2D Board
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="relative w-full">
      <div
        className={`relative w-full overflow-hidden rounded-2xl border border-border bg-[#0b1220] ${
          compact ? "h-[360px] sm:h-[420px]" : "h-[400px] sm:h-[490px]"
        }`}
      >
        <Canvas
          shadows="percentage"
          dpr={[1, 1.5]}
          camera={{ position: PRESETS[initialPreset].pos, fov: 36, near: 0.1, far: 80 }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            const handleLost = (e: Event) => {
              e.preventDefault();
              setContextLost(true);
            };
            canvas.addEventListener("webglcontextlost", handleLost, false);
          }}
        >
          <color attach="background" args={["#0b1220"]} />
          <fog attach="fog" args={["#0b1220", 22, 46]} />

          {/* Studio 3-point + hemisphere lighting */}
          <hemisphereLight args={["#b8d0ff", "#152036", 0.9]} />
          <ambientLight intensity={0.95} />
          <directionalLight
            position={[7, 12, 11]}
            intensity={2.4}
            castShadow
            shadow-mapSize={[1024, 1024]}
          />
          <directionalLight position={[-9, 5, 6]} intensity={1.1} color="#74d5ff" />
          <directionalLight position={[0, 4, -9]} intensity={0.85} color="#a99dff" />

          <group position={[0, 0.25, 0]}>
            <PerforatedBoard />

            {/* Rendered physical pieces */}
            {board.map((rowArr, r) =>
              rowArr.map((cell, c) =>
                cell === 1 || cell === 2 ? (
                  <DiscMesh
                    key={`${r}-${c}-${cell}`}
                    row={r}
                    col={c}
                    player={cell}
                    isWin={winSet.has(`${r},${c}`)}
                    isLast={lastMove?.row === r && lastMove?.col === c}
                    reducedMotion={reducedMotion}
                    instant={instantPieces}
                  />
                ) : null
              )
            )}

            {/* Ghost preview piece above hovered column */}
            {interactive && !disabled && hoveredCol !== null && legalMoves.includes(hoveredCol) ? (
              <mesh
                position={[colToX(hoveredCol), BOARD_H / 2 + 0.65, 0]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <cylinderGeometry args={[0.38, 0.38, 0.28, 32]} />
                <meshStandardMaterial
                  color={currentPlayer === 1 ? "#6D5EF9" : "#F5B942"}
                  transparent
                  opacity={0.7}
                  roughness={0.3}
                />
              </mesh>
            ) : null}

            {/* Highlight beam on hovered column */}
            {interactive && !disabled && hoveredCol !== null && legalMoves.includes(hoveredCol) ? (
              <mesh position={[colToX(hoveredCol), 0, 0]}>
                <boxGeometry args={[CELL - 0.08, BOARD_H + 0.18, BOARD_D + 0.18]} />
                <meshBasicMaterial color="#30C5FF" transparent opacity={0.1} depthWrite={false} />
              </mesh>
            ) : null}

            {/* Invisible interactive column hitboxes */}
            {interactive && !disabled && onSelectColumn
              ? Array.from({ length: COLS }).map((_, col) => {
                  const legal = legalMoves.includes(col);
                  return (
                    <mesh
                      key={`hit-${col}`}
                      position={[colToX(col), 0.3, 0.1]}
                      onPointerOver={(e) => {
                        e.stopPropagation();
                        if (legal) {
                          setHoveredCol(col);
                          document.body.style.cursor = "pointer";
                        }
                      }}
                      onPointerOut={() => {
                        setHoveredCol((prev) => (prev === col ? null : prev));
                        document.body.style.cursor = "default";
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (legal) onSelectColumn(col);
                      }}
                    >
                      <boxGeometry args={[CELL, BOARD_H + 1.1, BOARD_D + 0.5]} />
                      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                    </mesh>
                  );
                })
              : null}
          </group>

          <ContactShadows
            position={[0, -BOARD_H / 2 - 0.55, 0]}
            opacity={0.55}
            scale={16}
            blur={2.1}
            far={8}
            color="#02050c"
          />

          <OrbitControls
            ref={controlsRef}
            enablePan={false}
            minDistance={5.5}
            maxDistance={16}
            minPolarAngle={Math.PI * 0.22}
            maxPolarAngle={Math.PI * 0.62}
          />
          <CameraController preset={preset} controlsRef={controlsRef} resetTick={resetTick} />
        </Canvas>

        {/* Camera Presets Bar */}
        {showControls ? (
          <div className="pointer-events-auto absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-border/80 bg-bg/80 p-1 backdrop-blur">
              <Camera className="mx-1.5 h-3.5 w-3.5 text-text-muted" />
              {(["front", "iso", "closeup"] as CameraPreset[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPreset(p)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                    preset === p
                      ? "bg-accent text-white"
                      : "text-text-secondary hover:bg-surface-elevated hover:text-text-primary"
                  }`}
                >
                  {p === "iso" ? "Isometric" : p === "closeup" ? "Close-up" : "Front"}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setPreset(initialPreset);
                  setResetTick((t) => t + 1);
                }}
                aria-label="Reset camera"
                title="Reset camera"
                className="rounded-lg p-1 text-text-secondary hover:bg-surface-elevated hover:text-text-primary cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="hidden rounded-lg border border-border/70 bg-bg/75 px-2.5 py-1 text-[11px] text-text-muted backdrop-blur sm:block">
              Drag to orbit · Scroll to zoom · Click column to drop
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
