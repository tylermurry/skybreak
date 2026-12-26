// Evaluate in pane space so the fracture stops at the frame. Choose entire
// irregular cells to fall out. Only damaged regions pay for the cell search.
export const fractureShader = `
uniform vec4 fractures[16];
vec2 splinterSeed(vec2 p) {
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.xx+q.yz)*q.zy);
}
vec3 fracturePane(vec3 surface,vec3 interior,vec3 pos,vec2 uv,vec2 seed){
 float stress=0.;
 for(int i=0;i<16;i++){
   vec3 delta=pos-fractures[i].xyz;
   float r=fractures[i].w;
   stress=max(stress,1.-dot(delta,delta)/max(.001,r*r));
 }
 if(stress<=0. || any(lessThan(uv,vec2(0.))) || any(greaterThan(uv,vec2(1.))))return surface;
 vec2 scale=vec2(7.,12.);
 vec2 origin=splinterSeed(seed)*32.;
 vec2 p=uv*scale+origin;
 p.x+=p.y*.31;
 float nearD=10.,nextD=10.;
 vec2 center=vec2(0.),tint=vec2(0.);
 for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){
   vec2 id=floor(p)+vec2(float(x),float(y));
   vec2 rnd=splinterSeed(id);
   vec2 site=id+.06+.88*rnd;
   vec2 d=site-p;
   float dist=dot(d,d);
   if(dist<nearD){nextD=nearD;nearD=dist;center=site;tint=rnd;}
   else nextD=min(nextD,dist);
 }
 center.x-=center.y*.31;
 vec2 border=.5-abs((center-origin)/scale-.5);
 float edge=min(border.x,border.y*1.7);
 float broken=smoothstep(.03,.15,stress);
 float missing=smoothstep(.31,.41,stress+.52*min(.25,edge)-.28*tint.y)*step(.015+.12*tint.x,edge);
 float crack=1.-smoothstep(.005,.075,sqrt(nextD)-sqrt(nearD));
 vec3 facet=surface*(.49+.85*tint.x)+vec3(.42,.68,.93)*(crack*.67+.54*pow(tint.y,12.));
 vec3 cavity=vec3(.004,.006,.014)+interior*(.21+.37*uv.y);
 return mix(surface,mix(facet,cavity,missing),broken);
}
`;
