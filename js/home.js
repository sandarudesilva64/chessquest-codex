// The home screen: adventure map, puzzles, free play and board colours
const CHAPTERS=[
  {first:"escape",title:"Out of the Forest",story:"Ollie: We’ve lost the path. Help our knight reach the flag, and I’ll show you the way to the fortress."},
  {first:"rook",title:"The Broken Fortress",story:"Ollie: There’s a way through the old walls. Gather the other pieces and learn what each can do. We’ll need them together."},
  {first:"check",title:"The Dark King’s Keep",story:"Ollie: We’ve reached the keep. Learn to protect your king and trap theirs, then challenge the Dark King."}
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
    if(button.dataset.view===view) button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  });
}
function showHome(view="home",focus=true){
  if(!menuViews.includes(view)) view="home";
  leaveGame();ctrl=null;current=null;closeDemo();
  renderResume();
  $("game").hidden=true;setMenu(view);
  if(view==="online") refreshOnlineLobby();
  $("summary").textContent="★ "+totalStars()+" of "+LEVELS.length*3+" stars   ·   "+extra.puzzles+" puzzles solved";
  const next=LEVELS.findIndex((level,k)=>!done[level.id]&&unlocked(LEVELS,done,k));
  $("continue").textContent=next<0?"Replay adventure":next===0?"Start adventure":"Continue adventure";
  $("continue").onclick=()=>next<0?go("adventure"):openGame({kind:"level",k:next});
  const path=$("path");
  path.replaceChildren();
  let list;
  LEVELS.forEach((l,k)=>{
    const chapter=CHAPTERS.find(chapter=>chapter.first===l.id);
    if(chapter){
      const section=document.createElement("section");
      const title=document.createElement("h2");
      title.textContent=chapter.title;
      list=document.createElement("ol");list.className="chapter-path";list.start=k+1;
      section.append(title,list);path.append(section);
    }
    const li=document.createElement("li"), b=document.createElement("button"), open=unlocked(LEVELS,done,k), got=done[l.id];
    b.innerHTML="<b>"+(k+1)+"</b><span>"+l.title+"<small>"+(got?"★".repeat(got)+"☆".repeat(3-got):open?"Play":"Finish level "+k+" to unlock")+"</small></span>";
    b.className=got?"done":"";b.disabled=!open;
    b.onclick=()=>openGame({kind:"level",k});
    li.appendChild(b);list.append(li);
  });
  $("daily-status").textContent=extra.daily.includes(dailyDate())?"Completed today":"New board each day";
  renderKingdom();
  panel();
  if(focus) $(view).querySelector("h1").focus();
}

function renderKingdom(){
  const stars=totalStars();
  $("kingdom-levels").textContent=LEVELS.filter(level=>done[level.id]).length+" / "+LEVELS.length;
  $("kingdom-stars").textContent=stars+" / "+LEVELS.length*3;
  $("kingdom-puzzles").textContent=extra.puzzles;
  const streak=dailyStreak(dailyDate(),extra.daily);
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
    const title=document.createElement("strong");title.textContent=theme.name;
    const status=document.createElement("span");
    status.textContent=chosen?"Equipped":b.disabled
      ? theme.boss?"Defeat the Dark King to unlock":(needed-earned)+" more "+(usesPuzzles?(needed-earned===1?"puzzle":"puzzles"):(needed-earned===1?"star":"stars"))+" to unlock"
      : "Equip theme";
    b.append(swatch,title,status);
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
  button.addEventListener("click",()=>go(button.dataset.view));
});
