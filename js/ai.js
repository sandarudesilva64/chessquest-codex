// A small computer opponent for the full chess board
const VALUE={p:100,n:300,b:320,r:500,q:900,k:0};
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
function bestMove(game,depth,random=Math.random){
  let best=null,top=-Infinity;
  for(const m of game.moves({verbose:true})){
    game.move(m);
    let v=game.in_checkmate()?1e6:-search(game,depth-1,-1e7,1e7);
    if(game.in_draw()||game.in_threefold_repetition()) v=0;
    game.undo();
    v+=random()*(depth===1?120:10);
    if(v>top){top=v;best=m;}
  }
  return best;
}
if(typeof module!=="undefined") module.exports={bestMove};
