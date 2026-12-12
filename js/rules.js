// Game rules only. No page code here, so the tests can run it.
const N=6, at=(r,c)=>r*N+c, row=i=>Math.floor(i/N), col=i=>i%N;
const JUMPS=[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
function jumps(i){return JUMPS.map(([a,b])=>[row(i)+a,col(i)+b]).filter(([r,c])=>r>=0&&r<N&&c>=0&&c<N).map(([r,c])=>at(r,c));}
const attacks=p=>[-1,1].map(d=>[row(p)+1,col(p)+d]).filter(([r,c])=>r<N&&c>=0&&c<N).map(([r,c])=>at(r,c));
const fresh=l=>({knight:l.knight,foes:l.foes.slice(),moves:0,over:null});
const targets=(l,s)=>jumps(s.knight).filter(i=>!l.trees.includes(i));
function play(l,s,to){
  const n={knight:to,foes:s.foes.filter(f=>f!==to),moves:s.moves+1,over:null,took:s.foes.includes(to)};
  if(l.exit===to || (l.foes.length&&!n.foes.length)){n.over="win";return n;}
  if(!l.moving) return n;
  const hunter=n.foes.find(p=>attacks(p).includes(n.knight));
  if(hunter!==undefined){n.foes=n.foes.map(p=>p===hunter?n.knight:p);n.over="caught";return n;}
  const options=n.foes.filter(p=>p+N!==n.knight&&!n.foes.includes(p+N));
  if(options.length){
    const score=p=>row(p+N);
    const p=options.reduce((a,b)=>score(b)>score(a)?b:a);
    n.foes=n.foes.map(f=>f===p?p+N:f);
    if(row(p+N)===N-1) n.over="queened";
  }
  return n;
}
// first move of the shortest winning line from s, or null if the game can no longer be won
function hint(l,s){
  const q=[[s,null]],seen=new Set();
  for(let k=0;k<q.length;k++){const [st,first]=q[k];
    for(const t of targets(l,st)){const n=play(l,st,t),f=first??t;
      if(n.over==="win") return f;
      const key=n.knight+":"+n.foes.slice().sort();
      if(!n.over&&!seen.has(key)){seen.add(key);q.push([n,f]);}}}
  return null;
}
if(typeof module!=="undefined") module.exports={N,row,col,jumps,attacks,fresh,targets,play,hint};
