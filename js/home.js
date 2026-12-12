// The home screen: adventure map, puzzles, free play and board colours
const THEMES=[["forest","Forest",0],["desert","Desert",8],["night","Night",18]];
const menuViews=["home","adventure","puzzles","play","settings"];
function setMenu(view){
  for(const id of menuViews) $(id).hidden=id!==view;
  document.querySelectorAll(".site-header [data-view]").forEach(button=>{
    if(button.dataset.view===view) button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  });
}
function showHome(view="home",focus=true){
  if(!menuViews.includes(view)) view="home";
  ctrl?.close?.();ctrl=null;current=null;
  $("game").hidden=true;setMenu(view);
  $("summary").textContent="★ "+totalStars()+" of "+LEVELS.length*3+" stars   ·   "+extra.puzzles+" puzzles solved";
  const next=LEVELS.findIndex((level,k)=>!done[level.id]&&unlocked(LEVELS,done,k));
  $("continue").textContent=next<0?"Replay adventure":next===0?"Start adventure":"Continue adventure";
  $("continue").onclick=()=>next<0?showHome("adventure"):openGame({kind:"level",k:next});
  $("path").replaceChildren(...LEVELS.map((l,k)=>{
    const li=document.createElement("li"), b=document.createElement("button"), open=unlocked(LEVELS,done,k), got=done[l.id];
    b.innerHTML="<b>"+(k+1)+"</b><span>"+l.title+"<small>"+(got?"★".repeat(got)+"☆".repeat(3-got):open?"Play":"Finish level "+k+" to unlock")+"</small></span>";
    b.className=got?"done":"";b.disabled=!open;
    b.onclick=()=>openGame({kind:"level",k});
    li.appendChild(b);return li;
  }));
  $("themes").replaceChildren(...THEMES.map(([id,name,need])=>{
    const b=document.createElement("button"), open=totalStars()>=need;
    b.textContent=open?name:name+" (★ "+need+")";b.disabled=!open;
    b.setAttribute("aria-pressed",extra.theme===id);
    b.onclick=()=>{extra.theme=id;store();showHome("settings",false);$("themes").children[THEMES.findIndex(theme=>theme[0]===id)].focus();};
    return b;
  }));
  $("board").dataset.theme=extra.theme;
  panel();
  if(focus) $(view).querySelector("h1").focus();
}

document.querySelectorAll("[data-view]").forEach(button=>{
  button.addEventListener("click",()=>showHome(button.dataset.view));
});
