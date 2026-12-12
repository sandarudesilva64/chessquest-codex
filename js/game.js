// The board, buttons and messages
const $=id=>document.getElementById(id);
let level=0,state,history=[];
const blank=()=>LEVELS.map(()=>({moves:0,hints:0,undos:0,restarts:0,losses:0,ms:0,since:0,won:false}));
let stats=blank(),helped=false; // helped: the panel moved a piece, so stop counting this level
const bump=k=>{if(!helped)stats[level][k]++;};
const cells=[...Array(N*N)].map((_,i)=>{const b=document.createElement("button");b.id="sq"+i;b.onclick=()=>tap(i);$("board").appendChild(b);return b;});
function load(k){$("map").hidden=true;$("game").hidden=false;level=k;helped=false;state=fresh(LEVELS[k]);history=[];$("msg").textContent=LEVELS[k].start;draw();}
function draw(moved){
  const l=LEVELS[level], legal=state.over?[]:targets(l,state);
  const risk=l.moving&&!state.over?state.foes.flatMap(attacks):[];
  $("title").textContent=l.title;$("goal").textContent=l.goal;
  [...$("track").children].forEach((e,k)=>e.className=k<level||(k===level&&state.over==="win")?"done":k===level?"now":"");
  cells.forEach((b,i)=>{
    const foe=state.foes.includes(i), tree=l.trees.includes(i);
    const what=i===state.knight&&state.over!=="caught"?"your knight":foe?"pawn":tree?"tree":l.exit===i?"flag":"empty";
    b.className=((row(i)+col(i))%2?"d":"")+(legal.includes(i)?" go":"")+(foe?" foe":"")+(risk.includes(i)?" risk":"");
    b.innerHTML={"your knight":KNIGHT,pawn:PAWN,tree:TREE,flag:FLAG,empty:""}[what];
    if(moved&&i===state.knight&&b.firstChild) b.firstChild.classList.add("hop");
    if(moved&&state.took&&i===state.knight) b.classList.add("pop");
    b.setAttribute("aria-label","Row "+(row(i)+1)+", column "+(col(i)+1)+": "+what+(legal.includes(i)?", you can move here":""));
  });
  $("count").textContent="Moves: "+state.moves;
  $("undo").disabled=!history.length;
  $("hint").disabled=!!state.over;
  $("next").hidden=state.over!=="win";
  $("next").textContent=level<LEVELS.length-1?"Next level":"Back to the map";
  panel();
}
function tap(i){
  const l=LEVELS[level];
  if(state.over) return;
  if(i===state.knight){$("msg").textContent="That is your knight. Now tap an orange mark.";sound("no");return;}
  if(!targets(l,state).includes(i)){$("msg").textContent="The knight can't reach that square in one jump.";sound("no");return;}
  history.push(state);state=play(l,state,i);
  if(state.over==="win"&&!helped) saveWin(l.id,state.moves);
  const st=stats[level];
  if(!helped){st.moves++;if(!st.since)st.since=Date.now();
    if(state.over==="win"){if(!st.won)st.ms=Date.now()-st.since;st.won=true;}
    else if(state.over)st.losses++;}
  $("msg").textContent=state.over==="win"?l.win+(level===LEVELS.length-1?" That is all for now. Would you play another level?":""):
    state.over==="caught"?"A pawn caught your knight. Take the move back and try another square.":
    state.over==="queened"?"A pawn got through. Take the move back or restart.":
    state.took?"Captured!":l.moving?"Your move.":"Keep going.";
  draw(true);
  moveSound();
}
function moveSound(){sound(state.over==="win"?"win":state.over?"lose":state.took?"capture":"move");}
$("hint").onclick=()=>{
  const l=LEVELS[level],t=hint(l,state);
  bump("hints");
  sound("hint");
  draw();
  if(t===null){$("msg").textContent="You can't win from here. Take a move back, then ask again.";return;}
  cells[t].classList.add("hint");
  $("msg").textContent="Try the square with the gold border."+(l.moving&&state.foes.length===1?" Tip: a pawn can't move forward while your knight is right in front of it.":"");
};
$("undo").onclick=()=>{bump("undos");state=history.pop();$("msg").textContent="Move taken back.";draw();sound("back");};
$("reset").onclick=()=>{if(history.length)stats[level].restarts++;load(level);};
$("next").onclick=()=>level<LEVELS.length-1?load(level+1):showMap();
$("tomap").onclick=()=>showMap();
