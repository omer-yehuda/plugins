// A round kettle on a mat: shows every kind of helper. Replace it with the site's own things.
vec2 build(vec3 p,vec2 r){
r=U(r,cyl(p-vec3(0,.02,0),.03,.72,.02),1.);                                  // mat
float body=smin(ell(p-vec3(0,.42,0),vec3(.50,.40,.50)),cyl(p-vec3(0,.10,0),.05,.36,.04),.12);
body=smin(body,cone(p,vec3(.40,.38,0),vec3(.78,.72,0),.11,.055),.10);        // spout grows out of the body
r=U(r,body,2.);
r=U(r,smin(ell(p-vec3(0,.80,0),vec3(.22,.05,.22)),sph(p-vec3(0,.90,0),.065),.05),3.); // lid
r=U(r,bez(p,vec3(-.34,.66,0),vec3(0,1.60,0),vec3(.34,.66,0)).x-.045,4.);     // handle
return r;}
vec4 paint(vec3 p,float m){                                                   // colour, shine
if(m<1.5)return vec4(.95,.80,.52,.02);
if(m<2.5)return vec4(mix(vec3(.18,.52,.58),vec3(.96,.93,.84),smoothstep(.02,-.02,abs(p.y-.34)-.06)),.45);
if(m<3.5)return vec4(.14,.42,.48,.45);
return vec4(.62,.36,.20,.2);}
