// Test panel (tap a title five times), then start the app
function panel(){
  if($("admin").hidden)return;
  $("left").textContent=ctrl?ctrl.status():"Pick a level.";
  $("step").disabled=$("solve").disabled=!ctrl||!!ctrl.view().over;
  $("stats").innerHTML=stats.map((x,k)=>"<tr><td>"+[k+1,x.moves,x.hints,x.undos,x.restarts,x.losses,x.won?Math.round(x.ms/1000)+"s":"-",x.won?"Yes":"No"].join("</td><td>")+"</td></tr>").join("");
}
function auto(){closeDemo();helped=true;const r=ctrl&&ctrl.auto();if(r)after({...r,msg:r.msg+" (test panel)"});return !!r;}
// Enable test controls on local builds and the ChessQuest deployment hosts.
const TEST_PANEL_ALLOWED=location.protocol==="file:"||
  ["localhost","127.0.0.1","adventure-chapters-chessquest.sandarudesilva64.workers.dev",
   "chessquest.sandarudesilva64.workers.dev"].includes(location.hostname);
function show(on){$("admin").hidden=!(on&&TEST_PANEL_ALLOWED);panel();}
LEVELS.forEach((l,k)=>{const b=document.createElement("button");b.textContent=k+1;b.title=l.title;b.onclick=()=>openGame({kind:"level",k});$("jump").appendChild(b);});
$("step").onclick=auto;
$("solve").onclick=()=>{const target=ctrl;let n=0;const go=()=>{if(ctrl!==target||ctrl.view().over||n++>200)return;auto();setTimeout(go,450);};go();};
$("close").onclick=()=>show(false);
$("unlock").onclick=()=>{LEVELS.forEach(l=>saveStars(l.id,3));go("home");};
$("newtester").onclick=()=>{stats=blank();
  if(ctrl){ctrl.close?.();ctrl=null;} // drop the open game first, or leaving it would save it again
  keepMatch(null);clearProgress();go("home");};
let taps=0,timer;
$("title").onclick=$("hometitle").onclick=()=>{clearTimeout(timer);timer=setTimeout(()=>taps=0,1500);if(++taps===5){taps=0;show($("admin").hidden);}};
addEventListener("hashchange",()=>{
  const name=location.hash.slice(1);
  if(name==="admin"){show(true);return;}
  if(name===address) return; // we set it ourselves
  address=name;
  if(showInvite(name)) return;
  showHome(viewOf(name));
  if(!reconnectRoute(name)&&canResume(name)) resumeMatch();
});
const mutes=[...document.querySelectorAll(".mute")];
const labelMutes=()=>mutes.forEach(b=>b.textContent="Sound: "+(soundOn?"on":"off"));
mutes.forEach(b=>b.onclick=()=>{toggleSound();applyPreferences();labelMutes();sound("capture");});
labelMutes();
$("daily-puzzle").onclick=()=>openGame({kind:"puzzle",day:dailyDate()});
$("mate-practice").onclick=()=>openGame({kind:"puzzle",mode:"mate"});
const selectedClock=id=>{
  const [seconds,increment]=$(id).value.split("+").map(Number);
  return {seconds,increment};
};
$("play-local").onclick=()=>openGame({kind:"play",local:true,clock:selectedClock("local-time-control")});
$("guided-match").onclick=()=>openGame({kind:"play",depth:1,guided:true});
document.querySelectorAll("[data-puzzle]").forEach(button=>{
  button.onclick=()=>openGame({kind:"puzzle",mode:button.dataset.puzzle});
});
document.querySelectorAll("[data-special]").forEach(button=>{
  button.onclick=()=>openGame({kind:"special",k:Number(button.dataset.special)});
});
let selectedRival=0;
RIVALS.forEach(([name,style],index)=>{
  const button=document.createElement("button");
  button.innerHTML='<img alt="" src="images/rival-'+index+'.svg">';
  button.title=name+" · "+style;
  button.setAttribute("aria-label",button.title);
  button.onclick=()=>{
    selectedRival=index;
    for(const item of $("rivals").children) item.setAttribute("aria-pressed",String(item===button));
    $("rival-label").textContent=button.title;
  };
  $("rivals").append(button);
});
$("rivals").firstElementChild.click();
$("start-bot").onclick=()=>{
  const side=$("play-side").value;
  openGame({kind:"play",rival:selectedRival,depth:RIVALS[selectedRival][2],
    player:side==="random"?(Math.random()<.5?"w":"b"):side,clock:selectedClock("computer-time-control")});
};
setupButtons();
setupOnline();
loadProgress(LEVELS);
const opened=address;
if(!showInvite(opened)){
  showHome(viewOf(opened),false);
  if(!reconnectRoute(opened)&&canResume(opened)) resumeMatch();
}
show(location.hash==="#admin");
