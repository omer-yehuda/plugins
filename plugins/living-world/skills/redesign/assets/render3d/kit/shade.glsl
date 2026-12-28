// LOOK picks the material of the whole site (set it once, in scenes/look.mjs):
// 0 soft clay, 1 comic (flat steps and an ink edge), 2 cut paper, 3 felt, 4 two-ink print, 5 glazed china, 6 night glow
#ifndef LOOK
#define LOOK 0
#endif
// The two inks of LOOK 4 and the glow of LOOK 6.
#ifndef INK_A
#define INK_A vec3(.09,.16,.42)
#endif
#ifndef INK_B
#define INK_B vec3(.98,.42,.30)
#endif
#ifndef PAPER
#define PAPER vec3(.98,.95,.88)
#endif
#ifndef GLOW_COLOR
#define GLOW_COLOR vec3(.35,.75,1.)
#endif
#ifndef SHO
#define SHO .06
#endif
#ifndef SOFT
#define SOFT 6.
#endif
vec3 nrm(vec3 p,float e){vec3 n=vec3(0);for(int i=min(uN,0);i<4;i++){vec3 k=.5773*(2.*vec3((((i+3)>>1)&1),((i>>1)&1),(i&1))-1.);n+=k*map(p+k*e).x;}return normalize(n);}
float shd(vec3 p,vec3 l){float r=1.,t=SHO;for(int i=min(uN,0);i<44;i++){float h=map(p+l*t).x;r=min(r,SOFT*h/t);t+=clamp(h,.012,MAXT*.05);if(r<.003||t>MAXT*.6)break;}r=clamp(r,0.,1.);return r*r*(3.-2.*r);}
float occ(vec3 p,vec3 n){float a=0.,s=1.;for(int i=min(uN,0);i<5;i++){float h=AOS*(.1+float(i));a+=(h-map(p+n*h).x)*s;s*=.75;}return mix(vec3(1),vec3(.0),0.).x*(1.-.8*clamp(a*(.2/AOS),0.,1.));}
vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 u=(2.*(gl_FragCoord.xy+uJit)-uRes)/uRes.y;vec3 f=normalize(uTgt-uCam),r=normalize(cross(f,vec3(0,1,0))),v=cross(r,f);vec3 d=normalize(f+uFov*(u.x*r+u.y*v)),q=uCam;
float t=MINT,m=-1.;for(int i=min(uN,0);i<STEPS;i++){vec2 h=map(q+d*t);if(h.x<EPS*t){m=h.y;break;}t+=h.x*STEPK;if(t>MAXT)break;}
if(m<0.){o=vec4(0);return;}
vec3 p=q+d*t,n=nrm(p,NEPS*t);vec4 M=mat(p,n,m);
#if LOOK==3
float fz=60./max(t,1.);n+=.55*(vec3(noise(p*fz*6.),noise(p*fz*6.+9.),noise(p*fz*6.+17.))-.5);M.a=0.;M.rgb*=.86+.28*noise(p*fz*3.);
#elif LOOK==2
M.a=0.;M.rgb*=.95+.10*noise(p*40.);
#elif LOOK==5
M.a=max(M.a,.85);
#endif
n=normalize(n);vec3 L=normalize(uSun);
float nl=dot(n,L),w=sss(m),df=clamp((nl+w)/(1.+w),0.,1.),s=mix(shd(p+n*SHO*.5,L),1.,w*.25),a=occ(p,n);
float fr=pow(clamp(1.+dot(n,d),0.,1.),3.);vec3 H=normalize(L-d);
vec3 k=M.rgb*M.rgb*(df*s*vec3(1.95,1.62,1.22)+a*(.5+.5*n.y)*vec3(.80,.88,1.02)+a*(.5-.5*n.y)*vec3(.72,.52,.38)+.22);
k+=M.rgb*w*(1.-s)*a*vec3(.22,.08,.03);
k+=M.a*s*pow(max(dot(n,H),0.),mix(12.,140.,M.a))*vec3(1.6,1.45,1.2)*step(0.,nl);
k+=fr*a*vec3(.55,.6,.7)*(.35+M.a)*(.4+.6*max(n.y,0.));
#if LOOK==1
float st=df*s;st=st>.55?1.:st>.18?.62:.34;k=M.rgb*M.rgb*(st*vec3(2.15,2.0,1.85)+.12);k+=M.a*step(.93,pow(max(dot(n,H),0.),24.))*.6;
#elif LOOK==2
float pl=df*s;pl=mix(mix(.52,.78,smoothstep(.22,.26,pl)),1.,smoothstep(.56,.60,pl));k=M.rgb*M.rgb*pl*vec3(1.95,1.85,1.72)*mix(.72,1.,a);
#elif LOOK==3
k+=fr*M.rgb*M.rgb*2.2;
#elif LOOK==5
k+=fr*vec3(.9,.95,1.05)*.55+pow(max(dot(n,normalize(vec3(.5,.9,.4)-d)),0.),220.)*1.4;
#elif LOOK==6
k=M.rgb*M.rgb*(df*s*vec3(.30,.36,.62)+a*vec3(.10,.12,.24))+fr*GLOW_COLOR*1.6*a+max(M.a-.9,0.)*10.*M.rgb*2.4;
#endif
k=fog(k,p,t);
k=aces(k*.82);k=pow(k,vec3(1./2.2));float g=dot(k,vec3(.3,.59,.11));k=mix(vec3(g),k,1.13);
#if LOOK==1
float edge=1.-smoothstep(.10,.34,dot(n,-d));k=mix(k,vec3(.10,.08,.12),edge*.92);
#elif LOOK==2
k=mix(k,vec3(.97,.95,.90),(1.-smoothstep(.10,.20,dot(n,-d)))*.7);
#elif LOOK==4
float tone=dot(k,vec3(.3,.59,.11));vec2 hp=mat2(.707,-.707,.707,.707)*gl_FragCoord.xy/max(uRes.y/90.,3.);float dots=length(fract(hp)-.5);
float sat=max(k.r,max(k.g,k.b))-min(k.r,min(k.g,k.b));vec3 paper=PAPER;
vec3 warm=mix(paper,INK_B,smoothstep(.0,.06,(.62-tone*.45)*step(.18,sat)*.95-dots*.72));
k=mix(warm,warm*INK_A*1.15,smoothstep(.0,.05,(.80-tone)*.86-dots));k=mix(k,INK_A,(1.-smoothstep(.08,.26,dot(n,-d)))*.9);
#endif
o=vec4(clamp(k,0.,1.),1);}
