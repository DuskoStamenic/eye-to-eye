// GLSL for the two passes: (1) nested images + procedural depth layers, (2) film finish.
const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a,0.,1.); }`;

const SCENE = `#version 300 es
precision highp float;
uniform vec2 res; uniform float time, zoom, live;
uniform sampler2D t0, t1, t2, t3;
uniform vec3 m0, m1, m2, m3;     // uv = m.xy + p*m.z
uniform vec4 on;                 // opacity of each layer
uniform vec4 seed;               // each image keeps its own edge pattern as it moves from layer to layer
uniform vec4 solid;              // 1 = the soft edge is gone, because the scene now fills the view
uniform vec4 dim;                // how much a growing scene has darkened everything behind it
uniform vec4 lit;                // 1 = only the image's light shows (used while a dark scene is still small)
uniform float starAmt, cloudAmt, dustAmt, cover;
uniform vec3 dustCol;
out vec4 o;

float h1(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
vec2  h2(vec2 p){ return vec2(h1(p), h1(p+17.17)); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h1(i),h1(i+vec2(1,0)),f.x), mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x), f.y); }

// soft frayed edge, so a nested image never shows a border
float feather(vec2 uv, float sd){
  vec2 e = min(uv, 1.-uv); float d = min(e.x,e.y);
  float r = .5 - length(uv-.5);
  d = min(d, r+.035);
  d += (vn(uv*9.+sd)-.5)*.05;
  return smoothstep(.015, .19, d);
}

// Every "flying" layer is the same trick: octaves that grow forever, faded in small and out big.
vec3 stars(vec2 p){
  vec3 c = vec3(0.);
  for(int i=0;i<6;i++){
    float k = fract((float(i) - zoom*.55)/6.), s = mix(.6, 26., k*k), fade = smoothstep(1.,.72,k)*smoothstep(0.,.18,k);
    float cyc = floor((float(i) - zoom*.55)/6.);
    vec2 q = p*s*1.6 + float(i)*31.7 + cyc*13.1, id = floor(q), f = fract(q)-.5;
    vec2 r = h2(id + float(i)*7.); if(r.x < .62) continue;
    f -= (h2(id+3.3)-.5)*.7;
    float px = s*1.6/max(res.x,res.y), rad = max(px*.75, .011*r.y*r.y);
    float b = exp(-dot(f,f)/(rad*rad)) + .05*exp(-length(f)/(.045*r.y+.01));
    vec3 tint = mix(vec3(1.,.78,.55), vec3(.65,.8,1.), h1(id+9.));
    c += tint*b*fade*(.10+1.5*pow(r.y,4.));
  }
  return c;
}
float clouds(vec2 p){
  float v=0., w=0.;
  for(int i=0;i<7;i++){
    float k = fract((float(i) - zoom*1.25)/7.), s = exp2(k*7.)*.32;
    float a = exp2(-k*5.4)*smoothstep(1.,.85,k)*smoothstep(0.,.16,k);
    vec2 q = p*s*3. + float(i)*19.3 + time*.012;
    v += a*vn(q + .7*vn(q*1.9+4.)); w += a;
  }
  return v/w;
}
vec3 dust(vec2 p){
  float c=0.;
  for(int i=0;i<4;i++){
    float k = fract((float(i) - zoom*.8)/4.), s = mix(1., 11., k*k), fade = smoothstep(1.,.6,k)*smoothstep(0.,.3,k);
    vec2 q = p*s*1.5 + float(i)*11.7 + vec2(sin(time*.11+float(i)),cos(time*.09))*.35, id=floor(q), f=fract(q)-.5;
    vec2 r=h2(id); if(r.x<.5) continue;
    f -= (h2(id+5.)-.5)*.5; float rad=.03+.09*r.y;
    c += smoothstep(rad, rad*.35, length(f))*fade*(.10+.25*r.y);
  }
  return dustCol*c;
}
// lay one nested image over what is there; while 'lit' is high its dark areas stay transparent
vec3 lay(vec3 under, sampler2D t, vec2 u, float alpha, float light, float full, float sd){
  vec3 i = texture(t, clamp(u,0.,1.)).rgb;
  if(alpha <= 0. || u.x<0. || u.x>1. || u.y<0. || u.y>1.) return under;
  float glow = smoothstep(.10, .55, max(i.r,max(i.g,i.b)));
  float r = length(u-.5), a = mix(feather(u,sd), smoothstep(.5,.28,r), light); a = mix(a, 1., full*(1.-light));
  return mix(under, max(i, under*light), alpha*a*mix(1., glow, light));
}

void main(){
  vec2 p = (gl_FragCoord.xy - .5*res)/max(res.x,res.y); p.y = -p.y;
  vec2 q = p + live*.0045*vec2(vn(p*5.+time*.23)-.5, vn(p*5.+40.-time*.19)-.5);
  vec3 c = vec3(.01);
  vec2 u = m0.xy+q*m0.z; c = mix(c, texture(t0, clamp(u,.002,.998)).rgb, on.x);
  c *= 1.-dim.y; c = lay(c, t1, m1.xy+q*m1.z, on.y, lit.y, solid.y, seed.y);
  c *= 1.-dim.z; c = lay(c, t2, m2.xy+q*m2.z, on.z, lit.z, solid.z, seed.z);
  c *= 1.-dim.w; c = lay(c, t3, m3.xy+q*m3.z, on.w, lit.w, solid.w, seed.w);
  c = c*c;                                             // cheap linear light
  if(starAmt>0.) c += stars(p)*starAmt;
  if(dustAmt>0.) c += dust(p)*dustAmt;
  if(cloudAmt>0.){
    float n = clouds(p), d = smoothstep(.78-cloudAmt*.75, 1.12-cloudAmt*.75, n+.12);
    d = max(d, cover);
    vec3 lit = mix(vec3(.50,.55,.64), vec3(1.,.95,.87), smoothstep(.25,.8,clouds(p+vec2(.03,-.04))));
    c = mix(c, lit*.92, d);
  }
  o = vec4(sqrt(c),1.);
}`;

const FILM = `#version 300 es
precision highp float;
uniform sampler2D s; uniform vec2 res; uniform float speed, time, fade; out vec4 o;
float h(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
void main(){
  vec2 uv = gl_FragCoord.xy/res, d = uv-.5; float asp = res.x/res.y;
  float r = length(d*vec2(max(asp,1.),max(1./asp,1.)))/max(asp,1./asp);
  float blur = clamp(abs(speed),0.,2.2)*.030*smoothstep(.05,.55,r);
  float j = h(gl_FragCoord.xy+fract(time)*61.);
  vec3 c = vec3(0.); float ca = .0011 + blur*.10;
  for(int i=0;i<10;i++){
    float k = (float(i)+j)/10. - .5; vec2 q = .5 + d*(1.-k*blur*2.);
    c += vec3(texture(s,.5+(q-.5)*(1.+ca*r)).r, texture(s,q).g, texture(s,.5+(q-.5)*(1.-ca*r)).b);
  }
  c /= 10.;
  vec3 g = textureLod(s,uv,4.).rgb*.45 + textureLod(s,uv,5.5).rgb*.55;     // halation
  c += max(g-.55,0.)*.32*vec3(1.05,.95,.82);
  c = mix(c, c*c*(3.-2.*c), .22);
  c *= 1. - .52*smoothstep(.24,.80,r);
  c += (h(gl_FragCoord.xy+fract(time*7.)*97.)-.5)*.038*(1.-.5*dot(c,vec3(.33)));
  o = vec4(c*fade,1.);
}`;
