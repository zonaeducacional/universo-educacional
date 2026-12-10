import * as T from './vendor/three.module.min.js';

function randomFrom(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255,255,255,1)');
  fade.addColorStop(.22, 'rgba(255,255,255,.83)');
  fade.addColorStop(.54, 'rgba(255,255,255,.24)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(canvas);
}

function points(positions, options) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  return new T.Points(geometry, new T.PointsMaterial(options));
}

export function createSpace(host, markerLayer, zoomIn, zoomOut) {
  const renderer = new T.WebGLRenderer({antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.55));
  host.append(renderer.domElement);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(43, 1, .1, 180);
  const sun = new T.DirectionalLight('#fff0e1', 3.3);
  sun.position.set(-5, 7, 10);
  scene.add(sun, new T.HemisphereLight('#c3c6fa', '#202755', 2));
  const glow = glowTexture();
  const sphere = new T.SphereGeometry(1, 40, 28);
  const projected = new T.Vector3();
  const ray = new T.Raycaster();
  const cursor = new T.Vector2();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let contents = new T.Group();
  scene.add(contents);
  let targets = [];
  let moving = [];
  let mode = 'galaxy';
  let azimuth = 0;
  let elevation = 0;
  let zoom = 1;
  let pointer;
  let width = 1;
  let height = 1;
  let onScreen = true;
  let dirty = true;
  const random = randomFrom(2814);

  const stars = [];
  for (let i = 0; i < 1900; i++) {
    const angle = random() * Math.PI * 2;
    const polar = Math.acos(2 * random() - 1);
    const radius = 45 + random() * 70;
    stars.push(radius * Math.sin(polar) * Math.cos(angle), radius * Math.cos(polar), radius * Math.sin(polar) * Math.sin(angle));
  }
  scene.add(points(stars, {map:glow, size:.37, color:'#bacdff', transparent:true, opacity:.78, depthWrite:false, blending:T.AdditiveBlending}));

  function halo(parent, color, diameter, opacity) {
    const sprite = new T.Sprite(new T.SpriteMaterial({map:glow, color, transparent:true, opacity, depthWrite:false, blending:T.AdditiveBlending}));
    sprite.scale.set(diameter, diameter, 1);
    parent.add(sprite);
  }

  function galaxy(color, seed) {
    const model = new T.Group();
    const cloud = [];
    const sample = randomFrom(seed);
    for (let i = 0; i < 3100; i++) {
      const radius = Math.pow(sample(), 1.5) * 2.08;
      const twist = radius * 2.8 + (i % 3) * Math.PI * 2 / 3 + (sample() - .5) * (.5 + radius * .41);
      cloud.push(Math.cos(twist) * radius, Math.sin(twist) * radius * .53 + (sample() - .5) * .2, (sample() - .5) * .53);
    }
    const core = new T.Group();
    core.add(points(cloud, {map:glow, size:.105, color, transparent:true, opacity:.62, depthWrite:false, blending:T.AdditiveBlending}));
    model.add(core);
    halo(model, color, 2.5, .30);
    halo(model, '#fff2db', .85, .73);
    moving.push((time) => { core.rotation.z = time * .11 + seed * .5; });
    return model;
  }

  function planetMap(color, seed) {
    const map = document.createElement('canvas');
    map.width = 256;
    map.height = 128;
    const context = map.getContext('2d');
    const image = context.createImageData(256, 128);
    const base = new T.Color(color);
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 256; x++) {
        const longitude = x / 256 * Math.PI * 2;
        const wave = Math.sin(longitude * 3 + y * .13 + seed) * 4 + Math.cos(longitude * 5 - y * .06) * 2;
        const pattern = .58 + Math.sin((y + wave) * .26 + seed) * .17 + Math.sin((y + wave) * .83) * .085
          + Math.sin(longitude * 21 + y * .81) * .044;
        const index = (y * 256 + x) * 4;
        image.data[index] = 255 * Math.min(1, base.r * pattern + .12);
        image.data[index + 1] = 255 * Math.min(1, base.g * pattern + .14);
        image.data[index + 2] = 255 * Math.min(1, base.b * pattern + .18);
        image.data[index + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    const texture = new T.CanvasTexture(map);
    texture.colorSpace = T.SRGBColorSpace;
    return texture;
  }

  function planet(color, radius, seed) {
    const model = new T.Group();
    const body = new T.Mesh(sphere, new T.MeshStandardMaterial({map:planetMap(color, seed), roughness:1}));
    body.scale.setScalar(radius);
    body.rotation.z = .16;
    model.add(body);
    halo(model, color, radius * 3.4, .32);
    if (seed % 3 === 0) {
      const ring = new T.Mesh(new T.RingGeometry(radius * 1.3, radius * 1.71, 80), new T.MeshBasicMaterial({
        color, transparent:true, opacity:.39, side:T.DoubleSide, depthWrite:false,
      }));
      ring.rotation.set(1.17, -.16, .2);
      model.add(ring);
    }
    moving.push((time) => { body.rotation.y = time * .20 + seed; });
    return model;
  }

  function dispose() {
    scene.remove(contents);
    contents.traverse((object) => {
      if (object.geometry && object.geometry !== sphere) object.geometry.dispose();
      const material = object.material;
      if (!material) return;
      if (material.map && material.map !== glow) material.map.dispose();
      material.dispose();
    });
    contents = new T.Group();
    scene.add(contents);
    moving = [];
    targets = [];
    markerLayer.replaceChildren();
  }

  function register(model, item, radius, labelOffset) {
    const hit = new T.Mesh(sphere, new T.MeshBasicMaterial({visible:false}));
    hit.scale.setScalar(radius);
    model.add(hit);
    const label = document.createElement(item.url ? 'a' : 'button');
    label.className = 'marker';
    label.textContent = item.name;
    label.title = item.name;
    label.setAttribute('aria-label', item.name);
    if (item.url) {
      label.href = item.url;
      label.target = '_blank';
      label.rel = 'noopener';
    } else {
      label.type = 'button';
      label.addEventListener('click', item.run);
    }
    markerLayer.append(label);
    targets.push({model, item, hit, label, labelOffset});
  }

  function show(next, items, color) {
    dispose();
    mode = next;
    azimuth = 0;
    elevation = 0;
    zoom = 1;
    if (mode === 'satellite') {
      const world = planet(color, 2.35, 9);
      contents.add(world);
      const angles = items.length === 1 ? [0.15] : items.length === 2 ? [.3, 3.4] : [.3, 2.42, 4.48];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const model = planet(item.color, .44, i + 1);
        const orbit = new T.EllipseCurve(0, 0, 4.23, 3.35, 0, 2 * Math.PI);
        if (i === 0) {
          const vertices = orbit.getPoints(120).map((p) => new T.Vector3(p.x, p.y, -.55));
          contents.add(new T.LineLoop(new T.BufferGeometry().setFromPoints(vertices),
            new T.LineBasicMaterial({color:'#626f9b', transparent:true, opacity:.74})));
        }
        moving.push((time) => {
          const angle = angles[i] + Math.sin(time * .4) * .19;
          model.position.set(Math.cos(angle) * 4.23, Math.sin(angle) * 3.35, .25);
        });
        contents.add(model);
        register(model, item, .65, .58);
      }
    } else {
      const columns = mode === 'galaxy' ? 3 : 4;
      const gap = mode === 'galaxy' ? 4.65 : 3.82;
      const firstRow = Math.min(items.length, columns);
      const secondRow = Math.max(0, items.length - columns);
      items.forEach((item, index) => {
        const model = mode === 'galaxy' ? galaxy(item.color, index + 7) : planet(item.color, .78 + index % 3 * .105, index);
        const count = index < columns ? firstRow : secondRow;
        model.position.set((index % columns - (count - 1) / 2) * gap,
          secondRow ? (index < columns ? 1.84 : -1.84) : 0, index % 2 ? -.55 : 0);
        contents.add(model);
        register(model, item, mode === 'galaxy' ? 1.3 : 1.1, mode === 'galaxy' ? 1.15 : 1.18);
      });
      halo(contents, mode === 'galaxy' ? '#576de5' : color, 19, .17);
    }
    dirty = true;
  }

  function resize() {
    width = Math.max(1, host.clientWidth);
    height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    dirty = true;
  }
  new ResizeObserver(resize).observe(host);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    dirty = true;
  }).observe(host);

  function adjust(amount) {
    zoom = T.MathUtils.clamp(zoom + amount, .58, 1.75);
    dirty = true;
  }
  zoomIn.addEventListener('click', () => adjust(.15));
  zoomOut.addEventListener('click', () => adjust(-.15));
  host.addEventListener('wheel', (event) => {
    if (event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    adjust(-Math.sign(event.deltaY) * .085);
  }, {passive:false});

  function at(clientX, clientY) {
    const rect = host.getBoundingClientRect();
    cursor.set((clientX - rect.left) / width * 2 - 1, 1 - (clientY - rect.top) / height * 2);
    ray.setFromCamera(cursor, camera);
    const hit = ray.intersectObjects(targets.map((target) => target.hit), false)[0];
    return hit && targets.find((target) => target.hit === hit.object);
  }
  host.addEventListener('pointerdown', (event) => {
    if (pointer || event.button !== 0) return;
    host.setPointerCapture(event.pointerId);
    pointer = {id:event.pointerId, x:event.clientX, y:event.clientY, moved:false};
  });
  host.addEventListener('pointermove', (event) => {
    if (!pointer) {
      host.style.cursor = at(event.clientX, event.clientY) ? 'pointer' : 'grab';
      return;
    }
    if (pointer.id !== event.pointerId) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (!pointer.moved && Math.hypot(dx, dy) < 6) return;
    azimuth = T.MathUtils.clamp(azimuth - dx * .004, -.93, .93);
    elevation = T.MathUtils.clamp(elevation + dy * .004, -.57, .57);
    Object.assign(pointer, {x:event.clientX, y:event.clientY, moved:true});
    dirty = true;
  });
  host.addEventListener('pointerup', (event) => {
    if (pointer?.id !== event.pointerId) return;
    const click = !pointer.moved;
    pointer = null;
    if (click) {
      const target = at(event.clientX, event.clientY);
      if (target?.item.url) target.label.click();
      else target?.item.run();
    }
  });
  for (const type of ['pointercancel','lostpointercapture']) host.addEventListener(type, () => { pointer = null; });

  const clock = new T.Clock();
  renderer.setAnimationLoop(() => {
    if (!onScreen || (reduced.matches && !dirty)) return;
    const time = reduced.matches ? 0 : clock.getElapsedTime();
    const base = mode === 'satellite' ? 15.3 : 17;
    const distance = Math.max(base, (mode === 'planet' ? 17.8 : 15.6) / camera.aspect) / zoom;
    camera.position.set(distance * Math.sin(azimuth) * Math.cos(elevation),
      distance * Math.sin(elevation), distance * Math.cos(azimuth) * Math.cos(elevation));
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    for (const update of moving) update(time);
    renderer.render(scene, camera);
    for (const {model, label, labelOffset} of targets) {
      projected.copy(model.position);
      projected.y -= labelOffset;
      projected.project(camera);
      const x = (projected.x + 1) * width / 2;
      const y = (1 - projected.y) * height / 2;
      label.hidden = x < 29 || x > width - 29 || y < 42 || y > height - 49 || projected.z > 1;
      const inset = label.offsetWidth / 2 + 5;
      label.style.left = `${T.MathUtils.clamp(x, inset, width - inset)}px`;
      label.style.top = `${y}px`;
    }
    dirty = false;
  });
  return { show };
}
