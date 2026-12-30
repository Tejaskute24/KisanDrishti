// The field, bench and objects share a perspective camera. One world unit = 1 metre.
// Direct port of approved Kisan-Drishti-Field-Source/In-the-Field/world.js.
export async function createField(T, canvas, url) {
  const render = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
    alpha: false,
  });
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(47, 1, 0.022, 140);
  const PI = Math.PI;
  const sin = Math.sin;
  const cos = Math.cos;
  const V = T.Vector3;
  const vec = (...x) => new V(...x);
  let seed = 5705;
  const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mix = (a, b, t) => a + (b - a) * t;
  function smooth(a, b, t) {
    const q = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return q * q * (3 - 2 * q);
  }
  const tex = new T.TextureLoader();
  const resources = new Set();
  function track(t) {
    resources.add(t);
    return t;
  }
  const [valley, earth, wood] = await Promise.all(
    ["valley", "soil", "teak"].map(async (n) => {
      const t = track(await tex.loadAsync(url(n)));
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    })
  );
  earth.wrapS = earth.wrapT = wood.wrapS = wood.wrapT = T.MirroredRepeatWrapping;
  const group = (parent = scene) => {
    const g = new T.Group();
    parent.add(g);
    return g;
  };
  function mesh(geo, mat, x = 0, y = 0, z = 0, parent = scene) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  const unit = new T.BoxGeometry();
  const ball = new T.SphereGeometry(1, 28, 18);
  const physical = (color, rest = {}) =>
    new T.MeshStandardMaterial({ color, ...rest });
  function cube(parent, x, y, z, w, h, d, mat) {
    const b = mesh(unit, mat, x, y, z, parent);
    b.scale.set(w, h, d);
    return b;
  }
  function paint(w, h, draw) {
    const el = document.createElement("canvas");
    el.width = w;
    el.height = h;
    draw(el.getContext("2d"), w, h);
    const t = track(new T.CanvasTexture(el));
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  const backdrop = mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: {
        image: { value: valley },
        orient: { value: cam.matrixWorld },
        lens: { value: new T.Vector2() },
        pitch: { value: 0 },
        shift: { value: 0 },
      },
      vertexShader: `varying vec2 pt;void main(){pt=position.xy;gl_Position=vec4(pt,.9999999,1.);}`,
      fragmentShader: `varying vec2 pt;uniform sampler2D image;uniform mat4 orient;uniform vec2 lens;uniform float pitch;uniform float shift;
 void main(){vec3 ray=mat3(orient)*vec3((pt+vec2(shift,0.))*lens,-1.);
 vec2 uv=vec2(.505,.257)+vec2(ray.x*.49,ray.y*1.155)/max(.3,-ray.z);
 uv.y-=pitch*.008;uv.y=abs(uv.y);
 uv.x=1.-abs(mod(uv.x,2.)-1.);vec3 c=texture2D(image,clamp(uv,0.,1.)).rgb;
 gl_FragColor=vec4(c,1.);}`,
      depthTest: false,
      depthWrite: false,
    })
  );
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -5;

  const sun = new T.DirectionalLight(0xffd093, 3.15);
  sun.position.set(3.45, 4.75, -6.5);
  scene.add(sun, new T.HemisphereLight(0xffefdc, 0x88705e, 1.43));
  const bounce = new T.DirectionalLight(0xffe8bf, 0.68);
  bounce.position.set(-3, 2, 3);
  scene.add(bounce);

  render.shadowMap.enabled = true;
  render.shadowMap.type = T.PCFSoftShadowMap;
  render.shadowMap.autoUpdate = false;
  render.shadowMap.needsUpdate = true;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -1.7,
    right: 1.7,
    top: 1.7,
    bottom: -1.7,
    near: 1,
    far: 14,
  });
  sun.shadow.bias = -0.00012;
  sun.shadow.normalBias = 0.0008;

  const haze = `
uniform sampler2D land;
vec3 haze(vec3 col,vec3 p){
 float d=distance(cameraPosition,p);
 vec3 dir=normalize(p-cameraPosition);float f=pow(max(dot(dir,normalize(vec3(.421,.125,-1.))),0.),8.);
 vec3 fog=mix(vec3(.34,.29,.22),vec3(1.,.58,.21),f);
 float amount=.0015*d+f*.004*d;
 vec2 uv=vec2(.505,.257)+vec2(dir.x*.49,dir.y*1.155)/max(.3,-dir.z);
 uv.y-=cameraPosition.y*.008;uv.y=abs(uv.y);
 uv.x=1.-abs(mod(uv.x,2.)-1.);
 vec3 bg=texture2D(land,clamp(uv,0.,1.)).rgb;
 float k=smoothstep(4.,min(13.,9.+.5*cameraPosition.z),d);
 k=mix(k,smoothstep(2.3,8.4,d),smoothstep(1.45,2.8,cameraPosition.y));k*=smoothstep(-.23,.035,dir.y)+.0;k=mix(k,1.,smoothstep(10.,13.2,d));
 col=mix(col,fog,clamp(1.-exp(-amount),0.,.13));
 return mix(col,bg,k);
}`;

  const groundHeight = (x, z) =>
    0.038 * sin(x * 1.68 + z * 0.55) +
    0.017 * cos(z * 0.91 + x * 0.75) +
    0.1 *
      Math.pow(Math.abs(cos(((Math.abs(x) - 0.39) * PI) / 0.39)), 4) *
      smooth(0.17, 0.33, Math.abs(x)) +
    0.005 * sin(x * 22 + z * 11);

  const ground = new T.PlaneGeometry(32, 34, 530, 156);
  ground.rotateX(-PI / 2);
  ground.translate(0, 0, 2);
  const pos = ground.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, groundHeight(pos.getX(i), pos.getZ(i)) + 0.009 * (R() - 0.5));
  }
  ground.computeVertexNormals();
  mesh(
    ground,
    new T.ShaderMaterial({
      uniforms: { land: { value: valley }, soil: { value: earth } },
      vertexShader: `varying vec3 p,n;void main(){p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec3 p,n;uniform sampler2D soil;${haze}
 void main(){
 float beds=smoothstep(.18,.36,abs(p.x));
 float light=.6+.4*max(0.,dot(n,normalize(vec3(.5,.4,-1.))));
 vec3 c=texture2D(soil,p.xz*.94).rgb;
 c*=mix(vec3(1.32,1.16,1.),vec3(.39,.31,.23),beds)*light;
 c*=.82+.16*sin(9.*p.x+3.*p.z)+.15*cos(p.x*16.4+4.*p.z);
 c*=.68+.32*smoothstep(.25,1.,length(p.xz-vec2(.18,0.)));
 gl_FragColor=vec4(haze(c,p),1.);}`,
    })
  );

  // Individual onion leaves. Per-blade parameters bend a tapered surface in the wind.
  const phase = { value: 0 };
  const profile = `
attribute vec4 base;attribute vec4 bend;attribute vec2 tone;uniform float travel;
varying vec3 posW;varying vec3 tint;varying float rise;varying float side;varying float shine;
void main(){
 float t=position.y;float a=bend.x;float amount=bend.y;float lean=bend.z;
 float wave=sin(base.x*1.25+base.z*1.85+travel*26.)*.55+sin(base.z*2.9-travel*14.)*.4;
 float width=bend.w*(1.-pow(t,3.))*(.81+.28*sin(3.14*t));
 vec2 dir=vec2(sin(a),cos(a));vec2 across=vec2(dir.y,-dir.x);
 float h=base.w;float dist=(.009+amount*pow(t,1.62))*h;
 vec3 p=base.xyz;p.xz+=dir*dist+across*width*position.x;
 p.x+=(wave*.058+.042)*t*t*h;
 p.y+=h*(t-lean*t*t*t)+.006*(1.-abs(position.x))*sin(t*3.14);
 float facing=dot(dir,vec2(.4,-.915));
 float hl=pow(max(0.,.57+.43*sin(a*11.7+base.z*23.+t*3.9+wave)),12.);
 vec3 c=mix(vec3(.033,.085,.025),vec3(.174,.235,.038),tone.x);
 c=mix(c,vec3(.40,.27,.059),tone.y);
 tint=c*(.32+.67*t+.27*facing)+vec3(.32,.191,.052)*hl*t;
 shine=hl;side=position.x;rise=t;posW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;

  const leafMat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { land: { value: valley }, travel: phase },
    vertexShader: profile,
    fragmentShader: `
 varying vec3 posW;varying vec3 tint;varying float rise;varying float side;varying float shine;
 ${haze}
 void main(){
 float curve=sqrt(max(0.,1.-side*side));
 float lit=pow(max(0.,dot(normalize(posW-cameraPosition),normalize(vec3(.421,.125,-1.)))),8.);
 vec3 c=tint*(.64+curve*.44+.21*side+.073*sin(side*24.))*(.18+.78*rise);
 c+=vec3(1.,.80,.24)*(.043+shine*.32+lit*.16)*pow(1.-abs(side-.72)*.57,12.)*rise;
 c+=vec3(.48,.28,.04)*lit*rise*rise*(.3+shine);
 c*=vec3(.72,.83,.66)*(.73+.18*sin(4.*posW.x+posW.z*1.2)+.15*sin(12.7*posW.x+posW.z*.722));
 c*=.6+.58*smoothstep(.04,.68,posW.y);
 c=mix(c,vec3(.015,.027,.008),smoothstep(8.,19.,length(cameraPosition-posW))*.58);
 gl_FragColor=vec4(haze(c,posW),1.);
 }`,
  });

  const bulbs = [];
  function plantPatch(near) {
    const roots = [];
    const bends = [];
    const tones = [];
    const n = near ? 7 : 35;
    for (let k = -n; k <= n; k++) {
      if (!k) continue;
      const x0 = k * 0.39;
      for (let z = -12 + R() * 0.16; z <= 16; z += 0.146 + R() * 0.047) {
        if ((Math.abs(x0) < 2.9 && z > -2) === !near) continue;
        if (Math.abs(z) < 0.69 && x0 > -0.92 && x0 < 1.5) continue;
        if (!near && Math.abs(x0) > 7 && z > 11) continue;
        const x = x0 + R() * 0.06 - 0.03;
        const y = groundHeight(x, z) - 0.019;
        const scale = 0.76 + 0.45 * R();
        if (near && Math.abs(x) < 1.9) bulbs.push([x, y, z, scale]);
        const count = near ? 12 : 5;
        for (let leaf = 0; leaf < count; leaf++) {
          const r = R();
          roots.push(x, y + 0.018, z, (0.41 + 0.36 * R()) * scale * (1 - 0.14 * r));
          bends.push(
            leaf * 2.4 + R() * 1.6,
            r * 0.39 + 0.04,
            0.02 + r * r * 0.36,
            0.0065 + R() * 0.007 + (near ? 0 : 0.006)
          );
          tones.push(R(), R() > 0.957 ? R() * 0.93 : 0);
        }
      }
    }
    const geo = new T.InstancedBufferGeometry();
    const base = new T.PlaneGeometry(2, 1, 1, near ? 8 : 3);
    base.translate(0, 0.5, 0);
    geo.index = base.index;
    geo.setAttribute("position", base.attributes.position);
    for (const [key, arr, len] of [
      ["base", roots, 4],
      ["bend", bends, 4],
      ["tone", tones, 2],
    ]) {
      geo.setAttribute(
        key,
        new T.InstancedBufferAttribute(new Float32Array(arr), len)
      );
    }
    geo.instanceCount = roots.length / 4;
    const m = mesh(geo, leafMat);
    m.frustumCulled = false;
  }
  plantPatch(true);
  plantPatch(false);

  const skin = paint(512, 512, (c, w, h) => {
    c.fillStyle = "#923d43";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2300; i++) {
      const x = R() * w;
      c.beginPath();
      c.moveTo(x, 0);
      c.bezierCurveTo(x + 3, 120, x - 2, 360, x, 512);
      c.strokeStyle =
        R() > 0.44
          ? "rgba(246,161,103," + R() * 0.16 + ")"
          : "rgba(57,6,33," + R() * 0.24 + ")";
      c.lineWidth = R() * 3;
      c.stroke();
    }
  });
  const bulbGeo = new T.LatheGeometry(
    [
      [0.001, -0.038],
      [0.027, -0.031],
      [0.054, -0.016],
      [0.065, 0.007],
      [0.06, 0.03],
      [0.044, 0.047],
      [0.026, 0.062],
      [0.019, 0.088],
      [0.013, 0.118],
    ].map((p) => new T.Vector2(...p)),
    24
  );
  const bulbMat = physical(0xe8b4be, {
    map: skin,
    bumpMap: skin,
    bumpScale: 0.003,
    roughness: 0.51,
  });
  const onion = new T.InstancedMesh(bulbGeo, bulbMat, bulbs.length);
  const o = new T.Object3D();
  bulbs.forEach(([x, y, z, h], i) => {
    o.position.set(x, y + 0.006, z);
    o.scale.setScalar(h * (0.65 + 0.28 * R()));
    o.rotation.set(R() * 0.22 - 0.11, R() * 6, R() * 0.23 - 0.115);
    o.updateMatrix();
    onion.setMatrixAt(i, o.matrix);
    onion.setColorAt(i, new T.Color().setScalar(0.41 + 0.53 * R()));
  });
  scene.add(onion);

  // Clods, grit and dry stems at the bottom of each furrow.
  const debris = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    physical(0x805131),
    2800
  );
  for (let i = 0; i < 2800; i++) {
    const x = R() * 1.81 - 0.905;
    const z = R() * 10 + 2.95;
    const r = 0.002 + R() ** 3 * 0.017;
    o.position.set(x, groundHeight(x, z) + r * 0.1, z);
    o.rotation.set(R() * 0.32, R() * 6, 0.14 * R());
    o.scale.set(
      r * (i % 7 === 0 ? 3.9 : 1.2),
      r * 0.52,
      r * (i % 7 === 0 ? 0.115 : 1)
    );
    o.updateMatrix();
    debris.setMatrixAt(i, o.matrix);
    debris.setColorAt(
      i,
      new T.Color().setScalar((i % 7 === 0 ? 1.84 : 0.16) + R() * 0.26)
    );
  }
  scene.add(debris);

  // A few grains suspended in the backlight.
  const grains = new T.BufferGeometry();
  const gp = [];
  for (let i = 0; i < 1100; i++) gp.push(R() * 11 - 5.5, R() * 3.1, R() * 25 - 9);
  grains.setAttribute("position", new T.Float32BufferAttribute(gp, 3));
  const motes = new T.Points(
    grains,
    new T.ShaderMaterial({
      uniforms: { travel: phase },
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      vertexShader: `
 uniform float travel;varying float fade;void main(){vec3 p=position;
 p.x+=.65*sin(position.z+travel*8.);p.y+=.18*cos(p.z+travel*12.);
 vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
 gl_PointSize=clamp(7./(-v.z),1.,6.);fade=.58*smoothstep(.55,2.,-v.z)*(1.-smoothstep(4.,10.,-v.z))*smoothstep(-.1,.7,p.x);}`,
      fragmentShader: `varying float fade;void main(){gl_FragColor=vec4(1.,.8,.43,fade*(1.-smoothstep(.0,.49,length(gl_PointCoord-.5))));}`,
    })
  );
  scene.add(motes);

  // A life-sized work surface with five separate weathered planks.
  const table = group();
  table.position.set(0.18, 0.86, 0);
  const oak = physical(0xa47550, { map: wood, roughness: 0.82 });
  for (let j = 0; j < 5; j++) {
    const t = track(wood.clone());
    t.repeat.set(0.91, 0.21);
    t.offset.set(R() * 0.1, j * 0.19);
    const plank = cube(
      table,
      0,
      -0.024 + R() * 0.001,
      (j - 2) * 0.166,
      1.67,
      0.048,
      0.164,
      physical(0xcba67d, { map: t, bumpMap: t, bumpScale: 0.0016, roughness: 0.8 })
    );
    plank.rotation.z = 0.00062 * (R() - 0.5);
    plank.receiveShadow = true;
  }
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      cube(table, i * 0.71, -0.461, j * 0.31, 0.083, 0.866, 0.085, oak);
      cube(table, i * 0.71, -0.478, 0, 0.049, 0.07, 0.703, oak);
      cube(table, 0, -0.095, j * 0.315, 1.5, 0.135, 0.065, oak);
    }
  }
  const iron = physical(0x584633, { metalness: 0.6 });
  for (let i = 0; i < 5; i++) {
    for (const j of [-1, 1]) {
      mesh(
        new T.CylinderGeometry(0.005, 0.006, 0.003, 12),
        iron,
        j * 0.716,
        0.0004,
        (i - 2) * 0.166,
        table
      );
    }
  }
  const ao = paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#000c");
    g.addColorStop(0.55, "#0005");
    g.addColorStop(1, "#0000");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  function contact(x, z, w, d) {
    const m = mesh(
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({ map: ao, transparent: true, depthWrite: false }),
      x,
      0.002,
      z,
      table
    );
    m.rotation.x = -PI / 2;
  }

  const bag = group(table);
  bag.position.set(0.282, 0.164, -0.115);
  bag.rotation.set(-0.04, -0.17, 0);
  bag.scale.setScalar(0.094);
  for (const sign of [1, -1]) {
    const pCanvas = document.createElement("canvas");
    pCanvas.width = 768;
    pCanvas.height = 1024;
    const c = pCanvas.getContext("2d");
    c.fillStyle = "#f8f6eb";
    c.fillRect(0, 0, 768, 1024);
    c.fillStyle = "#134933";
    c.fillRect(0, 723, 768, 301);
    c.fillStyle = "#c79b4b";
    c.fillRect(0, 716, 768, 7);
    c.fillStyle = "#163e29";
    c.textAlign = "center";
    if (sign === 1) {
      c.font = "bold 24px sans-serif";
      c.fillText("S A M P L E    /    0 1", 384, 226);
      c.font = "italic 93px Georgia,serif";
      c.fillText("Onion", 384, 333);
      c.save();
      c.translate(384, 566);
      c.strokeStyle = "#244d2b";
      c.lineWidth = 3;
      for (const side of [-1, 1]) {
        for (let a = 1; a <= 11; a++) {
          c.beginPath();
          c.moveTo(0, -93);
          c.bezierCurveTo(
            2 * a * side,
            -35,
            side * a * 17,
            -55,
            side * a * 13,
            47
          );
          c.bezierCurveTo(side * a * 11, 96, side * a * 6, 110, 0, 108);
          c.stroke();
        }
      }
      for (let a = -6; a <= 6; a++) {
        c.beginPath();
        c.moveTo(a, 109);
        c.quadraticCurveTo(a * 2, 123, a * 5, 129 - Math.abs(a));
        c.stroke();
        c.beginPath();
        c.moveTo(a, -81);
        c.quadraticCurveTo(a * 3, -138, a * 8, -166 + Math.abs(a) * 6);
        c.stroke();
      }
      c.restore();
      c.fillStyle = "#eeddac";
      c.font = "bold 28px sans-serif";
      c.fillText("L A B E L    C H E C K", 384, 825);
      c.font = "24px sans-serif";
      c.fillText("Illustration only", 384, 876);
    } else {
      c.font = "bold 36px sans-serif";
      c.fillText("SAMPLE ONLY", 384, 250);
      for (let a = 0; a < 16; a++) {
        c.fillRect(144, 310 + a * 20, a % 4 === 3 ? 260 : 480, 6);
      }
      for (let a = 0; a < 90; a++) {
        c.fillRect(165 + a * 5, 799, 1 + (a % 4), 91);
      }
    }
    for (const a of [30, 38, 46, 105, 110, 126, 131, 1005]) {
      c.fillStyle = "#0002";
      c.fillRect(0, a, 768, 3);
      c.fillStyle = "#fff8";
      c.fillRect(0, a + 3, 768, 4);
    }
    for (let a = 0; a < 70000; a++) {
      c.fillStyle = a % 2 ? "#00000009" : "#ffffff14";
      c.fillRect(R() * 768, R() * 1024, 1.6, 1.6);
    }
    const pTex = new T.CanvasTexture(pCanvas);
    pTex.colorSpace = T.SRGBColorSpace;
    pTex.anisotropy = 4;
    const geo = new T.PlaneGeometry(2, 2, 72, 86);
    const pPos = geo.attributes.position;
    for (let a = 0; a < pPos.count; a++) {
      const u = pPos.getX(a);
      const v = pPos.getY(a);
      const x = u * sign;
      const y = v * 1.75;
      const d = Math.max(0, Math.min(1, (0.78 - v) * 3.3, (v + 1) * 16));
      const bulge = Math.pow(Math.max(0, 1 - x * x), 0.72) * d;
      const wrinkles =
        (0.012 * sin(23 * x + v * 6) +
          0.009 * cos(37 * x + v * 14) +
          0.022 * sin(11 * x + v * 15)) *
        Math.pow(Math.abs(x), 2) *
        d;
      const z =
        sign *
        (bulge * (0.39 - 0.1 * v) +
          wrinkles * (1 - x * x) * 6 +
          0.021 * sin(6 * x) * (1 - x * x) +
          0.04 * Math.exp(-Math.pow((v - 0.77) * 79, 2)) * (1 - x * x));
      pPos.setXYZ(
        a,
        x * (1.24 - 0.085 * d + 0.035 * sin(5 * v) * d),
        y + 0.033 * sin(x * 4) * (1 - v * v),
        z * (1 - v ** 18)
      );
    }
    geo.computeVertexNormals();
    const mat = new T.MeshStandardMaterial({
      map: pTex,
      roughness: 0.76,
      side: T.DoubleSide,
    });
    bag.add(new T.Mesh(geo, mat));
    track(pTex);
  }
  contact(0.276, -0.113, 0.38, 0.177);

  const trace = mesh(
    new T.PlaneGeometry(0.207, 0.00148),
    new T.MeshBasicMaterial({ color: 0xffe1a3, transparent: true, opacity: 0 }),
    0.282,
    0.165,
    -0.065,
    table
  );
  trace.rotation.y = -0.17;

  const book = group(table);
  book.position.set(-0.106, 0.012, 0.144);
  book.rotation.y = -0.131;
  const leather = physical(0x274334, { roughness: 0.86 });
  const pages = physical(0xd8c394);
  cube(book, 0, 0.001, 0, 0.418, 0.01, 0.284, leather);
  for (let i = 0; i < 4; i++) {
    cube(book, 0.001 * i, 0.007 + i * 0.003, 0, 0.403, 0.0028, 0.271, pages);
  }
  const paper = paint(1536, 1024, (c, w, h) => {
    c.fillStyle = "#fff9e3";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 98000; i++) {
      c.fillStyle = R() > 0.5 ? "#7b601012" : "#69441008";
      c.fillRect(R() * w, R() * h, 2, 2);
    }
    c.fillStyle = "#2c4733";
    c.font = "bold 25px Arial";
    c.fillText("K I S A N   D R I S H T I", 80, 103);
    c.fillText("S A M P L E    /    0 1", 865, 103);
    c.font = "italic 83px Georgia,serif";
    c.fillText("North field", 80, 250);
    c.fillText("Harvest", 865, 250);
    for (let j = 0; j < 7; j++) {
      c.fillStyle = "#9d9a8688";
      for (const x of [80, 865]) c.fillRect(x, 302 + j * 95, 590, 2);
    }
    c.font = "32px Arial";
    c.fillStyle = "#3c4b39";
    for (const [i, label] of [
      "Crop",
      "Field size",
      "Spray date",
      "Product",
      "Waiting period",
    ].entries()) {
      c.fillText(label, 82, 372 + i * 95);
      c.fillText(
        ["Onion", "2 acres", "24 Dec", "Sample A", "21 days"][i],
        449,
        372 + i * 95
      );
    }
    c.fillText("24 Dec", 870, 372);
    c.fillText("14 Jan", 1360, 372);
    c.font = "italic 47px Georgia,serif";
    c.fillText("Wait through 14 Jan", 865, 657);
    c.font = "27px Arial";
    c.fillText("Illustrative record only", 865, 845);
    const g = c.createLinearGradient(686, 0, 850, 0);
    g.addColorStop(0, "#2e1d0e00");
    g.addColorStop(0.48, "#43240d63");
    g.addColorStop(0.505, "#2e100eb5");
    g.addColorStop(0.53, "#2e1d0e44");
    g.addColorStop(1, "#2e1d0e00");
    c.fillStyle = g;
    c.fillRect(686, 0, 164, h);
  });
  const pageGeo = new T.PlaneGeometry(0.403, 0.271, 84, 1);
  for (let j = 0; j < pageGeo.attributes.position.count; j++) {
    pageGeo.attributes.position.setZ(
      j,
      0.003 * sin(Math.abs(pageGeo.attributes.position.getX(j)) * 16)
    );
  }
  pageGeo.computeVertexNormals();
  const pp = mesh(pageGeo, physical(0xffffff, { map: paper }), 0, 0.018, 0, book);
  pp.rotation.x = -PI / 2;
  const line = cube(book, 0.028, 0.0228, -0.012, 0.14, 0.0009, 0.004, physical(0xbb6618));
  const dot = mesh(ball, physical(0xbd650e), 0, 0.0228, -0.012, book);
  dot.scale.set(0.005, 0.0015, 0.005);
  contact(-0.105, 0.148, 0.68, 0.47);

  const pencil = group(table);
  pencil.position.set(-0.362, 0.01, 0.18);
  pencil.rotation.y = 0.19;
  pencil.rotation.x = PI / 2;
  mesh(
    new T.CylinderGeometry(0.006, 0.006, 0.17, 6),
    physical(0xae5b19),
    0,
    0,
    0,
    pencil
  );
  mesh(
    new T.ConeGeometry(0.006, 0.025, 6),
    physical(0xdebd81),
    0,
    -0.097,
    0,
    pencil
  ).rotation.z = PI;
  mesh(
    new T.ConeGeometry(0.002, 0.006, 6),
    physical(0x201c18),
    0,
    -0.108,
    0,
    pencil
  ).rotation.z = PI;
  mesh(
    new T.CylinderGeometry(0.0062, 0.0062, 0.021, 12),
    physical(0xb19961, { metalness: 0.5 }),
    0,
    0.075,
    0,
    pencil
  );

  for (let j = 0; j < 3; j++) {
    const x = 0.441 + j * 0.108;
    const z = 0.035 + (j % 2) * 0.106;
    const b = mesh(bulbGeo, bulbMat, x, 0.044, z, table);
    b.rotation.set(-0.43, j * 0.644, -0.54 + j * 0.25);
    b.scale.setScalar(1.06);
    contact(x, z, 0.208, 0.157);
    for (let i = 0; i < 8; i++) {
      const r = 0.018 + R() * 0.019;
      const m = mesh(new T.ConeGeometry(0.003, r, 5), physical(0xb98638), 0, 0.105, 0, b);
      m.rotation.x = R() - 0.5;
      m.rotation.z = R() - 0.5;
    }
  }
  table.traverse((m) => {
    if (m.isMesh && !m.material.transparent) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });

  // Shallow focus, sun diffusion and a restrained film curve, all in scene space.
  const rt = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  });
  const finalScene = new T.Scene();
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  flat.position.z = 1;
  const post = mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: {
        frame: { value: rt.texture },
        depth: { value: rt.depthTexture },
        focus: { value: 1 },
        aperture: { value: 0 },
        px: { value: new T.Vector2() },
        sunUv: { value: new T.Vector2() },
        p: { value: 0 },
      },
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 v;uniform sampler2D frame,depth;uniform float focus,aperture,p;uniform vec2 px,sunUv;
 float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 void main(){
 float d=texture2D(depth,v).r;
 float z=(.022*140.)/(140.-d*(140.-.022));
 float coc=clamp(abs((z-focus)/max(z,.05))*.97*aperture,0.,1.);
 float r=.57+8.*coc;
 vec3 c=texture2D(frame,v).rgb;
 vec2 dir=vec2(.41,.91);
 float wt=1.;
 for(int i=0;i<13;i++){
   dir=mat2(-.737,.676,-.676,-.737)*dir;
   vec2 offset=dir*sqrt((float(i)+.5)/13.);
   vec3 col=texture2D(frame,v+offset*px*r).rgb;
   float k=1.+dot(col,col)*.5;c+=col*k;wt+=k;
 }
 c/=wt;
 vec2 aspect=vec2(px.y/px.x,1.);
 float glow=length((v-sunUv)*aspect);
 c+=vec3(1.,.52,.14)*(.068*exp(-glow*3.)+.05*exp(-glow*9.));
 float shade=dot((v-.5),(v-.5));c*=1.-.63*shade;
 c=mix(c,vec3(dot(c,vec3(.27,.67,.06))),.088);
 c=pow(max(c,vec3(0.)),vec3(.477));
 c=(c-.27)*1.055+.262;
 c+=vec3(.013,.017,.022);
 c+=(hash(gl_FragCoord.xy)-.5)*.017;
 gl_FragColor=vec4(c,1.);
 }`,
    }),
    0,
    0,
    0,
    finalScene
  );
  const U = post.material.uniforms;

  // Continuous time samples: progress, position, sightline target, vertical FOV, focus distance, aperture.
  const keys = [
    [0, -1.74, 1.81, 14, -1.66, 1.61, 4, 47, 6, 0.013],
    [0.068, -1.32, 1.47, 12.42, -1.18, 1.07, 6, 45, 6, 0.07],
    [0.14, -0.12, 0.92, 10.22, -0.057, 0.56, 7, 44, 3.3, 0.26],
    [0.21, 0.04, 0.53, 8.64, 0.067, 0.63, 6.1, 44, 2.5, 0.46],
    [0.265, 0.105, 0.331, 7.45, 0.16, 0.3, 6.6, 44, 1.2, 0.88],
    [0.318, 0.084, 0.24, 6.55, 0.23, 0.19, 5.94, 42, 0.61, 1],
    [0.365, 0.058, 0.237, 6.12, 0.25, 0.167, 5.5, 42, 0.64, 1],
    [0.435, -0.16, 0.82, 4.1, 0.03, 0.88, 2.6, 45, 2.5, 0.36],
    [0.494, -0.05, 1.27, 2.36, 0.2, 1.055, 0.035, 44, 2.4, 0.44],
    [0.555, 0.11, 1.16, 0.96, 0.462, 1.025, -0.115, 42, 1.095, 0.78],
    [0.61, 0.209, 1.076, 0.66, 0.462, 1.03, -0.113, 39, 0.8, 1.1],
    [0.655, 0.39, 1.124, 0.566, 0.462, 1.022, -0.1, 40, 0.718, 1.25],
    [0.725, 0.154, 1.42, 0.498, 0.084, 0.89, 0.144, 43, 0.64, 0.57],
    [0.785, 0.064, 1.482, 0.319, 0.074, 0.885, 0.144, 44, 0.628, 0.21],
    [0.855, 0.071, 1.438, 0.224, 0.074, 0.89, 0.144, 44, 0.564, 0.21],
    [0.9, 0.21, 1.85, 0.38, 0.16, 0.97, -0.34, 45, 1.37, 0.32],
    [0.955, 0.49, 2.04, -0.51, 0.51, 1.56, -4.8, 46, 4, 0.1],
    [1, 0.77, 2.1, -1.04, 0.71, 2.88, -9, 44, 6, 0.015],
  ];

  function shot(p) {
    let j = 0;
    while (j < keys.length - 2 && keys[j + 1][0] < p) j++;
    const a = keys[Math.max(0, j - 1)];
    const b = keys[j];
    const c = keys[j + 1];
    const d = keys[Math.min(keys.length - 1, j + 2)];
    const span = c[0] - b[0];
    const q = (p - b[0]) / span;
    const h = q * q * (3 - 2 * q);
    return b.map((x, k) => {
      const prev = ((c[k] - a[k]) / (c[0] - a[0])) * span;
      const next = ((d[k] - b[k]) / (d[0] - b[0])) * span;
      return mix(x, c[k], h) + prev * q * (1 - q) * (1 - q) - next * q * q * (1 - q);
    });
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const density = Math.min(1.5, devicePixelRatio || 1, Math.sqrt(2200000 / (w * h)));
    render.setPixelRatio(density);
    render.setSize(w, h, false);
    rt.setSize(canvas.width, canvas.height);
    U.px.value.set(1 / canvas.width, 1 / canvas.height);
    cam.aspect = w / h;
  }
  resize();

  function draw(p) {
    const [, x, y, z, tx, ty, tz, fov, focal, ap] = shot(p);
    cam.position.set(x, y, z);
    cam.lookAt(tx, ty, tz);
    cam.fov = fov * Math.min(1.24, Math.max(0.88, Math.pow(1.69 / cam.aspect, 0.65)));
    cam.setViewOffset(
      1000 * cam.aspect,
      1000,
      (-0.184 * smooth(0.464, 0.546, p) * (1 - smooth(0.65, 0.709, p)) +
        0.174 * smooth(0.68, 0.748, p) * (1 - smooth(0.871, 0.943, p))) *
        1000 *
        cam.aspect,
      0,
      1000 * cam.aspect,
      1000
    );
    cam.aspect = canvas.width / canvas.height;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const v = Math.tan((cam.fov * PI) / 360);
    backdrop.material.uniforms.lens.value.set(v * cam.aspect, v);
    backdrop.material.uniforms.pitch.value = y;
    backdrop.material.uniforms.shift.value =
      (2 * cam.view.offsetX) / cam.view.fullWidth;
    const s = vec(x + 0.421, y + 0.128, z - 1).project(cam);
    U.sunUv.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5);
    U.focus.value = focal;
    U.aperture.value = ap;
    U.p.value = p;
    table.visible = p > 0.32 && p < 0.954;
    table.position.y = 0.86 - 0.72 * (1 - smooth(0.322, 0.378, p));
    trace.position.y = 0.26 - 0.191 * smooth(0.548, 0.663, p);
    trace.material.opacity = smooth(0.534, 0.556, p) * (1 - smooth(0.65, 0.66, p)) * 0.93;
    phase.value = p;
    const fill = smooth(0.735, 0.853, p);
    line.scale.x = 0.14 * fill + 0.0001;
    line.position.x = 0.028 + 0.07 * fill;
    dot.position.x = 0.028 + 0.14 * fill;
    render.setRenderTarget(rt);
    render.render(scene, cam);
    render.setRenderTarget(null);
    render.render(finalScene, flat);
  }

  return {
    draw,
    resize,
    dispose() {
      for (const root of [scene, finalScene]) {
        root.traverse((m) => {
          if (m.isInstancedMesh) m.dispose();
          if (m.geometry) m.geometry.dispose();
          if (m.material) m.material.dispose();
        });
      }
      resources.forEach((t) => t.dispose());
      rt.dispose();
      sun.shadow.dispose();
      render.dispose();
    },
  };
}
