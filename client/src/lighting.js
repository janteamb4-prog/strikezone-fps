import * as T from 'three';
import { solids } from '../../shared/lighting.js';
const loader = new T.TextureLoader();
export function surface(file, repeatX = 1, repeatY = 1) {
  const t = loader.load('/graphics/' + file + '.webp');
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 4;
  return t;
}
const sunPosition = new T.Vector3(61, 34, 18);
const atmosphere = `
uniform sampler2D port;
vec3 skyAt(vec3 d){
  float x=fract(atan(d.z,d.x)*0.15915494+0.702);
  float h=0.054+0.600*asin(clamp(d.y,-1.,1.));
  float u=x*.945+.055;
  vec3 c=texture2D(port,vec2(u,h)).rgb;
  if(x>.944)c=mix(c,texture2D(port,vec2(u-.945,h)).rgb,smoothstep(.944,1.,x));
  c=mix(c,vec3(.18,.31,.46),smoothstep(.80,.994,h));
  return c;
}
`;
function sky(scene, texture) {
  const dome = new T.Mesh(
    new T.SphereGeometry(185, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      toneMapped: false,
      uniforms: { port: { value: texture } },
      vertexShader: `varying vec3 vDir;
    void main(){
      vDir=position;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    }`,
      fragmentShader:
        atmosphere +
        `
    varying vec3 vDir;
    void main(){
      vec3 d=normalize(vDir);
      gl_FragColor=vec4(skyAt(d),1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = -100;
  scene.add(dome);
}
// Fresnel reflection rays intersect the nearest simplified building or yard prop.
// All ray work stays on the client. Dynamic players use the normal shadow pass.
function pave(scene, port, quality) {
  const groundMap = surface('asphalt', 13, 13);
  const material = new T.MeshStandardMaterial({
    color: 0xcdced0,
    map: groundMap,
    roughness: 0.92,
    bumpMap: groundMap,
    bumpScale: 0.15,
  });
  const ground = new T.Mesh(new T.PlaneGeometry(90, 90), material);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const ao = new T.DataTexture(new Uint8Array(512 * 512).fill(255), 512, 512, T.RedFormat);
  ao.magFilter = ao.minFilter = T.LinearFilter;
  ao.needsUpdate = true;
  fetch('/graphics/occlusion.bin')
    .then((r) => r.arrayBuffer())
    .then((buf) => {
      if (buf.byteLength === 512 * 512) {
        ao.image.data = new Uint8Array(buf);
        ao.needsUpdate = true;
      }
    })
    .catch(() => {});
  const lo = solids.map((b) => new T.Vector3(...b.slice(0, 3)));
  const hi = solids.map((b) => new T.Vector3(...b.slice(3, 6)));
  const rgb = solids.map((b) => new T.Color(b[6]));
  const tracing = { value: quality !== 'fast' };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      port: { value: port },
      rtLow: { value: lo },
      rtHigh: { value: hi },
      rtTint: { value: rgb },
      rtEnabled: tracing,
      accessibility: { value: ao },
    });
    shader.vertexShader =
      'varying vec3 yardPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n yardPoint=(modelMatrix*vec4(position,1.0)).xyz;',
      );
    shader.fragmentShader =
      atmosphere +
      `
    varying vec3 yardPoint;
    uniform bool rtEnabled;
    uniform vec3 rtLow[${lo.length}],rtHigh[${lo.length}],rtTint[${lo.length}];
    uniform sampler2D accessibility;
    float hash21(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
    float noise2(vec2 uv){
      vec2 i=floor(uv),f=fract(uv); f=f*f*(3.-2.*f);
      return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+1.),f.x),f.y);
    }
    vec3 reflection(vec3 origin,vec3 rd){
      vec3 inv=1./(rd+0.000001);
      float nearest=155.;
      vec3 reflected=skyAt(rd)*1.15;
      vec3 tint=vec3(0.);
      for(int i=0;i<${lo.length};++i) {
        vec3 a=(rtLow[i]-origin)*inv,b=(rtHigh[i]-origin)*inv;
        vec3 n=min(a,b),f=max(a,b);
        float entry=max(max(n.x,n.y),n.z);
        if(entry>.001 && entry<nearest && entry<=min(min(f.x,f.y),f.z)) {
          nearest=entry;tint=rtTint[i];
        }
      }
      if(nearest<154.0) reflected=mix(tint*.56,vec3(.4,.35,.31),smoothstep(10.,130.,nearest)*.65);
      float highlight=pow(max(0.,dot(rd,normalize(vec3(61.,34.,18.)))),240.);
      if(nearest>154.)reflected+=vec3(3.2,1.55,.4)*highlight;
      return reflected;
    }
    ` +
      shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      vec2 p=yardPoint.xz;
      float skylight=texture2D(accessibility,p/90.+.5).r;
      float concrete=texture2D(map,p*.061+vec2(.51,.2)).r;
      float blotch=noise2(p*vec2(.33,.58))*.61+noise2(p*.82)*.27+noise2(p*4.)*.12;
      float wet=smoothstep(.54,.64,blotch-.24*diffuseColor.r+.018*concrete);
      float wear=clamp(.64+1.25*concrete+.26*noise2(p*.9),.55,1.16);
      diffuseColor.rgb*=wear*mix(1.,.48,wet);
      // Broken lane paint and service bays follow world coordinates.
      float stripe=1.-smoothstep(.08,.1,abs(p.x));
      stripe*=step(.49,fract((p.y+1.)/5.));
      float bay=(1.-smoothstep(.042,.077,abs(mod(p.y+4.,9.)-4.5)))*step(22.,abs(p.x))*step(abs(p.x),35.);
      float paint=clamp(stripe+bay,0.,1.)*smoothstep(.10,.20,diffuseColor.r+noise2(p*18.)*.12);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.38,.095),paint*.84);
    `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.32,wet);
    `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      outgoingLight*=mix(.19,1.0,skylight);
      if(rtEnabled && wet>.02) {
        vec3 incident=normalize(yardPoint-cameraPosition);
        vec3 n=normalize(vec3(.025*(noise2(p*12.)-.5),1.,.027*(noise2(p*8.)-.5)));
        vec3 ray=reflect(incident,n);
        float fresnel=.065+.68*pow(1.-clamp(-dot(incident,n),0.,1.),4.);
        outgoingLight=mix(outgoingLight,reflection(yardPoint+vec3(0.,.022,0.),ray),wet*fresnel);
      }
      #include <opaque_fragment>
    `,
      );
  };
  return { ground, tracing };
}
export function setupLighting(scene, renderer, quality) {
  const port = surface('port');
  port.wrapS = port.wrapT = T.ClampToEdgeWrapping;
  scene.fog = new T.FogExp2(0xc3b4a1, 0.0107);
  sky(scene, port);
  const { ground, tracing } = pave(scene, port, quality);
  const sun = new T.DirectionalLight(0xffd097, 4.15);
  sun.position.copy(sunPosition);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -58, right: 58, bottom: -51, top: 51, near: 0.15, far: 155 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00011;
  sun.shadow.normalBias = 0.025;
  function setQuality(mode) {
    tracing.value = mode !== 'fast';
    const size = Math.min(
      renderer.capabilities.maxTextureSize,
      mode === 'fast' ? 1024 : mode === 'ultra' ? 3072 : 2048,
    );
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.setScalar(size);
      renderer.shadowMap.needsUpdate = true;
    }
  }
  setQuality(quality);
  const ambient = new T.HemisphereLight(0xd4e2ff, 0x958575, 1.45);
  scene.add(ambient, sun);
  const worklight = new T.PointLight(0xffcb88, 52, 17);
  worklight.position.set(-19, 6, 0);
  scene.add(worklight);
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMappingExposure = 1.08;
  return { ground, setQuality, sun };
}
