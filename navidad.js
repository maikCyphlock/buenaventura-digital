// Escena navideña 3D estilo 16 bits detrás del titular de la landing.
// three.js renderiza a baja resolución (~360 px de ancho) con sombreado plano, y el CSS la escala pixelada.
import * as THREE from 'three';

function main(){
  const top = document.querySelector('.hero-top'), box = top && top.querySelector('.xmas');
  if(!box) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({antialias:false, powerPreference:'low-power'}); } catch(e){ return; }
  renderer.setPixelRatio(1);
  box.appendChild(renderer.domElement);

  const C = {sky:0x0b1033, fog:0x1a1a52, red:0xd4130e, redD:0x7a0b08,
    gold:0xf6c33b, green:0x1f8f4e, greenD:0x135f35, win:0xffd46b, winOff:0x45385c, white:0xffffff, brown:0x7a4a26, pink:0xff8fab, black:0x15101c};
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.sky);
  scene.fog = new THREE.Fog(C.fog, 30, 95);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.5, 300);
  const lam = (color, extra) => new THREE.MeshLambertMaterial(Object.assign({color, flatShading:true}, extra||{}));
  const basic = color => new THREE.MeshBasicMaterial({color});
  const add = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); (parent||scene).add(m); return m; };

  scene.add(new THREE.HemisphereLight(0x6d74c9, 0x1b1640, 1.6));
  const moonLight = new THREE.DirectionalLight(0xbfd0ff, 1.6); moonLight.position.set(-20, 30, 15); scene.add(moonLight);

  // estacionamiento: asfalto, acera con brocal amarillo y rayas
  add(new THREE.PlaneGeometry(220, 160).rotateX(-Math.PI/2), lam(0x2a2d3a), 0, 0, 0);
  add(new THREE.BoxGeometry(60, 0.25, 3), lam(0x8d8c99), 0, 0.12, 4.2);
  add(new THREE.BoxGeometry(60, 0.3, 0.35), lam(0xe0b93a), 0, 0.15, 5.8);
  for(let x=-27;x<=27;x+=3.4){ add(new THREE.BoxGeometry(0.15, 0.02, 4), basic(0xd8dbe8), x, 0.02, 10); add(new THREE.BoxGeometry(0.15, 0.02, 4), basic(0xd8dbe8), x, 0.02, 17); }
  [[-17,10],[-13.6,10],[20.4,17]].forEach(([x,z]) => add(new THREE.BoxGeometry(3.2, 0.02, 3.9), basic(0x2b5fcf), x+1.7, 0.015, z));

  // colinas y cielo
  for(let i=0;i<9;i++){ const h = add(new THREE.IcosahedronGeometry(14 + Math.random()*10, 0), lam(0x1d2458), -90 + i*22, -6, -70 - Math.random()*15); h.scale.y = 0.6; }
  add(new THREE.IcosahedronGeometry(4, 1), basic(0xfff1c2), -34, 30, -80);
  const starGeo = new THREE.BufferGeometry(), sp = [];
  for(let i=0;i<500;i++){ const a = Math.random()*Math.PI*2, e = 0.12 + Math.random()*1.3, r = 160; sp.push(Math.cos(a)*Math.cos(e)*r, Math.sin(e)*r*0.8, Math.sin(a)*Math.cos(e)*r - 40); }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({color:0xfff7c2, size:1, sizeAttenuation:false, fog:false}));
  scene.add(stars);

  // el centro comercial: ladrillo naranja, franjas azules, letrero azul en el techo
  const bc = document.createElement('canvas'); bc.width = 32; bc.height = 16;
  const bg = bc.getContext('2d'); bg.fillStyle = '#b5683a'; bg.fillRect(0,0,32,16);
  for(let r=0;r<4;r++) for(let c=-1;c<4;c++){ const x = c*8 + (r%2)*4;
    bg.fillStyle = ['#d98a54','#cf7f4a','#e0955f'][(r*3+c+9)%3]; bg.fillRect(x+1, r*4+1, 7, 3); }
  const brickTex = new THREE.CanvasTexture(bc); brickTex.magFilter = brickTex.minFilter = THREE.NearestFilter;
  brickTex.wrapS = brickTex.wrapT = THREE.RepeatWrapping; brickTex.colorSpace = THREE.SRGBColorSpace;
  const brick = (w, h) => { const t = brickTex.clone(); t.repeat.set(w/3, h/1.5); t.needsUpdate = true; return new THREE.MeshLambertMaterial({map:t}); };
  const blue = lam(0x1f5bd6), cope = lam(0xd9c27a);
  const mall = new THREE.Group(); scene.add(mall);
  function block3(x, w, h, d, z){                       // un tramo de ladrillo con sus franjas azules
    add(new THREE.BoxGeometry(w, h, d), brick(w, h), x, h/2, z - d/2, mall);
    [[0.9,0.35],[h*0.55,0.35],[h-0.9,0.8]].forEach(([y,t]) => add(new THREE.BoxGeometry(w+0.1, t, 0.12), blue, x, y, z+0.02, mall));
    add(new THREE.BoxGeometry(w+0.3, 0.3, d+0.3), cope, x, h+0.15, z - d/2, mall);
  }
  function label(w, h, bg, fg, txt, font){              // cartel pixelado con texto
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0,0,w,h);
    x.fillStyle = fg; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, w/2, h/2+1);
    const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({map:t});
  }
  const boxSign = (w, h, d, side, face, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, side, side, face, side]); m.position.set(x, y, z); mall.add(m); return m; };
  const blueD = lam(0x163f96), grey = lam(0x3a3533), concrete = lam(0xc4c8d0), glass = basic(0x1b2533);
  const winOn = basic(C.win), winOff = basic(0x6a5540), windows = [];

  // 1. Daka: fachada clara con cartel amarillo y arco azul
  add(new THREE.BoxGeometry(13, 7.5, 10), concrete, -25.5, 3.75, -2.5, mall);
  boxSign(12, 3.2, 0.4, lam(0xc9a90f), label(96, 26, '#f3d21b', '#1d3f9e', 'Daka', 'italic bold 22px Arial, sans-serif'), -25.5, 5.9, 2.7);
  add(new THREE.TorusGeometry(2.2, 0.45, 4, 10, Math.PI), blue, -28.5, 0, 3.3, mall);
  boxSign(3.2, 1.2, 0.2, lam(0xc9a90f), label(32, 12, '#f3d21b', '#1d3f9e', 'Daka', 'italic bold 10px Arial, sans-serif'), -28.5, 1.4, 3.1);
  for(let i=0;i<3;i++) windows.push(add(new THREE.PlaneGeometry(1.9, 2.4), winOn, -24 + i*2.1, 1.3, 2.53, mall));

  // 2. Entrada "Caña de Azúcar": bloque gris, cartel azul elevado y marquesina azul larga
  add(new THREE.BoxGeometry(14, 8.6, 10), lam(0x9aa0ad), -11.5, 4.3, -2.5, mall);
  add(new THREE.BoxGeometry(14.4, 1.6, 4), blue, -11.5, 8.9, 0.5, mall);
  boxSign(11, 2, 0.5, blueD, label(110, 20, '#2463d8', '#ffffff', 'Caña de Azucar', 'bold 15px "Trebuchet MS", Verdana, sans-serif'), -11.5, 8.9, 2.7);
  add(new THREE.BoxGeometry(32, 0.45, 4.2), lam(0x2a6ae6), -15, 4.4, 4.6, mall);          // marquesina
  add(new THREE.BoxGeometry(32, 0.9, 0.25), lam(0x3b7bf0), -15, 4.15, 6.75, mall);
  add(new THREE.BoxGeometry(32, 0.12, 4.2), lam(0xe8ecf5), -15, 4.12, 4.6, mall);         // plafón claro
  [-30, -20, -10, 0].forEach(x => add(new THREE.BoxGeometry(0.3, 4.2, 0.3), grey, x, 2.1, 6.4, mall));
  add(new THREE.PlaneGeometry(10, 3.4), glass, -11.5, 1.7, 2.52, mall);
  for(let i=0;i<4;i++) windows.push(add(new THREE.PlaneGeometry(2, 2.8), winOn, -14.5 + i*2.05, 1.5, 2.54, mall));

  // 3. Tramo de ladrillo con el letrero "Buenaventura" en el techo
  block3(9, 20, 7, 10, 2.5);
  block3(25, 12, 6, 9, 2);
  boxSign(11, 2.2, 0.5, blueD, label(120, 24, '#1f5bd6', '#ffffff', 'Buenaventura', 'bold 19px "Trebuchet MS", Verdana, sans-serif'), 9, 8.7, 2.3);
  add(new THREE.BoxGeometry(11.4, 0.3, 0.7), blueD, 9, 7.45, 2.3, mall);
  const bulbOn = basic(C.gold), bulbOff = basic(0x163f96), bulbs = [];
  for(let i=0;i<24;i++){ const x = 3.5 + i*(11/23); bulbs.push(add(new THREE.BoxGeometry(0.22,0.22,0.22), bulbOn, x, 9.9, 2.65, mall)); }
  add(new THREE.BoxGeometry(8, 0.4, 3.5), grey, 14, 3.4, 4.2, mall);
  for(let i=0;i<4;i++) windows.push(add(new THREE.PlaneGeometry(1.7, 2.3), winOn, 11.4 + i*1.75, 1.3, 2.53, mall));
  add(new THREE.PlaneGeometry(5, 3), lam(0x5d6270), 26, 1.5, 2.03, mall);    // santamaría

  const doorLight = new THREE.PointLight(0xffd9a0, 50, 22, 2); doorLight.position.set(-12, 3.2, 6); scene.add(doorLight);
  [[-25,0xffe4a8],[-11,0xbcd2ff],[6,0xffd9a0],[20,0xffd9a0]].forEach(([x,c]) => { const l = new THREE.PointLight(c, 70, 26, 2); l.position.set(x, 6.5, 10); scene.add(l); });
  // guirnalda navideña por el borde del techo y la marquesina
  const garCols = [C.red, C.gold, 0x36c46d, C.white].map(basic), garland = [];
  for(let x=-31;x<=31;x+=0.6){ const h = x < -18 ? 7.5 : x < -4.5 ? 9.7 : x < 19 ? 7 : 6;
    garland.push(add(new THREE.BoxGeometry(0.2,0.2,0.2), garCols[garland.length%4], x, h - 0.25 - Math.abs(Math.sin(x*0.9))*0.4, x >= -18 && x < -4.5 ? 2.75 : 2.6, mall)); }
  for(let x=-30.5;x<=0.5;x+=0.6) garland.push(add(new THREE.BoxGeometry(0.2,0.2,0.2), garCols[garland.length%4], x, 3.55 - Math.abs(Math.sin(x*1.1))*0.35, 6.9, mall));

  // árbol de Navidad
  const tree = new THREE.Group(); tree.position.set(15, 0, 7); scene.add(tree);
  add(new THREE.CylinderGeometry(0.4, 0.5, 1.4, 6), lam(C.brown), 0, 0.7, 0, tree);
  [[3.2,3.4,2.6],[2.6,3,4.6],[1.9,2.6,6.4],[1.2,2,8]].forEach(([r,h,y],i) => add(new THREE.ConeGeometry(r, h, 7), lam(i%2 ? C.greenD : C.green), 0, y, 0, tree));
  const star = add(new THREE.OctahedronGeometry(0.55, 0), basic(C.gold), 0, 9.3, 0, tree);
  const starLight = new THREE.PointLight(0xffd46b, 25, 14, 2); starLight.position.set(0, 9, 1); tree.add(starLight);
  const ornCols = [C.red, C.gold, 0x8fd3ff, C.white, 0xff8ad8], ornaments = [];
  for(let i=0;i<34;i++){ const y = 1.8 + Math.random()*6.2, r = (1 - (y-1.6)/7.2) * 3.1 + 0.1, a = Math.random()*Math.PI*2;
    const o = add(new THREE.IcosahedronGeometry(0.17, 0), basic(ornCols[i%5]), Math.cos(a)*r, y, Math.sin(a)*r, tree); o.userData.c = ornCols[i%5]; ornaments.push(o); }
  [[-1.6,0.5,2.2,C.red],[0.2,0.4,2.6,C.gold],[1.8,0.6,2,0x3d7be0],[-2.4,0.35,0.8,0x36c46d]].forEach(([x,h,z,c]) => {
    add(new THREE.BoxGeometry(1, h*2, 1), lam(c), x, h, z, tree); add(new THREE.BoxGeometry(0.2, h*2+0.02, 1.02), lam(C.white), x, h, z, tree); });

  // palmeras como en la foto, con luces de colores en el tronco
  const frond = lam(0x2f8a3c), frondD = lam(0x1f6a2c), bark = lam(0x8a6a4a);
  function palm(x, z, h, lean){
    const p = new THREE.Group(); p.position.set(x, 0, z); scene.add(p);
    let px = 0;
    for(let i=0;i<7;i++){ const y = i*h/7 + h/14; px = lean * (i/7)*(i/7) * h;
      add(new THREE.CylinderGeometry(0.28 - i*0.015, 0.34 - i*0.015, h/7 + 0.05, 6), bark, px, y, 0, p);
      if(i%2 === 0) add(new THREE.BoxGeometry(0.18,0.18,0.18), garCols[i%4], px + 0.3, y, 0.15, p); }
    for(let i=0;i<8;i++){ const a = i/8*Math.PI*2, f = new THREE.Group(); f.position.set(px, h, 0); f.rotation.y = a; p.add(f);
      const leaf = add(new THREE.BoxGeometry(0.55, 0.08, 3.4), i%2 ? frond : frondD, 0, -0.5, 1.5, f); leaf.rotation.x = 0.45; }
  }
  [[22,7.6,10,-0.06],[30,6.5,8.5,0.05],[-35,6,9,0.06],[2,9,9.5,0.05],[36,1,9,-0.05]].forEach(a => palm(...a));
  function car(x, z, color, rot){
    const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = rot; scene.add(c);
    add(new THREE.BoxGeometry(1.8, 0.8, 3.8), lam(color), 0, 0.75, 0, c);
    add(new THREE.BoxGeometry(1.6, 0.7, 2), lam(0x1c2030), 0, 1.45, -0.2, c);
    [[-0.85,1.2],[0.85,1.2],[-0.85,-1.2],[0.85,-1.2]].forEach(([wx,wz]) => add(new THREE.BoxGeometry(0.3, 0.6, 0.6), basic(0x111111), wx, 0.3, wz, c));
    add(new THREE.BoxGeometry(1.4, 0.15, 0.05), basic(0xff3b30), 0, 0.9, -1.92, c);
  }
  [[-23.6,10,0xe9e9ef],[-20.2,10,0x2b3a66],[-10,10,0x8f1d1d],[-6.6,10,0xb7bcc8],[16,10,0xe9e9ef],[19.4,10,0x22252e],
   [-16.8,17,0x9aa3b5],[-3.2,17,0xe9e9ef],[3.6,17,0x3a4a7a],[10.4,17,0xb02a2a],[23.8,17,0xd8d8de]].forEach(([x,z,c],i) => car(x, z, c, i%3 ? 0 : Math.PI));

  // conejo voxel con gorro de Santa
  const bunny = new THREE.Group(); scene.add(bunny);
  const W_ = lam(C.white);
  add(new THREE.BoxGeometry(1, 1, 1.2), W_, 0, 0.7, 0, bunny);
  add(new THREE.BoxGeometry(0.9, 0.85, 0.85), W_, 0, 1.55, 0.35, bunny);
  [-0.25, 0.25].forEach(x => { const e = add(new THREE.BoxGeometry(0.22, 0.9, 0.16), W_, x, 2.3, 0.25, bunny); e.rotation.z = x*0.6;
    add(new THREE.BoxGeometry(0.1, 0.6, 0.02), lam(C.pink), 0, 0, 0.09, e); });
  [-0.2, 0.2].forEach(x => add(new THREE.BoxGeometry(0.12, 0.14, 0.05), basic(C.black), x, 1.65, 0.79, bunny));
  add(new THREE.BoxGeometry(0.14, 0.1, 0.05), lam(C.pink), 0, 1.45, 0.8, bunny);
  add(new THREE.BoxGeometry(0.35, 0.35, 0.3), W_, 0, 0.8, -0.7, bunny);
  const hat = add(new THREE.ConeGeometry(0.42, 0.9, 6), lam(C.red), 0, 2.15, 0.35, bunny); hat.rotation.z = -0.5;
  add(new THREE.BoxGeometry(0.95, 0.18, 0.9), W_, 0, 1.95, 0.35, bunny);
  add(new THREE.BoxGeometry(0.22, 0.22, 0.22), W_, 0.35, 0.5, 0, hat);
  bunny.scale.setScalar(1.5);

  // trineo con dos renos
  const sleigh = new THREE.Group(); scene.add(sleigh);
  add(new THREE.BoxGeometry(2, 0.9, 1.1), lam(C.red), 0, 0, 0, sleigh);
  add(new THREE.BoxGeometry(2.4, 0.15, 0.15), basic(C.gold), 0, -0.6, 0.45, sleigh);
  add(new THREE.BoxGeometry(2.4, 0.15, 0.15), basic(C.gold), 0, -0.6, -0.45, sleigh);
  add(new THREE.BoxGeometry(0.7, 0.9, 0.7), lam(C.red), -0.3, 0.8, 0, sleigh);
  add(new THREE.BoxGeometry(0.5, 0.35, 0.6), lam(C.white), -0.3, 1.35, 0, sleigh);
  let nose;
  [2.4, 4.2].forEach((x, i) => { add(new THREE.BoxGeometry(1.2, 0.6, 0.5), lam(C.brown), x, 0.2, 0, sleigh);
    add(new THREE.BoxGeometry(0.45, 0.5, 0.45), lam(C.brown), x+0.7, 0.75, 0, sleigh);
    if(i===1) nose = add(new THREE.BoxGeometry(0.18, 0.18, 0.18), basic(C.red), x+1.0, 0.7, 0, sleigh); });

  // nieve
  const N = 1400, snowGeo = new THREE.BufferGeometry(), sPos = new Float32Array(N*3), sVel = new Float32Array(N);
  for(let i=0;i<N;i++){ sPos[i*3] = (Math.random()-0.5)*90; sPos[i*3+1] = Math.random()*35; sPos[i*3+2] = -45 + Math.random()*70; sVel[i] = 1.2 + Math.random()*2.2; }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({color:0xffffff, size:1.6, sizeAttenuation:false}));
  scene.add(snow);

  // fuegos artificiales
  const bursts = [];
  function burst(x, y, z){
    const n = 70, pos = new Float32Array(n*3), vel = [], col = [0xff3b30, C.gold, 0x7cf2a0, 0x8fd3ff, 0xff8ad8, C.white][Math.random()*6|0];
    for(let i=0;i<n;i++){ const u = Math.random()*2-1, a = Math.random()*Math.PI*2, s = 5 + Math.random()*3, r = Math.sqrt(1-u*u);
      pos.set([x, y, z], i*3); vel.push(Math.cos(a)*r*s, u*s, Math.sin(a)*r*s); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({color:col, size:2, sizeAttenuation:false, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false, fog:false}));
    scene.add(pts); bursts.push({pts, vel, life:1.8, max:1.8});
  }
  const randomBurst = () => burst((Math.random()-0.5)*70, 16 + Math.random()*12, -25 - Math.random()*20);

  // cámara, tamaño y animación
  let px = 0, py = 0, tx = 0, ty = 0, aspect = 1;
  function resize(){
    const r = box.getBoundingClientRect(); if(!r.width) return;
    const P = Math.max(2, Math.ceil(r.width/360));
    renderer.setSize(Math.ceil(r.width/P), Math.ceil(r.height/P), false);
    aspect = r.width/r.height; camera.aspect = aspect; camera.updateProjectionMatrix();
  }
  resize();
  new ResizeObserver(resize).observe(box);
  addEventListener('pointermove', e => { tx = e.clientX/innerWidth - 0.5; ty = e.clientY/innerHeight - 0.5; }, {passive:true});
  top.addEventListener('pointerdown', e => {
    if(e.target.closest('a,button,input,form,label')) return;
    const r = box.getBoundingClientRect();
    burst(((e.clientX-r.left)/r.width - 0.5)*60, 30 - (e.clientY-r.top)/r.height*22, -25);
  });

  const orbit = t => { const a = Math.sin(t*0.3)*0.9; return [15 + Math.sin(a)*24, 3, 7 + Math.cos(a)*24]; };
  const SHOTS = [
    {d:9, at:[-2,6,0],   from:[-26,4,40], to:[20,4,40]},                         // panorámica de toda la fachada
    {d:7, at:[-12,6.5,3],  from:[-12,3,32], to:[-12,3.5,23]},                       // acercamiento a la entrada Caña de Azúcar
    {d:7, at:[9,7,1],    from:[22,3,24], to:[-2,3.5,24]},                         // paneo por el letrero Buenaventura
    {d:7, at:[15,4,7],   from:t => orbit(t), to:t => orbit(t)},   // arco alrededor del árbol
    {d:7, at:t => [bunny.position.x, 2, 4.4], from:t => [bunny.position.x-12, 2.5, 27], to:t => [bunny.position.x+2, 3, 25]},                                      // siguiendo al conejo
    {d:8, at:[-26,4,2],  from:[-38,3,22], to:[-18,4,26]}                          // Daka y la marquesina
  ];
  let nextBurst = 1.5, last = 0, k = -1;
  function draw(t, dt){
    px += (tx - px)*0.05; py += (ty - py)*0.05;
    // tomas que se alternan; el sujeto queda abajo del cuadro porque arriba va el titular
    const total = SHOTS.reduce((n,sh) => n + sh.d, 0);
    let u = t % total, sh = SHOTS[0];
    for(const x of SHOTS){ if(u < x.d){ sh = x; break; } u -= x.d; }
    const e = u/sh.d, k2 = e*e*(3 - 2*e), m = aspect < 1 ? 1.35 : 1;
    const at = typeof sh.at === 'function' ? sh.at(t) : sh.at;
    const from = typeof sh.from === 'function' ? sh.from(t) : sh.from, to = typeof sh.to === 'function' ? sh.to(t) : sh.to;
    const cp = from.map((v,i) => v + (to[i]-v)*k2);
    camera.position.set(at[0] + (cp[0]-at[0])*m + px*3, cp[1] - py*2, at[2] + (cp[2]-at[2])*m);
    const dist = camera.position.distanceTo(new THREE.Vector3(...at));
    camera.lookAt(at[0], at[1] + dist*(aspect < 1 ? 0.3 : 0.26), at[2]);
    box.style.setProperty('--fade', Math.min(1, u/0.35, (sh.d-u)/0.35).toFixed(2));

    const step = Math.floor(t*6);
    if(step !== k){ k = step;
      bulbs.forEach((b,i) => b.material = (i + k) % 2 ? bulbOn : bulbOff);
      garland.forEach((b,i) => b.material = garCols[(i + k) % 4]);
      windows.forEach((w,i) => w.material = ((i*7 + Math.floor(t*0.5) + i%5) % 11) ? winOn : winOff);
      ornaments.forEach((o,i) => o.material.color.setHex((i + k) % 3 ? o.userData.c : C.greenD));
      nose.material.color.setHex(k % 2 ? C.red : C.redD);
    }
    star.rotation.y = t*1.5; star.scale.setScalar(1 + Math.sin(t*5)*0.15);
    starLight.intensity = 22 + Math.sin(t*5)*8;
    doorLight.intensity = 36 + Math.sin(t*13)*3;

    // el conejo da vueltas saltando por la plaza
    const a = t*0.22, hop = Math.abs(Math.sin(t*6)), dir = Math.cos(a);
    bunny.position.set(Math.sin(a)*22 - 4, 0.25 + hop*0.9, 4.4);
    bunny.rotation.y = dir > 0 ? Math.PI/2 : -Math.PI/2;
    bunny.scale.y = 1.5 * (hop < 0.15 ? 0.85 : 1);

    // trineo cada 15 s
    const p = (t % 15) / 9;
    sleigh.visible = p < 1;
    if(sleigh.visible){ sleigh.position.set(-70 + p*140, 20 + Math.sin(p*Math.PI*3)*1.5, -28); sleigh.rotation.z = Math.cos(p*Math.PI*3)*0.12; }

    if(!still){
      for(let i=0;i<N;i++){ sPos[i*3+1] -= sVel[i]*dt; sPos[i*3] += Math.sin(t + i)*0.4*dt;
        if(sPos[i*3+1] < 0){ sPos[i*3+1] = 35; sPos[i*3] = (Math.random()-0.5)*90; } }
      snowGeo.attributes.position.needsUpdate = true;
      if(t > nextBurst){ randomBurst(); nextBurst = t + 0.9 + Math.random()*1.8; }
    }
    for(let j=bursts.length-1;j>=0;j--){ const b = bursts[j], pos = b.pts.geometry.attributes.position.array;
      for(let i=0;i<b.vel.length;i+=3){ b.vel[i+1] -= 4*dt; b.vel[i] *= 0.98; b.vel[i+2] *= 0.98;
        pos[i] += b.vel[i]*dt; pos[i+1] += b.vel[i+1]*dt; pos[i+2] += b.vel[i+2]*dt; }
      b.pts.geometry.attributes.position.needsUpdate = true;
      b.life -= dt; b.pts.material.opacity = Math.max(0, b.life/b.max) * (Math.floor(b.life*12)%2 || b.life > 0.6 ? 1 : 0.4);
      if(b.life <= 0){ scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); bursts.splice(j,1); }
    }
    renderer.render(scene, camera);
  }

  top.classList.add('night');
  if(still){ randomBurst(); draw(4, 0.3); return; }
  let running = false, t0 = performance.now();
  function frame(now){
    if(!running) return;
    requestAnimationFrame(frame);
    if(now - last < 33) return;                        // ~30 fps, más de consola
    const dt = last ? Math.min(0.1, (now-last)/1000) : 0.033; last = now;
    draw((now - t0)/1000, dt);
  }
  new IntersectionObserver(es => { const on = es[0].isIntersecting; if(on !== running){ running = on; last = 0; if(on) requestAnimationFrame(frame); } }).observe(box);
}
main();
