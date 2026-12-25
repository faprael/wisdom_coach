// Offline four-position sequence strategy benchmark.
// Compile: g++ -O3 -std=c++17 tools/optimize-four.cpp -o /tmp/optimize-four
// Run: /tmp/optimize-four > dist/sequence4-policy.js
#include <bits/stdc++.h>
using namespace std;
constexpr int N=10000, M=11110, K=4, EXACT_MAX=16;
struct Guess {array<int,K> d;int k,face,high;};
struct Score {long long cards=0,face=0,high=0,rounds=0;int g=-1;};
vector<Guess> gs;
vector<array<int,K>> tg;
vector<uint8_t> matrix;
vector<double> logn;
inline int fb(int g,int t){return matrix[(size_t)g*N+t];}
int id(array<int,K> d,int k){int g=0,off=0;for(int p=0;p<k;p++){g=10*g+d[p];if(p)off=10*off+10;}return off+g;}
bool better(Score a,Score b){return tie(a.cards,a.face,a.high,a.rounds,a.g)<tie(b.cards,b.face,b.high,b.rounds,b.g);}
Score pay(int g,int n){auto q=gs[g];return {1LL*n*q.k,1LL*n*q.face,1LL*n*q.high,n,g};}
void add(Score &a,const Score &b){a.cards+=b.cards;a.face+=b.face;a.high+=b.high;a.rounds+=b.rounds;}
Score inf(){return {LLONG_MAX/8,LLONG_MAX/8,LLONG_MAX/8,LLONG_MAX/8,-1};}
string key(const vector<int>&s){string r;r.reserve(2*s.size());for(int t:s){r+=char(t>>8);r+=char(t&255);}return r;}
array<vector<int>,5> partition(const vector<int>&s,int g){array<vector<int>,5>b;for(int t:s)b[fb(g,t)].push_back(t);return b;}
// All distinct feedback patterns are retained: any absent value is
// equivalent, so retain only the lowest-valued absent card at each position.
vector<int> actions(const vector<int>&s){
 array<int,4> masks{};for(int t:s)for(int p=0;p<4;p++)masks[p]|=1<<tg[t][p];
 array<vector<int>,4> vals;
 for(int p=0;p<4;p++){bool absent=false;for(int v=0;v<10;v++){if(masks[p]>>v&1)vals[p].push_back(v);else if(!absent){vals[p].push_back(v);absent=true;}}}
 vector<int>a;array<int,4>d{};
 auto loop=[&](auto &&self,int p)->void{if(p)a.push_back(id(d,p));if(p==4)return;for(int v:vals[p]){d[p]=v;self(self,p+1);}};
 loop(loop,0);return a;
}
unordered_map<string,Score> exactMemo;
Score exact(const vector<int>&s){
 int n=s.size();if(n==0)return {};if(n==1)return pay(1110+s[0],1);
 string ky=key(s);auto old=exactMemo.find(ky);if(old!=exactMemo.end())return old->second;
 auto a=actions(s);sort(a.begin(),a.end(),[](int g,int h){auto x=gs[g],y=gs[h];return tie(x.k,x.face,x.high,g)<tie(y.k,y.face,y.high,h);});
 struct P{array<unsigned,5>b;int g;};vector<P> parts;set<array<unsigned,5>> seen;
 for(int g:a){P p{{},g};for(int i=0;i<n;i++)p.b[fb(g,s[i])]|=1u<<i;auto canon=p.b;sort(canon.begin(),canon.begin()+4);if(seen.insert(canon).second)parts.push_back(p);}
 vector<Score>dp(1<<n);vector<char>done(1<<n);done[0]=1;
 auto solve=[&](auto&&self,unsigned mask)->Score{if(done[mask])return dp[mask];int z=__builtin_popcount(mask);if(z==1){done[mask]=1;return dp[mask]=pay(1110+s[__builtin_ctz(mask)],1);}Score best=inf();for(auto &p:parts){bool bad=false;for(int r=0;r<4;r++)if((p.b[r]&mask)==mask){bad=true;break;}if(bad)continue;auto q=pay(p.g,z);if(q.cards+4*(z-__builtin_popcount(p.b[4]&mask))>best.cards)continue;for(int r=0;r<4;r++){auto child=p.b[r]&mask;if(child)add(q,self(self,child));if(q.cards>best.cards)break;}if(better(q,best))best=q;}done[mask]=1;return dp[mask]=best;};
 auto v=solve(solve,(1u<<n)-1);exactMemo.emplace(move(ky),v);return v;
}
constexpr int Q=7;
array<double,Q> priceExp={.25,.5,1.,.25,.5,1.,.25};
array<double,Q> metrics(const array<int,5>&b,int n,int k){
 double sq=0,ent=0,mx=0;for(int r=0;r<4;r++){sq+=1.0*b[r]*b[r];mx=max(mx,1.0*b[r]);}for(int r=0;r<5;r++)ent+=b[r]*logn[b[r]];
 double gini=1-sq/(1.0*n*n),entropy=logn[n]-ent/n, maxgain=1-mx/n;
 return {gini/pow(k,.25),gini/sqrt(k),gini/k,entropy/pow(k,.25),entropy/sqrt(k),entropy/k,maxgain/pow(k,.25)};
}
unordered_map<string,array<int,Q>> ranked;
array<int,Q> rankMoves(const vector<int>&s){
 string ky=key(s);auto old=ranked.find(ky);if(old!=ranked.end())return old->second;
 int n=s.size();array<int,Q> best;best.fill(-1);array<double,Q>val;val.fill(-1);
 for(int g:actions(s)){array<int,5>b{};for(int t:s)b[fb(g,t)]++;if(*max_element(b.begin(),b.begin()+4)==n)continue;
  auto m=metrics(b,n,gs[g].k);
  for(int k=0;k<Q;k++)if(m[k]>val[k]+1e-12||(abs(m[k]-val[k])<=1e-12&&(best[k]<0||better(pay(g,n),pay(best[k],n))))){val[k]=m[k];best[k]=g;}
 }
 ranked.emplace(move(ky),best);return best;
}
unordered_map<string,vector<int>> candidates;
array<unordered_map<string,Score>,Q> mem;
Score strategy(const vector<int>&s,int mode){
 if(s.size()<=EXACT_MAX)return exact(s);string ky=key(s);auto old=mem[mode].find(ky);if(old!=mem[mode].end())return old->second;
 int g=s.size()==N?1110:rankMoves(s)[mode];auto &a=candidates[ky];if(find(a.begin(),a.end(),g)==a.end())a.push_back(g);
 auto b=partition(s,g);auto q=pay(g,s.size());for(int r=0;r<4;r++)if(!b[r].empty())add(q,strategy(b[r],mode));mem[mode].emplace(move(ky),q);return q;
}
unordered_map<string,Score> bestMemo;
Score portfolio(const vector<int>&s){
 if(s.size()<=EXACT_MAX)return exact(s);string ky=key(s);auto old=bestMemo.find(ky);if(old!=bestMemo.end())return old->second;
 auto it=candidates.find(ky);if(it==candidates.end()){cerr<<"Missing "<<s.size()<<"\n";abort();}
 // Copy choices, as recursive calls may rehash the state table.
 auto choices=it->second;Score best=inf();
 for(int g:choices){auto b=partition(s,g);auto q=pay(g,s.size());for(int r=0;r<4;r++)if(!b[r].empty())add(q,portfolio(b[r]));if(better(q,best))best=q;}
 bestMemo.emplace(move(ky),best);return best;
}
// Roll out the seven tested policies, plus the best split at each card
// length, against the incumbent portfolio. Re-optimise selected children.
unordered_map<string,Score> baseMemo, refinedMemo;
Score baseline(const vector<int>&s){
 if(s.size()<=EXACT_MAX)return exact(s);auto ky=key(s);if(candidates.count(ky))return portfolio(s);
 auto old=baseMemo.find(ky);if(old!=baseMemo.end())return old->second;
 int g=rankMoves(s)[0];auto b=partition(s,g);auto q=pay(g,s.size());for(int r=0;r<4;r++)if(!b[r].empty())add(q,baseline(b[r]));
 baseMemo.emplace(move(ky),q);return q;
}
vector<int> shortlist(const vector<int>&s){
 const int n=s.size();vector<int> out;auto offer=[&](int g){if(g>=0&&find(out.begin(),out.end(),g)==out.end())out.push_back(g);};
 offer(baseline(s).g);if(n==N)return out;
 for(int g:rankMoves(s))offer(g);
 array<array<double,3>,5> vals;for(auto &v:vals)v.fill(-1);array<array<int,3>,5> best;for(auto &v:best)v.fill(-1);
 for(int g:actions(s)){array<int,5>b{};for(int t:s)b[fb(g,t)]++;if(*max_element(b.begin(),b.begin()+4)==n)continue;
  auto m=metrics(b,n,1);int l=gs[g].k;array<double,3>a={m[0],m[3],m[6]};for(int k=0;k<3;k++)if(a[k]>vals[l][k]+1e-12||(abs(a[k]-vals[l][k])<=1e-12&&(best[l][k]<0||better(pay(g,n),pay(best[l][k],n))))){vals[l][k]=a[k];best[l][k]=g;}
 }
 for(auto &row:best)for(int g:row)offer(g);return out;
}
Score refine(const vector<int>&s){
 if(s.size()<=EXACT_MAX)return exact(s);auto ky=key(s);auto old=refinedMemo.find(ky);if(old!=refinedMemo.end())return old->second;
 Score best=inf();
 for(int g:shortlist(s)){auto b=partition(s,g);auto q=pay(g,s.size());for(int r=0;r<4;r++)if(!b[r].empty())add(q,baseline(b[r]));if(better(q,best))best=q;}
 auto b=partition(s,best.g);auto actual=pay(best.g,s.size());for(int r=0;r<4;r++)if(!b[r].empty())add(actual,refine(b[r]));
 refinedMemo.emplace(move(ky),actual);return actual;
}
void emit(const vector<int>&s,string path,int& count,int depth=0){
 auto m=refine(s);auto q=gs[m.g];if(count++)cout<<",";cout<<"\n\""<<path<<"\":[";for(int i=0;i<q.k;i++){if(i)cout<<",";cout<<q.d[i]+1;}cout<<"]";
 auto b=partition(s,m.g);for(int r=0;r<4;r++)if(!b[r].empty())emit(b[r],path+char('0'+r),count,depth+1);
}
void print(const string&label,Score q){cerr<<label<<" "<<q.cards<<" "<<q.face<<" "<<q.high<<" "<<q.rounds<<"\n";}
int main(){
 tg.resize(N);for(int t=0;t<N;t++)tg[t]={t/1000,t/100%10,t/10%10,t%10};
 for(int k=1,base=10;k<=4;k++,base*=10)for(int v=0;v<base;v++){Guess q{};q.k=k;int x=v;for(int i=k-1;i>=0;i--){q.d[i]=x%10;x/=10;q.face+=q.d[i]+1;q.high+=q.d[i]>=7;}gs.push_back(q);}
 matrix.resize((size_t)N*M);for(int g=0;g<M;g++){auto q=gs[g];for(int t=0;t<N;t++){uint8_t c=0;for(int p=0;p<q.k;p++)c+=q.d[p]==tg[t][p];matrix[(size_t)g*N+t]=c;}}
 logn.resize(N+1);for(int n=1;n<=N;n++)logn[n]=log2(n);
 vector<int>s(N);iota(s.begin(),s.end(),0);
 for(int m=0;m<Q;m++)print("strategy "+to_string(m),strategy(s,m));
 auto v=portfolio(s);print("portfolio",v);cerr<<"rank states "<<ranked.size()<<", exact "<<exactMemo.size()<<"\n";auto r=refine(s);print("rollout",r);
 cout<<"/* Offline-tested four-card strategy. Card count, face value, Q8+, then rounds. */\n(function(root){const policy={";
 int count=0;emit(s,"R",count);cout<<"\n};if(typeof module===\"object\"&&module.exports)module.exports=policy;else root.Sequence4Policy=policy;})(typeof globalThis!==\"undefined\"?globalThis:this);\n";
 cerr<<"Policy nodes "<<count<<"\n";
}
