import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface LiveEventThreeFinaleProps {
  /** Normalized progress across Act 4 (0 -> 1) */
  intensity: number;
}

export function LiveEventThreeFinale({ intensity }: LiveEventThreeFinaleProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const intensityRef = useRef(intensity);
  intensityRef.current = intensity;
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof window === 'undefined') return;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x030306, 0.032);

    const camera = new THREE.PerspectiveCamera(
      55,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      180,
    );
    camera.position.set(0, 0.6, 11);

    // Three-point studio lighting + subtle emissive accent
    const ambient = new THREE.AmbientLight(0xd4d8e8, 0.35);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    keyLight.position.set(6, 8, 7);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x38bdf8, 1.35);
    fillLight.position.set(-8, -3, 4);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0xffffff, 4.5, 32);
    rimLight.position.set(0, 2.5, -5.5);
    scene.add(rimLight);

    // Central crystalline Talky 3 Core monolith
    const coreGroup = new THREE.Group();
    scene.add(coreGroup);

    const outerGeo = new THREE.OctahedronGeometry(1.75, 0);
    const outerMat = new THREE.MeshPhysicalMaterial({
      color: 0x11131a,
      metalness: 0.85,
      roughness: 0.16,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      emissive: 0x0b1726,
      emissiveIntensity: 0.5,
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    coreGroup.add(outerMesh);

    const wireGeo = new THREE.IcosahedronGeometry(2.2, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      wireframe: true,
      transparent: true,
      opacity: 0.24,
    });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    coreGroup.add(wireMesh);

    // Orbital energy rings
    const ringConfigs = [
      { radius: 3.1, tube: 0.025, color: 0xffffff, tiltX: 1.05, tiltY: 0.35 },
      { radius: 4.0, tube: 0.022, color: 0x38bdf8, tiltX: -0.78, tiltY: 0.9 },
      { radius: 5.0, tube: 0.018, color: 0xe2e8f0, tiltX: 0.4, tiltY: -1.1 },
    ];
    const rings: THREE.Mesh[] = [];
    for (const rc of ringConfigs) {
      const geo = new THREE.TorusGeometry(rc.radius, rc.tube, 12, 96);
      const mat = new THREE.MeshStandardMaterial({
        color: rc.color,
        emissive: rc.color,
        emissiveIntensity: 0.75,
        roughness: 0.2,
        metalness: 0.8,
        transparent: true,
        opacity: 0.75,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.set(rc.tiltX, rc.tiltY, 0);
      coreGroup.add(mesh);
      rings.push(mesh);
    }

    // Starfield particle warp
    const starCount = 2400;
    const positions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 4 + Math.random() * 44;
      const theta = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = Math.sin(theta) * r * 0.7;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.14,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const starPoints = new THREE.Points(starGeo, starMat);
    scene.add(starPoints);

    const handleResize = () => {
      if (!renderer || !container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
      handleResize();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (contextLost || !renderer) return;

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now * 0.001;
      const prog = Math.max(0, Math.min(1, intensityRef.current));
      const speedMult = prefersReducedMotion ? 0.2 : 1 + prog * 3.8;

      coreGroup.rotation.y += dt * 0.35 * speedMult;
      coreGroup.rotation.x = Math.sin(t * 0.5) * 0.12;
      wireMesh.rotation.y -= dt * 0.48 * speedMult;
      wireMesh.scale.setScalar(1 + Math.sin(t * 2.2) * 0.03 + prog * 0.18);
      outerMat.emissiveIntensity = 0.45 + prog * 1.6;
      wireMat.opacity = 0.22 + prog * 0.45;

      rings.forEach((ring, idx) => {
        const dir = idx % 2 === 0 ? 1 : -1;
        ring.rotation.z += dt * (0.4 + idx * 0.18) * speedMult * dir;
        ring.rotation.x += dt * 0.18 * speedMult;
      });

      // Smooth camera zoom toward monolith as finale crescendos
      const targetZ = 11.5 - prog * 4.2;
      const targetFov = 54 + prog * 16;
      camera.position.z += (targetZ - camera.position.z) * 0.05;
      camera.position.y = Math.sin(t * 0.4) * 0.35;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov += (targetFov - camera.fov) * 0.05;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(0, 0, 0);

      // Starfield warp speed
      const posAttr = starGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const warpSpeed = prefersReducedMotion ? 1.5 : 5 + prog * 36;
      for (let i = 0; i < starCount; i++) {
        let z = arr[i * 3 + 2] + dt * warpSpeed;
        if (z > 20) z = -70;
        arr[i * 3 + 2] = z;
      }
      posAttr.needsUpdate = true;

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      outerGeo.dispose();
      outerMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      rings.forEach((r) => {
        r.geometry.dispose();
        (r.material as THREE.Material).dispose();
      });
      renderer?.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  if (webglUnavailable) {
    return (
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(56,189,248,0.16) 0%, rgba(10,12,20,0.92) 48%, #030306 100%)',
        }}
      />
    );
  }

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    />
  );
}
