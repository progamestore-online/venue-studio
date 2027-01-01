import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { validateVenueAsset } from '../venue-assets.js';
import { defaultSceneLight, resetCameraPosition, type SceneLight, type CameraState, type Venue, type VenueObject } from './model';

function geometry(o: VenueObject): THREE.BufferGeometry {
  if (o.shape === 'mesh' && o.vertices && o.triangles) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.vertices, 3)); g.setIndex(o.triangles); g.computeVertexNormals(); return g; }
  if (o.shape === 'sphere') return new THREE.SphereGeometry(0.5, 20, 14);
  if (o.shape === 'cylinder') return new THREE.CylinderGeometry(0.5, 0.5, 1, 24);
  if (o.shape === 'torus') return new THREE.TorusGeometry(0.37, 0.13, 12, 32);
  return new THREE.BoxGeometry(1, 1, 1);
}
function objectGroup(o: VenueObject, index: number, selected: boolean): THREE.Group {
  const root = new THREE.Group(); root.userData.index = index;
  const mat = new THREE.MeshStandardMaterial({ color: o.color, roughness: o.finish === 'metal' ? 0.3 : 0.75, metalness: o.finish === 'metal' ? 0.65 : 0, transparent: o.finish === 'glass', opacity: o.finish === 'glass' ? 0.55 : 1, emissive: selected ? 0x343020 : 0 });
  const part = (g: THREE.BufferGeometry, x: number, y: number, z: number, sx: number, sy: number, sz: number, material = mat) => { const m = new THREE.Mesh(g, material); m.position.set(x, y, z); m.scale.set(sx, sy, sz); root.add(m); return m; };
  const box = (x: number,y: number,z: number,sx: number,sy: number,sz: number) => part(new THREE.BoxGeometry(1,1,1),x,y,z,sx,sy,sz);
  const cyl = (x: number,y: number,z: number,sx: number,sy: number,sz: number) => part(new THREE.CylinderGeometry(.5,.5,1,16),x,y,z,sx,sy,sz);
  switch(o.shape) {
    case 'arch': { const shape = new THREE.Shape(); shape.moveTo(-.5,-.5); shape.lineTo(-.5,.08); shape.absarc(0,.08,.5,Math.PI,0,true); shape.lineTo(.5,-.5); shape.lineTo(.32,-.5); shape.lineTo(.32,.08); shape.absarc(0,.08,.32,0,Math.PI,false); shape.lineTo(-.32,-.5); shape.closePath(); const g = new THREE.ExtrudeGeometry(shape,{depth:.16,bevelEnabled:false,curveSegments:20}); g.translate(0,0,-.08); part(g,0,0,0,1,1,1); break; }
    case 'window': box(-.45,0,0,.1,1,.12); box(.45,0,0,.1,1,.12); box(0,.45,0,.8,.1,.12); box(0,-.45,0,.8,.1,.12); box(0,0,0,.04,.8,.12); box(0,0,0,.8,.04,.12); part(new THREE.PlaneGeometry(.8,.8),0,0,-.02,1,1,1,new THREE.MeshStandardMaterial({color:0x9ec9d4,transparent:true,opacity:.4,side:THREE.DoubleSide})); break;
    case 'sofa': box(0,-.2,0,1,.3,.8); box(0,.15,-.32,1,.45,.16); box(-.43,.02,0,.14,.3,.8); box(.43,.02,0,.14,.3,.8); box(-.22,-.01,.05,.38,.12,.58); box(.22,-.01,.05,.38,.12,.58); break;
    case 'table': box(0,.35,0,1,.12,1); for(const x of [-.38,.38]) for(const z of [-.38,.38]) cyl(x,-.12,z,.1,.85,.1); break;
    case 'column': cyl(0,0,0,.65,.8,.65); cyl(0,-.45,0,1,.1,1); cyl(0,.45,0,1,.1,1); break;
    case 'lamp': cyl(0,-.43,0,.5,.12,.5); cyl(0,-.08,0,.08,.65,.08); part(new THREE.CylinderGeometry(.18,.42,.35,20,1,true),0,.32,0,1,1,1); break;
    case 'chandelier': cyl(0,.32,0,.04,.36,.04); part(new THREE.TorusGeometry(.34,.035,8,32),0,.1,0,1,1,1).rotation.x = Math.PI/2; for(let i=0;i<6;i++){const a=i*Math.PI/3; cyl(Math.cos(a)*.34,.15,Math.sin(a)*.34,.06,.18,.06);} break;
    case 'plant': cyl(0,-.34,0,.46,.32,.46); for(let i=0;i<6;i++){const a=i*Math.PI/3; const stem=cyl(Math.cos(a)*.12,.08,Math.sin(a)*.12,.035,.65,.035); stem.rotation.z=Math.cos(a)*.35; const leaf=part(new THREE.SphereGeometry(.5,12,8),Math.cos(a)*.24,.35,Math.sin(a)*.24,.25,.42,.13); leaf.rotation.z=Math.cos(a)*.5; leaf.rotation.y=a;} break;
    case 'rug': box(0,0,0,1,.08,1); for(let i=-3;i<=3;i++) { const stripe=box(i*.12,.046,0,.025,.01,.9); stripe.material = mat.clone(); (stripe.material as THREE.MeshStandardMaterial).color.multiplyScalar(.65); } break;
    default: part(geometry(o),0,0,0,1,1,1);
  }
  root.position.fromArray(o.at); root.scale.fromArray(o.size); root.rotation.set(...(o.rotation || [0,0,0]).map(THREE.MathUtils.degToRad) as [number,number,number]);
  return root;
}

