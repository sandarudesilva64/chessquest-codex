// The level map. Level 1 is at the bottom and you climb upwards.
function showMap(){
  $("game").hidden=true;$("map").hidden=false;
  const count=LEVELS.filter(l=>l.id in done).length;
  $("summary").textContent=count===LEVELS.length?"You finished every level. Replay any of them to beat your best.":count+" of "+LEVELS.length+" levels finished.";
  $("path").replaceChildren(...LEVELS.map((l,k)=>{
    const li=document.createElement("li"), b=document.createElement("button"), open=unlocked(LEVELS,done,k);
    const note=l.id in done?"Finished, best "+done[l.id]+" moves":open?"Play":"Finish level "+k+" to unlock";
    b.innerHTML="<b>"+(k+1)+"</b><span>"+l.title+"<small>"+note+"</small></span>";
    b.className=l.id in done?"done":"";
    b.disabled=!open;
    b.onclick=()=>load(k);
    li.appendChild(b);
    return li;
  }));
  panel();
}
