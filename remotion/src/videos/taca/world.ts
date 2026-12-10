// TACA Flight 110 (1988): brand-new 737, hailstorm dual flameout, glide,
// grass levee landing beside NASA Michoud, all 45 survived, engine changed
// on site and flown out from a road. No captions, no text on props.
// Bridge look values unchanged (day az75/el48, golden az6/el7).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 128 - 128, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {}; // locked look: day az75/el48, golden az6/el7 from lights.ts
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 16) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
const cableBetween = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.045) => {
  const d = b.clone().sub(a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private levee = new THREE.Group(); private skySet = new THREE.Group();
  private storm = new THREE.Group(); private camp = new THREE.Group(); private test = new THREE.Group();
  private plane = new THREE.Group(); private gear = new THREE.Group(); private slide = new THREE.Group();
  private flames: THREE.Mesh[] = []; private hail: THREE.Mesh[] = []; private rain: THREE.Mesh[] = [];
  private smoke: THREE.Mesh[] = []; private campFlames: THREE.Mesh[] = []; private spray: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }

    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const white=M("white","#f7f2e4"), cream=M("cream","#f0d9a8"), stone=M("stone","#b8ab94");
    const wood=lam("woodBeam",()=>({map:beam()}));
    const glass=M("glass","#7fb6c9"), darkGlass=M("darkGlass","#22384a"), red=M("red","#c0353a"), terra=M("terra","#b85c38");
    const grass=M("grass","#6f9a48"), grassD=M("grassD","#527a38");
    const water=M("water","#3a86b8"), dark=M("dark","#3a2f28"), blue=M("blue","#2456a0"), navy=M("navy","#24365e");
    const yellow=M("yellow","#e8b93a"), steel=M("steel","#8d949c"), grey=M("grey","#6a7280"), stormM=M("storm","#565e6e");
    const stormL=M("stormL","#7a8494"), concrete=M("concrete","#b8b4a8");
    const rnd=(i:number,s=0)=>{const v=Math.sin(i*127.1+s*311.7)*43758.5453;return v-Math.floor(v);};

    // ---------- the 737 (nose +X, camera side +Z) ----------
    {
      const P=this.plane;
      const fus=cyl(white,1.05,1.05,10.6,0,2.55,0,24); fus.rotation.z=Math.PI/2; P.add(fus);
      P.add(sph(white,1.05,5.3,2.55,0,1.35,1,1));
      const tailCone=cyl(white,0.42,1.0,2.4,-6.2,2.85,0,18); tailCone.rotation.z=Math.PI/2-0.18; P.add(tailCone);
      P.add(bx(blue,-5.2,2.28,1.0,5.4,2.52,1.08));
      P.add(bx(red,-5.2,2.12,1.0,5.4,2.28,1.08));
      for(let i=0;i<13;i++){const x=-4.6+i*0.78; P.add(bx(darkGlass,x-0.16,2.78,1.0,x+0.16,3.08,1.09));}
      for(let i=0;i<3;i++) P.add(bx(darkGlass,5.55+i*0.34,3.02-i*0.1,0.72-i*0.22,5.82+i*0.34,3.3-i*0.1,0.98-i*0.22));
      P.add(bx(navy,3.9,2.2,1.02,4.45,3.25,1.1));
      const fin=bx(blue,-7.0,3.4,-0.09,-5.8,5.25,0.09); fin.rotation.z=0.28; P.add(fin);
      const finStripe=bx(red,-6.9,4.35,-0.11,-5.95,4.72,0.11); finStripe.rotation.z=0.28; P.add(finStripe);
      const stab=mesh(new THREE.BoxGeometry(1.7,0.14,4.6),white,-6.5,3.55,0); stab.rotation.y=0.15; P.add(stab);
      const wing=mesh(new THREE.BoxGeometry(2.7,0.17,6.6),white,-0.1,1.85,0); wing.rotation.y=0.16; P.add(wing);
      P.add(bx(blue,0.45,1.85,3.15,1.0,2.45,3.3));
      for(const sz of [1,-1]){
        const eng=cyl(white,0.62,0.56,2.1,0.95,1.18,sz*2.05,20); eng.rotation.z=Math.PI/2; P.add(eng);
        const intake=cyl(dark,0.5,0.5,0.12,2.02,1.18,sz*2.05,20); intake.rotation.z=Math.PI/2; P.add(intake);
        P.add(sph(steel,0.17,2.08,1.18,sz*2.05));
        P.add(bx(blue,0.1,1.62,sz*2.05-0.09,1.5,1.95,sz*2.05+0.09));
        const flame=mesh(new THREE.ConeGeometry(0.3,1.25,14),new THREE.MeshBasicMaterial({color:"#ff9a3a",transparent:true,opacity:0.9}),-0.75,1.18,sz*2.05);
        flame.rotation.z=Math.PI/2; flame.castShadow=false; this.flames.push(flame); P.add(flame);
      }
      const G=this.gear;
      for(const [x,z] of [[4.3,0],[0,1.25],[0,-1.25]] as const){
        G.add(cyl(steel,0.09,0.09,1.15,x,0.62,z,10));
        const wheel=cyl(dark,0.34,0.34,0.24,x,0.34,z,16); wheel.rotation.x=Math.PI/2; G.add(wheel);
        const hub=cyl(steel,0.13,0.13,0.27,x,0.34,z,12); hub.rotation.x=Math.PI/2; G.add(hub);
      }
      P.add(G);
      const sl=bx(yellow,3.75,0.25,1.15,4.6,2.15,2.9); sl.rotation.x=0.5; this.slide.add(sl);
      P.add(this.slide);
      R.add(P);
    }
    for(let i=0;i<46;i++){const h=sph(white,0.07+rnd(i,3)*0.05,0,-20,0); h.castShadow=false; this.hail.push(h); R.add(h);}
    for(let i=0;i<50;i++){const r=bx(glass,-0.012,-0.3,-0.012,0.012,0.3,0.012); r.castShadow=false; r.rotation.z=0.22; this.rain.push(r); R.add(r);}
    for(let i=0;i<8;i++){const s=sph(grey,0.42,0,-20,0); s.castShadow=false; this.smoke.push(s); R.add(s);}

    // ---------- levee / canal / NASA hangar / road ----------
    {
      const G=this.levee;
      G.add(bx(grass,-48,-0.1,-20,48,0,24));
      G.add(bx(water,-48,-0.04,-15.5,48,0.05,-8.2));
      for(let i=0;i<16;i++) G.add(sph(white,1,-30+i*4,0.09,-10.5-(i%3)*1.6,1.5,0.09,0.42));
      G.add(bx(grassD,-17,0,-3.4,17,0.9,3.4));
      const slopeF=bx(grass,-17,0,3.2,17,0.95,5.6); slopeF.rotation.x=0.32; G.add(slopeF);
      const slopeB=bx(grass,-17,0,-5.6,17,0.95,-3.2); slopeB.rotation.x=-0.32; G.add(slopeB);
      G.add(bx(dark,-30,0.01,5.9,30,0.09,8.3));
      for(let i=0;i<12;i++) G.add(bx(yellow,-27+i*5,0.1,6.95,-24.6+i*5,0.13,7.25));
      const H=new THREE.Group(); H.position.set(11.5,0,-17);
      H.add(bx(cream,-6,0,-2.5,6,5.6,2.5));
      const roof=mesh(new THREE.CylinderGeometry(3.4,3.4,12.4,18,1,false,0,Math.PI),steel,0,5.6,0);
      roof.rotation.z=Math.PI/2; roof.rotation.y=Math.PI/2; H.add(roof);
      H.add(bx(darkGlass,-4.6,1.2,2.5,4.6,4.4,2.62));
      for(let i=0;i<5;i++) H.add(bx(steel,-4.6+i*2.3,1.2,2.62,-4.35+i*2.3,4.4,2.7));
      G.add(H);
      const H2=new THREE.Group(); H2.position.set(-19,0,-18); H2.add(bx(stone,-4,0,-2,4,3.8,2));
      const r2=mesh(new THREE.ConeGeometry(4.6,1.9,4),terra,0,4.7,0); r2.rotation.y=Math.PI/4; r2.scale.set(1.25,1,0.62); H2.add(r2); G.add(H2);
      G.add(cyl(concrete,0.5,0.7,6.5,-16,3.25,-14,12));
      G.add(bx(darkGlass,-17.1,6.5,-15,-14.9,7.7,-13));
      for(let i=0;i<26;i++){const x=-24+i*1.9; const reed=cyl(grassD,0.035,0.06,1.0+rnd(i,7)*0.5,x,0.5,-8.4-(i%2)*0.7,6); reed.rotation.z=(rnd(i,8)-0.5)*0.25; G.add(reed);}
      const b=new Batch();
      for(const [x,z,h] of [[-15,-6,6.5],[15.5,-6,7],[-19,3,7.5],[19,4,6.5],[-11,12,6],[12,13,7]] as const) prop(b,kit,"tree_oak",x,0,z,h);
      for(let i=0;i<12;i++) prop(b,kit,i%3?"flower_yellowA":"flower_redA",-13+i*2.3,0.92,3.1+(i%2)*0.5,0.5);
      for(let i=0;i<7;i++) prop(b,kit,"plant_bush",-15+i*5,0,-6.2,1.05);
      b.build(G,false);
      R.add(G);
    }
    // ---------- sky / city below ----------
    {
      const G=this.skySet;
      for(let i=0;i<18;i++){const c=sph(white,2.2+rnd(i,4)*1.8,-26+i*3.1,-2.9-rnd(i,5)*1.2,-6-rnd(i,6)*9,1.5,0.55,1); c.castShadow=false; G.add(c);}
      G.add(bx(M("fields","#7a9a58"),-60,-6.3,-30,60,-6.1,16));
      for(let i=0;i<10;i++) G.add(bx(M("field"+i,["#8aa860","#c9b878","#6f9a48","#a8b878"][i%4]),-40+i*8.5,-6.09,-14+(i%3)*7,-32+i*8.5,-6.02,-8+(i%3)*7));
      G.add(bx(water,-60,-6.08,-24,60,-6.0,-19));
      const cityCols=["#c9b8a0","#a8b8c4","#d9c4a8","#b8a898","#9ab0bc"];
      for(let i=0;i<16;i++){const h=2.5+rnd(i,9)*5.5; G.add(bx(M("city"+i,cityCols[i%5]),-27+i*3.5,-6.1,-19-rnd(i,10)*3,-24.6+i*3.5,-6.1+h,-16.5-rnd(i,10)*3));}
      R.add(G);
    }
    // ---------- storm towers with a gap + radar disc ----------
    {
      const G=this.storm;
      for(const sx of [-1,1]) for(let i=0;i<9;i++){
        const c=sph(i%2?stormM:stormL,2.6+rnd(i,sx)*1.7,sx*(7.5+rnd(i,2)*4.5),1.2+i*1.05,-4.5-rnd(i,3)*4,1.35,0.8,1);
        c.castShadow=false; G.add(c);
      }
      for(let i=0;i<8;i++){const c=sph(stormL,2.4+rnd(i,5)*1.4,-18+i*5.2,9.6+rnd(i,6)*1.4,-7,1.5,0.6,1); c.castShadow=false; G.add(c);}
      const radar=new THREE.Group(); radar.position.set(-4.7,0.1,0.4); radar.rotation.y=0.35;
      const disc=cyl(dark,1.55,1.55,0.18,0,1.9,0,28); disc.rotation.x=Math.PI/2; radar.add(disc);
      const face=cyl(M("radarFace","#17351f"),1.38,1.38,0.2,0,1.9,0.02,28); face.rotation.x=Math.PI/2; radar.add(face);
      for(const [x,y,r,col] of [[-0.6,2.4,0.5,"#3fae4a"],[0.55,2.55,0.42,"#e8b93a"],[0.15,1.35,0.36,"#3fae4a"],[-0.75,1.5,0.3,"#e87a2a"]] as const){
        const blob=cyl(M("radar"+col,col),r,r,0.22,x,y,0.05,16); blob.rotation.x=Math.PI/2; radar.add(blob);
      }
      radar.add(bx(steel,-0.12,0,-0.12,0.12,1.0,0.12));
      G.add(radar);
      G.add(bx(M("stormGround","#4a5a52"),-40,-0.6,-18,40,-0.45,18));
      R.add(G);
    }
    // ---------- campfire under a waterfall ----------
    {
      const G=this.camp;
      G.add(bx(grass,-40,-0.1,-18,40,0,20));
      for(let i=0;i<7;i++) G.add(sph(stone,1.7,-9+i*3,5.2+(i%2)*1.1,-9.5,1.25,1.0,0.85));
      const fall=bx(glass,-2.3,0,-7.4,2.3,7.8,-6.95); fall.castShadow=false; G.add(fall);
      for(let i=0;i<6;i++) G.add(bx(white,-1.95+i*0.78,0.4,-6.9,-1.55+i*0.78,7.4,-6.8));
      for(let i=0;i<9;i++) G.add(sph(white,0.55+rnd(i,4)*0.4,-2.4+i*0.6,0.28,-6.3+(i%2)*0.5,1.2,0.55,1));
      G.add(bx(water,-7,0.01,-6.6,7,0.09,-3.4));
      for(let i=0;i<8;i++){const a=i/8*Math.PI*2; G.add(sph(stone,0.42,Math.cos(a)*1.55,0.3,Math.sin(a)*1.55+0.6));}
      for(let i=0;i<5;i++){const log=cyl(wood,0.17,0.2,2.1,0,0.32,0.6,10); log.rotation.z=Math.PI/2; log.rotation.y=i*0.65; G.add(log);}
      for(let i=0;i<3;i++){
        const fl=mesh(new THREE.ConeGeometry(0.85-i*0.22,2.3-i*0.45,14),
          new THREE.MeshBasicMaterial({color:["#e85a1e","#f08a2c","#f7c948"][i],transparent:true,opacity:0.92}),(i-1)*0.34,1.35,0.6);
        fl.castShadow=false; this.campFlames.push(fl); G.add(fl);
      }
      const b=new Batch();
      for(const [x,z,h] of [[-11,-4,8],[11,-4,7.5],[-8,4,6.5],[9,5,7]] as const) prop(b,kit,"tree_cone",x,0,z,h);
      b.build(G,false);
      R.add(G);
    }
    // ---------- engine test rig ----------
    {
      const G=this.test;
      G.add(bx(concrete,-40,-0.1,-18,40,0,20));
      G.add(bx(stone,-16,0,-11,16,6.5,-10.4));
      for(let i=0;i<5;i++) G.add(bx(darkGlass,-13+i*6.2,3.4,-10.35,-9.4+i*6.2,5.6,-10.25));
      const eng=cyl(steel,1.85,1.7,3.6,0,3.1,-2.6,26); eng.rotation.x=Math.PI/2; G.add(eng);
      const intake=cyl(dark,1.55,1.55,0.24,0,3.1,-0.75,26); intake.rotation.x=Math.PI/2; G.add(intake);
      for(let i=0;i<9;i++){const a=i/9*Math.PI*2;
        const holder=new THREE.Group(); holder.position.set(0,3.1,-0.6); holder.rotation.z=a;
        holder.add(bx(steel,-0.14,0.25,-0.06,0.14,1.45,0.06)); G.add(holder); }
      G.add(sph(steel,0.42,0,3.1,-0.55));
      G.add(bx(navy,-2.2,0,-3.6,-1.7,1.7,-1.6)); G.add(bx(navy,1.7,0,-3.6,2.2,1.7,-1.6));
      G.add(bx(blue,-2.5,1.55,-3.9,2.5,1.85,-1.3));
      for(const sx of [-1,1]){
        const cone=mesh(new THREE.ConeGeometry(1.15,4.6,16),
          new THREE.MeshBasicMaterial({color:"#bfe3f5",transparent:true,opacity:0.45}),sx*3.9,3.4,-0.4);
        cone.rotation.z=sx*Math.PI/2.25; cone.castShadow=false; this.spray.push(cone); G.add(cone);
        G.add(cyl(steel,0.16,0.2,3.4,sx*6.1,1.7,-0.4,10));
      }
      const dial=new THREE.Group(); dial.position.set(4.6,3.9,-3.4);
      const df=cyl(white,1.05,1.05,0.18,0,0,0,26); df.rotation.x=Math.PI/2; dial.add(df);
      dial.add(mesh(new THREE.TorusGeometry(1.05,0.1,8,32),dark,0,0,0.1));
      const needle=bx(red,-0.06,0,0.1,0.06,0.85,0.16); needle.rotation.z=-1.9; dial.add(needle);
      G.add(dial);
      for(let i=0;i<4;i++) G.add(bx(wood,-7.5+i*1.5,0,1.8,-6.2+i*1.5,1.05,3.0));
      R.add(G);
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      m.visible = ![4,5,6,12,13].includes(id);
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- sets + plane posing per shot ----
    this.levee.visible = [1,3,8,9,10,11,14].includes(id);
    this.skySet.visible = id===2 || id===6 || id===7;
    this.storm.visible = id===4 || id===5;
    this.camp.visible = id===12;
    this.test.visible = id===13;
    this.plane.visible = id!==12 && id!==13;
    this.slide.visible = id===11;
    const u = clamp01((t - s.a / FPS) / Math.max(0.01, (s.b - s.a) / FPS));
    let px=0, py=0.9, pz=0, pitch=0, bank=0, yaw=0, gear=true, flame=0;
    if(id===1){ py=0.9; yaw=-0.05; }
    else if(id===2){ py=3.1+Math.sin(t*1.3)*0.14; px=Math.sin(t*0.5)*0.7; pitch=-0.07; gear=false; flame=1; }
    else if(id===3){ py=0.9; yaw=0.04; }
    else if(id===4){ py=3.3+Math.sin(t*2.1)*0.18; px=Math.sin(t*0.8)*0.6; pitch=-0.05; bank=0.13*Math.sin(t*1.4); gear=false; flame=1; }
    else if(id===5){ py=3.1+Math.sin(t*7)*0.07; px=Math.sin(t*9)*0.06; pitch=-0.06; bank=0.06*Math.sin(t*6); gear=false; flame=1; }
    else if(id===6){ py=3.9-u*1.15; px=-1.2+u*2.0; pitch=-0.1; gear=false; flame=tau<25.014?0.85:0; }
    else if(id===7){ py=2.95+Math.sin(t*1.6)*0.12; pitch=-0.06; gear=false;
      flame=tau<29.319?0.35+0.3*Math.sin(t*11):(tau<32.6?0.75+0.45*Math.sin(t*17):0); }
    else if(id===8){ py=4.3-u*0.7; px=-1.4+u*2.4; pitch=-0.09; gear=false; }
    else if(id===9){ py=3.7-u*1.3; px=-1.6+u*1.8; pitch=-0.08; bank=0.08; gear=true; }
    else if(id===10){ const k=smooth(u); py=2.7-k*1.8; px=-2.2+k*2.4; pitch=-0.07*(1-k)+0.03*k; bank=0.2*(1-k); yaw=0.16*(1-k); gear=true; }
    else if(id===11){ py=0.9; yaw=-0.05; }
    else if(id===14){ const k=smooth((tau-57.9)/4.6); px=-3.4+k*5.6; py=0.02+k*k*2.8; pz=7.1-k*4.6; pitch=0.13*k; yaw=-0.03; gear=k<0.55; flame=0.4+k*0.9; }
    this.plane.position.set(px,py,pz); this.plane.scale.setScalar(0.62);
    this.plane.rotation.set(bank,yaw,pitch);
    this.gear.visible = gear;
    for(const fl of this.flames){ fl.visible=flame>0.03; fl.scale.set(1,Math.max(0.05,flame),1); }
    const rnd2=(i:number,sd=0)=>{const v=Math.sin(i*127.1+sd*311.7)*43758.5453;return v-Math.floor(v);};
    const hailOn = id===1 || id===5 || (id===4 && tau>19.4) || id===6;
    this.hail.forEach((h,i)=>{
      h.visible=hailOn && (id!==1 || i<20);
      if(!h.visible) return;
      const fall=((t*(5.5+rnd2(i,1)*3)+rnd2(i,2)*9)%9);
      h.position.set(-10+rnd2(i,3)*20, 9.2-fall, -3.5+rnd2(i,4)*7.5);
    });
    const rainOn = id===4 || id===5 || id===8;
    this.rain.forEach((r,i)=>{
      r.visible=rainOn;
      if(!r.visible) return;
      const fall=((t*(8+rnd2(i,1)*4)+rnd2(i,2)*10)%10);
      r.position.set(-11+rnd2(i,3)*22, 9.5-fall, -4+rnd2(i,4)*8);
    });
    const smokeOn = id===7 && tau>29.6;
    this.smoke.forEach((sm,i)=>{
      sm.visible=smokeOn;
      if(!sm.visible) return;
      const cyc=((t*0.45)+i/8)%1;
      sm.position.set(px-1.0-cyc*3.2, py+0.85+cyc*1.4, (i%2?1.4:-1.4)+Math.sin(t*2+i)*0.2);
      const sc2=0.55+cyc*1.5; sm.scale.set(sc2,sc2*0.8,sc2);
    });
    if(id===12){
      const shrink=1-0.55*smooth((tau-50.2)/2.6);
      this.campFlames.forEach((fl,i)=>{ const wob=1+Math.sin(t*9+i*2.1)*0.13;
        fl.scale.set(wob*shrink,shrink*(1+Math.sin(t*11+i)*0.1),wob*shrink); });
    }
    if(id===13) this.spray.forEach((sp,i)=>{ sp.visible=true; const p=1+Math.sin(t*13+i*3)*0.08; sp.scale.set(p,1,p); });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
