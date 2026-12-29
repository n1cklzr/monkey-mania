import { T } from './kit.js';
import { makeShip, SEATS } from './ship.js';
import { Monkey, GESTURES } from './monkey.js';
await document.fonts.load('20px Lilita');
document.getElementById('ui').innerHTML = '<div>Monkey Mania<small>3D rebuild in progress. Tap a monkey.</small></div>';
const canvas = document.getElementById('view'), r = new T.WebGLRenderer({ canvas, antialias: true }), scene = new T.Scene(), ship = makeShip(), cast = [];
r.shadowMap.enabled = true; scene.add(ship.root);
for (const k in SEATS) { const m = new Monkey(k), s = SEATS[k]; m.root.position.set(s.x, 0, s.z); m.root.rotation.y = s.yaw; scene.add(m.root); cast.push(m); }
const cam = new T.PerspectiveCamera(50, 1, 0.05, 100); cam.layers.enableAll();
const fit = () => { r.setPixelRatio(Math.min(devicePixelRatio, 1.75)); r.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1.4 ? 75 : 50; cam.updateProjectionMatrix(); };
addEventListener('resize', fit); fit();
const names = Object.keys(GESTURES); let mx = 0, my = 0;
addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });
addEventListener('pointerdown', (e) => {
  const ray = new T.Raycaster(); ray.layers.enableAll(); ray.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam);
  const h = ray.intersectObjects(cast.map((m) => m.root), true)[0], who = h && cast.find((m) => m.role === h.object.userData.monkey); let o = h?.object; while (o && !o.userData.monkey) o = o.parent;
  const m = who || (o && cast.find((c) => c.role === o.userData.monkey)); if (m) { m.poke(); m.gesture(names[Math.floor(Math.random() * names.length)]); }
});
let last = performance.now();
r.setAnimationLoop((now) => { const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000; last = now; cam.position.set(0.3 + mx * 1.2 + Math.sin(t * 0.3) * 0.2, 2.1 - my * 0.5, 3.0); cam.lookAt(-0.2, 1.35, -1.3); for (const m of cast) { m.look = [mx * 0.7, my * 0.4]; m.tick(dt); } ship.tick(t, dt); r.render(scene, cam); });
