// Compare a conservative practical policy to the minimum Gentle-cost policy.
// Build: g++ -O3 -std=c++17 -DKSIZE=3|4 optimize-tolerance.cpp -o solve
// Run: solve TOLERANCE_BASIS_POINTS EXACT_LIMIT policy.tsv [policy2.tsv ...]
// Inputs: complete trees (path, guess length, cards); output: complete JSON tree.
// On large states consider every action supplied by the tested policy portfolio.
// On small states search all distinct legal feedback partitions, retaining
// non-dominated immediate (weight, cards) costs for equivalent partitions.
#include <bits/stdc++.h>
using namespace std;
#ifndef KSIZE
#define KSIZE 3
#endif
constexpr int K=KSIZE,N=K==3?1000:10000,M=K==3?1110:11110,OFF=M-N;
int tolerance=50,limit=12;
struct Guess{array<int,K>d{};int k=0,face=0,high=0,weight=0;};
struct Score{long long w=0,c=0,f=0,h=0,r=0;int g=-1;};
struct Pair{Score strict,practical;};
vector<Guess>gs;vector<array<int,K>>tg;vector<uint8_t>mat;
int fb(int g,int t){return mat[(size_t)g*N+t];}
int id(array<int,K>d,int k){int g=0,off=0;for(int i=0;i<k;i++){g=10*g+d[i];if(i)off=10*off+10;}return off+g;}
Score pay(int g,int n){auto a=gs[g];return {1LL*a.weight*n,1LL*a.k*n,1LL*a.face*n,1LL*a.high*n,n,g};}
void add(Score&a,const Score&b){a.w+=b.w;a.c+=b.c;a.f+=b.f;a.h+=b.h;a.r+=b.r;}
bool strictLess(const Score&a,const Score&b){return tie(a.w,a.c,a.f,a.h,a.r,a.g)<tie(b.w,b.c,b.f,b.h,b.r,b.g);}
bool practicalLess(const Score&a,const Score&b){return tie(a.c,a.r,a.w,a.f,a.h,a.g)<tie(b.c,b.r,b.w,b.f,b.h,b.g);}
bool allowed(const Score&a,const Score&b){return 10000*a.w<=(10000+tolerance)*b.w;}
Score inf(){return {LLONG_MAX/100000,LLONG_MAX/100000,LLONG_MAX/100000,LLONG_MAX/100000,LLONG_MAX/100000,-1};}
string key(const vector<int>&s){string r;r.reserve(2*s.size());for(int t:s){r+=char(t>>8);r+=char(t&255);}return r;}
array<vector<int>,K+1> bins(const vector<int>&s,int g){array<vector<int>,K+1>b;for(int t:s)b[fb(g,t)].push_back(t);return b;}
vector<int> actions(const vector<int>&s){array<int,K>m{};for(int t:s)for(int p=0;p<K;p++)m[p]|=1<<tg[t][p];array<vector<int>,K>v;for(int p=0;p<K;p++){bool absent=false;for(int i=0;i<10;i++)if(m[p]>>i&1)v[p].push_back(i);else if(!absent){v[p].push_back(i);absent=true;}}
 vector<int> a;array<int,K>d{};auto go=[&](auto&&self,int p)->void{if(p)a.push_back(id(d,p));if(p==K)return;for(int x:v[p]){d[p]=x;self(self,p+1);}};go(go,0);return a;}
unordered_map<string,vector<int>> portfolio;
unordered_map<string,Pair> memo;
Pair exact(const vector<int>&s){
 const int n=s.size(),full=(1<<n)-1;
 struct Part{int g;array<int,K+1>b;};
 vector<Part>parts;map<array<int,K+1>,int>shortest;auto acts=actions(s);
 sort(acts.begin(),acts.end(),[](int a,int b){return strictLess(pay(a,1),pay(b,1));});
 for(int g:acts){Part p{g,{}};for(int i=0;i<n;i++)p.b[fb(g,s[i])]|=1<<i;auto canon=p.b;sort(canon.begin(),canon.begin()+K);auto q=shortest.find(canon);if(q!=shortest.end()&&q->second<=gs[g].k)continue;shortest[canon]=gs[g].k;parts.push_back(p);}
 vector<Pair>dp(1<<n);vector<char>done(1<<n);done[0]=1;
 auto solve=[&](auto&&self,int mask)->Pair{
  if(done[mask])return dp[mask];int z=__builtin_popcount((unsigned)mask);
  if(z==1){auto a=pay(OFF+s[__builtin_ctz((unsigned)mask)],1);done[mask]=1;return dp[mask]={a,a};}
  Score best=inf();vector<Score>opts;opts.reserve(parts.size());
  for(auto&p:parts){bool bad=false;for(int r=0;r<K;r++)if((p.b[r]&mask)==mask){bad=true;break;}if(bad)continue;
   Score a=pay(p.g,z),b=a;for(int r=0;r<K;r++)if(int sub=p.b[r]&mask){auto c=self(self,sub);add(a,c.strict);add(b,c.practical);}
   if(strictLess(a,best))best=a;opts.push_back(b);
  }
  Score practical=inf();for(auto&b:opts)if(allowed(b,best)&&practicalLess(b,practical))practical=b;
  if(practical.g<0){cerr<<"No admissible exact policy\n";abort();}
  done[mask]=1;return dp[mask]={best,practical};
 };
 return solve(solve,full);
}
Pair solve(const vector<int>&s){if(s.size()==1){Score q=pay(OFF+s[0],1);return {q,q};}auto ky=key(s);if(auto i=memo.find(ky);i!=memo.end())return i->second;Pair result;
 if(s.size()<=limit)result=exact(s);
 else{auto it=portfolio.find(ky);if(it==portfolio.end()){cerr<<"Missing state "<<s.size()<<"\n";abort();}
  Score best=inf();vector<Score>opts;for(int g:it->second){auto b=bins(s,g);auto a=pay(g,s.size()),p=a;for(int r=0;r<K;r++)if(!b[r].empty()){auto child=solve(b[r]);add(a,child.strict);add(p,child.practical);}if(strictLess(a,best))best=a;opts.push_back(p);}
  Score p=inf();for(auto&a:opts)if(allowed(a,best)&&practicalLess(a,p))p=a;
  if(p.g<0)abort();result={best,p};
 }
 memo.emplace(move(ky),result);return result;}
