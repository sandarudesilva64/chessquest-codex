// The home screen: adventure map, puzzles, free play and board colours
const CHAPTERS=[
  {first:"escape",art:"forest",title:"Out of the Forest",story:"Ollie: We’ve lost the path. Help our knight reach the flag, and I’ll show you the way to the fortress."},
  {first:"rook",art:"fortress",title:"The Broken Fortress",story:"Ollie: There’s a way through the old walls. Gather the other pieces and learn what each can do. We’ll need them together."},
  {first:"check",art:"keep",title:"The Dark King’s Keep",story:"Ollie: We’ve reached the keep. Learn to protect your king and trap theirs, then challenge the Dark King."}
];
const THEMES=[
  {id:"forest",name:"Forest",stars:0},
  {id:"desert",name:"Desert",stars:8},
  {id:"night",name:"Night",stars:18},
  {id:"coast",name:"Coast",puzzles:5},
  {id:"crown",name:"Crown",boss:true}
];
const menuViews=["home","adventure","puzzles","play","online","kingdom","settings"];
let resumeCardDismissed=false;

function renderResume(){
  if(!savedMatch) resumeCardDismissed=false;
  $("resume").hidden=!savedMatch||resumeCardDismissed;
  $("resume-play-row").hidden=!savedMatch||!resumeCardDismissed;
  if(savedMatch) $("resume-text").textContent="Unfinished game: "+savedMatch.title;
}

$("dismiss-resume").onclick=()=>{
  resumeCardDismissed=true;
  renderResume();
  if(!$("play").hidden) $("resume-play-button").focus();
  else document.querySelector(".menu-view:not([hidden]) h1")?.focus();
};
$("resume-play-button").onclick=()=>{
  resumeCardDismissed=false;
  resumeMatch();
};
function setMenu(view){
  for(const id of menuViews) $(id).hidden=id!==view;
  document.querySelectorAll(".site-header [data-view]").forEach(button=>{
    if(button.dataset.view===(view==="online"?"play":view)) button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  });
}
function showHome(view="home",focus=true){
  if(!menuViews.includes(view)) view="home";
  leaveGame();ctrl=null;current=null;closeDemo();
  renderResume();
  $("game").hidden=true;setMenu(view);
  if(view==="online"||view==="home") refreshOnlineLobby();
  const starCount=totalStars();
  const stars=starCount+" of "+LEVELS.length*3+" stars";
  $("star-progress").max=LEVELS.length*3;
  $("star-progress").value=starCount;
  $("summary").textContent="★ "+stars+" · "+extra.puzzles+(extra.puzzles===1?" puzzle solved":" puzzles solved");
  $("adventure-progress").textContent="★ "+stars;
  const next=LEVELS.findIndex((level,k)=>!done[level.id]&&unlocked(LEVELS,done,k));
  $("continue").textContent=next===0?"Start adventure":next<0?"Replay adventure":"Continue adventure";
  if(view==="adventure") renderAdventure(next);
  $("daily-status").textContent=extra.daily.includes(dailyDate())?"Completed today":"New board each day";
  renderKingdom();
  panel();
  if(focus) $(view).querySelector("h1").focus();
}

function renderAdventure(next){
  const current=next<0?LEVELS.length-1:next;
  const starts=CHAPTERS.map(chapter=>LEVELS.findIndex(level=>level.id===chapter.first));
  $("path").replaceChildren(...CHAPTERS.map((chapter,index)=>{
    const first=starts[index], end=starts[index+1]??LEVELS.length;
    const levels=LEVELS.slice(first,end);
    const complete=levels.filter(level=>done[level.id]).length;
    const section=document.createElement("details");
    section.className="adventure-chapter";
    section.dataset.art=chapter.art;
    section.open=current>=first&&current<end;
    const title=document.createElement("summary");
    title.innerHTML='<span><strong></strong><small></small></span><span class="chapter-arrow" aria-hidden="true">⌄</span>';
    title.querySelector("strong").textContent=chapter.title;
    title.querySelector("small").textContent=complete+" / "+levels.length+" lessons complete";
    const list=document.createElement("ol");
    list.className="chapter-path";
    list.start=first+1;
    for(const [offset,level] of levels.entries()){
      const k=first+offset, available=unlocked(LEVELS,done,k), stars=done[level.id];
      const item=document.createElement("li"), button=document.createElement("button");
      button.type="button";
      button.disabled=!available;
      button.classList.toggle("done",Boolean(stars));
      if(k===next) button.setAttribute("aria-current","step");
      button.innerHTML='<b aria-hidden="true"></b><span class="level-name"></span><small></small>';
      button.querySelector("b").textContent=k+1;
      button.querySelector(".level-name").textContent=level.title;
      const status=button.querySelector("small");
      status.textContent=stars?"★".repeat(stars)+"☆".repeat(3-stars):available?"Play":"Locked";
      if(stars) status.setAttribute("aria-label",stars+" out of 3 stars");
      button.onclick=()=>openGame({kind:"level",k});
      item.append(button);
      list.append(item);
    }
    section.append(title,list);
    return section;
  }));
}

