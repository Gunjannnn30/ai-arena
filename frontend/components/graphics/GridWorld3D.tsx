"use client";

import React, { useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, OrbitControls, RoundedBox } from "@react-three/drei";
import type { GridWorldMapData } from "@/lib/types";
import { Button } from "@/components/ui/primitives";

export interface GridWorld3DProps {
  map: GridWorldMapData;
  visited?: Array<[number, number]>;
  path?: Array<[number, number]>;
  agentPos?: [number, number] | null;
  onCellClick?: (row: number, col: number) => void;
  onWebGLFallback?: () => void;
}

export default function GridWorld3D({
  map,
  visited = [],
  path = [],
  agentPos = null,
  onCellClick,
  onWebGLFallback,
}: GridWorld3DProps) {
  const [contextLost, setContextLost] = useState(false);

  const obsSet = useMemo(() => new Set(map.obstacles.map(([r, c]) => `${r},${c}`)), [map.obstacles]);
  const rewSet = useMemo(() => new Set(map.rewards.map(([r, c]) => `${r},${c}`)), [map.rewards]);
  const hazSet = useMemo(() => new Set(map.hazards.map(([r, c]) => `${r},${c}`)), [map.hazards]);
  const visSet = useMemo(() => new Set(visited.map(([r, c]) => `${r},${c}`)), [visited]);
  const pathSet = useMemo(() => new Set(path.map(([r, c]) => `${r},${c}`)), [path]);

  if (contextLost) {
    return (
      <div className="card-elevated flex h-[380px] flex-col items-center justify-center p-6 text-center">
        <p className="text-sm text-text-secondary">WebGL context lost. Switch to 2D mode to continue.</p>
        {onWebGLFallback ? (
          <Button className="mt-3" onClick={onWebGLFallback}>
            Switch to 2D
          </Button>
        ) : null}
      </div>
    );
  }

  const spacing = map.size === 12 ? 0.68 : map.size === 8 ? 0.92 : 1.18;
  const tileSize = spacing * 0.9;
  const offset = ((map.size - 1) * spacing) / 2;
  const active = agentPos ?? map.start;

  return (
    <div className="relative h-[400px] w-full overflow-hidden rounded-2xl border border-border bg-[#0b1220] sm:h-[460px]">
      <Canvas
        shadows="percentage"
        dpr={[1, 1.5]}
        camera={{ position: [6.8, 7.6, 7.6], fov: 36 }}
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
        <ambientLight intensity={0.78} />
        <directionalLight position={[8, 12, 8]} intensity={1.7} castShadow shadow-mapSize={[1024, 1024]} />
        <directionalLight position={[-6, 5, -6]} intensity={0.65} color="#30C5FF" />

        <group position={[0, 0, 0]}>
          {/* Plinth */}
          <RoundedBox
            args={[map.size * spacing + 0.5, 0.34, map.size * spacing + 0.5]}
            radius={0.1}
            position={[0, -0.22, 0]}
            receiveShadow
          >
            <meshStandardMaterial color="#0f1726" roughness={0.5} metalness={0.45} />
          </RoundedBox>

          {Array.from({ length: map.size }).map((_, r) =>
            Array.from({ length: map.size }).map((__, c) => {
              const key = `${r},${c}`;
              const x = c * spacing - offset;
              const z = r * spacing - offset;
              const isObs = obsSet.has(key);
              const isStart = map.start[0] === r && map.start[1] === c;
              const isGoal = map.goal[0] === r && map.goal[1] === c;
              const isHaz = hazSet.has(key);
              const isRew = rewSet.has(key);
              const isPath = pathSet.has(key);
              const isVis = visSet.has(key);

              const color = isObs
                ? "#33425b"
                : isGoal
                  ? "#22C98B"
                  : isStart
                    ? "#6D5EF9"
                    : isHaz
                      ? "#F05D72"
                      : isRew
                        ? "#F5B942"
                        : isPath
                          ? "#30C5FF"
                          : isVis
                            ? "#38407a"
                            : "#151F30";

              const height = isObs ? 0.68 : isGoal || isStart ? 0.24 : isPath ? 0.2 : 0.14;

              return (
                <group key={key} position={[x, 0, z]}>
                  <RoundedBox
                    args={[tileSize, height, tileSize]}
                    radius={0.06}
                    position={[0, height / 2 - 0.05, 0]}
                    castShadow
                    receiveShadow
                    onClick={(e) => {
                      e.stopPropagation();
                      onCellClick?.(r, c);
                    }}
                  >
                    <meshStandardMaterial
                      color={color}
                      roughness={isObs ? 0.45 : 0.32}
                      metalness={0.22}
                      emissive={isGoal ? "#128459" : isPath ? "#167a9f" : isHaz ? "#802431" : "#000000"}
                      emissiveIntensity={isGoal || isPath ? 0.38 : isHaz ? 0.25 : 0}
                    />
                  </RoundedBox>

                  {isRew && !isObs ? (
                    <mesh position={[0, 0.32, 0]} rotation={[0, Math.PI / 4, Math.PI / 4]} castShadow>
                      <octahedronGeometry args={[tileSize * 0.2]} />
                      <meshStandardMaterial color="#F5B942" emissive="#b57d13" emissiveIntensity={0.45} />
                    </mesh>
                  ) : null}
                </group>
              );
            })
          )}

          {/* Animated Agent Beacon */}
          <group position={[active[1] * spacing - offset, 0.48, active[0] * spacing - offset]}>
            <mesh castShadow>
              <sphereGeometry args={[tileSize * 0.29, 28, 28]} />
              <meshStandardMaterial
                color="#30C5FF"
                emissive="#30C5FF"
                emissiveIntensity={0.55}
                roughness={0.2}
                metalness={0.35}
              />
            </mesh>
          </group>
        </group>

        <ContactShadows position={[0, -0.42, 0]} opacity={0.5} scale={18} blur={2.4} far={6} color="#02050c" />
        <OrbitControls enablePan={false} minDistance={5} maxDistance={20} maxPolarAngle={Math.PI * 0.46} />
      </Canvas>

      <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-border/70 bg-bg/75 px-2.5 py-1 text-[11px] text-text-muted backdrop-blur">
        Isometric 3D · Drag to orbit · Click tile to inspect/edit
      </div>
    </div>
  );
}
