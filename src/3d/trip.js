/* ---------- the trip on the home page: one truck, one night, moved by the scrollbar ----------
   pose(p) sets the whole scene from a number between 0 and 1, so any point can be reached directly and scrolling back undoes everything. */
const ROAD3 = (() => {
  const T = window.THREE_, ease = t => t * t * t * (t * (t * 6 - 15) + 10), seg = (p, a, b) => ease(clamp3((p - a) / (b - a)));
  // a track is a list of [p, value]; values are numbers or lists of numbers
  const at_ = (tr, p, even) => { if (p <= tr[0][0]) return tr[0][1]; for (let i = 1; i < tr.length; i++) if (p <= tr[i][0]) { const [a, x] = tr[i - 1], [b, y] = tr[i], t = even ? (p - a) / (b - a) : ease((p - a) / (b - a)); return Array.isArray(x) ? x.map((v, k) => mix3(v, y[k], t)) : mix3(x, y, t); } return tr[tr.length - 1][1]; };
  const SHOTS = [0, .3, .385, .55, .725, .96]; // where each text is read; also the still pictures for reduced motion
  const STEP_AT = [0, .1, .2, .345, .42, .5, .85, .89, .92, .955]; // where each of the ten steps begins
  let W = null, slot = null, raf = 0, shown = -1, idle = 0, last = 0, size = '', dead = !T, quality = 1, slow = 0, ptr = [0, 0], look = [0, 0];
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* camera: az 0 looks at the truck's right side, 90 from behind, negative from the front. w and h are the metres that must fit, x and y place the target on the screen, f is the aperture */
  const cam = tall => [
    [0, { az: 40, el: 5.5, fov: 26, w: tall ? 11 : 21, h: tall ? 17 : 11.6, t: [tall ? -10 : -7.2, 1.2, 0], x: .5, y: tall ? .63 : .62, f: .75 }],
    [.05, { az: 41, el: 5.5, fov: 26, w: tall ? 11 : 20.6, h: tall ? 17 : 11.4, t: [tall ? -10 : -7.2, 1.2, 0], x: .5, y: tall ? .63 : .62, f: .75 }],
    [.15, { az: 54, el: 8, fov: 26, w: tall ? 7.6 : 12.5, h: tall ? 12 : 7.6, t: [-8.4, 1.9, 0], x: .5, y: tall ? .5 : .56, f: .9 }],
    [.21, { az: 46, el: 7, fov: 26, w: tall ? 9.5 : 15, h: tall ? 13 : 9, t: [-6.8, 1.9, 0], x: .5, y: tall ? .5 : .56, f: .8 }],
    [.28, { az: 5, el: 2.4, fov: 20, w: tall ? 18 : 25, h: 11.6, t: [-.5, 0, 0], x: .5, y: tall ? .385 : .47, f: .7 }],
    [.335, { az: -2, el: 2.4, fov: 20, w: tall ? 18 : 24.4, h: 11.4, t: [-.5, 0, 0], x: .5, y: tall ? .385 : .47, f: .7 }],
    [.36, { az: -44, el: 3.4, fov: 26, w: tall ? 11.5 : 18, h: tall ? 12 : 10.6, t: [tall ? 3 : 2.4, 0, 0], x: .5, y: tall ? .385 : .47, f: .8 }],
    [.425, { az: -49, el: 3.4, fov: 26, w: tall ? 11.2 : 17.4, h: tall ? 12 : 10.4, t: [tall ? 3 : 2.4, 0, 0], x: .5, y: tall ? .385 : .47, f: .8 }],
    [.515, { az: tall ? 90 : 4, el: 80, fov: 26, w: tall ? 9.4 : 21.5, h: tall ? 30 : 13.8, t: [-.5, 2, 0], x: .5, y: tall ? .4 : .69, f: .8 }],
    [.6, { az: tall ? 90 : 9, el: 78, fov: 26, w: tall ? 9.4 : 22.5, h: tall ? 31 : 14.4, t: [-.5, 2, 0], x: .5, y: tall ? .4 : .69, f: .8 }],
    [.69, { az: 88, el: 17, fov: 38, w: tall ? 24 : 50, h: tall ? 52 : 32, t: [2, 3, 2.4], x: .5, y: tall ? .58 : .62, f: .6 }],
    [.78, { az: 92, el: 14, fov: 38, w: tall ? 25 : 54, h: tall ? 55 : 34, t: [2, 3, 2.4], x: .5, y: tall ? .58 : .62, f: .6 }],
    [.9, { az: 86, el: 8, fov: 34, w: tall ? 7.6 : 16, h: tall ? 16 : 13, t: [-8, 1.6, tall ? .6 : .4], x: .5, y: tall ? (innerHeight < 720 ? .79 : .72) : .75, f: .6 }],
    [1, { az: 84, el: 6, fov: 34, w: tall ? 9 : 19, h: tall ? 19 : 16, t: [-8, 1.6, tall ? .6 : .4], x: .5, y: tall ? (innerHeight < 720 ? .79 : .72) : .75, f: .6 }]].map(([p, k]) => [p, [k.az, k.el, k.fov, Math.log(k.w), Math.log(k.h), ...k.t, k.x, k.y, k.f]]);
  const C = (...l) => l.flatMap(s => lin3(s));
  const LOOK = {
    // zenith, horizon, glow around the light
    sky: [[0, C('#0a1428', '#35506e', '#a8572a')], [.42, C('#0a1428', '#35506e', '#a8572a')], [.52, C('#0a1222', '#2b3f58', '#8a4824')], [.66, C('#04060c', '#141c2b', '#3a2413')], [.79, C('#04060c', '#141c2b', '#3a2413')], [.87, C('#33587f', '#c99a77', '#e08a45')], [1, C('#4a7299', '#e0b48a', '#f0a050')]],
    glow: [[.42, .9], [.66, .6], [.79, .6], [.88, 1.1]],
    glowAt: [[.5, [1, .02, -.55]], [.7, [1, .05, .16]]],
    sun: [[0, [-.42, .8, .62, 1.5]], [.24, [-.5, .85, .6, 1.5]], [.29, [-.15, .8, .75, 1.7]], [.36, [.6, .75, .7, 1.6]], [.425, [.6, .75, .7, 1.6]], [.5, [-.5, .75, .5, 3.4]], [.6, [-.5, .75, .45, 3]], [.68, [-.3, 1, .3, .16]], [.79, [-.3, 1, .3, .16]], [.88, [.8, .3, .38, 3.6]], [1, [.8, .34, .38, 4.6]]],
    sunc: [[.42, [.80, .89, 1]], [.52, [1, .84, .66]], [.6, [.95, .86, .8]], [.68, [.6, .74, 1]], [.79, [.6, .74, 1]], [.88, [1, .68, .38]], [1, [1, .74, .46]]],
    amb: [[.42, .62], [.52, 1.1], [.6, 1], [.67, .34], [.8, .34], [.88, .8], [1, .95]],
    night: [[.54, 0], [.67, 1], [.8, 1], [.88, 0]],
    haze: [[.42, .0045], [.55, .0034], [.67, .0034], [.8, .0032], [.88, .0021], [1, .0018]],
    expo: [[.42, 1.25], [.52, 1.2], [.67, 1.3], [.8, 1.25], [.89, .92], [1, .94]],
    bloom: [[.42, .4], [.66, .55], [.8, .5], [.88, .3]],
    shade: [[.42, [.84, .97, 1.18]], [.6, [.9, .97, 1.12]], [.79, [.88, .97, 1.16]], [.89, [.94, .97, 1.08]]],
    lit: [[.42, [1.06, 1, .93]], [.79, [1.05, 1, .92]], [.89, [1.05, 1, .93]]],
    dist: [[.425, 0], [.5, 95], [.6, 240], [.68, 520], [.78, 690], [.88, 1400], [1, 1640]]
  };

  function build(km, to) {
    const small = Math.min(innerWidth, innerHeight) < 600, r = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    r.toneMapping = T.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false; r.domElement.setAttribute('aria-hidden', 'true');
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(20, 1, 1, 6000), k3 = tools3(T, r), film = film3(T, r, small), { box, soft, kit, std, font, paint } = k3;
    scene.fog = new T.FogExp2('#000', .003);

    /* what paint, glass and chrome reflect: long lamps over the yard, or a low sun over fields */
    const envs = [[['#0d1a2e', 1.0, 60, 30, 60, 0, 12, 0], ['#dfeaff', 7, 30, .2, 2.2, 0, 17, 9], ['#dfeaff', 4.5, 34, 2.6, .2, 0, 9, 24], ['#ffb469', 7, 40, 1.4, .2, 0, 6.5, -20], ['#ffb469', 3, .2, 3, 22, -24, 6, 0], ['#7fa6d8', 2.2, .2, 6, 30, 26, 9, 0], ['#15171b', 1, 58, .2, 58, 0, -2.6, 0]], [['#8aa6c4', 1.1, 60, 40, 60, 0, 16, 0], ['#f3c79a', 1.5, 58, 9, 58, 0, 2, 0], ['#ffd9a4', 16, .2, 5, 12, 27, 6, 10], ['#cfe0f2', 2.2, 40, .2, 30, 0, 33, 0], ['#40382a', 1, 58, .2, 58, 0, -2.6, 0]]].map(list => { const es = new T.Scene(); list.forEach(([c, k, a, b, d, x, y, z]) => { const m = new T.Mesh(box(a, b, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); es.add(m); }); const pm = new T.PMREMGenerator(r), t = pm.fromScene(es, .015).texture; pm.dispose(); return t; });

    const sun = new T.DirectionalLight('#fff', 2); sun.castShadow = true; sun.shadow.mapSize.set(small ? 1024 : 3072, small ? 1024 : 3072); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 14, bottom: -14, near: 1, far: 90 }); sun.shadow.bias = -.0003; sun.shadow.normalBias = .025; sun.shadow.radius = 2.2; scene.add(sun, sun.target);
    const door = new T.PointLight('#ffb164', 0, 40, 1.8), hold = new T.PointLight('#ffc98a', 0, 9, 1.6), wall = new T.PointLight('#ffa552', 0, 46, 1.7); scene.add(door, hold, wall);

    const sky = sky3(T, k3, scene), mt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), mirror = { texture: mt.texture, matrix: new T.Matrix4() }, mc = new T.PerspectiveCamera();
    const ground = ground3(T, k3, scene, sky, mirror), U = ground.u; Object.assign(U, { uHaze: { value: 0 }, uAmb: { value: new T.Vector3() }, uSunC: { value: new T.Vector3() }, uSun: { value: new T.Vector3() } });
    const { truck, roof, doors, roll, M, redraw } = truck3(k3), load = load3(k3, M, to), fork = lift3(k3, M); truck.add(load.load); scene.add(truck, load.last, fork.lift);
    const yard = yard3(T, k3, scene, load, M), side = roadside3(T, k3, scene, U, M, small, to), cars = traffic3(T, k3, scene, small), far = distance3(T, k3, scene, sky, k3.noiseT);

    /* the city behind the yard, already lit for the evening */
    const line = []; for (let i = 0; i < 90; i++) { const z = -70 - Math.pow(k3.rnd(), 1.3) * 240, x = -260 + k3.rnd() * 560, h = 12 + Math.pow(k3.rnd(), 2) * 46 * (1 + -z / 260); line.push(new T.Matrix4().compose(new T.Vector3(x, h / 2, z), new T.Quaternion(), new T.Vector3(12 + k3.rnd() * 14, h, 12 + k3.rnd() * 12))); } for (let i = 0; i < 46; i++) { const x = -110 - Math.pow(k3.rnd(), 1.3) * 230, z = -160 + k3.rnd() * 330, h = 10 + Math.pow(k3.rnd(), 2) * 60; line.push(new T.Matrix4().compose(new T.Vector3(x, h / 2, z), new T.Quaternion(), new T.Vector3(12 + k3.rnd() * 10, h, 12 + k3.rnd() * 12))); }
    const lineM = towers3(T, { ...U, uCity: { value: new T.Vector2(-1e5, 1e5) }, uNight: { value: .85 } }, k3), town = new T.InstancedMesh(box(1, 1, 1), lineM, line.length); line.forEach((m, i) => town.setMatrixAt(i, m)); town.frustumCulled = false; yard.g.add(town);

    /* the kilometre stone that says how far there is to go */
    const signT = paint(512, 720, (g, w, h) => { g.fillStyle = '#efece3'; g.fillRect(0, 0, w, h); g.fillStyle = '#f5ae00'; g.fillRect(0, 0, w, 260); g.fillStyle = '#171717'; g.textAlign = 'center'; g.font = `600 ${to.length > 7 ? 76 : 104}px ${font}`; g.fillText(to, w / 2, 400, w - 60); g.font = `600 156px ${font}`; g.fillText(km.toLocaleString('en-IN'), w / 2, 572, w - 60); g.font = `500 64px ${font}`; g.fillText('km', w / 2, 656); });
    const stone = new T.Group(), ss = new T.Shape(); ss.moveTo(-.4, .02); ss.lineTo(-.4, .74); ss.absarc(0, .74, .4, Math.PI, 0, true); ss.lineTo(.4, .02); const sf = new T.Mesh(new T.ShapeGeometry(ss, 24), std('#fff', .8, 0, { map: signT })), su = sf.geometry.attributes; for (let i = 0; i < su.position.count; i++) su.uv.setXY(i, (su.position.getX(i) + .4) / .8, su.position.getY(i) / 1.14); sf.position.z = .125; const sb = new T.Mesh(side.slabS(.84, 1.16, .2), std('#dcd8cd', .85)); sb.castShadow = true; stone.add(sb, sf); scene.add(stone);

    /* the layer nearest the lens */
    const pile = (layers, bollard) => { const g = new T.Group(), k = kit(), at = []; load.pallet(k, 0, 0, 0); if (layers > 3) load.pallet(k, 0, 1.55, 0); for (let l = 0; l < layers; l++) for (const a of [1, -1]) for (const b of [1, -1]) if (l < layers - 1 || a > 0) at.push([a * .268, .37 + l * .47 + (l > 2 ? .14 : 0), b * .268]); if (bollard) k.add(yard.str, k3.rod(.1, 1.1, 18), -1.0, .55, -.9).add(yard.str, new T.SphereGeometry(.1, 18, 10), -1.0, 1.1, -.9); k.to(g); const c = new T.InstancedMesh(box(.525, .462, .525), load.cm, at.length), m = new T.Matrix4(); at.forEach(([x, y, z], i) => { c.setMatrixAt(i, m.makeTranslation(x, y, z)); c.setColorAt(i, new T.Color(['#b98652', '#c79a66', '#a57443'][i % 3])); }); g.add(c); g.traverse(o => { o.castShadow = false; }); g.rotation.y = .5; scene.add(g); return g; }, nearL = pile(6), nearR = pile(4, true);
    // they stand just inside the edges of the first picture, whatever the width of the window, and slide out as the camera moves in
    function edges(p) { const c = W.keys[0][1], az = c[0] * Math.PI / 180, el = c[1] * Math.PI / 180, th = Math.tan(c[2] * Math.PI / 360), D = Math.max(Math.exp(c[3]) / (2 * th * camera.aspect), Math.exp(c[4]) / (2 * th)), hw = 12 * th * camera.aspect, X = c[5] - Math.sin(az) * Math.cos(el) * D, Z = c[7] + Math.cos(az) * Math.cos(el) * D, out = seg(p, .03, .1) * 5, put = (g, side, d, l) => { g.position.set(X + Math.sin(az) * d + Math.cos(az) * side * l, 0, Z - Math.cos(az) * d + Math.sin(az) * side * l); g.visible = p < .1; }; put(nearL, -1, 12, hw + (W.tall ? .55 : .06) + out); put(nearR, 1, 12.6, hw * 1.05 + (W.tall ? .6 : .1) + out); }

    const pics = [...redraw, load.stT, signT, ...yard.redraw]; document.fonts && document.fonts.load(`600 40px ${font}`).then(() => { pics.forEach(t => t.redraw()); last = 0; wake(); }).catch(() => {});
    r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; flat(); });
    // the yard is lit by its own lamps, so only the truck and the forklift need a shadow; layer 1 is left out of the reflection
    yard.g.traverse(o => { o.castShadow = false; }); camera.layers.enable(1); [load.load, ...side.tiles].forEach(g => g.traverse(o => o.layers.set(1)));
    const v3 = new T.Vector3(), q3 = new T.Vector3(), lum = (m, k) => m.color.copy(m.userData.base).multiplyScalar(k), sheen = [];
    const grade = { t: 0 };

    /* ---------- the whole scene at one moment ---------- */
    function pose(p, extra, mx = 0, my = 0) {
      const base = at_(LOOK.dist, p, true), dist = base + extra, sk = at_(LOOK.sky, p), nt = at_(LOOK.night, p), sn = at_(LOOK.sun, p), sc = at_(LOOK.sunc, p), am = at_(LOOK.amb, p), hz = at_(LOOK.haze, p), dawn = seg(p, .81, .89), inYard = p < .58, onRoad = p > .43, home = 1 - seg(p, .43, .5);
      sky.u.a.value.set(sk[0], sk[1], sk[2]); sky.u.b.value.set(sk[3], sk[4], sk[5]); const gk = at_(LOOK.glow, p); sky.u.g.value.set(sk[6], sk[7], sk[8]).multiplyScalar(gk); v3.set(...at_(LOOK.glowAt, p)).normalize(); sky.u.s.value.copy(v3); sky.u.disc.value = dawn; sky.u.cloud.value = mix3(.5, 1, dawn); sky.u.stars.value = 1 - dawn;
      scene.fog.color.setRGB(sk[3], sk[4], sk[5]); scene.fog.density = hz; U.uHaze.value = hz; U.uDist.value = dist; U.uBase.value = base; U.uNight.value = nt; U.uWet.value = mix3(1, .22, seg(p, .42, .47)) * (1 - dawn * .8); U.uLamp.value = inYard ? 1 : 0; side.uSunV.value.copy(sky.u.s.value); side.uSunK.value.set(1, .7, .4).multiplyScalar(dawn * 3.2);
      v3.set(sn[0], sn[1], sn[2]).normalize(); sun.position.copy(v3).multiplyScalar(44); sun.intensity = sn[3]; sun.color.setRGB(...sc); U.uSun.value.copy(v3); U.uSunC.value.set(...sc).multiplyScalar(sn[3] * .32); U.uAmb.value.set(sk[3], sk[4], sk[5]).multiplyScalar(am * 1.1); scene.environment = envs[p < .82 ? 0 : 1]; scene.environmentIntensity = am;

      // loading
      const up = seg(p, .055, .1), go_ = seg(p, .1, .145), down = seg(p, .145, .155), back = seg(p, .16, .215), F = BOX3.F, fy = mix3(.1, F + .16, up) - down * .09, fx = mix3(-13.6, -8.16, go_) - back * 26, inTruck = p > .15;
      fork.lift.visible = p < .23; fork.lift.position.set(fx, 0, .58); fork.carriage.position.y = fy - seg(p, .18, .21) * 1.1; fork.mast.position.y = 1.16 + Math.max(0, fork.carriage.position.y - .6) * .75; load.last.position.set(inTruck ? -7.555 : fx + .6, (inTruck ? F + .08 : fy + .025), .58);
      const dr = (1 - seg(p, .185, .235)) * 4.55; doors[0].rotation.y = dr; doors[1].rotation.y = -dr;
      const op = seg(p, .5, .545) * (1 - seg(p, .615, .66)) * 4.4; roof[0].rotation.x = op; roof[1].rotation.x = -op;
      stone.visible = p < .3; stone.position.set(W && W.tall ? -13.4 : -3.4, 0, W && W.tall ? 4.6 : 5.6); stone.rotation.y = -.62; edges(p);
      roll(dist / .52); yard.g.visible = p < .66; yard.g.position.x = -base; far.hills.forEach(x => { x.visible = p > .8; }); far.mist.visible = p > .82; far.mm.uniforms.k.value = dawn * .5; far.mm.uniforms.o.value = dist * .00006;

      // lamps
      lum(M.led, home * 5 + .04); lum(M.tail, .5 + home * 2.2 + nt * 5 + dawn * 2.4); lum(M.amber, .35 + home * 1.6 + nt * 3.4 + dawn * 1.2); const hd = seg(p, .325, .36); lum(M.head, .25 + hd * 15); lum(M.drl, .5 + hd * 7); U.uBeam.value = seg(p, .325, .36) * (1 - seg(p, .84, .9)) * mix3(.55, 1, nt); lum(yard.lamp, 6.5); lum(yard.tube, 7);
      door.position.set(-12 - base, 4.4, -13.2); door.intensity = inYard ? 150 * (1 - .97 * seg(p, .335, .36)) : 0; hold.position.set(-5.6, 3.7, 0); hold.intensity = home * (1 - seg(p, .19, .235)) * 16 + op * .8;
      const lampX = 16 - (dist % 32); if (inYard) { wall.position.set(-base, 5.9, -8.2); wall.color.set('#ffa552'); wall.intensity = 105 * (1 - .97 * seg(p, .335, .36)) * (1 - seg(p, .5, .56)); } else { wall.color.set('#ffdcae'); wall.position.set(lampX, 8.6, 4.2); wall.intensity = 170 * nt * clamp3((16 - Math.abs(lampX)) / 7) * (base > CITY3[0] && base < CITY3[1] ? 1 : 0); }

      // the road side
      const m_ = dist % TILE3; side.tiles.forEach(g => { g.position.x = g.userData.n * TILE3 - m_; }); const S = side.sets, high = p > .65 && p < .8, inTown = base > CITY3[0] - 260 && base < CITY3[1] + 60; S.green.forEach(x => { x.visible = !inTown || p > .8; }); S.grass.forEach((x, i) => { x.visible = !high && i < 3; }); S.town.forEach(x => { x.visible = inTown; }); S.rail.forEach(x => { x.visible = true; }); side.dots.visible = nt > .01; cars.set(dist, p > .49, nt);

      // camera: a small lean toward the pointer lets near things slide over far ones
      const c = at_(W.keys, p), az = (c[0] + mx * 2.2) * Math.PI / 180, el = Math.max(1.2, c[1] + my * 1.1) * Math.PI / 180, th = Math.tan(c[2] * Math.PI / 360), D = Math.max(Math.exp(c[3]) / (2 * th * camera.aspect), Math.exp(c[4]) / (2 * th)); camera.fov = c[2]; camera.near = Math.max(.4, D * .04); camera.updateProjectionMatrix();
      camera.position.set(c[5] - Math.sin(az) * Math.cos(el) * D, c[6] + Math.sin(el) * D, c[7] + Math.cos(az) * Math.cos(el) * D); camera.lookAt(c[5], c[6], c[7]); const e = camera.projectionMatrix.elements; e[8] = 1 - 2 * c[8]; e[9] = 2 * c[9] - 1; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.updateMatrixWorld(); sky.dome.position.copy(camera.position);
      const lo = p < .64 ? -100 : camera.position.x - 10, hi = p < .64 ? 100 : camera.position.x + 1000; side.tiles.forEach(g => { g.visible = onRoad && g.position.x + TILE3 > lo && g.position.x < hi; });

      // wet ground: draw the scene once more from below the floor
      const wet = p < .64 && quality > .5; U.uMir.value = wet ? 1 - .9 * seg(p, .335, .36) : 0; r.shadowMap.needsUpdate = true;
      if (wet) { q3.set(0, 0, -1).transformDirection(camera.matrixWorld); mc.position.set(camera.position.x, -camera.position.y, camera.position.z); mc.up.set(0, 1, 0).transformDirection(camera.matrixWorld); mc.up.y *= -1; mc.up.set(mc.up.x, mc.up.y, mc.up.z); mc.lookAt(mc.position.x + q3.x, mc.position.y - q3.y, mc.position.z + q3.z); mc.near = camera.near; mc.far = camera.far; mc.projectionMatrix.copy(camera.projectionMatrix); mc.projectionMatrix.elements[8] *= -1; mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert(); mc.updateMatrixWorld(); mc.matrixWorldInverse.copy(mc.matrixWorld).invert(); mirror.matrix.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse); ground.land.visible = false; r.setRenderTarget(mt); r.render(scene, mc); ground.land.visible = true; }
      Object.assign(grade, { focus: D, aperture: quality > .4 ? c[10] : 0, exposure: at_(LOOK.expo, p), bloom: at_(LOOK.bloom, p), shafts: dawn * .55, vig: mix3(.5, .3, dawn), foot: at_(W.keys.foot, p), footAt: at_(W.keys.footAt, p), headAt: at_(W.keys.headAt, p), head: at_(W.keys.head, p), shade: at_(LOOK.shade, p), lit: at_(LOOK.lit, p), sun: sky.u.s.value, ao: p > .62 && p < .84 ? 2.4 : .75 }); grade.t = (grade.t + 1.37) % 61;
      film.shoot(scene, camera, grade);
    }
    return { r, camera, pose, film, mt, side, keys: null, tall: false };
  }

  function flat() { cancelAnimationFrame(raf); raf = 0; if (slot) slot.closest('.run3').classList.add('flat'); document.body.dataset.tone = ''; }
  // the picture is darkened exactly where words sit, so they stay readable in any window; heights are measured from the page
  function shadeFor(h) {
    const top = slot.getBoundingClientRect().top, y = (q, side) => { const l = [...slot.closest('.run3').querySelectorAll(q)].filter(x => x.offsetWidth).map(x => x.getBoundingClientRect()[side] - top); return l.length ? 1 - (side === 'top' ? Math.min(...l) - 14 : Math.max(...l) + 14) / h : null; };
    const hero = y('.c-hero h1,.c-hero p,.c-hero .dm-btn', 'bottom') ?? .7, times = y('.c-times li', 'top') ?? .1, band = y('.c-band h2', 'top') ?? .45, steps = y('.c-steps li', 'top') ?? .45, lowB = y('.c-low p', 'bottom') ?? .6, lowT = y('.c-low h2', 'top') ?? .3, under = lowB < .5, L = under ? .78 : 0, H = under ? 0 : .6;
    return { foot: [[.04, .62], [.09, .1], [.25, .2], [.285, .8], [.33, .8], [.35, .86], [.43, .86], [.49, 0], [.525, L], [.61, L], [.65, 0]], footAt: [[.05, times], [.25, band], [.33, band], [.35, steps], [.44, steps], [.49, lowT]], head: [[.04, .64], [.1, 0], [.49, 0], [.525, H], [.61, H], [.65, 0]], headAt: [[.1, hero], [.45, lowB]] };
  }
  function fit() { const w = slot.clientWidth, h = slot.clientHeight, key = w + 'x' + h + '@' + quality; if (key === size || !w || !h) return; size = key; const dpr = Math.min(devicePixelRatio || 1, w < 720 ? 1.6 : 2, Math.sqrt(2.8e6 / (w * h))) * Math.sqrt(quality), X = Math.round(w * dpr), Y = Math.round(h * dpr); W.r.setPixelRatio(1); W.r.setSize(X, Y, false); W.film.size(X, Y); W.mt.setSize(X >> 1, Y >> 1); W.camera.aspect = w / h; W.side.px.value = Y / 2; W.tall = w / h < .85; W.keys = cam(W.tall); Object.assign(W.keys, shadeFor(h)); }
  const progress = () => { const b = slot.closest('.run3').getBoundingClientRect(); return { p: clamp3(-b.top / Math.max(1, b.height - innerHeight)), off: b.bottom < 70 }; };
  // the words, the milestone and the menu follow the same number
  function words(p) {
    const box_ = slot.closest('.run3'), still = calm(); box_.querySelectorAll('[data-a]').forEach(x => { const a = +x.dataset.a, b = +x.dataset.b, o = still ? (p >= a - .02 && p <= b + .02 ? 1 : 0) : Math.min(a <= 0 ? 1 : clamp3((p - a) / .018), b >= 1 ? 1 : clamp3((b - p) / .018)); x.style.opacity = o; x.style.visibility = o < .02 ? 'hidden' : 'visible'; x.style.setProperty('--rise', (1 - o) * (p < (a + b) / 2 ? 16 : -16) + 'px'); });
    const n = STEP_AT.filter(x => p >= x).length - 1, km = Math.round(+box_.dataset.km * clamp3((p - .43) / .49)), S_ = $('#hudk'), N_ = $('#huds'); if (S_ && S_.textContent !== km.toLocaleString('en-IN')) S_.textContent = km.toLocaleString('en-IN'); if (N_ && N_.dataset.n !== String(n)) { N_.dataset.n = n; N_.textContent = E.STEPS[n][0]; N_.previousElementSibling.textContent = `Step ${n + 1} of 10`; }
    const c = [...document.querySelectorAll('.chap [data-p]')], cur = c.filter(x => p >= +x.dataset.p - .07).pop(); c.forEach(x => x === cur && !progress().off ? x.setAttribute('aria-current', 'step') : x.removeAttribute('aria-current'));
    document.body.dataset.tone = p < .86 ? 'night' : 'dawn'; document.body.dataset.yard = p < .45 ? 1 : ''; document.body.dataset.end = p < .06 ? 'start' : p > .88 ? 'end' : '';
  }
  function tick(now) {
    raf = 0; if (!slot || !slot.isConnected || dead) return; const { p, off } = progress(); if (off) { document.body.dataset.tone = ''; document.body.dataset.end = ''; words_end(); return; }
    const still = calm(), gap = now - last, dt = Math.min(60, gap || 16); last = now; const goal = still ? SHOTS.reduce((a, b) => Math.abs(b - p) < Math.abs(a - p) ? b : a) : p;
    // if this machine cannot keep up, draw fewer pixels rather than fewer frames
    if (gap > 4 && gap < 250 && document.visibilityState === 'visible') { slow = gap > 24 ? slow + 1 : Math.max(0, slow - .5); if (slow > 22 && quality > .3) { quality = quality > .8 ? .66 : quality > .6 ? .45 : .28; slow = 0; } }
    shown = shown < 0 || still || Math.abs(goal - shown) > .3 ? goal : shown + (goal - shown) * (1 - Math.exp(-dt / 110)); if (Math.abs(goal - shown) < .00004) shown = goal; const roll_ = !still && shown > .5; if (roll_) idle += dt * .001 * 9 * seg(shown, .5, .56);
    const e = 1 - Math.exp(-dt / 260); look = still ? [0, 0] : look.map((v, i) => v + (ptr[i] - v) * e); const lean = Math.abs(look[0] - ptr[0]) + Math.abs(look[1] - ptr[1]) > .002 && !still;
    fit(); W.pose(shown, idle, ...look); words(shown); if (shown !== goal || roll_ || lean) wake();
  }
  const words_end = () => document.querySelectorAll('.chap [data-p]').forEach(x => x.dataset.p === 'desks' ? x.setAttribute('aria-current', 'step') : x.removeAttribute('aria-current'));
  function wake() { if (!raf && slot && !dead) raf = requestAnimationFrame(tick); }
  function mount() {
    slot = $('#stage3'); if (!slot) { cancelAnimationFrame(raf); raf = 0; delete document.body.dataset.tone; delete document.body.dataset.end; return; }
    const d = slot.closest('.run3').dataset; if (!W && !dead) try { W = build(+d.km, d.to); } catch (e) { console.warn('3D is not available, showing the still version', e); dead = true; }
    if (dead) return flat(); if (W.r.domElement.parentNode !== slot) slot.append(W.r.domElement); shown = -1; last = performance.now(); size = ''; tick(last);
  }
  addEventListener('scroll', wake, { passive: true }); addEventListener('resize', wake);
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || !slot) return; ptr = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; wake(); }, { passive: true });
  const go3 = p => { const b = document.querySelector('.run3'); if (b) scrollTo({ top: b.offsetTop + p * (b.offsetHeight - innerHeight), behavior: calm() ? 'auto' : 'smooth' }); };
  return { mount, wake, go: go3 };
})();
