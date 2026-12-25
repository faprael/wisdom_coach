"use strict";
importScripts("engine.js?v=burn3-1");
self.onmessage = ({data}) => {
  const {id,possible,prev,model}=data;
  try {
    const n=possible.length;
    const quick=Coach.quickRank(possible,prev,model);
    if(Coach.certifiedMove(possible,prev,model)){self.postMessage({id,options:quick,mode:"Optimised continuation",done:true});return;}
    self.postMessage({id,options:quick,mode:prev?"Quick information ranking":"Optimised opening",done:!prev||n<=1});
    if(!prev||n<=1)return;
    const fast=Coach.rank(possible,prev,model,{beam:n>28?5:8,exactBelow:7,maxDepth:n>28?5:Infinity,ms:1300});
    if(fast)self.postMessage({id,options:fast.options,mode:fast.exact?"Exhaustive informative search":fast.approximate?"Estimated lookahead":"Cost-optimised lookahead",done:fast.exact||n>26});
    if(fast?.exact||n>26){if(!fast)self.postMessage({id,options:quick,mode:"Quick information ranking",done:true});return;}
    const exact=Coach.rank(possible,prev,model,{beam:50,exactBelow:50,ms:2300});
    if(exact){self.postMessage({id,options:exact.options,mode:"Exhaustive informative search",done:true});}
    else self.postMessage({id,options:fast?.options||quick,mode:fast?"Cost-optimised lookahead":"Quick information ranking",done:true});
  } catch(err){
    self.postMessage({id,options:Coach.quickRank(possible,prev,model),mode:"Quick information ranking",done:true,error:String(err)});
  }
};