void print(string a,Score b){cerr<<a<<" "<<b.w<<" "<<b.c<<" "<<b.f<<" "<<b.h<<" "<<b.r<<"\n";}
int main(int argc,char**argv){
 if(argc<4)return 1;tolerance=stoi(argv[1]);limit=stoi(argv[2]);
 for(int t=0;t<N;t++){array<int,K>d{};int a=t;for(int p=K-1;p>=0;p--){d[p]=a%10;a/=10;}tg.push_back(d);}
 for(int k=1,b=10;k<=K;k++,b*=10)for(int t=0;t<b;t++){Guess q;q.k=k;int a=t;for(int p=k-1;p>=0;p--){q.d[p]=a%10;a/=10;q.weight+=4+q.d[p]/2;q.face+=1+q.d[p];q.high+=q.d[p]>=7;}gs.push_back(q);}
 mat.resize((size_t)M*N);for(int g=0;g<M;g++)for(int t=0;t<N;t++){int r=0;for(int p=0;p<gs[g].k;p++)r+=gs[g].d[p]==tg[t][p];mat[(size_t)g*N+t]=r;}
 vector<int> full(N);iota(full.begin(),full.end(),0);
 for(int i=3;i<argc;i++){
  ifstream f(argv[i]);if(!f)return 2;unordered_map<string,int>tree;string p;int n;while(f>>p>>n){array<int,K>d{};for(int j=0;j<n;j++){f>>d[j];d[j]--;}tree.emplace(p,id(d,n));}
  auto load=[&](auto&&self,const vector<int>&s,string p)->void{if((int)s.size()<=limit)return;int g=tree.at(p);auto&a=portfolio[key(s)];if(find(a.begin(),a.end(),g)==a.end())a.push_back(g);auto b=bins(s,g);for(int r=0;r<K;r++)if(!b[r].empty()){if(b[r].size()>=s.size())abort();self(self,b[r],p+char('0'+r));}};
  load(load,full,"R");
 }
 auto root=solve(full);print("strict",root.strict);print("practical",root.practical);cerr<<"states "<<memo.size()<<"\n";
 int count=0,maxCards=0,maxRounds=0,solved=0;Score actual{};
 auto emit=[&](auto&&self,const vector<int>&s,string p,int cards,int rounds,int w,int face,int high)->void{
  auto result=solve(s);int g=result.practical.g;auto q=gs[g];cards+=q.k;rounds++;w+=q.weight;face+=q.face;high+=q.high;
  if(count++)cout<<",";cout<<"\n\""<<p<<"\":[";for(int j=0;j<q.k;j++){if(j)cout<<",";cout<<q.d[j]+1;}cout<<"]";
  auto b=bins(s,g);for(int t:b[K]){solved++;maxCards=max(maxCards,cards);maxRounds=max(maxRounds,rounds);add(actual,Score{w,cards,face,high,rounds});}
  for(int r=0;r<K;r++)if(!b[r].empty()){if(b[r].size()>=s.size())abort();self(self,b[r],p+char('0'+r),cards,rounds,w,face,high);}
 };
 cout<<"{";emit(emit,full,"R",0,0,0,0,0);cout<<"\n}\n";print("actual",actual);
 if(solved!=N||tie(actual.w,actual.c,actual.f,actual.h,actual.r)!=tie(root.practical.w,root.practical.c,root.practical.f,root.practical.h,root.practical.r))abort();cerr<<"targets "<<solved<<"  max cards "<<maxCards<<"  max rounds "<<maxRounds<<"  nodes "<<count<<"\n";
}
