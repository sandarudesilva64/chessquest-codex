// Rules for the small 6x6 levels and puzzles. No page code here, so the tests can run it.
const N=6, at=(r,c)=>r*N+c, row=i=>Math.floor(i/N), col=i=>i%N;
const ORTH=[[-1,0],[1,0],[0,-1],[0,1]], DIAG=[[-1,-1],[-1,1],[1,-1],[1,1]];
const JUMPS=[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
const inside=(r,c)=>r>=0&&r<N&&c>=0&&c<N;
function setup(l){
  const squares=l.map.join("").split(""), all=f=>squares.flatMap((x,i)=>f(x)?[{t:x.toUpperCase(),s:i}]:[]);
  return {trees:all(x=>x==="T").map(p=>p.s), exit:squares.indexOf("F"),
    mine:all(x=>"KQRBNP".includes(x)), foes:all(x=>"kqrbnp".includes(x)), moves:0, over:null};
}
// squares a piece reaches. forward is -1 for your pawns, +1 for enemy pawns
function reach(p,s,forward,attacking){
  const r=row(p.s), c=col(p.s), out=[], full=i=>s.mine.some(m=>m.s===i)||s.foes.some(f=>f.s===i);
  const add=(a,b)=>{if(inside(a,b)&&!s.trees.includes(at(a,b))) out.push(at(a,b));};
  if(p.t==="N") JUMPS.forEach(([a,b])=>add(r+a,c+b));
  else if(p.t==="K") [...ORTH,...DIAG].forEach(([a,b])=>add(r+a,c+b));
  else if(p.t==="P"){
    [-1,1].forEach(d=>{const i=at(r+forward,c+d); if(inside(r+forward,c+d)&&(attacking||s.foes.some(f=>f.s===i))) add(r+forward,c+d);});
    if(!attacking&&inside(r+forward,c)&&!full(at(r+forward,c))) add(r+forward,c);
  } else (p.t==="R"?ORTH:p.t==="B"?DIAG:[...ORTH,...DIAG]).forEach(([a,b])=>{
    for(let y=r+a,x=c+b;inside(y,x)&&!s.trees.includes(at(y,x));y+=a,x+=b){out.push(at(y,x));if(full(at(y,x)))break;}
  });
  return out;
}
const danger=s=>s.foes.flatMap(f=>reach(f,s,1,true));
function targets(l,s,p){
  return reach(p,s,-1,false).filter(to=>!s.mine.some(m=>m.s===to)).filter(to=>{
    if(!l.safe) return true;
    const after={...s,mine:s.mine.map(m=>m===p?{t:m.t,s:to}:m),foes:s.foes.filter(f=>f.s!==to)};
    return !danger(after).includes(to);
  });
}
const allMoves=(l,s)=>s.mine.flatMap(p=>targets(l,s,p).map(to=>({from:p.s,to})));
function play(l,s,move){
  const took=s.foes.some(f=>f.s===move.to);
  const n={...s,mine:s.mine.map(m=>m.s===move.from?{t:m.t,s:move.to}:m),foes:s.foes.filter(f=>f.s!==move.to),moves:s.moves+1,took,over:null};
  if(l.goal==="flag"?move.to===n.exit:!n.foes.length){n.over="win";return n;}
  if(!l.moving) return n;
  const hunter=n.foes.find(f=>reach(f,n,1,true).some(i=>n.mine.some(m=>m.s===i)));
  if(hunter){
    const prey=reach(hunter,n,1,true).find(i=>n.mine.some(m=>m.s===i));
    n.mine=n.mine.filter(m=>m.s!==prey);
    n.foes=n.foes.map(f=>f===hunter?{t:f.t,s:prey}:f);
    n.over="caught";return n;
  }
  const free=n.foes.filter(f=>row(f.s)<N-1&&![...n.mine,...n.foes].some(o=>o.s===f.s+N));
  if(free.length){
    const lead=free.reduce((a,b)=>row(b.s)>row(a.s)?b:a);
    n.foes=n.foes.map(f=>f===lead?{t:f.t,s:f.s+N}:f);
    if(row(lead.s+N)===N-1) n.over="queened";
  }
  return n;
}
// shortest winning line from s as a list of moves, or null if it can't be won
function solve(l,s){
  const code=a=>a.map(p=>p.t+p.s).sort().join();
  const q=[[s,[]]], seen=new Set();
  for(let k=0;k<q.length&&k<60000;k++){const [st,path]=q[k];
    for(const m of allMoves(l,st)){const n=play(l,st,m);
      if(n.over==="win") return [...path,m];
      const key=code(n.mine)+"/"+code(n.foes);
      if(!n.over&&!seen.has(key)){seen.add(key);q.push([n,[...path,m]]);}}}
  return null;
}
if(typeof module!=="undefined") module.exports={N,at,row,col,setup,reach,danger,targets,allMoves,play,solve};
