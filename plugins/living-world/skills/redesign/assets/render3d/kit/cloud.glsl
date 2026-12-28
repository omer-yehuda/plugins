#define SSS .7
vec2 build(vec3 p,vec2 r){
float d=1e3;d=smin(d,ell(p-vec3(0,.35,0),vec3(.62,.44,.4)),.2);d=smin(d,ell(p-vec3(-.65,.22,.05),vec3(.46,.31,.34)),.2);d=smin(d,ell(p-vec3(.68,.22,0),vec3(.52,.33,.34)),.2);d=smin(d,ell(p-vec3(.3,.58,-.05),vec3(.38,.33,.3)),.18);d=smin(d,ell(p-vec3(-1.12,.1,0),vec3(.32,.17,.22)),.2);d=smin(d,ell(p-vec3(1.2,.1,0),vec3(.32,.17,.22)),.2);r=U(r,smax(d,-.02-p.y,.12),1.);
return r;}
vec4 paint(vec3 p,float m){
return vec4(1.,.99,.98,0.);}
