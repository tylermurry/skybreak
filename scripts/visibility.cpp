// Offline visibility bake. File coordinates and UV gutter widths match src/bake.ts.
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <thread>
#include <vector>
using namespace std;
struct V {
 float x,y,z;
 float at(int i)const{return i==0?x:i==1?y:z;}
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator*(float f)const{return {x*f,y*f,z*f};}
 float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 V unit()const{return (*this)*(1.f/sqrtf(dot(*this)));}
};
struct Triangle{V a,b,c;};
struct Patch{float x,y,w,h;V o,u,v;};
struct Node{float lo[3],hi[3];int start,end,left,right;};
vector<Triangle> tris;
vector<Node> tree;
int split(int l,int r){
 int i=tree.size();tree.emplace_back();
 Node n{};n.start=l;n.end=r;
 float extent=-1;int axis=0;
 for(int k=0;k<3;k++){
  float a=1e8,b=-1e8;
  for(int j=l;j<r;j++)for(V p:{tris[j].a,tris[j].b,tris[j].c}){
   a=min(a,p.at(k));b=max(b,p.at(k));
  }
  n.lo[k]=a-.0001f;n.hi[k]=b+.0001f;
  if(b-a>extent){extent=b-a;axis=k;}
 }
 if(r-l>6){
  int m=(l+r)/2;
  nth_element(tris.begin()+l,tris.begin()+m,tris.begin()+r,[axis](Triangle a,Triangle b){return (a.a+a.b+a.c).at(axis)<(b.a+b.b+b.c).at(axis);});
  n.left=split(l,m);n.right=split(m,r);
 }
 tree[i]=n;return i;
}
bool blocked(int i,V p,V d,V inv,float maxT){
 const Node& n=tree[i];float t0=0,t1=maxT;
 for(int k=0;k<3;k++){
  float a=(n.lo[k]-p.at(k))*inv.at(k),b=(n.hi[k]-p.at(k))*inv.at(k);
  t0=max(t0,min(a,b));t1=min(t1,max(a,b));
 }
 if(t0>t1)return false;
 if(n.left)return blocked(n.left,p,d,inv,maxT)||blocked(n.right,p,d,inv,maxT);
 for(int j=n.start;j<n.end;j++){
  auto& t=tris[j];V e=t.b-t.a,f=t.c-t.a,h=d.cross(f),s=p-t.a;
  float det=e.dot(h);if(abs(det)<1e-8f)continue;
  float u=s.dot(h)/det;if(u<0||u>1)continue;
  V q=s.cross(e);float v=d.dot(q)/det;if(v<0||v+u>1)continue;
  float dist=f.dot(q)/det;if(dist>.001f&&dist<maxT)return true;
 }
 return false;
}
int main(){
 FILE* src=fopen("in","rb");float header[3];fread(header,sizeof(float),3,src);
 int size=header[0];tris.resize(header[1]);vector<Patch> patches(header[2]);
 fread(tris.data(),sizeof(Triangle),tris.size(),src);
 fread(patches.data(),sizeof(Patch),patches.size(),src);fclose(src);
 split(0,tris.size());
 int stride=size*3+1;vector<unsigned char> pixels(stride*size);
 for(int y=0;y<size;y++)for(int x=0;x<size;x++)pixels[y*stride+1+x*3]=220;
 for(int y=0;y<size;y++){pixels[y*stride]=0;pixels[y*stride+size*3-2]=220;}
 atomic<int> next{0};
 auto worker=[&](){
  for(;;){
   int index=next++;if(index>=(int)patches.size())break;
   const auto& b=patches[index];
   V u=b.u.unit(),v=b.v.unit(),n=v.cross(u).unit();
   V sun=V{-.82f,.53f,.7f}.unit();
   auto visible=[](V p,V d,float length){return !blocked(0,p,d,{1/(d.x+1e-12f),1/(d.y+1e-12f),1/(d.z+1e-12f)},length);};
   int width=b.w,height=b.h;constexpr int samples=24;
   V rays[samples];
   for(int k=0;k<samples;k++){
    float r=sqrtf((k+.5f)/samples),a=2.39996f*k+index*.72f;
    rays[k]=n*sqrtf(1-r*r)+u*(r*cosf(a))+v*(r*sinf(a));
   }
   for(int y=0;y<height;y++)for(int x=0;x<width;x++){
    V p=b.o+b.u*((x+.15f)/(width-.7f))+b.v*((y+.15f)/(height-.7f))+n*.008f;
    int sky=0;
    for(int k=0;k<samples;k++)sky+=visible(p,rays[k],.45f+float(k%7)*.62f);
    const float light=max(0.f,n.dot(sun))*(visible(p,sun,64)?1.f:0.f);
    for(int j=y==0?-2:0;j<=(y==height-1?2:0);j++)
     for(int i=x==0?-2:0;i<=(x==width-1?2:0);i++){
      int pos=(int(b.y)+2+y+j)*stride+1+3*(int(b.x)+2+x+i);
      pixels[pos]=sky*255/samples;pixels[pos+1]=light*255;pixels[pos+2]=0;
     }
   }
  }
 };
 vector<thread> threads;
 for(int i=0;i<8;i++)threads.emplace_back(worker);
 for(auto& t:threads)t.join();
 FILE* dst=fopen("out","wb");fwrite(pixels.data(),1,pixels.size(),dst);fclose(dst);
}
