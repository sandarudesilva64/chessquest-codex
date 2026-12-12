// The home screen: adventure map, puzzles, free play and board colours
const THEMES=[["forest","Forest",0],["desert","Desert",8],["night","Night",18]];
function showHome(){
  ctrl&&ctrl.close&&ctrl.close();ctrl=null;current=null;
  $("game").hidden=true;$("home").hidden=false;
  $("summary").textContent="★ "+totalStars()+" of "+LEVELS.length*3+" stars   ·   "+extra.puzzles+" puzzles solved";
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
    b.onclick=()=>{extra.theme=id;store();showHome();};
    return b;
  }));
  $("board").dataset.theme=extra.theme;
  panel();
}
