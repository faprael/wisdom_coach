#include <bits/stdc++.h>
using namespace std;
using U=uint64_t;using I=long long;
const I K=1000000000LL,R=20000,INF=LLONG_MAX/8;
U bit[51],wm[51][51],em[51][51],opening[51][4];
struct Card {int cost=999,rare=999,n=999,mid=999;vector<int> cards;I v=INF;};
struct Stats {int w=0,h=0,n=0,k=0;Stats operator+(const Stats&o)const{return {w+o.w,h+o.h,n+o.n,k+o.k};} Stats operator*(int x)const{return {w*x,h*x,n*x,k*x};}};
struct Res {I v=INF;Stats z={};int g=0;};
struct Opt {int g;U w,c,e;I lb;double score;};
int pc(U x){return __builtin_popcountll(x);} int first(U x){return __builtin_ctzll(x)+1;}

struct Entry{I v=INF,failed=0;int g=0;};
struct Solver {
 Card cost[51];unordered_map<U,Entry> memo[51];unordered_map<U,I> lbmemo;
 int weights[3],extra[51];unsigned long long calls=0;double logs[51];
 Solver(array<int,3> weights0){
  copy(weights0.begin(),weights0.end(),weights);
  for(int n=0;n<=50;n++)logs[n]=n*log2(max(1,n));
  extra[0]=0;extra[1]=0;
  for(int n=2;n<=50;n++){
    extra[n]=999999;
    for(int same=0;same<=min(n-1,1);same++)for(int l=0;l<=n-1-same;l++)extra[n]=min(extra[n],n-1+extra[l]+extra[n-1-same-l]);
  }
  vector<int>a; function<void(int,int,int,int,int,int)> make=[&](int sum,int start,int low,int mid,int hi,int n){
    if(n){int w=low*weights[0]+mid*weights[1]+hi*weights[2];Card &t=cost[sum];if(tie(w,hi,n,mid)<tie(t.cost,t.rare,t.n,t.mid))t={w,hi,n,mid,a,w*K+hi*R+1};}
    if(n==5)return;
    for(int i=start;i<=10&&sum+i<=50;i++){a.push_back(i);make(sum+i,i,low+(i<=5),mid+(i>=6&&i<=7),hi+(i>=8),n+1);a.pop_back();}
  };make(0,1,0,0,0,0);
 }
 I lower(U s){if(!s)return 0;auto it=lbmemo.find(s);if(it!=lbmemo.end())return it->second;int n=pc(s);I z=extra[n]*(K+1);for(U t=s;t;t&=t-1)z+=cost[first(t)].v;return lbmemo[s]=z;}
 I knownLower(U s,int p){I a=lower(s);auto it=memo[p].find(s);if(it!=memo[p].end()){if(it->second.v<INF)return it->second.v;return max(a,it->second.failed);}return a;}
 I f(U s,int p,I cap){
  if(!s)return cap>0?0:INF;
  if(!(s&(s-1))){I v=cost[first(s)].v;return v<cap?v:INF;}
  if(lower(s)>=cap)return INF;
  auto it=memo[p].find(s);if(it!=memo[p].end()){if(it->second.v<INF)return it->second.v<cap?it->second.v:INF;if(it->second.failed>=cap)return INF;}
  calls++;int n=pc(s);I best=cap;int action=0;

  auto evaluate=[&](int prev,I prefix,int initial){
    vector<Opt> opts;opts.reserve(50);
    for(int g=1;g<=50;g++){
      if(g==prev)continue;U rem=s&~bit[g],w=rem&wm[prev][g],e=rem&em[prev][g],c=rem^w^e;
      if(w==s||c==s||e==s)continue;
      I lb=prefix+n*cost[g].v+knownLower(w,g)+knownLower(c,g)+knownLower(e,g);
      if(lb>=best)continue;
      double score=n*cost[g].cost-((s&bit[g])?cost[g].cost:0)+3*(logs[pc(w)]+logs[pc(c)]+logs[pc(e)]);
      opts.push_back({g,w,c,e,lb,score});
    }
    sort(opts.begin(),opts.end(),[](const Opt&a,const Opt&b){return tie(a.lb,a.score,a.g)<tie(b.lb,b.score,b.g);});
    for(const auto &[g,w,c,e,lb,sc]:opts){
      if(lb>=best)break;
      I total=prefix+n*cost[g].v;
      U bs[3]={w,c,e};sort(bs,bs+3,[](U x,U y){return pc(x)<pc(y);});
      I lbs[3]={knownLower(bs[0],g),knownLower(bs[1],g),knownLower(bs[2],g)};
      if(total+lbs[0]+lbs[1]+lbs[2]>=best)continue;
      for(int i=0;i<3;i++){
        I remaining=0;for(int j=i+1;j<3;j++)remaining+=lbs[j];
        I v=f(bs[i],g,best-total-remaining);
        if(v==INF){total=INF;break;}total+=v;
      }
      if(total<best){best=total;action=initial?initial:g;}
    }
  };
  I dist[51];fill(dist,dist+51,INF);bool visited[51]={};int firsts[51]={};dist[p]=0;
  for(int j=0;j<50;j++){
    int q=0;
    for(int k=1;k<=50;k++)if(!visited[k]&&dist[k]<INF&&(!q||dist[k]<dist[q]))q=k;
    if(!q||dist[q]+lower(s)>=best)break;
    visited[q]=true;
    if(q!=p){
      auto x=memo[q].find(s);
      if(x!=memo[q].end()){
        if(x->second.v<INF){if(dist[q]+x->second.v<best){best=dist[q]+x->second.v;action=firsts[q];}continue;}
        if(dist[q]+x->second.failed>=best)continue;
      }
    }
    evaluate(q,dist[q],firsts[q]);
    for(int g=1;g<=50;g++)if(!visited[g]&&!(s&bit[g])){
      I z=dist[q]+n*cost[g].v;
      if(z+lower(s)>=best||z>=dist[g])continue;
      U w=s&wm[q][g],e=s&em[q][g],c=s^w^e;
      if(w==s||c==s||e==s){dist[g]=z;firsts[g]=firsts[q]?firsts[q]:g;}
    }
  }
  auto &r=memo[p][s];
  if(best<cap){r.v=best;r.g=action;return best;}
  r.failed=max(r.failed,cap);return INF;
 }
 set<pair<int,U>> emitted;
 void emit(U s,int p,I cap){
   if(!s||pc(s)<=1||!emitted.insert({p,s}).second)return;
   I v=f(s,p,cap);if(v==INF){cerr<<"NO POLICY "<<p<<" "<<s<<endl;exit(2);}
   int g=memo[p][s].g;
   if(!g){cerr<<"NO ACTION"<<endl;exit(2);}
   cout<<"POLICY "<<p<<" "<<s<<" "<<g<<" "<<v/K<<endl;
   U rem=s&~bit[g],w=rem&wm[p][g],e=rem&em[p][g],c=rem^w^e;
   for(U b:{w,c,e})emit(b,g,v-pc(s)*cost[g].v+1);
 }
 I opener(int g,I cap){
   I v=50*cost[g].v;
   array<U,4> bs;copy(opening[g],opening[g]+4,bs.begin());sort(bs.begin(),bs.end(),[](U a,U b){return pc(a)<pc(b);});
   for(int i=0;i<4;i++){I lb=0;for(int j=i+1;j<4;j++)lb+=knownLower(bs[j],g);I x=f(bs[i],g,cap-v-lb);if(x==INF)return INF;v+=x;}
   return v<cap?v:INF;
 }
};
int main(int argc,char**argv){
 for(int i=1;i<=50;i++)bit[i]=1ULL<<(i-1);
 for(int g=1;g<=50;g++)for(int t=1;t<=50;t++)if(t!=g){int d=abs(t-g);opening[g][d<=3?0:d<=8?1:d<=15?2:3]|=bit[t];}
 for(int p=1;p<=50;p++)for(int g=1;g<=50;g++)for(int t=1;t<=50;t++){int d=abs(t-g)-abs(t-p);if(d<0)wm[p][g]|=bit[t];if(d==0)em[p][g]|=bit[t];}
 int m=atoi(argv[1]);I cap=stoll(argv[2])*K;array<int,3> models[4]={{1,1,1},{1,1,2},{1,1,5},{1,2,5}};
 Solver s(models[m]);
 vector<int> gs;for(int i=3;i<argc;i++)gs.push_back(atoi(argv[i]));
 if(gs.empty())for(int n=1;n<=50;n++)gs.push_back(n);
 for(int g:gs){I v=s.opener(g,cap);cout<<m<<" "<<g<<" "<<(v==INF?-1:v)<<" "<<s.calls<<endl;if(v<INF)for(U b:opening[g])s.emit(b,g,v+1);}
}
