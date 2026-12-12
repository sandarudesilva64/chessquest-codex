// Controller for the full 8x8 board: checkmate puzzles, the final boss and games against the computer
const SQUARES=[..."87654321"].flatMap(r=>[..."abcdefgh"].map(f=>f+r));
function chessGame(l,redraw){
  let part=0, game=new Chess(l.fens?l.fens[0]:l.fen), picked=null, shown=null, over=null, mistakes=0, busy=false, closed=false;
  const legal=()=>picked===null?[]:game.moves({square:SQUARES[picked],verbose:true}).map(m=>SQUARES.indexOf(m.to));
  const ending=()=>game.in_checkmate()?(game.turn()==="b"?"win":"lost"):(game.in_stalemate()||game.in_draw()||game.in_threefold_repetition())?"draw":null;
  const report=(took)=>{
    over=ending();
    if(over) return {moved:true,sound:over==="win"?"win":"lose",stars:over==="win"?rate(mistakes):0,
      msg:over==="win"?l.win:over==="lost"?"Checkmate. The dark side wins this one. Take back or restart.":"A draw: nobody can win from here."};
    return {moved:true,sound:took?"capture":"move",msg:game.in_check()?"Check! The king is under attack.":"Your turn."};
  };
  // returns what happened right away; the computer replies a moment later
  function make(move){
    const m=game.move(move); picked=null; shown=null;
    if(l.type==="mate"){
      if(!game.in_checkmate()){game.undo();mistakes++;return {moved:true,sound:"no",msg:"Not checkmate. The king can still get out. Try again."};}
      if(part<l.fens.length-1){busy=true;setTimeout(()=>{if(closed)return;game=new Chess(l.fens[++part]);busy=false;redraw({msg:"Next one. Find checkmate.",sound:"hint"});},900);
        return {moved:true,sound:"capture",msg:"Checkmate!"};}
      return report(true);
    }
    const r=report(m.captured);
    if(!over){busy=true;setTimeout(()=>{if(closed)return;const reply=game.move(bestMove(game,l.depth));busy=false;redraw(report(reply.captured));},350);}
    return r;
  }
  const mating=()=>game.moves({verbose:true}).find(m=>{game.move(m);const x=game.in_checkmate();game.undo();return x;});
  const best=()=>l.type==="mate"?mating():bestMove(game,2);
  return {
    title:l.title, text:l.text, start:l.start, size:8,
    view(){
      const pieces={};
      SQUARES.forEach((sq,i)=>{const p=game.get(sq);if(p)pieces[i]={t:p.type.toUpperCase(),white:p.color==="w"};});
      const king=game.in_check()?SQUARES.findIndex(sq=>{const p=game.get(sq);return p&&p.type==="k"&&p.color===game.turn();}):-1;
      return {pieces,trees:[],flag:-1,selected:picked,shown,legal:over||busy?[]:legal(),risk:king<0?[]:[king],
        count:l.type==="mate"?"Puzzle "+(part+1)+" of "+l.fens.length:"Move "+(Math.floor(game.history().length/2)+1),
        over,canUndo:l.type!=="mate"&&!busy&&game.history().length>0};
    },
    tap(i){
      if(over||busy) return null;
      const p=game.get(SQUARES[i]);
      if(p&&p.color==="w"){picked=i;shown=null;return {sound:"hint",msg:legal().length?"Now tap where it should go.":"That piece can't move right now."};}
      if(picked===null) return {sound:"no",msg:"Tap one of your white pieces first."};
      if(!legal().includes(i)) return {sound:"no",msg:"You can't move there."};
      return make({from:SQUARES[picked],to:SQUARES[i],promotion:"q"});
    },
    hint(){
      if(busy) return null;
      const m=best(); mistakes++;
      picked=SQUARES.indexOf(m.from);shown=SQUARES.indexOf(m.to);
      return {sound:"hint",msg:"Try the square with the gold border."};
    },
    undo(){game.undo();if(game.turn()==="b")game.undo();over=null;picked=shown=null;mistakes++;return {sound:"back",msg:"Move taken back."};},
    auto(){return over||busy?null:make(best());},
    status(){return over?"Game finished.":"Use Play best move to step through.";},
    close(){closed=true;}
  };
}