export function Scene({ venue, camera, preview, selected, onSelect, resetCamera, sceneLight = defaultSceneLight }: { resetCamera?: React.MutableRefObject<() => void>; sceneLight?: SceneLight; venue: Venue; camera: React.MutableRefObject<CameraState>; preview: boolean; selected: number | null; onSelect: (index: number) => void }) {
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
    if (resetCamera) resetCamera.current = () => { controls.target.set(0, 0, 0); view.position.fromArray(resetCameraPosition); controls.saveState(); controls.reset(); controls.update(); };
    controls.minDistance = 2; controls.maxDistance = 40; controls.maxPolarAngle = Math.PI * 0.49;
    controls.enablePan = !preview; controls.enableZoom = !preview;
    controls.touches.ONE = THREE.TOUCH.ROTATE; controls.touches.TWO = preview ? THREE.TOUCH.ROTATE : THREE.TOUCH.DOLLY_PAN;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x6d645b, sceneLight.ambient));
    const sunlight = new THREE.DirectionalLight(0xffffff, sceneLight.directional); sunlight.position.set(Math.sin(THREE.MathUtils.degToRad(sceneLight.azimuth)) * 10, 10, Math.cos(THREE.MathUtils.degToRad(sceneLight.azimuth)) * 10); scene.add(sunlight);
    for (const l of venue.lighting || []) { const light = new THREE.PointLight(l.color, l.intensity * 10, l.distance); light.position.fromArray(l.at); scene.add(light); }
    const meshes: THREE.Group[] = [];
    venue.objects.forEach((o, i) => { const group = objectGroup(o, i, i === selected && !preview); scene.add(group); meshes.push(group); });
    const resize = () => { const w = element.clientWidth || 1, h = element.clientHeight || 1; renderer.setSize(w, h, false); view.aspect = w / h; view.updateProjectionMatrix(); };
    const observer = new ResizeObserver(resize); observer.observe(element); resize();
    let down: [number, number] | null = null;
    const pointerDown = (event: PointerEvent) => { down = [event.clientX, event.clientY]; };
    const pointerUp = (event: PointerEvent) => { if (preview || !down || Math.hypot(event.clientX - down[0], event.clientY - down[1]) > 5) return; const rect = element.getBoundingClientRect(); const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1), view); const hit = ray.intersectObjects(meshes, true)[0]; if (hit) { let node: THREE.Object3D | null = hit.object; while (node && node.userData.index === undefined) node = node.parent; if (node) onSelect(node.userData.index as number); } };
    element.addEventListener('pointerdown', pointerDown); element.addEventListener('pointerup', pointerUp);
    renderer.setAnimationLoop(() => { controls.update(); camera.current = { position: view.position.toArray() as CameraState['position'], target: controls.target.toArray() as CameraState['target'] }; renderer.render(scene, view); });
    return () => { renderer.setAnimationLoop(null); observer.disconnect(); element.removeEventListener('pointerdown', pointerDown); element.removeEventListener('pointerup', pointerUp); controls.dispose(); meshes.forEach(group => group.traverse(node => { if (node instanceof THREE.Mesh) { node.geometry.dispose(); const materials = Array.isArray(node.material) ? node.material : [node.material]; materials.forEach(m => m.dispose()); } })); renderer.dispose(); };
  }, [venue, preview, selected, camera, onSelect, sceneLight, resetCamera]);
  return <canvas ref={canvas} className="scene" aria-label="3D venue scene" />;
}

// Render one offline thumbnail and immediately release its WebGL resources.
export function renderThumbnail(venue: Venue): string {
  if (!validateVenueAsset(venue)) throw new Error('Invalid venue');
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(64, 64); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(venue.background);
  const view = new THREE.PerspectiveCamera(45, 1, .1, 100); view.position.set(9, 8, 13); view.lookAt(0, 1, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6d645b, 2)); const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(5,10,7); scene.add(sun);
  for (const light of venue.lighting || []) { const point = new THREE.PointLight(light.color, light.intensity * 10, light.distance); point.position.fromArray(light.at); scene.add(point); }
  const groups = venue.objects.map((object, index) => objectGroup(object, index, false)); groups.forEach(group => scene.add(group));
  renderer.render(scene, view); const result = renderer.domElement.toDataURL('image/png');
  groups.forEach(group => group.traverse(node => { if (node instanceof THREE.Mesh) { node.geometry.dispose(); const materials = Array.isArray(node.material) ? node.material : [node.material]; materials.forEach(material => material.dispose()); } }));
  renderer.dispose(); renderer.forceContextLoss(); return result;
}
