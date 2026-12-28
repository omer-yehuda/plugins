// Closes a backdrop: your shader gives build(p,r), paint(p,m) and HAZE (the sky near the ground).
#ifndef HAZE
#define HAZE vec3(.86,.93,.97)
#endif
#ifndef SSS
#define SSS .2
#endif
vec2 map(vec3 p){vec2 r=build(p,vec2(1e3,0));return vec2(r.x,r.y);}
float sss(float m){return SSS;}
vec4 mat(vec3 p,inout vec3 n,float m){return paint(p,m);}
vec3 fog(vec3 c,vec3 p,float t){float f=clamp((-p.z-9.)/20.,0.,.55);return mix(c,HAZE*HAZE*1.6,f);}
