// The board screen. A "controller" (mini.js or chess-mode.js) decides what is on it.
const $=id=>document.getElementById(id);
let previousMatchMoves=[];
let reviewPly=null, renderedHistory=null, reviewTip=null, resultDismissed=false;
let ctrl=null, current=null, cells=[], helped=false, last=null;
const blank=()=>LEVELS.map(()=>({moves:0,hints:0,undos:0,restarts:0,losses:0,ms:0,since:0,won:false}));
let stats=blank();
const stat=()=>helped||!current||current.kind!=="level"?null:stats[current.k];

// what = {kind:"level",k} | {kind:"puzzle"} | {kind:"play",depth}
function puzzleFor(what){
  if(what.day) return dailyPuzzle(what.day);
  if(what.mode==="mate"){
    const lesson=LEVELS.find(level=>level.id==="mate");
    return {...lesson,title:"Checkmate practice"};
  }
  return makePuzzle(Math.random,what.mode);
}
// keep the match up to date; a finished one, or one taken back to the start, is forgotten
function persist(){
  if(!ctrl?.isMatch) return;
  const state=ctrl.snapshot();
  if(!ctrl.view().over&&state.moves.length){
    ctrl.saved=true;
    const {level,resume,seen,...what}=current;
    keepMatch({...state,helped,title:ctrl.title,address:ctrl.address,what:what.kind==="level"?{kind:"level",id:LEVELS[what.k].id}:what});
  }else if(ctrl.saved){ctrl.saved=false;keepMatch(null);}
}
function leaveGame(){questAudio.setWorld(null);setBoardFocus(false);cancelBoardDrag();persist();ctrl?.close?.();if(current?.kind==="online") closeOnlineRoom();}
function resumeMatch(){
  const {what,...state}=savedMatch;
  openGame({...what,...(what.kind==="level"&&{k:LEVELS.findIndex(level=>level.id===what.id)}),resume:state});
}
function openGame(what){
  leaveGame();
  const resume=what.resume;delete what.resume;
  current=what;helped=!!resume?.helped;last=null;
  let l=what.kind==="level"?LEVELS[what.k]:what.kind==="special"?SPECIALS[what.k]:what.kind==="puzzle"?(what.level=what.level||puzzleFor(what)):
    {type:"game",depth:what.depth,clock:what.clock,guided:what.guided,local:what.local,title:what.local?"Two players":what.guided?"Your first match with Ollie":"Play the computer",
     text:what.local?"Share this board and take turns playing White and Black.":what.guided?"Play White against the easy computer. Ollie will call out threats and explain how to retry a move.":"A full game of chess. You are white.",
     start:what.local?"White to move.":what.guided?"Ollie: Try moving a centre pawn from e2 or d2. That gives your pieces room to develop.":"Good luck! You move first.",
     win:"Checkmate. You beat the computer!",fen:"rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"};
  if(what.kind==="play"&&!what.local){
    l.player=what.player||"w";
    l.rival=what.rival;
    l.bot=RIVALS[l.rival]?.[0]||"Computer";
    if(RIVALS[l.rival]){
      l.title="Play against "+l.bot;
      l.text="You play "+(l.player==="b"?"Black":"White")+". "+RIVALS[l.rival][1];
      l.start=l.player==="b"?l.bot+" moves first.":"Your move. Good luck!";
      l.win="Checkmate. You beat "+l.bot+"!";
    }
  }
  if(resume) l={...l,saved:resume};
  if(what.kind==="online"){
    onlineRoom=what.room;
    l={...l,local:true,online:onlineRoom,title:"Online match",
      text:"Play White or Black against your invited friend."};
  }
  ctrl=l.type?chessGame(l,after,renderClocks):miniGame(l,what.kind==="level");
  ctrl.saved=!!resume;
  const parent=what.kind==="level"||what.kind==="special"?"adventure":what.kind==="puzzle"?"puzzles":what.kind==="online"?"online":"play";
  setMenu(null);$("game").hidden=false;
  ctrl.address=what.kind==="online"?"room-"+what.room.code:parent+"-game";
  setAddress(ctrl.address);
  $("tomap").textContent={adventure:"Map",puzzles:"Puzzles",play:"Play options",online:"Room lobby"}[parent];
  $("tomap").onclick=()=>go(parent);
  $("game").toggleAttribute("data-match",what.kind==="play"||what.kind==="online");
  $("more").open=false;
  if($("restart-dialog").open) $("restart-dialog").close("cancel");
  $("title").textContent=ctrl.title;$("goal").textContent=ctrl.text;$("msg").textContent=ctrl.start;
  const world=what.kind==="level"?CHAPTERS.filter(c=>LEVELS.findIndex(level=>level.id===c.first)<=Number(what.k)).at(-1)?.art:null;
  questAudio.setWorld(world);
  if(world) $("game").dataset.world=world;
  else delete $("game").dataset.world;
  const chapter=what.kind==="level"?CHAPTERS.find(chapter=>chapter.first===l.id):null;
  const story=$("chapter-story");
  story.hidden=!chapter;
  story.open=Boolean(chapter&&!what.seen&&!done[l.id]&&!resume);
  if(chapter){
    $("chapter-story-title").textContent=chapter.title+" · A note from Ollie";
    $("chapter-story-text").textContent=chapter.story;
  }
  const board=$("board");board.dataset.flipped=String(what.player==="b"||what.kind==="online"&&what.room.side==="b");
  $("room-feedback").textContent="";
  $("room-connection").textContent="";
  previousMatchMoves=ctrl.moveDetails?.()||[];
  reviewPly=null;renderedHistory=null;reviewTip=null;resultDismissed=false;
  $("move-history").open=false;
  board.style.setProperty("--n",ctrl.size);board.replaceChildren();
  cells=Array.from({length:ctrl.size*ctrl.size},(_,i)=>{
    const button=document.createElement("button");
    button.type="button";button.id="sq"+i;
    if(world) button.style.setProperty("--terrain",adventureTile(world,i));
    button.tabIndex=i===0?0:-1;
    button.onclick=()=>tap(i);
    button.onfocus=()=>cells.forEach((cell,index)=>cell.tabIndex=index===i?0:-1);
    button.onkeydown=event=>{
      const reversed={ArrowLeft:"ArrowRight",ArrowRight:"ArrowLeft",ArrowUp:"ArrowDown",ArrowDown:"ArrowUp"};
      const key=board.dataset.flipped==="true"?reversed[event.key]:event.key;
      const next=adjacentSquare(i,ctrl.size,key);
      if(next===null) return;
      event.preventDefault();
      cells[next].focus();
    };
    board.appendChild(button);
    return button;
  });
  $("resume").hidden=true;
  draw();
  $("title").focus();
  closeDemo();
  $("show-move").hidden=!l.demo;
  $("show-move").onclick=()=>openDemo(l.demo);
  // automatically the first time only, not on restart or for finished levels
  if(l.demo&&!what.seen&&!done[l.id]) openDemo(l.demo);
  what.seen=true;
}
function adjacentSquare(index,size,key){
  const column=index%size,row=Math.floor(index/size);
  switch(key){
    case "ArrowLeft":return column>0?index-1:index;
    case "ArrowRight":return column<size-1?index+1:index;
    case "ArrowUp":return row>0?index-size:index;
    case "ArrowDown":return row<size-1?index+size:index;
    default:return null;
  }
}
function renderClocks(clock){
  questAudio.clock(clock,current?.kind==="online"?onlineRoom?.side:current?.local?null:current?.player||"w");
  for(const side of ["w","b"]){
    const time=$("clock-"+side);
    time.hidden=!clock;
    time.parentElement.toggleAttribute("data-active",clock?.active===side);
    if(!clock){time.parentElement.removeAttribute("data-low");continue;}
    const seconds=Math.ceil(clock[side]/1000);
    const label=Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
    if(time.textContent!==label) time.textContent=label;
    time.dateTime="PT"+seconds+"S";
    time.parentElement.toggleAttribute("data-low",seconds<=10);
  }
}
function renderPlayers(fullMatch,moves){
  const balance=moves.reduce((sum,m)=>sum+(m.color==="w"?1:-1)*
    ((COACH_VALUES[m.captured]||0)+(m.promotion?COACH_VALUES[m.promotion]-1:0)),0);
  const flipped=$("board").dataset.flipped==="true";
  $("board-area").toggleAttribute("data-flipped",flipped);
  for(const side of ["w","b"]){
    $("player-"+side).hidden=!fullMatch;
    if(!fullMatch) continue;
    const color=side==="w"?"White":"Black";
    const name=current.kind==="online"?color+(onlineRoom.side===side?" · You":opponentAway?" · Disconnected":reconnectNotice?" · Reconnected":" · Opponent"):
      current.local?color:color+" · "+(side===(current.player||"w")?"You":RIVALS[current.rival]?.[0]||"Computer");
    const label=$("player-name-"+side);
    label.textContent=name;
    label.classList.toggle("away",current.kind==="online"&&onlineRoom.side!==side&&opponentAway&&!onlineRoom.ending);
    const captures=moves.filter(move=>move.color===side&&move.captured).map(move=>move.captured);
    const lead=side==="w"?balance:-balance;
    const strip=$("captures-"+side), key=captures.join("")+":"+lead;
    if(strip.dataset.captures!==key){
      strip.dataset.captures=key;
      strip.replaceChildren(...captures.map(type=>{
        const item=document.createElement("span");
        item.innerHTML=piece(type.toUpperCase(),side==="b");
        return item;
      }));
    }
    if(lead>0&&!strip.querySelector("strong")){
      const plus=document.createElement("strong");
      plus.textContent="+"+lead;
      strip.append(plus);
    }
    strip.hidden=!captures.length&&lead<=0;
    const names={p:"pawn",n:"knight",b:"bishop",r:"rook",q:"queen"};
    strip.setAttribute("aria-label","Captured "+captures.map(type=>names[type]).join(", "));
    strip.setAttribute("role","img");
  }
}
function slideMatchPiece(move){
  const from=cells[SQUARES.indexOf(move.from)],to=cells[SQUARES.indexOf(move.to)];
  const art=to?.querySelector("svg");
  if(!preferences.animations||!art?.animate||!from||boardDrag?.ghost||matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const start=from.getBoundingClientRect(),end=to.getBoundingClientRect();
  const direction=$("board").dataset.flipped==="true"?-1:1;
  art.animate([
    {transform:"translate("+((start.left-end.left)*direction)+"px,"+((start.top-end.top)*direction)+"px)"},
    {transform:"translate(0,0)"}
  ],{duration:150,easing:"ease-out"});
}
function draw(moved){
  const v=ctrl.view(), size=ctrl.size;
  const fullMatch=current.kind==="play"||current.kind==="online";
  const moveDetails=fullMatch?ctrl.moveDetails():[];
  const history=moveDetails.map(move=>move.san);
  const played=moveDetails.length===previousMatchMoves.length+1&&
    previousMatchMoves.every((move,i)=>move.san===history[i])?moveDetails.at(-1):null;
  previousMatchMoves=moveDetails;
  if(reviewPly!==null&&(v.promotion||reviewPly>history.length)) reviewPly=null;
  const reviewing=reviewPly!==null;
  const boardView=reviewing?{...v,...ctrl.reviewPosition(reviewPly)}:v;
  const world=$("game").dataset.world;
  $("board").toggleAttribute("data-forest",!world&&boardView.trees.length>0);
  cells.forEach((b,i)=>{
    b.toggleAttribute("data-drag-piece",preferences.drag&&!reviewing&&Boolean(ctrl.canDrag?.(i)));
    b.toggleAttribute("data-check-king",boardView.checkKing===i);
    const p=boardView.pieces[i], tree=boardView.trees.includes(i), legal=boardView.legal.includes(i);
    b.className=((Math.floor(i/size)+i%size)%2?"d":"")+(legal?" go":"")+(p&&!p.white?" foe":"")+(boardView.risk.includes(i)?" risk":"")+(boardView.selected===i?" sel":"")+(boardView.shown===i?" hint":"")+(boardView.marks.w.includes(i)?" last-w":"")+(boardView.marks.b.includes(i)?" last-b":"");
    if(world){
      b.toggleAttribute("data-hero",Boolean(p));
      b.toggleAttribute("data-beacon",boardView.flag===i&&!p);
    }
    const html=p?piece(p.t,p.white):tree?(world==="fortress"?WALL:treeArt(i)):boardView.flag===i?FLAG:"";
    if(b.dataset.html!==html){const arrived=!fullMatch&&moved&&p&&b.dataset.ready;
      if(arrived&&b.dataset.html&&p) b.classList.add("pop");
      b.innerHTML=html;b.dataset.html=html;if(arrived&&b.firstChild)b.firstChild.classList.add("hop");}
    b.dataset.ready=1;
    // letters along the bottom, numbers up the left side (whichever way the board is turned)
    b.querySelectorAll(".coord").forEach(label=>label.remove());
    const flipped=$("board").dataset.flipped==="true", file="abcdefgh"[i%size], rank=size-Math.floor(i/size);
    const label=(kind,text)=>{const e=document.createElement("span");e.className="coord "+kind;e.textContent=text;e.setAttribute("aria-hidden","true");b.appendChild(e);};
    if(i%size===(flipped?size-1:0)) label("rank",rank);
    if(Math.floor(i/size)===(flipped?0:size-1)) label("file",file);
    const names={K:"king",Q:"queen",R:"rook",B:"bishop",N:"knight",P:"pawn"};
    const square=file+rank;
    b.setAttribute("aria-label",square+": "+(p?((current.local||current.kind==="online")?(p.white?"white ":"black "):p.white===(current.player!=="b")?"your ":"enemy ")+names[p.t]:tree?(world==="fortress"?"wall":"tree"):boardView.flag===i?"flag":"empty")+(legal?", you can move here":"")+(boardView.threatened===i?", threatened by the computer":"")+(boardView.marks.w.includes(i)||boardView.marks.b.includes(i)?", part of the last move":""));
  });
  renderClocks(current.kind==="online"?onlineClockView():ctrl.clockView?.());
  renderPlayers(fullMatch,reviewing?moveDetails.slice(0,reviewPly):moveDetails);
  if(played&&!reviewing) slideMatchPiece(played);
  if(played) playChessMove(played,!v.over&&v.checkKing>=0);
  const online=current.kind==="online";
  roomChat.attach(online?onlineRoom:null);
  $("game").toggleAttribute("data-online",online);
  $("room-tools").hidden=!online;
  $("copy-seat").hidden=!online;
  if(online){
    $("room-details").textContent="Room "+onlineRoom.code+" · You play "+(onlineRoom.side==="w"?"White":"Black");
    const playing=onlineRoom.ready&&!onlineRoom.ending;
    $("room-resign").hidden=!playing;
    const offer=playing?onlineRoom.drawOffer:null;
    const received=Boolean(offer&&offer!==onlineRoom.side);
    $("room-offer-draw").hidden=!playing||Boolean(offer);
    $("room-accept-draw").hidden=!received;
    $("room-decline-draw").hidden=!received;
    const declined=playing&&onlineRoom.drawDeclinedFor===onlineRoom.side;
    $("room-draw-card").hidden=!offer&&!declined;
    const drawMessage=received?"Your opponent offered a draw. You can also keep playing.":
      offer?"Draw offer sent.":declined?"Your opponent declined your draw offer.":"";
    if($("room-draw-status").textContent!==drawMessage) $("room-draw-status").textContent=drawMessage;
    $("room-invite").hidden=onlineRoom.ready;
  }
  const ended=fullMatch&&Boolean(v.over);
  if(!ended){resultDismissed=false;reviewTip=null;}
  const postgameReview=ended&&resultDismissed&&(reviewing||Boolean(reviewTip));
  $("game").toggleAttribute("data-review",postgameReview);
  const at=reviewPly??history.length;
  const position=at===0?"Starting position":Math.ceil(at/2)+(at%2?". ":"… ")+history[at-1];
  const count=reviewing||postgameReview?position:v.count;
  if(world){
    const label=document.createElement("span"),stars=document.createElement("span");
    label.textContent=v.par==null?count:"Moves "+v.moves+" · Target "+v.par;
    const limit=helped?0:v.starLimit;
    stars.className="quest-stars";
    stars.textContent=helped?"Practice":"★".repeat(limit)+"☆".repeat(3-limit);
    stars.setAttribute("role","img");
    stars.setAttribute("aria-label",helped?"Practice":limit+" of 3 stars "+(v.over==="win"?"earned":"available"));
    if($("count").innerHTML!==label.outerHTML+stars.outerHTML) $("count").replaceChildren(label,stars);
  }else if($("count").textContent!==count) $("count").textContent=count;
  const showTip=postgameReview&&Boolean(reviewTip);
  $("review-tip").hidden=!showTip;
  $("msg").hidden=showTip;
  $("room-result-overlay").hidden=!ended||resultDismissed;
  $("room-show-result").hidden=!ended||!resultDismissed;
  if(ended){
    if($("room-resign-dialog").open) $("room-resign-dialog").close("cancel");
    const winner=online?onlineRoom.ending.winner:v.over==="win"?"w":"b";
    const title=v.over==="draw"?"Draw":current.local?(winner==="w"?"White wins":"Black wins"):
      winner===(online?onlineRoom.side:current.player||"w")?"You won":"You lost";
    const heading=$("room-result-title"), reason=$("room-result-reason");
    const message=online?onlineMatchMessage(onlineRoom):$("msg").textContent.replace(/ \(test panel\)$/,"");
    if(heading.textContent!==title) heading.textContent=title;
    if(reason.textContent!==message) reason.textContent=message;
    $("room-review").hidden=!history.length;
    const rematch=$("room-rematch"),votes=online?(onlineRoom.rematch||[]):[];
    rematch.disabled=online&&votes.includes(onlineRoom.side);
    rematch.textContent=!online?"New game":rematch.disabled?"Rematch requested":votes.length?"Accept rematch":"Request rematch";
    const mobileNewGame=$("mobile-new-game");
    mobileNewGame.disabled=rematch.disabled;
    if(mobileNewGame.textContent!==rematch.textContent) mobileNewGame.textContent=rematch.textContent;
  }
  $("mobile-new-game").hidden=!ended;
  $("bot-resign").hidden=current.kind!=="play"||current.local||ended||v.promotion||reviewing;
  $("focus-board").hidden=!fullMatch;
  $("reset").hidden=online||postgameReview;
  $("undo").hidden=online||reviewing||postgameReview;
  $("flip-board").hidden=!fullMatch||postgameReview;
  $("review-flip").hidden=!postgameReview;
  for(const id of ["flip-board","review-flip"]){
    $(id).setAttribute("aria-pressed",String($("board").dataset.flipped==="true"));
  }
  $("move-history").hidden=!fullMatch||roomChat.desktopOpen;
  $("move-strip").hidden=!fullMatch;
  $("strip-pgn").hidden=!fullMatch||!history.length;
  if(fullMatch) renderReview(history,v);
  $("review-game").hidden=true;
  $("undo").disabled=reviewing||!v.canUndo;
  $("hint").hidden=!!current.local||online||reviewing||postgameReview;
  $("hint").disabled=reviewing||!!v.over||!!v.promotion;
  showPromotion(v);
  const next=nextStep(v);
  $("next").hidden=!next;
  $("next").classList.toggle("mobile-toolbar-action",ended&&!online);
  if(next){$("next").textContent=next[0];$("next").onclick=next[1];}
  persist();
  panel();
}
// Like chess.com: a column of pieces that starts on the square the pawn is moving to
function showPromotion(v){
  const overlay=$("promotion");
  if(!v.promotion){
    if(overlay.hidden) return;
    const hadFocus=overlay.contains(document.activeElement);
    overlay.hidden=true;
    if(hadFocus) cells.find(cell=>cell.tabIndex===0)?.focus();
    return;
  }
  const opening=overlay.hidden;
  overlay.hidden=false;
  const area=overlay.getBoundingClientRect(), square=cells[v.promoteAt].getBoundingClientRect();
  const down=square.top+square.height/2<area.top+area.height/2, menu=$("promotion-menu");
  menu.classList.toggle("up",!down);
  menu.style.left=(square.left-area.left)/area.width*100+"%";
  menu.style.width=square.width/area.width*100+"%";
  menu.style.top=down?(square.top-area.top)/area.height*100+"%":"auto";
  menu.style.bottom=down?"auto":(area.bottom-square.bottom)/area.height*100+"%";
  menu.querySelectorAll("[data-promote]").forEach(b=>b.innerHTML=piece(b.dataset.promote.toUpperCase(),v.promoteWhite));
  if(opening) menu.querySelector("button").focus();
}
function nextStep(v){
  if(current.kind==="puzzle"&&(current.day||current.mode==="mate")) return v.over==="win"?["All puzzles",()=>go("puzzles")]:null;
  if(current.kind==="puzzle") return [v.over==="win"?"Next puzzle":"Skip puzzle",()=>openGame({kind:"puzzle",mode:current.mode})];
  if(!v.over) return null;
  if(current.kind==="special") return current.k<SPECIALS.length-1?["Next special move",()=>openGame({kind:"special",k:current.k+1})]:["Back to the map",()=>go("adventure")];
  if(current.kind==="online") return ["Room lobby",()=>go("online")];
  if(current.kind==="play") return ["New game",()=>openGame({kind:"play",player:current.player,rival:current.rival,depth:current.depth,clock:current.clock,guided:current.guided,local:current.local})];
  if(v.over!=="win") return null;
  return current.k<LEVELS.length-1?["Next level",()=>openGame({kind:"level",k:current.k+1})]:["Back to the map",()=>go("adventure")];
}
// apply what the controller reported
function after(r){
  if(!r) return;
  if(r.stars&&!helped){
    if(current.kind==="level"){
      const id=LEVELS[current.k].id;
      if(id==="boss"&&!done.boss) r={...r,msg:r.msg+" You unlocked the Crown board in Kingdom."};
      saveStars(id,r.stars);
    }
    if(current.kind==="puzzle"&&(!current.day||!extra.daily.includes(current.day))){
      if(current.day) extra.daily.push(current.day);
      extra.puzzles++;store();
    }
  }
  const s=stat(), v=ctrl.view();
  if(s&&v.over&&v.over!==last){
    if(v.over==="win"){if(!s.won)s.ms=Date.now()-s.since;s.won=true;} else s.losses++;
  }
  last=v.over;
  if(r.msg) $("msg").textContent=r.msg;
  draw(true);
  if(current.kind==="play"&&r.moved&&["capture","move"].includes(r.sound)) return;
  if(current.kind==="level"&&r.sound==="win"){
    const flag=LEVELS[current.k].goal==="flag";
    if(flag) sound("flag");
    sound("victory",flag ? .33 : 0,helped?0:r.stars||0);
  }else if(r.sound) sound(r.sound);
}
function tap(i){
  if(reviewPly!==null) return;
  const r=ctrl.tap(i), s=stat();
  if(r&&r.moved&&s){s.moves++;if(!s.since)s.since=Date.now();}
  after(r);
}
function showRoomResult(show){
  resultDismissed=!show;
  if(show) reviewPly=null;
  draw();
  $(show?"room-dismiss-result":"room-show-result").focus();
}
function setReview(ply){
  // looking at the newest move is the same as being back in the game
  reviewPly=ply!==null&&ply>=ctrl.history().length?null:ply;
  draw();
}
// Pick one moment from the moves that were actually played.
function matchReviewTip(moves,side){
  const color=side=>side==="w"?"White":"Black";
  let capture=null, gain=0;
  moves.forEach((move,i)=>{
    if(!move.captured) return;
    const reply=moves[i+1];
    // An immediate recapture on this square can make it an even trade.
    const value=COACH_VALUES[move.captured]-(reply?.to===move.to&&reply.captured?COACH_VALUES[reply.captured]:0);
    const preferLoss=side&&capture?.move.color===side&&move.color!==side;
    if(value<=0||value<gain||(value===gain&&!preferLoss)) return;
    capture={move,ply:i+1};
    gain=value;
  });
  const tip=(move,ply,text)=>({ply,square:move.to,text});
  const last=moves.at(-1);
  if(gain<3&&last.san.endsWith("#")){
    return tip(last,moves.length,color(last.color)+" gave checkmate with "+last.san+". Look at which pieces cover the king’s escape squares.");
  }
  if(capture){
    const {move,ply}=capture;
    const lost=move.color==="w"?"b":"w";
    const square=move.flags.includes("e")?move.to[0]+move.from[1]:move.to;
    const piece=COACH_PIECES[move.captured];
    const owner=side===lost?"your":color(lost)+"’s";
    return tip(move,ply,color(move.color)+" captured "+owner+" "+piece+" on "+square+". Look at how the attacker reached that square.");
  }
  const promotion=moves.findIndex(move=>move.promotion);
  if(promotion!==-1){
    const move=moves[promotion];
    return tip(move,promotion+1,color(move.color)+" reached "+move.to+" and promoted a pawn to a "+COACH_PIECES[move.promotion]+".");
  }
  const check=moves.findIndex(move=>move.san.endsWith("+"));
  if(check!==-1){
    const move=moves[check];
    return tip(move,check+1,color(move.color)+" gave check with "+move.san+". Look for a way to get the king out of check.");
  }
  const opening=moves.findIndex(move=>move.color===side);
  const first=Math.max(0,opening), move=moves[first];
  return tip(move,first+1,color(move.color)+" opened with "+move.san+". Look at which squares the piece controls after moving to "+move.to+".");
}
// The sideways list of moves shown below the board on phones
function renderStrip(history){
  $("strip-list").replaceChildren(...history.map((move,i)=>{
    const li=document.createElement("li"),button=document.createElement("button");
    if(i%2===0){const n=document.createElement("span");n.textContent=i/2+1+".";li.append(n);}
    button.type="button";button.textContent=move;button.dataset.ply=i+1;
    button.onclick=()=>setReview(i+1);
    li.append(button);return li;
  }));
}
function renderReview(history,v){
  const list=$("move-list");
  const signature=history.join(" ");
  if(renderedHistory!==signature){
    const previousScroll=list.scrollTop;
    const following=list.scrollHeight-list.clientHeight-previousScroll<=8;
    const rows=[];
    for(let i=0;i<history.length;i+=2){
      const row=document.createElement("li");
      for(const [offset,move] of history.slice(i,i+2).entries()){
        const button=document.createElement("button");
        button.type="button";button.textContent=move;button.dataset.ply=i+offset+1;
        button.setAttribute("aria-label",(i/2+1)+(offset?" Black ":" White ")+move);
        button.onclick=()=>setReview(i+offset+1);
        row.append(button);
      }
      rows.push(row);
    }
    list.replaceChildren(...rows);
    list.scrollTop=following&&reviewPly===null?list.scrollHeight:previousScroll;
    renderStrip(history);
    renderedHistory=signature;
  }
  const strip=$("strip-list"),at=reviewPly??history.length;
  for(const button of strip.querySelectorAll("button")){
    const current=Number(button.dataset.ply)===at;
    button.setAttribute("aria-pressed",String(current));
    button.disabled=Boolean(v.promotion);
    // keep the move being shown in sight, without scrolling the page
    if(current&&strip.dataset.at!==signature+"/"+at&&strip.clientWidth){
      const box=strip.getBoundingClientRect(),move=button.getBoundingClientRect();
      strip.scrollLeft+=move.left+move.width/2-box.left-box.width/2;
      strip.dataset.at=signature+"/"+at;
    }
  }
  $("strip-prev").disabled=Boolean(v.promotion)||at===0;
  $("strip-next").disabled=$("strip-live").disabled=reviewPly===null;
  const finalLabel=v.over?"Final position":"Return to game";
  $("strip-live").setAttribute("aria-label",finalLabel);
  $("review-live").textContent=finalLabel;
  for(const button of list.querySelectorAll("button")){
    button.setAttribute("aria-pressed",String(Number(button.dataset.ply)===at));
    button.disabled=Boolean(v.promotion);
  }
  $("review-prev").disabled=Boolean(v.promotion)||!history.length||reviewPly===0;
  $("review-next").disabled=reviewPly===null||reviewPly===history.length;
  $("review-live").disabled=reviewPly===null;
  $("save-pgn").disabled=!history.length;
}
let boardDrag=null;
function cancelBoardDrag(){
  if(!boardDrag) return;
  const {source,id,ghost}=boardDrag;
  boardDrag=null;
  source.removeAttribute("data-drag-origin");
  ghost?.remove();
  if(source.hasPointerCapture(id)) source.releasePointerCapture(id);
}
function setupBoardDrag(){
  const board=$("board");
  let suppressClick=false;
  board.addEventListener("dragstart",event=>event.preventDefault());
  board.addEventListener("pointerdown",event=>{
    if(!event.isPrimary||event.button!==0||boardDrag) return;
    suppressClick=false;
    const source=event.target.closest("button[data-drag-piece]");
    if(!source) return;
    boardDrag={id:event.pointerId,source,index:cells.indexOf(source),x:event.clientX,y:event.clientY,controller:ctrl};
    source.setPointerCapture(event.pointerId);
  });
  board.addEventListener("pointermove",event=>{
    const drag=boardDrag;
    if(!drag||drag.id!==event.pointerId) return;
    if(!drag.ghost){
      if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<7) return;
      if(reviewPly!==null||!ctrl.canDrag?.(drag.index)){cancelBoardDrag();return;}
      const art=drag.source.querySelector("svg");
      if(!art){cancelBoardDrag();return;}
      suppressClick=true;
      tap(drag.index);
      const size=drag.source.getBoundingClientRect().width*.88;
      const ghost=document.createElement("div");
      ghost.className="board-drag-ghost";
      ghost.setAttribute("aria-hidden","true");
      ghost.style.width=ghost.style.height=size+"px";
      ghost.append(art.cloneNode(true));
      drag.ghost=ghost;
      drag.source.setAttribute("data-drag-origin","");
      document.body.append(ghost);
    }
    drag.ghost.style.left=event.clientX+"px";
    drag.ghost.style.top=event.clientY+"px";
  });
  board.addEventListener("pointerup",event=>{
    const drag=boardDrag;
    if(!drag||drag.id!==event.pointerId) return;
    if(drag.ghost&&drag.controller===ctrl&&reviewPly===null&&ctrl.canDrag?.(drag.index)){
      const target=document.elementFromPoint(event.clientX,event.clientY)?.closest("#board button");
      const index=cells.indexOf(target);
      if(ctrl.view().legal.includes(index)) tap(index);
    }
    cancelBoardDrag();
  });
  for(const name of ["pointercancel","lostpointercapture"]){
    board.addEventListener(name,event=>{if(boardDrag?.id===event.pointerId) cancelBoardDrag();});
  }
  board.addEventListener("click",event=>{
    if(!suppressClick||event.detail===0) return;
    suppressClick=false;
    event.stopImmediatePropagation();
    event.preventDefault();
  },true);
}
function setBoardFocus(on){
  document.body.classList.toggle("board-focus",on);
  $("focus-board").textContent=on?"Exit focus":"Focus mode";
  $("more").open=false;
}
function setupButtons(){
  $("focus-board").onclick=()=>setBoardFocus(!document.body.classList.contains("board-focus"));
  $("bot-resign").onclick=()=>{
    $("more").open=false;
    if(confirm("Resign this match?")) after(ctrl.resign());
  };
  document.addEventListener("keydown",event=>{
    if(event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||
       $("game").hidden||!ctrl||document.querySelector("dialog[open]")) return;
    if(event.key==="Escape"&&document.body.classList.contains("board-focus")) return setBoardFocus(false);
    if(!["play","online"].includes(current?.kind)||!$("room-result-overlay").hidden||
       event.target.closest("input,select,textarea,#board,summary")||ctrl.view().promotion) return;
    const action={ArrowLeft:"review-prev",ArrowRight:"review-next",End:"review-live"}[event.key];
    if(action||event.key==="Home"){
      event.preventDefault();
      if(action) $(action).click();
      else if(ctrl.history().length) setReview(0);
    }
  });
  setupBoardDrag();
  $("review-prev").onclick=()=>setReview(Math.max(0,(reviewPly??ctrl.history().length)-1));
  $("review-next").onclick=()=>setReview(Math.min(ctrl.history().length,reviewPly+1));
  $("review-live").onclick=()=>setReview(null);
  $("strip-prev").onclick=()=>setReview(Math.max(0,(reviewPly??ctrl.history().length)-1));
  $("strip-next").onclick=()=>setReview(reviewPly+1);
  $("strip-live").onclick=()=>setReview(null);
  $("strip-pgn").onclick=()=>{$("more").open=false;$("save-pgn").click();};
  $("mobile-new-game").onclick=()=>$("room-rematch").click();
  $("review-game").onclick=()=>{
    const moves=ctrl.moveDetails();
    if(!moves.length) return;
    const side=current.kind==="online"?onlineRoom.side:current.local?null:current.player||"w";
    reviewTip=matchReviewTip(moves,side);
    $("review-tip-text").textContent=reviewTip.text;
    if(current.kind==="online") roomChat.select(false);
    $("move-history").open=true;
    setReview(moves.length);
    $("review-tip-move").focus();
  };
  $("review-tip-move").onclick=()=>{
    setReview(reviewTip.ply);
    cells[SQUARES.indexOf(reviewTip.square)].focus();
  };
  $("demo-done").onclick=()=>{closeDemo();$("title").focus();};
  $("owl").innerHTML=OWL;
  $("move-history").addEventListener("toggle",()=>{
    if(!$("move-history").open) return;
    const list=$("move-list");
    list.scrollTop=list.scrollHeight;
  });
  $("flip-board").onclick=$("review-flip").onclick=()=>{
    const board=$("board");
    board.dataset.flipped=String(board.dataset.flipped!=="true");
    draw(); // move the letters and numbers to the new edges
  };
  $("save-pgn").onclick=()=>{
    const url=URL.createObjectURL(new Blob([ctrl.pgn()],{type:"application/x-chess-pgn"}));
    const link=document.createElement("a");
    link.href=url;link.download="chessquest-match.pgn";link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  $("cancel-promotion").onclick=()=>after(ctrl?.cancelPromotion?.());
  document.querySelectorAll("[data-promote]").forEach(b=>b.onclick=()=>after(ctrl?.promote?.(b.dataset.promote)));
  $("promotion").addEventListener("click",event=>{ // tapping outside the pieces cancels
    if(event.target===$("promotion")) after(ctrl?.cancelPromotion?.());
  });
  $("promotion").addEventListener("keydown",event=>{
    if(event.key==="Escape") after(ctrl?.cancelPromotion?.());
  });
  $("hint").onclick=()=>{const s=stat();if(s)s.hints++;const tip=ctrl.hint();if(tip?.sound==="hint") tip.sound="hoot";after(tip);};
  $("undo").onclick=()=>{const s=stat();if(s)s.undos++;after(ctrl.undo());};
  const restart=()=>{const s=stat();if(s&&ctrl.view().canUndo)s.restarts++;
    if(ctrl.saved){ctrl.saved=false;keepMatch(null);}
    ctrl.isMatch=false; // don't save the game we are throwing away
    openGame(current);};
  const restartDialog=$("restart-dialog");
  let restarting=null;
  $("reset").onclick=()=>{
    $("more").open=false;
    // only a full match with moves in it is worth asking about
    if(!ctrl.isMatch||ctrl.view().over||!ctrl.history().length) return restart();
    restarting=ctrl;restartDialog.returnValue="cancel";restartDialog.showModal();
  };
  restartDialog.addEventListener("close",()=>{
    if(restartDialog.returnValue==="restart"&&ctrl===restarting) restart();
  });
  addEventListener("pagehide",persist);
  $("resume-button").onclick=resumeMatch;
}
