import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { validateVenueAsset } from '../venue-assets.js';
import type { CameraState, Venue, VenueObject } from './model';

function geometry(o: VenueObject): THREE.BufferGeometry {
  if (o.shape === 'mesh' && o.vertices && o.triangles) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.vertices, 3)); g.setIndex(o.triangles); g.computeVertexNormals(); return g;
  }
  if (o.shape === 'sphere' || o.shape === 'plant') return new THREE.SphereGeometry(0.5, 20, 14);
  if (o.shape === 'cylinder' || o.shape === 'column' || o.shape === 'lamp') return new THREE.CylinderGeometry(0.5, 0.5, 1, 24);
  if (o.shape === 'torus' || o.shape === 'chandelier') return new THREE.TorusGeometry(0.37, 0.13, 12, 32);
  return new THREE.BoxGeometry(1, 1, 1);
}

export function Scene({ venue, camera, preview, selected, onSelect }: { venue: Venue; camera: React.MutableRefObject<CameraState>; preview: boolean; selected: number | null; onSelect: (index: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!canvas.current || !validateVenueAsset(venue)) return;
    const element = canvas.current;
    const renderer = new THREE.WebGLRenderer({ canvas: element, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene(); scene.background = new THREE.Color(venue.background);
    const view = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    view.position.fromArray(camera.current.position);
    const controls = new OrbitControls(view, element);
    controls.target.fromArray(camera.current.target); controls.enableDamping = true;
    controls.minDistance = 2; controls.maxDistance = 40; controls.maxPolarAngle = Math.PI * 0.49;
    controls.enablePan = !preview; controls.enableZoom = !preview;
    controls.touches.ONE = THREE.TOUCH.ROTATE; controls.touches.TWO = preview ? THREE.TOUCH.ROTATE : THREE.TOUCH.DOLLY_PAN;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x6d645b, 2));
    const sunlight = new THREE.DirectionalLight(0xffffff, 1.5); sunlight.position.set(5, 10, 7); scene.add(sunlight);
    for (const l of venue.lighting || []) { const light = new THREE.PointLight(l.color, l.intensity * 10, l.distance); light.position.fromArray(l.at); scene.add(light); }
    const meshes: THREE.Mesh[] = [];
    venue.objects.forEach((o, i) => {
      const material = new THREE.MeshStandardMaterial({ color: o.color, roughness: o.finish === 'metal' ? 0.3 : 0.75, metalness: o.finish === 'metal' ? 0.65 : 0, transparent: o.finish === 'glass', opacity: o.finish === 'glass' ? 0.55 : 1, emissive: i === selected && !preview ? 0x343020 : 0 });
      const mesh = new THREE.Mesh(geometry(o), material); mesh.position.fromArray(o.at); mesh.scale.fromArray(o.size); mesh.rotation.set(...(o.rotation || [0, 0, 0]).map(THREE.MathUtils.degToRad) as [number, number, number]); mesh.userData.index = i; scene.add(mesh); meshes.push(mesh);
    });
    const resize = () => { const w = element.clientWidth || 1, h = element.clientHeight || 1; renderer.setSize(w, h, false); view.aspect = w / h; view.updateProjectionMatrix(); };
    const observer = new ResizeObserver(resize); observer.observe(element); resize();
    let down: [number, number] | null = null;
    const pointerDown = (event: PointerEvent) => { down = [event.clientX, event.clientY]; };
    const pointerUp = (event: PointerEvent) => { if (preview || !down || Math.hypot(event.clientX - down[0], event.clientY - down[1]) > 5) return; const rect = element.getBoundingClientRect(); const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1), view); const hit = ray.intersectObjects(meshes)[0]; if (hit) onSelect(hit.object.userData.index as number); };
    element.addEventListener('pointerdown', pointerDown); element.addEventListener('pointerup', pointerUp);
    renderer.setAnimationLoop(() => { controls.update(); camera.current = { position: view.position.toArray() as CameraState['position'], target: controls.target.toArray() as CameraState['target'] }; renderer.render(scene, view); });
    return () => { renderer.setAnimationLoop(null); observer.disconnect(); element.removeEventListener('pointerdown', pointerDown); element.removeEventListener('pointerup', pointerUp); controls.dispose(); meshes.forEach(m => { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }); renderer.dispose(); };
  }, [venue, preview, selected, camera, onSelect]);
  return <canvas ref={canvas} className="scene" aria-label="3D venue scene" />;
}
