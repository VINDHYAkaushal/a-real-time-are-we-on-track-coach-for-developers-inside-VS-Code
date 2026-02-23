"use client";

import * as React from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float } from "@react-three/drei";

import type { SubScores } from "@/lib/identityMock";

function clamp01(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

function hashStringToUnit(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 2 ** 32;
}

function buildBlobGeometry(sub: SubScores) {
  const geo = new THREE.IcosahedronGeometry(1, 7);
  const pos = geo.attributes.position;

  const s = {
    consistency: clamp01(sub.consistency / 100),
    velocity: clamp01(sub.velocity / 100),
    breadth: clamp01(sub.breadth / 100),
    depth: clamp01(sub.depth / 100),
    community: clamp01(sub.community / 100),
  };

  const rawAxes: Array<[THREE.Vector3, number]> = [
    [new THREE.Vector3(0, 1, 0), s.consistency],
    [new THREE.Vector3(1, 0.15, 0), s.velocity],
    [new THREE.Vector3(-1, 0.05, 0), s.breadth],
    [new THREE.Vector3(0, 0.1, 1), s.depth],
    [new THREE.Vector3(0, 0.05, -1), s.community],
  ];
  const axes: Array<[THREE.Vector3, number]> = rawAxes.map(([axis, w]) => [axis.normalize(), w] as const);

  const p = 2.3;
  const baseAmp = 0.12;
  const maxAmp = 0.38;

  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    let influence = 0;
    for (const [axis, w] of axes) {
      const d = Math.max(0, v.dot(axis));
      influence += w * Math.pow(d, p);
    }
    const amp = baseAmp + maxAmp * influence;
    v.multiplyScalar(1 + amp);
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function Orb(props: { seed: string; sub: SubScores }) {
  const groupRef = React.useRef<THREE.Group>(null);

  const palette = React.useMemo(() => {
    const r = hashStringToUnit(props.seed);
    const hue = 195 + (r - 0.5) * 40;
    const core = new THREE.Color(`hsl(${hue}deg 90% 65%)`);
    const rim = new THREE.Color(`hsl(${hue + 35}deg 100% 72%)`);
    return { core, rim };
  }, [props.seed]);

  const geo = React.useMemo(() => buildBlobGeometry(props.sub), [props.sub]);

  useFrame((_, dt) => {
    const g = groupRef.current;
    if (!g) return;
    g.rotation.y += dt * 0.35;
    g.rotation.x += dt * 0.12;
  });

  return (
    <group ref={groupRef}>
      <Float speed={1.15} floatIntensity={0.35} rotationIntensity={0.08}>
        <mesh geometry={geo}>
          <meshPhysicalMaterial
            color={palette.core}
            emissive={palette.core}
            emissiveIntensity={0.65}
            roughness={0.25}
            metalness={0.15}
            clearcoat={0.9}
            clearcoatRoughness={0.18}
            transmission={0.55}
            thickness={0.6}
            transparent
            opacity={0.78}
          />
        </mesh>
        <mesh geometry={geo}>
          <meshBasicMaterial color={palette.rim} transparent opacity={0.22} wireframe />
        </mesh>
      </Float>
    </group>
  );
}

export function SkillRadarOrb3D(props: { seed: string; subScores: SubScores; className?: string }) {
  return (
    <div className={props.className} style={{ touchAction: "none" }}>
      <Canvas dpr={[1, 2]} gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }} camera={{ fov: 46, position: [0, 0, 2.6] }}>
        <ambientLight intensity={0.4} />
        <directionalLight position={[3, 2, 4]} intensity={1.05} />
        <pointLight position={[-2.2, -1.0, 2.2]} intensity={0.8} color={"#a78bfa"} />
        <fog attach="fog" args={["#000000", 1.7, 4.8]} />
        <Orb seed={props.seed} sub={props.subScores} />
      </Canvas>
    </div>
  );
}

