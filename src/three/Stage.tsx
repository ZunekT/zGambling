import { Canvas, useFrame } from '@react-three/fiber';
import { PerformanceMonitor, View } from '@react-three/drei';
import { Component, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { World } from './World';
import { lenisHolder, stageClock, useScene } from './state';

/** Drives Lenis from the WebGL loop so DOM scroll and tracked 3D views update in the same frame. */
function LenisDriver() {
  useFrame(() => {
    stageClock.last = performance.now();
    lenisHolder.current?.raf(performance.now());
  }, -10);
  return null;
}

/** Background world first (full frame), then clear depth so tracked views draw cleanly on top. */
function MainRender() {
  useFrame(({ gl, scene, camera, size }) => {
    gl.setScissorTest(false);
    gl.setViewport(0, 0, size.width, size.height);
    gl.autoClear = true;
    gl.render(scene, camera);
    gl.clearDepth();
  }, 1);
  return null;
}

class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    console.warn('[zg] WebGL stage disabled:', e);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function Stage() {
  const low = useScene((s) => s.quality === 'low');
  const max = low ? 1 : Math.min(1.6, window.devicePixelRatio || 1);
  const [dpr, setDpr] = useState(max);
  return (
    <Guard>
      <Canvas
        style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }}
        dpr={dpr}
        gl={{ antialias: !low, alpha: false, powerPreference: 'high-performance', stencil: false }}
        camera={{ position: [0, 0, 9], fov: 36, near: 0.1, far: 90 }}
        onCreated={({ gl }) => {
          gl.setClearColor('#08080a', 1);
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
        }}
      >
        <PerformanceMonitor flipflops={3} onDecline={() => setDpr((d) => Math.max(0.75, d - 0.25))} onIncline={() => setDpr((d) => Math.min(max, d + 0.2))} />
        <LenisDriver />
        <World />
        <MainRender />
        <View.Port />
      </Canvas>
    </Guard>
  );
}
