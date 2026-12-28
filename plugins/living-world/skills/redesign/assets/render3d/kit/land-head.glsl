// A wide backdrop modelled in picture pixels: a long lens looking slightly down, so a shape can be
// placed at the pixel of the 2200x1240 master where its look spot sits. Pair with land-tail.glsl.
#define MAXT 110.
#define MINT 35.
#define STEPS 320
#define STEPK .7
#define EPS .0002
#define NEPS .0004
#define AOS .12
// Backdrops cast no shadows: things stand at their picture row, above the ground surface behind them, so a
// cast shadow lands as a detached blob. A long shadow offset starts the shadow ray in empty sky.
#define SHO 70.
#define CD 60.
#define PITCH .12
const float CN=CD*sqrt(1.+PITCH*PITCH);
// World position seen at pixel (px,py) at depth z; k is the world size of one pixel there.
vec3 pixAt(float px,float py,float z,out float k){float s=(620.-py)/(100.*CN);
float y=(s*(CD*(1.+PITCH*PITCH)-z)+PITCH*z)/(1.+s*PITCH);
float depth=(CD*(1.+PITCH*PITCH)-z-PITCH*y)/sqrt(1.+PITCH*PITCH);k=depth/(CN*100.);
return vec3((px-1100.)*k,y,z);}
// p in the pixel units of a shape standing at (px,py,z). A distance d in these units is d*k in the world.
vec3 loc(vec3 p,float px,float py,float z,out float k){vec3 o=pixAt(px,py,z,k);return (p-o)/k;}
// The pixel a world point is drawn at, for painting patterns that follow the picture.
vec2 pixOf(vec3 p){float depth=(CD*(1.+PITCH*PITCH)-p.z-PITCH*p.y)/sqrt(1.+PITCH*PITCH);
return vec2(1100.+100.*p.x*CN/depth,620.-100.*CN*(p.y-PITCH*p.z)/sqrt(1.+PITCH*PITCH)/depth);}
// A ground or water surface that passes through pixel row pyA at depth zA and pyB at zB.
float slope(vec3 p,float pyA,float zA,float pyB,float zB){float k;
vec3 a=pixAt(1100.,pyA,zA,k),b=pixAt(1100.,pyB,zB,k);float m=(b.y-a.y)/(zB-zA);
return (p.y-a.y-m*(p.z-zA))/sqrt(1.+m*m);}
// A soft round tree or bush of radius s (pixels) with its base at the local origin.
float crown(vec3 q,float s){q/=s;float d=smin(sph(q-vec3(0,1.,0),.85),sph(q-vec3(.6,.62,.2),.6),.3);
return smin(d,sph(q-vec3(-.6,.6,.1),.66),.3)*s;}
// Soft organic variation for ground, sand, rock and leaves, about -1..1: two rotated octaves of gradient
// noise, so no squares show. Use it as softNoise(pixOf(p)/90.), never a product of sines, and mix close colours.
vec2 gradAt(vec2 i){float a=6.2831*fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);return vec2(cos(a),sin(a));}
float gradNoise(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
return mix(mix(dot(gradAt(i),f),dot(gradAt(i+vec2(1,0)),f-vec2(1,0)),u.x),
mix(dot(gradAt(i+vec2(0,1)),f-vec2(0,1)),dot(gradAt(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y);}
float softNoise(vec2 u){return clamp(gradNoise(mat2(.825,.565,-.565,.825)*u)+.5*gradNoise(mat2(-.505,.863,-.863,-.505)*u*2.17+7.3),-1.,1.);}
