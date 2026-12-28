// Five balls in the site's colours: see how the light and the finish change them before drawing anything.
vec2 build(vec3 p,vec2 r){for(int i=min(uN,0);i<5;i++){r=U(r,sph(p-vec3(float(i)*.62-1.24,.3,0),.28),float(i)+1.);}return r;}
vec4 paint(vec3 p,float m){
if(m<1.5)return vec4(.90,.42,.30,.2);if(m<2.5)return vec4(.96,.80,.40,.2);if(m<3.5)return vec4(.40,.62,.48,.2);
if(m<4.5)return vec4(.20,.38,.62,.2);return vec4(.96,.93,.86,.2);}
