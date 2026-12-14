// Controller for the full 8x8 board: checkmate puzzles, the final boss and games against the computer
const SQUARES=[..."87654321"].flatMap(r=>[..."abcdefgh"].map(f=>f+r));
const COACH_PIECES={p:"pawn",n:"knight",b:"bishop",r:"rook",q:"queen"};
const COACH_VALUES={p:1,n:3,b:3,r:5,q:9};
function computerThreat(game){
  if(game.in_check()) return null;
  // Ask what Black could capture if White left the position as it is.
  const fields=game.fen().split(" ");
  fields[1]="b";fields[3]="-";
  const black=new Chess(fields.join(" "));
  return black.moves({verbose:true}).filter(move=>move.captured)
    .sort((a,b)=>COACH_VALUES[b.captured]-COACH_VALUES[a.captured])[0]||null;
}
// which way out of check a move uses
const answers=(move,need)=>(move.piece==="k"?"move":move.captured?"capture":"block")===need;
function chessGame(l,redraw,updateClock=()=>{}){
  const human=l.player||"w";
  let resigned=false;
  let part=0, game=new Chess(l.lessons?l.lessons[0].fen:l.fens?l.fens[0]:l.fen), picked=null, shown=null, over=null, mistakes=0, busy=false, closed=false;
  let threat=null, pending=null, remote=l.online;
  const canMoveOnline=()=>!remote||(remote.ready&&!remote.ending&&remote.side===game.turn()&&!onlinePending);
  const remaining=l.clock?.seconds?{w:l.clock.seconds*1000,b:l.clock.seconds*1000}:null;
  const clockHistory=[];
  let started=null;
  // bring back a saved match. Clocks were paused while away.
  if(l.saved){
    l.saved.moves.forEach(move=>game.move(move));
    mistakes=l.saved.mistakes;
    const c=l.saved.clock;
    if(remaining&&c){Object.assign(remaining,c.remaining);clockHistory.push(...c.history);started=c.running?performance.now():null;}
    if(l.guided) threat=computerThreat(game);
  }
  function clockView(){
    if(!remaining) return null;
    const active=over||started===null?null:game.turn();
    const clock={...remaining,active};
    if(active) clock[active]=Math.max(0,clock[active]-(performance.now()-started));
    return clock;
  }
  function timeExpired(){
    if(!remaining||over||started===null) return null;
    const side=game.turn();
    if(clockView()[side]>0) return null;
    remaining[side]=0;busy=false;picked=shown=pending=threat=null;
    const winner=side==="w"?"b":"w";
    const loneKing=game.board().flat().filter(piece=>piece?.color===winner).length===1;
    over=loneKing?"draw":winner==="w"?"win":"lost";
    return {sound:loneKing?"back":winner===human?"win":"lose",
      msg:loneKing?"Draw on time. The other side only has a king.":(winner==="w"?"White":"Black")+" wins on time."};
  }
  function commitMove(move){
    if(remaining){
      const side=game.turn();
      clockHistory.push({...remaining,started:started!==null});
      remaining[side]=clockView()[side]+l.clock.increment*1000;
    }
    const played=game.move(move);
    started=performance.now();
    return played;
  }
  function undoMove(){
    game.undo();
    if(remaining&&clockHistory.length){
      const {w,b,started:wasRunning}=clockHistory.pop();
      Object.assign(remaining,{w,b});
      started=wasRunning?performance.now():null;
    }
  }
  const ticker=remaining?setInterval(()=>{
    if(closed||over) return;
    const expired=timeExpired();
    if(expired) redraw(expired);
    else updateClock(clockView());
  },100):null;
  const turnName=()=>game.turn()==="w"?"White":"Black";
  function coach(reply){
    threat=computerThreat(game);
    if(reply.captured){
      return "Ollie: Black captured your "+COACH_PIECES[reply.captured]+" on "+reply.to+". Use Take back to replay your last move, or keep playing."+
        (game.in_check()?" Your king is also in check.":"");
    }
    if(game.in_check()) return "Ollie: Your king is in check. Look for a safe square, a block, or a capture.";
    if(threat) return "Ollie: Black can capture your "+COACH_PIECES[threat.captured]+" on "+threat.to+". Can you move it, defend it, or stop the attacker?";
    if(game.history().length===2) return "Ollie: Try bringing a knight toward the centre. A developed piece has more influence on the board.";
    return "Your turn. Use Hint if you get stuck.";
  }
  const legal=()=>picked===null?[]:game.moves({square:SQUARES[picked],verbose:true}).map(m=>SQUARES.indexOf(m.to));
  const ending=()=>game.in_checkmate()?(game.turn()==="b"?"win":"lost"):(game.in_stalemate()||game.in_draw()||game.in_threefold_repetition())?"draw":null;
  const drawReason=()=>game.in_stalemate()?"stalemate":game.insufficient_material()?"insufficient material":
    game.in_threefold_repetition()?"threefold repetition":"the 50-move rule";
  const report=(took)=>{
    over=ending();
    if(l.local){
      const msg=over==="draw"?"Draw by "+drawReason()+".":over?(game.turn()==="w"?"Black":"White")+" wins by checkmate.":
        turnName()+" to move."+(game.in_check()?" Check!":"");
      return {moved:true,msg,sound:over==="draw"?"back":over?"win":took?"capture":"move"};
    }
    if(over&&l.player&&over!=="draw"){
      const won=game.turn()!==human;
      return {moved:true,sound:won?"win":"lose",msg:won?l.win:"Checkmate. "+l.bot+" wins."};
    }
    if(over) return {moved:true,sound:over==="win"?"win":"lose",stars:over==="win"?rate(mistakes):0,
      msg:over==="win"?l.win:over==="lost"?"Checkmate. The dark side wins this one. Take back or restart.":"Draw by "+drawReason()+"."};
    return {moved:true,sound:took?"capture":"move",msg:turnName()+" to move."+(game.in_check()?" "+turnName()+" is in check.":"")};
  };
  // returns what happened right away; the computer replies a moment later
  function make(move){
    if(remote){
      if(!canMoveOnline()) return null;
      picked=shown=null;
      onlineAction("move",move);
      return {msg:"Sending move…"};
    }
    const expired=timeExpired();
    if(expired) return expired;
    const m=commitMove(move); picked=null; shown=null; threat=null;
    if(l.type==="special"){
      if(!m.flags.includes(l.need)){game.undo();mistakes++;return {moved:true,sound:"no",msg:"Not that one. "+l.start};}
      over="win";return {moved:true,sound:m.promotion?"promotion":/[kq]/.test(m.flags)?"castle":"capture",msg:l.win};
    }
    if(l.type==="check"){
      if(!answers(m,l.lessons[part].need)){game.undo();mistakes++;return {moved:true,sound:"no",msg:"That gets out of check, but not the way asked. "+l.lessons[part].ask};}
      if(part<l.lessons.length-1){busy=true;setTimeout(()=>{if(closed)return;const lesson=l.lessons[++part];game=new Chess(lesson.fen);busy=false;redraw({msg:lesson.ask,sound:"hint"});},900);
        return {moved:true,sound:m.captured?"capture":"move",msg:"Safe!"};}
      over="win";return {moved:true,sound:"win",stars:rate(mistakes),msg:l.win};
    }
    if(l.type==="mate"){
      if(!game.in_checkmate()){game.undo();mistakes++;return {moved:true,sound:"no",msg:"Not checkmate. The king can still get out. Try again."};}
      if(part<l.fens.length-1){busy=true;setTimeout(()=>{if(closed)return;game=new Chess(l.fens[++part]);busy=false;redraw({msg:"Next one. Find checkmate.",sound:"hint"});},900);
        return {moved:true,sound:"capture",msg:"Checkmate!"};}
      return report(true);
    }
    const r=report(m.captured);
    if(!l.local&&!l.player&&!over) r.sound=m.promotion?"promotion":/[kq]/.test(m.flags)?"castle":game.in_check()?"check":m.piece==="n"&&!m.captured?"knight":r.sound;
    if(!over&&!l.local) computerTurn();
    return r;
  }
  function computerTurn(){
    busy=true;setTimeout(()=>{if(closed||over)return;const computerMove=bestMove(game,l.depth,Math.random,l.rival);
      const expired=timeExpired();if(expired){redraw(expired);return;}
      const reply=commitMove(computerMove);busy=false;const result=report(reply.captured);
      if(l.guided&&!over) result.msg=coach(reply);
      redraw(result);},350);
  }
  if(l.saved||l.player==="b"){
    over=ending();
    if(!over&&!l.local&&game.turn()!==human) computerTurn(); // we left while it was thinking
  }
  function syncOnline(state){
    remote=state;
    game=new Chess(l.fen);
    state.moves.forEach(move=>game.move(move));
    picked=shown=pending=null;
    over=state.ending?.winner==="w"?"win":state.ending?.winner==="b"?"lost":state.ending?"draw":null;
  }
  if(remote) syncOnline(remote);
  const mating=()=>game.moves({verbose:true}).find(m=>{game.move(m);const x=game.in_checkmate();game.undo();return x;});
  const best=()=>l.type==="special"?game.moves({verbose:true}).find(m=>m.flags.includes(l.need)):l.type==="mate"?mating():l.type==="check"?game.moves({verbose:true}).find(m=>answers(m,l.lessons[part].need)):bestMove(game,2);
  return {
    title:l.title, text:l.text, start:remote?onlineMatchMessage(remote):l.saved?"Welcome back. "+(game.turn()==="w"?"White":"Black")+" to move.":l.start, size:8,
    isMatch:l.type==="game"&&!remote,
    syncOnline,
    snapshot(){
      const clock=remaining&&{remaining:(({w,b})=>({w,b}))(clockView()),running:started!==null,history:clockHistory};
      return {moves:game.history({verbose:true}).map(({from,to,promotion})=>({from,to,promotion})),mistakes,clock};
    },
    clockView,
    view(){
      const pieces={};
      SQUARES.forEach((sq,i)=>{const p=game.get(sq);if(p)pieces[i]={t:p.type.toUpperCase(),white:p.color==="w"};});
      const king=game.in_check()?SQUARES.findIndex(sq=>{const p=game.get(sq);return p&&p.type==="k"&&p.color===game.turn();}):-1;
      const threatened=threat?SQUARES.indexOf(threat.to):-1;
      const marks={w:[],b:[]}; // the latest move by each side
      game.history({verbose:true}).slice(-2).forEach(m=>marks[m.color]=[SQUARES.indexOf(m.from),SQUARES.indexOf(m.to)]);
      return {marks,pieces,checkKing:king,trees:[],flag:-1,selected:picked,shown,legal:over||busy||pending||!canMoveOnline()?[]:legal(),promotion:!!pending,promoteAt:pending?SQUARES.indexOf(pending.to):null,promoteWhite:game.turn()==="w",risk:[king,threatened].filter(i=>i>=0),threatened,
        starLimit:rate(mistakes),
        count:l.type==="special"?"Special move":l.type==="mate"?"Puzzle "+(part+1)+" of "+l.fens.length:l.type==="check"?"Check "+(part+1)+" of "+l.lessons.length:"Move "+(Math.floor(game.history().length/2)+1)+(l.type==="game"&&!over?" · "+turnName()+" to move"+(game.in_check()?" · Check":""):""),
        over,canUndo:l.type!=="special"&&l.type!=="mate"&&l.type!=="check"&&!busy&&!resigned&&(!!pending||game.history().length>(human==="b"?1:0))};
    },
    canDrag(i){
      return !over&&!busy&&!pending&&canMoveOnline()&&game.get(SQUARES[i])?.color===game.turn();
    },
    tap(i){
      const expired=timeExpired();if(expired) return expired;
      if(over||busy||pending||!canMoveOnline()) return null;
      const p=game.get(SQUARES[i]);
      if(p&&p.color===game.turn()){picked=i;shown=null;return {msg:legal().length?"Now tap where it should go.":"That piece can't move right now."};}
      if(picked===null) return {sound:"no",msg:l.local?"Select a "+turnName().toLowerCase()+" piece first.":"Select one of your "+turnName().toLowerCase()+" pieces first."};
      if(!legal().includes(i)) return {sound:"no",msg:"You can't move there."};
      const from=SQUARES[picked],to=SQUARES[i];
      if(game.moves({square:from,verbose:true}).some(move=>move.to===to&&move.promotion)){
        pending={from,to};
        return {msg:"Choose a piece to promote your pawn."};
      }
      return make({from,to,promotion:"q"});
    },
    cancelPromotion(){
      if(!pending) return null;
      pending=null;
      return {msg:"Choose another square or piece."};
    },
    promote(piece){
      if(!pending||!["q","r","b","n"].includes(piece)) return null;
      const move=pending;pending=null;
      return make({...move,promotion:piece});
    },
    hint(){
      if(busy||over||pending) return null;
      const m=l.guided&&!game.history().length
        ?game.moves({verbose:true}).find(move=>move.from==="e2"&&move.to==="e4")||best()
        :best();
      mistakes++;
      picked=SQUARES.indexOf(m.from);shown=SQUARES.indexOf(m.to);
      return {sound:"hint",msg:l.guided?"Ollie: Try "+m.from+" to "+m.to+". The destination has a gold border.":"Try the square with the gold border."};
    },
    resign(){
      if(!l.player||over||closed) return null;
      const expired=timeExpired();
      if(expired) return expired;
      if(remaining) Object.assign(remaining,clockView());
      resigned=true;busy=false;picked=shown=pending=null;
      over=human==="w"?"lost":"win";
      return {msg:"You resigned. "+l.bot+" wins.",sound:"lose"};
    },
    undo(){if(resigned)return null;if(pending) return this.cancelPromotion();undoMove();if(!l.local&&game.turn()!==human)undoMove();over=null;picked=shown=null;threat=l.guided?computerThreat(game):null;mistakes++;return {sound:"back",msg:l.guided?"Ollie: You can try a different move now. Check what Black could capture before you choose.":"Move taken back."};},
    auto(){return remote||over||busy||pending?null:make(best());},
    history(){return game.history();},
    moveDetails(){return game.history({verbose:true});},
    reviewPosition(ply){
      const replay=new Chess(l.fen);
      const moves=game.history({verbose:true}).slice(0,ply);
      for(const move of moves) replay.move(move);
      const pieces={};
      SQUARES.forEach((sq,i)=>{
        const p=replay.get(sq);
        if(p) pieces[i]={t:p.type.toUpperCase(),white:p.color==="w"};
      });
      const marks={w:[],b:[]};
      moves.slice(-2).forEach(m=>marks[m.color]=[SQUARES.indexOf(m.from),SQUARES.indexOf(m.to)]);
      const risk=replay.in_check()?SQUARES.flatMap((sq,i)=>{
        const p=replay.get(sq);
        return p?.type==="k"&&p.color===replay.turn()?[i]:[];
      }):[];
      return {pieces,marks,risk,checkKing:risk[0]??-1,selected:null,shown:null,legal:[],threatened:-1};
    },
    pgn(){
      const result=over==="draw"?"1/2-1/2":over==="win"?"1-0":over==="lost"?"0-1":"*";
      game.header("Event","ChessQuest","White",human==="b"?l.bot:"White","Black",l.local||human==="b"?"Black":(l.bot||"ChessQuest computer"),"Result",result);
      return game.pgn();
    },
    status(){return over?"Game finished.":"Use Play best move to step through.";},
    close(){closed=true;if(ticker!==null) clearInterval(ticker);}
  };
}
