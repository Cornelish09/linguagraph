import * as T from "three";
const vertex = `
varying vec2 point;
void main(){point=position.xy;gl_Position=vec4(position.xy,0.,1.);}`;
const earth = `
varying vec2 point;
uniform sampler2D terrain;
uniform vec2 center,scale,angles;
uniform float alpha,tilt,loaded,detail,reading;
float grit(vec2 x){return fract(52.982*fract(dot(x,vec2(.06711056,.00583715))));}
vec3 backdrop(vec2 xy) {
  vec2 v=xy-vec2(.02,.07);
  float light=exp(-2.45*dot(v,v));
  if(reading>.5){
    vec2 g=xy*vec2(7.,5.)*(1.-.12*dot(xy,xy));
    vec2 d=abs(fract(g+.5)-.5)/max(fwidth(g),vec2(.0001));
    float grid=1.-smoothstep(.0,1.,min(d.x,d.y));
    return vec3(.009,.022,.055)+vec3(.025,.075,.188)*light+
      grid*vec3(.012,.03,.055)+(grit(gl_FragCoord.xy)-.5)*.019;
  }
  vec3 col=vec3(.007,.018,.043)+vec3(.024,.084,.18)*light;
  // Perspective grid below the graph. Keep the whole framebuffer opaque.
  float depth=max(.22,1.-xy.y*1.45);
  vec2 grid=vec2(xy.x*9.,xy.y*6.)/depth;
  vec2 dist=abs(fract(grid+.5)-.5)/max(fwidth(grid),vec2(.0001));
  float mask=1.-smoothstep(.05,1.05,min(dist.x,dist.y));
  float fade=(1.-smoothstep(-.44,.27,xy.y))*(1.-smoothstep(.7,1.25,length(xy)));
  return col+vec3(.035,.088,.17)*mask*fade+(grit(gl_FragCoord.xy)-.5)/255.;
}
void main(){
 vec3 base=backdrop(point);
 if(alpha<=.001){gl_FragColor=vec4(base,1.);return;}
 vec2 p=point*scale-center;
 p=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*p;
 float d=length(p);
 if(d>1.09){gl_FragColor=vec4(base,1.);return;}
 float edge=abs(1.-d);
 float sun=.52+.48*clamp(-p.x*.9+p.y*.62,0.,1.);
 vec3 glow=vec3(.035,.34,1.)*exp(-edge*77.)+vec3(.29,.71,1.)*exp(-edge*430.);
 if(d>=1.){gl_FragColor=vec4(base+glow*sun*alpha*(1.-smoothstep(.035,.087,edge)),1.);return;}
 float z=sqrt(max(.0,1.-d*d));
 float lat=asin(clamp(p.y*cos(angles.y)+z*sin(angles.y),-1.,1.));
 float lon=angles.x+atan(p.x,z*cos(angles.y)-p.y*sin(angles.y));
 vec2 uv=vec2(lon/6.2831853+.5,lat/3.14159265+.5);
 float raw=texture2D(terrain,uv).r*loaded;
 float mask=smoothstep(.055,.32,raw);
 float coast=clamp(fwidth(raw)*1.85,0.,1.);
 float h=clamp((raw-.57)*3.+.35,0.,1.);
 vec2 geo=degrees(vec2(lon,lat));
 vec2 q=(.5-abs(fract(geo/10.+.5)-.5))/max(fwidth(geo/10.),vec2(.00001));
 float lines=1.-smoothstep(.05,.98,min(q.x,q.y));
 float g=grit(gl_FragCoord.xy);
 float stipple=step(.94,grit(floor(uv*vec2(4900.,2450.))))*detail;
 vec3 sea=vec3(.004,.023,.052)+vec3(.004,.033,.067)*(1.-z);
 vec3 land=vec3(.024,.069,.141)+vec3(.111,.255,.451)*h*(.62+g*.6)+vec3(.008,.02,.042)*stipple;
 vec3 col=mix(sea,land,mask)+vec3(.18,.32,.49)*coast*(.29+g*.48);
 col+=vec3(.50,.68,.91)*coast*step(.6,g)*detail;
 col+=vec3(.026,.079,.132)*lines*(.65+.35*z);
 col+=sun*vec3(.011,.091,.288)*pow(1.-z,3.)+glow*sun;
 gl_FragColor=vec4(mix(base,col,alpha),1.);
}`;
const vtx = `
attribute vec4 ink;
varying vec4 v;
varying float extent;
uniform float ratio;
void main(){gl_Position=vec4(position.xy,0.,1.);gl_PointSize=abs(position.z)*ratio;extent=position.z;v=ink;}
`;
const pearl = `
varying vec4 v;
void main(){
 vec2 p=(gl_PointCoord*2.-1.)*2.55;
 float r=length(p);
 if(r>2.55) discard;
 float z=sqrt(max(0.,1.-dot(p,p)));
 float highlight=pow(max(0.,dot(vec3(p,z),normalize(vec3(-.32,-.65,.78)))),10.);
 float rim=pow(1.-z,1.6);
 vec3 c=v.rgb*(.84+.16*z-.16*p.y)+vec3(.6,.65,.55)*highlight+vec3(.52,.48,.32)*rim;
 float halo=.55*exp(-max(0.,r-1.)*2.6);
 float mask=1.-smoothstep(.96,1.02,r);
 gl_FragColor=vec4(mix(v.rgb,c,mask),v.a*mix(halo,1.,mask));
}`;
const dot = `
varying vec4 v;
varying float extent;
void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float r=length(p);if(r>1.)discard;
 float glow=exp(-r*4.2)*.85+exp(-r*r*10.)*.2;
 float core=1.-smoothstep(.135,.21,r);
 vec3 c=v.rgb*(glow+core*.86)+vec3(.78,.9,1.)*(1.-smoothstep(.04,.16,r));
 if(extent<0.&&v.a>.82){
   vec2 st=p*2.55;
   float depth=sqrt(max(0.,1.-dot(st,st)));
   vec3 n=vec3(st,depth);
   float sheen=pow(max(0.,dot(n,normalize(vec3(-.4,-.65,.7)))),12.);
   float fresnel=pow(1.-depth,1.75);
   vec3 ball=vec3(.014,.14,.76)+vec3(.10,.39,.74)*depth+vec3(.72,.86,1.)*(sheen*.95+fresnel*.92);
   ball+=vec3(.10,.22,.40)*step(.94,fract(sin(dot(floor(st*40.),vec2(45.1,8.2)))*4123.));
   c=mix(c,ball,1.-smoothstep(.385,.398,r));
  }
  gl_FragColor=vec4(c,v.a);
}`;
const marker = `
varying vec4 v;
varying float extent;
void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float r=length(p);
 if(r>1.)discard;
 float rim=1.-smoothstep(.76,.98,r);
 float body=1.-smoothstep(.54,.73,r);
 float spec=pow(max(0.,1.-length(p+vec2(.22,.22))*1.65),3.2)*.34;
 vec3 edgeCol=vec3(.015,.038,.082);
 vec3 fill=v.rgb*(.88+.14*(1.-r))+vec3(.92,.97,1.)*spec;
 vec3 c=mix(edgeCol,fill,body);
 float a=rim*v.a;
 if(a<.01)discard;
 gl_FragColor=vec4(c,a);
}`;
const line = `varying vec4 v; void main(){gl_FragColor=v;}`;
export const levels = {
  Ultra: [2, 18, 8192],
  High: [1.6, 13, 8192],
  Balanced: [1.2, 9, 4096],
  Low: [0.8, 4, 4096],
  "2D": [1, 4, 4096],
};
function batch(scene, type, frag, order, blend = "add") {
  const matOpts = {
    vertexShader: vtx,
    fragmentShader: frag,
    uniforms: { ratio: { value: 1 } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
  };
  if (blend === "alpha") {
    matOpts.blending = T.CustomBlending;
    matOpts.blendEquation = T.AddEquation;
    matOpts.blendSrc = T.SrcAlphaFactor;
    matOpts.blendDst = T.OneMinusSrcAlphaFactor;
    matOpts.blendEquationAlpha = T.AddEquation;
    matOpts.blendSrcAlpha = T.ZeroFactor;
    matOpts.blendDstAlpha = T.OneFactor;
  } else {
    matOpts.blending = T.AdditiveBlending;
  }
  const geometry = new T.BufferGeometry(),
    material = new T.ShaderMaterial(matOpts);
  const obj = new type(geometry, material);
  obj.frustumCulled = false;
  obj.renderOrder = order;
  obj.visible = false;
  scene.add(obj);
  let pos,
    ink,
    count = 0;
  function init(size) {
    if (pos) geometry.dispose();
    pos = new T.BufferAttribute(new Float32Array(size * 3), 3).setUsage(
      T.DynamicDrawUsage,
    );
    ink = new T.BufferAttribute(new Float32Array(size * 4), 4).setUsage(
      T.DynamicDrawUsage,
    );
    geometry.setAttribute("position", pos);
    geometry.setAttribute("ink", ink);
  }
  return {
    begin(cap, ratio) {
      if (!pos || pos.count < cap) init(cap);
      count = 0;
      material.uniforms.ratio.value = ratio;
    },
    add(x, y, s, c, a) {
      if (count >= pos.count) return;
      pos.setXYZ(count, x, y, s);
      ink.setXYZW(count++, c[0], c[1], c[2], a);
    },
    end() {
      obj.visible = count > 0;
      geometry.setDrawRange(0, count);
      if (!count) return;
      for (const att of [pos, ink]) {
        att.clearUpdateRanges();
        att.addUpdateRange(0, count * att.itemSize);
        att.needsUpdate = true;
      }
    },
  };
}
export function renderer(canvas, level, wake, lost) {
  if (level === "2D") return flat(canvas, wake);
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: level === "Ultra" || level === "High",
    powerPreference: "high-performance",
  });
  if (!gl) throw Error("WebGL2");
  const renderer = new T.WebGLRenderer({
    canvas,
    context: gl,
    alpha: false,
    antialias: gl.getContextAttributes().antialias,
  });
  const scene = new T.Scene(),
    camera = new T.Camera();
  const [cap, steps, size] = levels[level];
  const u = {
    center: { value: new T.Vector2() },
    scale: { value: new T.Vector2() },
    angles: { value: new T.Vector2() },
    tilt: { value: 0 },
    alpha: { value: 1 },
    reading: { value: 0 },
    terrain: { value: null },
    loaded: { value: 0 },
    detail: { value: level === "Low" ? 0 : 1 },
  };
  const map = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: earth,
      uniforms: u,
      blending: T.NoBlending,
      depthWrite: false,
      depthTest: false,
    }),
  );
  renderer.setClearColor(0x03060c, 1);
  map.frustumCulled = false;
  scene.add(map);
  let stopped = false,
    tex;
  const fail = (e) => {
    e.preventDefault();
    lost();
  };
  renderer.debug.onShaderError = () => {
    if (!stopped) lost();
  };
  canvas.addEventListener("webglcontextlost", fail);
  let w, h, dpr;
  const edges = batch(scene, T.LineSegments, line, 1, "add"),
    markers = batch(scene, T.Points, marker, 2, "alpha"),
    nodes = batch(scene, T.Points, dot, 3, "add"),
    pearls = batch(scene, T.Points, pearl, 4, "alpha");
  const drawLine = (x, y, X, Y, c, a) => {
    edges.add((x * 2) / w - 1, 1 - (y * 2) / h, 1, c, a);
    edges.add((X * 2) / w - 1, 1 - (Y * 2) / h, 1, c, a);
  };
  return {
    steps,
    begin(W, H, g, total, n, reading) {
      u.reading.value = reading;
      if (w !== W || h !== H) {
        w = W;
        h = H;
        dpr = Math.min(devicePixelRatio, cap, Math.sqrt(5500000 / (w * h)));
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
      }
      if (g.a > 0.002 && !tex) {
        tex = new T.TextureLoader().load(
          "./terrain-" + size + ".webp",
          (t) => {
            if (stopped) {
              t.dispose();
              return;
            }
            t.wrapS = T.RepeatWrapping;
            u.terrain.value = t;
            u.loaded.value = 1;
            wake();
          },
          undefined,
          () => {
            canvas.dataset.map = "grid";
          },
        );
      }
      u.center.value.set((g.x - w * 0.5) / g.r, (h * 0.5 - g.y) / g.r);
      u.scale.value.set((w * 0.5) / g.r, (h * 0.5) / g.r);
      u.angles.value.set(g.lon, g.lat);
      u.tilt.value = g.tilt;
      u.alpha.value = g.a;
      pearls.begin(reading ? n : 1, dpr);
      markers.begin(n * 2, dpr);
      nodes.begin(n * 3 + total * 3 + 256, dpr);
      edges.begin(total * Math.max(steps, 9) * 2 + 4096, dpr);
    },
    dot(x, y, s, c, a) {
      nodes.add((x * 2) / w - 1, 1 - (y * 2) / h, Math.abs(s), c, a);
    },
    sphere(x, y, s, c, a) {
      (u.reading.value ? pearls : nodes).add((x * 2) / w - 1, 1 - (y * 2) / h, -Math.abs(s), c, a);
    },
    marker(x, y, s, c, a) {
      markers.add((x * 2) / w - 1, 1 - (y * 2) / h, s, c, a);
    },
    line: drawLine,
    ring(x, y, r, c, a, segs = 28, dashed = false) {
      if (r < 2 || a <= 0.005) return;
      const step = (Math.PI * 2) / segs;
      for (let k = 0; k < segs; k++) {
        if (dashed && k % 2 === 1) continue;
        const a0 = k * step,
          a1 = (k + 1) * step;
        drawLine(
          x + Math.cos(a0) * r,
          y + Math.sin(a0) * r,
          x + Math.cos(a1) * r,
          y + Math.sin(a1) * r,
          c,
          a,
        );
      }
    },
    end() {
      markers.end();
      nodes.end();
      pearls.end();
      edges.end();
      renderer.render(scene, camera);
    },
    dispose() {
      stopped = true;
      canvas.removeEventListener("webglcontextlost", fail);
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      tex?.dispose();
      renderer.dispose();
      if (!gl.isContextLost() && gl.getExtension("WEBGL_lose_context"))
        renderer.forceContextLoss();
    },
  };
}
const rgb = (c) => "rgb(" + c.map((x) => Math.round(x * 255)).join(",") + ")";
function flat(canvas, wake) {
  const ctx = canvas.getContext("2d");
  const img = new Image();
  img.onload = wake;
  img.src = "./terrain-4096.webp";
  return {
    steps: 4,
    begin(w, h, g, total, n, reading) {
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      if (reading) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#050d1f";
        ctx.fillRect(0, 0, w, h);
      }
      if (g.a > 0.001 && img.naturalWidth) {
        ctx.globalAlpha = g.a;
        ctx.filter = "brightness(.8) sepia(1) hue-rotate(175deg) saturate(5)";
        ctx.drawImage(
          img,
          g.x - g.r * (Math.PI + g.lon),
          g.y - g.r * (Math.PI / 2 - g.lat),
          g.r * Math.PI * 2,
          g.r * Math.PI,
        );
        ctx.filter = "none";
      }
    },
    dot(x, y, s, c, a) {
      ctx.fillStyle = rgb(c);
      ctx.globalAlpha = Math.min(1, a);
      ctx.beginPath();
      ctx.arc(x, y, s * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "white";
      ctx.beginPath();
      ctx.arc(x, y, s * 0.062, 0, Math.PI * 2);
      ctx.fill();
    },
    sphere(x, y, s, c, a) {
      const r = Math.max(4, s * 0.16);
      const grad = ctx.createRadialGradient(
        x - r * 0.28,
        y - r * 0.32,
        r * 0.08,
        x,
        y,
        r,
      );
      grad.addColorStop(0, "#d8f0ff");
      grad.addColorStop(0.55, rgb(c));
      grad.addColorStop(1, c[1] > .7 ? rgb(c) : "#09348a");
      ctx.globalAlpha = Math.min(1, a);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    },
    marker(x, y, s, c, a) {
      const r = Math.max(2.5, s * 0.28);
      ctx.globalAlpha = Math.min(1, a);
      ctx.fillStyle = rgb(c);
      ctx.strokeStyle = "#040a14";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    },
    line(x, y, X, Y, c, a) {
      ctx.globalAlpha = a;
      ctx.strokeStyle = rgb(c);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(X, Y);
      ctx.stroke();
    },
    ring(x, y, r, c, a, _segs = 28, dashed = false) {
      if (r < 2 || a <= 0.005) return;
      ctx.save();
      ctx.globalAlpha = Math.min(1, a);
      ctx.strokeStyle = rgb(c);
      ctx.lineWidth = 1.2;
      if (dashed) ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    },
    end() {
      ctx.globalAlpha = 1;
    },
    dispose() {
      img.onload = null;
    },
  };
}
