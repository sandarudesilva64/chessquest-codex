const RIVALS=[
  ["Ollie","Beginner · Patient teacher",1],
  ["Finn the Fox","Easy · Playful",1],
  ["Rowan the Ranger","Medium · Defensive",2],
  ["The Black Knight","Hard · Aggressive",2],
  ["The Dark King","Expert · Strategic",3]
];
// A small computer opponent for the full chess board
const VALUE={p:100,n:300,b:320,r:500,q:900,k:0};
// against a lone king, push it to the edge and bring the other king closer
function corner(game){
  const all=[];
  game.board().forEach((rank,r)=>rank.forEach((p,c)=>p&&all.push({...p,r,c})));
  for(const color of ["w","b"]){
    if(all.filter(p=>p.color===color).length!==1) continue;
    const lone=all.find(p=>p.color===color), king=all.find(p=>p.color!==color&&p.type==="k");
    const edge=Math.abs(3.5-lone.r)+Math.abs(3.5-lone.c), apart=Math.abs(king.r-lone.r)+Math.abs(king.c-lone.c);
    const bonus=edge*40-apart*8;
    return color===game.turn()?-bonus:bonus;
  }
  return 0;
}
// positive is good for the side to move
function score(game){
  let total=0;
  game.board().forEach((rank,r)=>rank.forEach((p,c)=>{
    if(!p) return;
    const centre=6-Math.abs(3.5-r)-Math.abs(3.5-c);
    let v=VALUE[p.type]+(p.type==="k"?0:centre*4);
    if(p.type==="p") v+=(p.color==="w"?6-r:r-1)*6;
    total+=p.color===game.turn()?v:-v;
  }));
  total+=corner(game);
  return total;
}
function search(game,depth,alpha,beta){
  const moves=game.moves();
  if(!moves.length) return game.in_check()?-100000-depth:0;
  if(depth===0) return score(game);
  moves.sort((a,b)=>b.includes("x")-a.includes("x"));
  for(const m of moves){
    game.move(m);
    const v=-search(game,depth-1,-beta,-alpha);
    game.undo();
    if(v>=beta) return v;
    if(v>alpha) alpha=v;
  }
  return alpha;
}
// depth 1 is friendly, 2 is fair, 3 is strong
function bestMove(game,depth,random=Math.random,rival=null){
  let best=null,top=-Infinity;
  for(const m of game.moves({verbose:true})){
    game.move(m);
    let v=game.in_checkmate()?1e6:-search(game,depth-1,-1e7,1e7);
    if(game.in_draw()||game.in_threefold_repetition()) v=0;
    if(rival===2&&v>-90000){
      const attacks=game.moves({verbose:true}).filter(r=>r.captured);
      v-=Math.max(0,...attacks.map(r=>VALUE[r.captured]))*.12;
      if(/[kq]/.test(m.flags)) v+=45;
    }
    if(rival===3) v+=(game.in_check()?60:0)+(m.captured?25:0);
    if(rival===4&&m.piece==="p"&&["d4","e4","d5","e5"].includes(m.to)) v+=12;
    game.undo();
    v+=random()*(rival===0?460:rival===1?145:depth===1?120:10);
    if(v>top){top=v;best=m;}
  }
  return best;
}
if(typeof module!=="undefined") module.exports={bestMove};