$("jump-special").onclick=()=>{
  $("special-title").focus({preventScroll:true});
  $("special-moves").scrollIntoView({block:"start"});
};
$("guided-mode-icon").innerHTML=OWL;
document.querySelectorAll(".mode-icon[data-piece]").forEach(icon=>{
  icon.innerHTML=piece(icon.dataset.piece,true);
});

function renderKingdom(){
  const stars=totalStars();
  $("kingdom-levels").textContent=LEVELS.filter(level=>done[level.id]).length+" / "+LEVELS.length;
  $("kingdom-stars").textContent=stars+" / "+LEVELS.length*3;
  $("kingdom-puzzles").textContent=extra.puzzles;
  const streak=dailyStreak(dailyDate(),extra.daily);
  $("puzzle-stats").textContent=streak+"-day streak · "+extra.puzzles+(extra.puzzles===1?" puzzle solved":" puzzles solved");
  $("kingdom-streak").textContent=streak+(streak===1?" day":" days");
  $("board").dataset.theme=extra.theme;
  $("themes").replaceChildren(...THEMES.map(theme=>{
    const b=document.createElement("button");
    const usesPuzzles=theme.puzzles!==undefined;
    const needed=usesPuzzles?theme.puzzles:theme.stars;
    const earned=usesPuzzles?extra.puzzles:stars;
    const chosen=extra.theme===theme.id;
    b.disabled=theme.boss?!done.boss:earned<needed;
    b.setAttribute("aria-pressed",String(chosen));
    const swatch=document.createElement("span");
    swatch.className="theme-swatch";swatch.dataset.theme=theme.id;
    swatch.setAttribute("aria-hidden","true");
    const preview=["r","n","b","q","k","b","n","r","p","p","p","p","p","p","p","p"];
    for(let square=0;square<64;square++){
      const tile=document.createElement("span");
      const type=preview[square<32?square:(7-Math.floor(square/8))*8+square%8];
      if(type) tile.innerHTML=piece(type.toUpperCase(),square>=32);
      swatch.append(tile);
    }
    const title=document.createElement("strong");title.textContent=theme.name;
    const status=document.createElement("span");
    status.textContent=chosen?"Equipped":b.disabled
      ? theme.boss?"Defeat the Dark King to unlock":(needed-earned)+" more "+(usesPuzzles?(needed-earned===1?"puzzle":"puzzles"):(needed-earned===1?"star":"stars"))+" to unlock"
      : "Equip theme";
    if(b.disabled){
      title.textContent="🔒 "+theme.name;
      const meter=document.createElement("progress");
      meter.max=theme.boss?LEVELS.length:needed;
      meter.value=theme.boss?LEVELS.filter(level=>done[level.id]).length:earned;
      meter.setAttribute("aria-label",theme.name+" unlock progress");
      b.append(swatch,title,status,meter);
    }else b.append(swatch,title,status);
    b.onclick=()=>{
      extra.theme=theme.id;store();renderKingdom();
      $("themes").children[THEMES.indexOf(theme)].focus();
    };
    return b;
  }));
}

// Each page has an address (#adventure, #play ...), so refresh and the browser's Back button work.
// "settings" uses #options because some hosts reserve #settings. An open game adds "-game".
let address=location.hash.slice(1);
const addressOf=view=>view==="settings"?"options":view;
const viewOf=name=>{const view=name.replace(/-game$/,"");return view==="options"?"settings":view;};
function setAddress(name){
  address=name;
  if(location.hash.slice(1)!==name) location.hash=name;
}
// going Forward to (or refreshing on) a match reopens it
const canResume=name=>!!savedMatch&&savedMatch.address===name;
function go(view){showHome(view);setAddress(addressOf(view));}
document.querySelectorAll("[data-view]").forEach(button=>{
  button.addEventListener("click",()=>{
    go(button.dataset.view);
    if(button.dataset.focus) $(button.dataset.focus).focus();
  });
});
