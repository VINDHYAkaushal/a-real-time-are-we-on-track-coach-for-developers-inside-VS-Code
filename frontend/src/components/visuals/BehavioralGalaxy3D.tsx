"use client";

import * as React from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";

import type { RepoNode } from "@/lib/identityMock";

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : 0));
}

function hash(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function languageColor(lang: string | null | undefined) {
  const key = (lang ?? "").toLowerCase();
  if (key.includes("typescript")) return "#60a5fa";
  if (key === "javascript") return "#fbbf24";
  if (key === "python") return "#34d399";
  if (key === "go" || key === "golang") return "#22d3ee";
  if (key.includes("rust")) return "#f97316";
  if (key.includes("java")) return "#f87171";
  if (key.includes("terraform") || key === "hcl") return "#93c5fd";
  if (key.includes("html") || key.includes("css")) return "#fb7185";
  return "rgba(255,255,255,0.70)";
}

type Cluster = "frontend" | "backend" | "infra" | "ml";

function inferCluster(repo: RepoNode): Cluster {
  const lang = (repo.primaryLanguage ?? "").toLowerCase();
  const text = `${repo.name} ${repo.description ?? ""}`.toLowerCase();

  if (lang.includes("html") || lang.includes("css") || lang.includes("typescript") || lang.includes("javascript")) {
    if (text.includes("react") || text.includes("next") || text.includes("ui") || text.includes("frontend")) return "frontend";
  }
  if (lang.includes("terraform") || lang.includes("hcl") || lang.includes("docker") || lang.includes("shell")) return "infra";
  if (text.includes("k8") || text.includes("kubernetes") || text.includes("terraform") || text.includes("infra")) return "infra";
  if (lang.includes("python") || text.includes("ml") || text.includes("model") || text.includes("data")) return "ml";
  return "backend";
}

function clusterCenter(c: Cluster) {
  switch (c) {
    case "frontend":
      return new THREE.Vector3(-0.9, 0.2, 0.2);
    case "backend":
      return new THREE.Vector3(0.9, 0.1, 0.15);
    case "infra":
      return new THREE.Vector3(0.15, -0.6, 0.7);
    case "ml":
      return new THREE.Vector3(0.15, 0.7, -0.6);
  }
}

function GalaxyScene(props: { seed: string; repos: RepoNode[] }) {
  const meshRef = React.useRef<THREE.InstancedMesh>(null);
  const groupRef = React.useRef<THREE.Group>(null);

  const { matrices, colors } = React.useMemo(() => {
    const repos = (props.repos ?? []).slice(0, 60);
    const rand = mulberry32(hash(props.seed));

    const matrices: THREE.Matrix4[] = [];
    const colors: THREE.Color[] = [];

    for (let i = 0; i < repos.length; i++) {
      const r = repos[i]!;
      const cluster = inferCluster(r);
      const center = clusterCenter(cluster);

      const scatter = new THREE.Vector3((rand() - 0.5) * 0.75, (rand() - 0.5) * 0.55, (rand() - 0.5) * 0.75);

      const impact = clamp((Number(r.score ?? 0) || 0) / 1000, 0, 1);
      const stars = clamp(Math.log10(1 + (Number(r.stars ?? 0) || 0)) / 4, 0, 1);
      const baseDist = 0.45 + impact * 0.65 + stars * 0.35;
      const pos = center.clone().multiplyScalar(baseDist).add(scatter);

      const scale = 0.035 + impact * 0.07 + stars * 0.045;

      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI));
      const s = new THREE.Vector3(scale, scale, scale);
      m.compose(pos, q, s);
      matrices.push(m);

      colors.push(new THREE.Color(languageColor(r.primaryLanguage)));
    }

    return { matrices, colors };
  }, [props.repos, props.seed]);

  useFrame((state, dt) => {
    const g = groupRef.current;
    if (g) g.rotation.y += dt * 0.07;

    const mesh = meshRef.current;
    if (!mesh) return;

    const t = state.clock.getElapsedTime();
    for (let i = 0; i < matrices.length; i++) {
      const base = matrices[i]!;
      const m = base.clone();
      const p = new THREE.Vector3().setFromMatrixPosition(m);
      const wobble = 0.015 * Math.sin(t * (0.6 + i * 0.01) + i);
      p.y += wobble;
      m.setPosition(p);
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  React.useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let i = 0; i < matrices.length; i++) {
      mesh.setMatrixAt(i, matrices[i]!);
      mesh.setColorAt?.(i, colors[i]!);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [colors, matrices]);

  return (
    <group ref={groupRef}>
      <instancedMesh ref={meshRef} args={[undefined, undefined, matrices.length]}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshStandardMaterial emissive={"#0b1220"} emissiveIntensity={0.55} roughness={0.25} metalness={0.15} />
      </instancedMesh>

      <mesh>
        <sphereGeometry args={[0.12, 24, 24]} />
        <meshStandardMaterial color={"#93c5fd"} emissive={"#60a5fa"} emissiveIntensity={1.15} roughness={0.2} />
      </mesh>
    </group>
  );
}

export function BehavioralGalaxy3D(props: { seed: string; repos: RepoNode[]; className?: string }) {
  return (
    <div className={props.className} style={{ touchAction: "none" }}>
      <Canvas dpr={[1, 2]} gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }} camera={{ fov: 60, position: [0, 0.2, 2.35] }}>
        <ambientLight intensity={0.35} />
        <directionalLight position={[3, 2, 4]} intensity={1.0} />
        <pointLight position={[-2.5, -1.3, 1.8]} intensity={0.8} color={"#8be9ff"} />
        <fog attach="fog" args={["#000000", 1.8, 5.2]} />

        <GalaxyScene seed={props.seed} repos={props.repos} />
        <OrbitControls enablePan={false} enableZoom={false} rotateSpeed={0.8} />
      </Canvas>
    </div>
  );
}

