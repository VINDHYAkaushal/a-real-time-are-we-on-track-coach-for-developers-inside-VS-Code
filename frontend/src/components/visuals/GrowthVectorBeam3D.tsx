"use client";

import * as React from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";

type Point = { x: number; y: number; z: number };

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : 0));
}

function isPoint(v: unknown): v is Point {
  if (!v || typeof v !== "object") return false;
  const p = v as { x?: unknown; y?: unknown; z?: unknown };
  return typeof p.x === "number" && typeof p.y === "number" && typeof p.z === "number";
}

function hashStringToUnit(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 2 ** 32;
}

function BeamScene(props: { seed: string; points: Point[] }) {
  const headRef = React.useRef<THREE.Mesh>(null);
  const groupRef = React.useRef<THREE.Group>(null);

  const curve = React.useMemo(() => {
    const cleaned = (Array.isArray(props.points) ? props.points : [])
      .filter(isPoint)
      .map((p) => ({ x: p.x, y: p.y, z: p.z }));

    const base =
      cleaned.length >= 2
        ? cleaned
        : [
            { x: -0.6, y: -0.1, z: 0.2 },
            { x: -0.1, y: 0.2, z: 0.3 },
            { x: 0.4, y: 0.1, z: -0.2 },
          ];
    const vecs = base.map(
      (p) => new THREE.Vector3(clamp(p.x, -1, 1), clamp(p.y, -1, 1), clamp(p.z, -1, 1)),
    );
    return new THREE.CatmullRomCurve3(vecs, false, "catmullrom", 0.7);
  }, [props.points]);

  const linePoints = React.useMemo(() => curve.getPoints(60), [curve]);

  const palette = React.useMemo(() => {
    const r = hashStringToUnit(props.seed);
    const hue = 200 + (r - 0.5) * 35;
    const a = new THREE.Color(`hsl(${hue}deg 95% 62%)`);
    const b = new THREE.Color(`hsl(${hue + 40}deg 100% 70%)`);
    return { a, b };
  }, [props.seed]);

  useFrame((state, dt) => {
    const g = groupRef.current;
    if (g) g.rotation.y += dt * 0.18;

    const head = headRef.current;
    if (!head) return;

    const time = state.clock.getElapsedTime();
    const u = (time * 0.11) % 1;
    const p = curve.getPointAt(u);
    head.position.copy(p);

    const tangent = curve.getTangentAt(u).normalize();
    const axis = new THREE.Vector3(0, 1, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(axis, tangent);
    head.quaternion.slerp(q, 1 - Math.pow(0.001, dt));
  });

  return (
    <group ref={groupRef}>
      <Line points={linePoints} color={palette.a} lineWidth={2.2} transparent opacity={0.85} />
      <Line points={linePoints} color={palette.b} lineWidth={0.9} transparent opacity={0.55} />

      <mesh ref={headRef}>
        <coneGeometry args={[0.06, 0.18, 24]} />
        <meshStandardMaterial
          color={palette.b}
          emissive={palette.b}
          emissiveIntensity={1.35}
          roughness={0.2}
          metalness={0.25}
        />
      </mesh>
    </group>
  );
}

export function GrowthVectorBeam3D(props: { seed: string; points: Point[]; className?: string }) {
  return (
    <div className={props.className} style={{ touchAction: "none" }}>
      <Canvas dpr={[1, 2]} gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }} camera={{ fov: 52, position: [0, 0.15, 2.1] }}>
        <ambientLight intensity={0.35} />
        <directionalLight position={[3, 2, 4]} intensity={1.0} />
        <pointLight position={[-2.5, -1.2, 2.2]} intensity={0.8} color={"#8be9ff"} />
        <fog attach="fog" args={["#000000", 1.6, 4.5]} />
        <BeamScene seed={props.seed} points={props.points} />
      </Canvas>
    </div>
  );
}

