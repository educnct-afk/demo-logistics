/* ---------- the lens and the film ----------
   The scene is drawn once in high range, then: contact shade in corners, depth of field, glow, light shafts, and a graded print to the screen.
   Everything the grade needs is in `o`, which the story sets for each moment. */
function film3(T, r, small) {
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new T.Scene(), tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new T.Mesh(tri, null); quad.frustumCulled = false; scene.add(quad);
  const V = 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', H = 'precision highp float;varying vec2 v;';
  const Z = 'uniform sampler2D tD;uniform vec2 nf;float lz(vec2 u){float d=texture2D(tD,u).x;return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}';
  const mat = (frag, uniforms, defines = {}) => new T.ShaderMaterial({ vertexShader: V, fragmentShader: H + frag, uniforms, defines, depthTest: false, depthWrite: false });
  const tex = (w, h, o = {}) => { const t = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, ...o }); t.texture.generateMipmaps = false; return t; };
  const nf = { value: new T.Vector2() }, px = { value: new T.Vector2() }, tD = { value: null }, focus = { value: 10 }, ap = { value: 0 }, U = v => ({ value: v });

  // corners and gaps get darker, worked out from depth alone
  const ao = mat(Z + `uniform vec4 pj;uniform vec2 px;uniform float rad;
    vec3 P(vec2 u){float z=lz(u);vec2 n=u*2.-1.;return vec3((n.x+pj.z)*z/pj.x,(n.y+pj.w)*z/pj.y,-z);}
    void main(){vec3 p=P(v);if(-p.z>160.){gl_FragColor=vec4(1.);return;}
      vec3 a=P(v+vec2(px.x,0.))-p,a2=p-P(v-vec2(px.x,0.)),b=P(v+vec2(0.,px.y))-p,b2=p-P(v-vec2(0.,px.y));if(abs(a2.z)<abs(a.z))a=a2;if(abs(b2.z)<abs(b.z))b=b2;vec3 n=normalize(cross(a,b));
      float R=clamp(rad*pj.y/-p.z*.5,px.y*3.,.12),ang=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,s=0.;
      for(int i=0;i<TAPS;i++){float f=(float(i)+.5)/float(TAPS);float t=ang+float(i)*2.39996;vec2 o=vec2(cos(t)*pj.x/pj.y,sin(t))*R*sqrt(f);vec3 d=P(v+o)-p;float l=length(d);s+=max(0.,dot(n,d)/(l+1e-4)-.08)*(1.-smoothstep(rad*.4,rad*2.2,l));}
      gl_FragColor=vec4(vec3(clamp(1.-s*2.1/float(TAPS),0.,1.)),1.);}`, { tD, nf, px, pj: U(new T.Vector4()), rad: U(.7) }, { TAPS: small ? 7 : 12 });
  const aoBlur = mat(Z + 'uniform sampler2D tA;uniform vec2 px;void main(){float z=lz(v),s=0.,w=0.;for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec2 u=v+(vec2(x,y)+.5)*px;float k=1./(1.+abs(lz(u)-z)*24./z);s+=texture2D(tA,u).r*k;w+=k;}gl_FragColor=vec4(vec3(s/w),1.);}', { tD, nf, px, tA: U(null) });
  // half size copy; alpha is how far out of focus the point is, negative in front
  const COC = 'uniform float focus,ap;float coc(float z){return clamp(ap*(z-focus)/z,-1.,1.);}';
  const pre = mat(Z + COC + 'uniform sampler2D tC,tA;void main(){vec3 c=min(texture2D(tC,v).rgb*texture2D(tA,v).r,vec3(9.));gl_FragColor=vec4(c,coc(lz(v)));}', { tD, nf, focus, ap, tC: U(null), tA: U(null) });
  const dof = mat(`uniform sampler2D tH;uniform vec2 px;uniform float R;void main(){vec4 c=texture2D(tH,v);float cc=abs(c.a)*R,near=0.;vec3 s=c.rgb;float w=1.;
    for(int i=1;i<TAPS;i++){float q=sqrt(float(i)/float(TAPS)),t=float(i)*2.39996;float d=q*R;vec4 a=texture2D(tH,v+vec2(cos(t),sin(t))*d*px);float k=abs(a.a)*R;if(a.a>c.a&&a.a>0.)k=min(k,cc*1.5);float m=smoothstep(d-1.5,d+.5,k);float l=1.+min(dot(a.rgb,vec3(.3)),6.)*.35;s+=a.rgb*m*l;w+=m*l;if(a.a<0.)near+=m;}
    gl_FragColor=vec4(s/w,clamp(max(smoothstep(.6,2.2,cc),near/float(TAPS)*3.),0.,1.));}`, { tH: U(null), px, R: U(12) }, { TAPS: small ? 18 : 40 });
  // the samples leave gaps in bright blur; a second, smaller disc fills them
  const calm_ = mat('uniform sampler2D tH,tS;uniform vec2 px;uniform float R;void main(){vec4 c=texture2D(tH,v),s=c;float q=max(abs(texture2D(tS,v).a),c.a*.6)*R*.36,w=1.;for(int i=0;i<16;i++){float t=float(i)*2.39996;vec2 o=vec2(cos(t),sin(t))*sqrt((float(i)+.7)/16.)*q;vec4 a=texture2D(tH,v+o*px);float k=min(a.a,c.a)+.0001;s+=a*k;w+=k;}gl_FragColor=s/w;}', { tH: U(null), tS: U(null), px, R: U(12) });
  const down = mat('uniform sampler2D tH;uniform vec2 p;uniform float knee;void main(){vec3 s=texture2D(tH,v).rgb*4.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);s+=texture2D(tH,v+o*p).rgb;}s/=8.;float l=max(s.r,max(s.g,s.b));gl_FragColor=vec4(s*mix(1.,smoothstep(.75,1.9,l),knee),1.);}', { tH: U(null), p: U(new T.Vector2()), knee: U(0) });
  const up = mat('uniform sampler2D tH,tL;uniform vec2 p;void main(){vec3 s=vec3(0.);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)s+=texture2D(tL,v+vec2(x,y)*p).rgb*float((2-abs(x))*(2-abs(y)));gl_FragColor=vec4(texture2D(tH,v).rgb+s/16.*.9,1.);}', { tH: U(null), tL: U(null), p: U(new T.Vector2()) });
  const rays = mat(Z + 'uniform sampler2D tH;uniform vec2 sun;void main(){vec2 d=(sun-v)*.86/float(28);vec2 u=v+d*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float k=1.;vec3 s=vec3(0.);for(int i=0;i<28;i++){vec2 q=clamp(u,.002,.998);s+=min(texture2D(tH,q).rgb,vec3(2.5))*step(900.,lz(q))*k*exp(-dot(q-sun,q-sun)*9.);u+=d;k*=.965;}gl_FragColor=vec4(s/28.,1.);}', { tD, nf, tH: U(null), sun: U(new T.Vector2()) });
  const print = mat(Z + COC + `uniform sampler2D tC,tA,tF,tB,tR;uniform vec2 px;uniform float exposure,bloom,shafts,vig,foot,footAt,head,headAt,t,asp;uniform vec3 shade,lit;
    vec3 neutral(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.72)return c;float d=.28,n=1.-d*d/(p+d-.72);c*=n/p;float g=1.-1./(.14*(p-n)+1.);return mix(c,vec3(n),g);}
    void main(){vec3 c=texture2D(tC,v).rgb*texture2D(tA,v).r;vec4 f=texture2D(tF,v);c=mix(c,f.rgb,f.a);
      c+=texture2D(tB,v).rgb*bloom+texture2D(tR,v).rgb*shafts;c*=exposure;
      vec2 q=(v-.5)*vec2(min(asp,1.5),1.);c*=1.-vig*smoothstep(.18,.95,dot(q,q)*1.7);float zf=foot*(1.-smoothstep(footAt,footAt+.17,v.y)),zh=head*smoothstep(headAt-.15,headAt,v.y);c*=(1.-zf)*(1.-zh);c/=1.+max(c.r,max(c.g,c.b))*3.6*smoothstep(.35,.72,max(zf,zh));
      float l=dot(c,vec3(.2126,.7152,.0722));c*=mix(shade,lit,smoothstep(.0,.55,l));
      c=neutral(c);c=pow(max(c,0.),vec3(1.06));c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
      float n=fract(sin(dot(gl_FragCoord.xy+t,vec2(12.9898,78.233)))*43758.5453)-.5;c+=n*(.018+.012*(1.-min(l,1.)));gl_FragColor=vec4(c,1.);}`,
    { tD, nf, focus, ap, px, tC: U(null), tA: U(null), tF: U(null), tB: U(null), tR: U(null), exposure: U(1), bloom: U(.5), shafts: U(0), vig: U(.35), foot: U(0), footAt: U(.3), head: U(0), headAt: U(.7), t: U(0), asp: U(1), shade: U(new T.Vector3(1, 1, 1)), lit: U(new T.Vector3(1, 1, 1)) });

  let main, a1, a2, h1, h2, h3, ry, B = [], W = 0, H_ = 0; const sunV = new T.Vector3();
  const go = (m, to) => { quad.material = m; r.setRenderTarget(to); r.render(scene, cam); };
  function size(w, h) {
    if (w === W && h === H_) return; W = w; H_ = h; [main, a1, a2, h1, h2, h3, ry, ...B].forEach(x => { if (x) { if (x.depthTexture) x.depthTexture.dispose(); x.dispose(); } });
    const w2 = w >> 1, h2_ = h >> 1; main = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: small ? 2 : 4 }); main.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); main.depthTexture.minFilter = main.depthTexture.magFilter = T.NearestFilter;
    a1 = tex(w2, h2_); a2 = tex(w2, h2_); h1 = tex(w2, h2_); h2 = tex(w2, h2_); h3 = tex(w2, h2_); ry = tex(w >> 2, h >> 2); B = []; for (let i = 0, x = w >> 2, y = h >> 2; i < 6 && Math.min(x, y) > 6; i++, x >>= 1, y >>= 1) B.push(tex(x, y)); const n = B.length; for (let i = 0; i < n - 1; i++) B.push(tex(B[i].width, B[i].height)); B.n = n;
    px.value.set(1 / w2, 1 / h2_); tD.value = main.depthTexture;
  }
  /* o: focus (metres), aperture (0 to 1), exposure, bloom, shafts, vig, foot, shade, lit, sun (direction) */
  function shoot(world, camera, o) {
    r.setRenderTarget(main); r.render(world, camera);
    const e = camera.projectionMatrix.elements; nf.value.set(camera.near, camera.far); focus.value = o.focus; ap.value = o.aperture; ao.uniforms.pj.value.set(e[0], e[5], e[8], e[9]); ao.uniforms.rad.value = o.ao || .7;
    go(ao, a1); aoBlur.uniforms.tA.value = a1.texture; go(aoBlur, a2);
    pre.uniforms.tC.value = main.texture; pre.uniforms.tA.value = a2.texture; go(pre, h1);
    dof.uniforms.tH.value = h1.texture; dof.uniforms.R.value = Math.min(22, H_ * .0085); go(dof, h3); calm_.uniforms.tH.value = h3.texture; calm_.uniforms.tS.value = h1.texture; calm_.uniforms.R.value = dof.uniforms.R.value; go(calm_, h2);
    const n = B.n; let src = h2; for (let i = 0; i < n; i++) { down.uniforms.tH.value = src.texture; down.uniforms.knee.value = i ? 0 : 1; down.uniforms.p.value.set(1 / src.width, 1 / src.height); go(down, B[i]); src = B[i]; }
    let low = B[n - 1]; for (let i = n - 2; i >= 0; i--) { up.uniforms.tH.value = B[i].texture; up.uniforms.tL.value = low.texture; up.uniforms.p.value.set(1 / low.width, 1 / low.height); go(up, B[n + i]); low = B[n + i]; }
    let k = o.shafts; if (k > .001) { sunV.copy(o.sun).multiplyScalar(1000).add(camera.position).project(camera); if (sunV.z > 1) k = 0; else { rays.uniforms.tH.value = h1.texture; rays.uniforms.sun.value.set(sunV.x * .5 + .5, sunV.y * .5 + .5); go(rays, ry); } }
    const u = print.uniforms; u.tC.value = main.texture; u.tA.value = a2.texture; u.tF.value = h2.texture; u.tB.value = low.texture; u.tR.value = ry.texture; u.exposure.value = o.exposure; u.bloom.value = o.bloom; u.shafts.value = k; u.vig.value = o.vig; u.foot.value = o.foot; u.footAt.value = o.footAt; u.head.value = o.head; u.headAt.value = o.headAt; u.shade.value.set(...o.shade); u.lit.value.set(...o.lit); u.asp.value = W / H_; u.t.value = o.t || 0; go(print, null);
  }
  return { size, shoot };
}
