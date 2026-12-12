// Run with: node tests/levels.test.js
const LEVELS=require("../js/levels.js"), rules=require("../js/rules.js"), {Chess}=require("../js/vendor/chess.js");
Object.assign(globalThis,rules);
const {makePuzzle}=require("../js/puzzles.js"), {bestMove}=require("../js/ai.js"), P=require("../js/progress.js");
let failed=false;
const check=(ok,name)=>{if(!ok)failed=true;console.log((ok?"PASS ":"FAIL ")+name);};
LEVELS.forEach((l,k)=>{
  const name=`level ${k+1} "${l.title}"`;
  if(l.type==="mate") l.fens.forEach((f,i)=>{const g=new Chess(f);check(g.moves().some(m=>m.endsWith("#")),`${name} puzzle ${i+1} has a mate in one`);});
  else if(l.type==="check") l.lessons.forEach(({fen,need},i)=>{const g=new Chess(fen), moves=g.moves({verbose:true});
    const kind=m=>m.piece==="k"?"move":m.captured?"capture":"block";
    check(g.in_check()&&moves.length>0&&moves.every(m=>kind(m)===need),`${name} position ${i+1} can only be answered by: ${need}`);});
  else if(l.type==="game"){const g=new Chess(l.fen);check(g.validate_fen(l.fen).valid&&!g.game_over()&&!g.in_check(),name+" has a playable starting position");}
  else{
    const path=l.map.length===6&&l.map.every(r=>r.length===6)&&solve(l,setup(l));
    check(!!path,name+(path?`: can be won in ${path.length} moves`:""));
  }
});
let seed=7; const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
for(const [mode,goalMatches] of [
  ["capture",l=>!l.goal&&!l.moving],
  ["escape",l=>l.goal==="flag"&&l.safe],
  ["protect",l=>l.moving&&setup(l).mine.length===2]
]){
  const playable=l=>{
    const initial=setup(l), path=solve(l,initial);
    return goalMatches(l)&&!!path&&path.reduce((state,move)=>play(l,state,move),initial).over==="win";
  };
  check(Array.from({length:20},()=>makePuzzle(random,mode)).every(playable),mode+" puzzles are playable");
  check(playable(makePuzzle(()=>0,mode)),mode+" generation terminates with a constant RNG");
}
[1,2,3].forEach(d=>check(!!bestMove(new Chess(),d),"computer finds a move at strength "+d));
check(bestMove(new Chess("6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1"),2).san==="Rd8#","computer takes a checkmate when it has one");
check(P.unlocked(LEVELS,{},0)&&!P.unlocked(LEVELS,{},1)&&P.unlocked(LEVELS,{escape:1},1),"levels unlock in order");
check(P.rate(0)===3&&P.rate(2)===2&&P.rate(5)===1&&P.withStars({a:3},"a",1).a===3,"stars");
const {demoSquares}=require("../js/demo.js");
check(demoSquares("P").to.join()==="7,11,12,13","pawn demo shows the double step");
process.exit(failed?1:0);
