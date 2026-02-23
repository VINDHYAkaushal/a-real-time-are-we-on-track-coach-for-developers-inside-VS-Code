"use client";

import * as React from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Icosahedron, MeshDistortMaterial } from "@react-three/drei";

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

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function OrbScene(props: {
  seed: string;
  tiltRef: React.MutableRefObject<{ x: number; y: number }>;
  consistency01: number;
  velocity01: number;
  breadth01: number;
  depth01: number;
  community01: number;
}) {
  const groupRef = React.useRef<THREE.Group>(null);
  const ringRef = React.useRef<THREE.Mesh>(null);

  const palette = React.useMemo(() => {
    const r = hashStringToUnit(props.seed);
    const hue = 190 + (props.breadth01 - 0.5) * 70 + (r - 0.5) * 25;
    const core = new THREE.Color(`hsl(${hue}deg 92% 62%)`);
    const emissive = new THREE.Color(`hsl(${hue + 10}deg 100% 68%)`);
    const ring = new THREE.Color(`hsl(${hue + 18}deg 100% 75%)`);
    return { core, emissive, ring };
  }, [props.seed, props.breadth01]);

  useFrame((state, dt) => {
    const g = groupRef.current;
    if (!g) return;

    const speed = 0.25 + 0.85 * props.velocity01;
    g.rotation.y += dt * speed * 0.65;
    g.rotation.z += dt * speed * 0.18;

    const targetX = props.tiltRef.current.y * (0.35 + 0.15 * props.depth01);
    const targetY = props.tiltRef.current.x * (0.55 + 0.2 * props.depth01);
    g.rotation.x = lerp(g.rotation.x, targetX, 1 - Math.pow(0.001, dt));
    g.rotation.y = lerp(g.rotation.y, g.rotation.y + targetY * 0.04, 1 - Math.pow(0.001, dt));

    const ring = ringRef.current;
    if (ring) {
      ring.rotation.x += dt * (0.3 + props.community01 * 0.35);
      ring.rotation.y -= dt * (0.2 + props.community01 * 0.25);
    }

    state.camera.position.z = lerp(state.camera.position.z, 2.55 - props.consistency01 * 0.2, 1 - Math.pow(0.001, dt));
    state.camera.lookAt(0, 0, 0);
  });

  const ringRadius = 1.28 + props.consistency01 * 0.12;
  const ringTube = 0.02 + props.community01 * 0.03;
  const emissiveIntensity = 0.85 + props.depth01 * 0.95;
  const distort = 0.14 + props.velocity01 * 0.32;
  const distortSpeed = 0.75 + props.velocity01 * 2.1;

  return (
    <group ref={groupRef}>
      <Float speed={1.2 + props.velocity01} floatIntensity={0.55 + props.consistency01 * 0.35} rotationIntensity={0.15}>
        <Icosahedron args={[1, 10]}>
          <MeshDistortMaterial
            color={palette.core}
            emissive={palette.emissive}
            emissiveIntensity={emissiveIntensity}
            roughness={0.22}
            metalness={0.28 + props.depth01 * 0.35}
            clearcoat={0.9}
            clearcoatRoughness={0.14}
            distort={distort}
            speed={distortSpeed}
          />
        </Icosahedron>
      </Float>

      <mesh ref={ringRef} rotation={[0.6, -0.2, 0.2]}>
        <torusGeometry args={[ringRadius, ringTube, 18, 128]} />
        <meshStandardMaterial
          color={palette.ring}
          emissive={palette.ring}
          emissiveIntensity={1.25 + props.community01 * 0.75}
          roughness={0.15}
          metalness={0.35}
        />
      </mesh>
    </group>
  );
}

export function DevOrb3D(props: {
  seed: string;
  consistency01: number;
  velocity01: number;
  breadth01: number;
  depth01: number;
  community01: number;
  className?: string;
}) {
  const tiltRef = React.useRef({ x: 0, y: 0 });

  return (
    <div
      className={props.className}
      onPointerMove={(e) => {
        const el = e.currentTarget;
        const rect = el.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
        const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
        tiltRef.current.x = (nx - 0.5) * 2;
        tiltRef.current.y = (ny - 0.5) * 2;
      }}
      onPointerLeave={() => {
        tiltRef.current.x = 0;
        tiltRef.current.y = 0;
      }}
      style={{ touchAction: "none" }}
    >
      <Canvas dpr={[1, 2]} gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }} camera={{ fov: 45, position: [0, 0, 2.55] }}>
        <ambientLight intensity={0.45} />
        <directionalLight position={[3, 2, 4]} intensity={1.1} />
        <pointLight position={[-2.5, -1.2, 2.2]} intensity={0.75} color={"#8be9ff"} />
        <OrbScene
          seed={props.seed}
          tiltRef={tiltRef}
          consistency01={clamp01(props.consistency01)}
          velocity01={clamp01(props.velocity01)}
          breadth01={clamp01(props.breadth01)}
          depth01={clamp01(props.depth01)}
          community01={clamp01(props.community01)}
        />
      </Canvas>
    </div>
  );
}

