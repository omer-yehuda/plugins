#ifndef SSS
#define SSS .12
#endif
vec2 map(vec3 p){return build(p,vec2(1e3,0));}
float sss(float m){return SSS;}
vec4 mat(vec3 p,inout vec3 n,float m){return paint(p,m);}
vec3 fog(vec3 c,vec3 p,float t){return c;}
