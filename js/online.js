// Private rooms use a player token kept in this browser tab.
let onlineRoom=null,onlineTimer=null,onlinePending=false;
let onlineSession;
try{onlineSession=JSON.parse(sessionStorage.getItem("chessquest-online"));}catch{}
let playerToken;
function tokenForRoom(){
  return playerToken ||= onlineSession?.token || crypto.randomUUID().replaceAll("-","");
}
async function roomRequest(action,code,fields={}){
  if(location.protocol==="file:") throw Error("Open the Netlify site to play online.");
  const response=await fetch("/.netlify/functions/rooms",{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action,code,token:tokenForRoom(),...fields}),
    signal:AbortSignal.timeout(12000)
  });
  if(!response.headers.get("content-type")?.includes("application/json"))
    throw Error("Online rooms are unavailable on this site.");
  const state=await response.json();
  if(!response.ok) throw Error(state.error);
  return state;
}
function showRoomStatus(message){$("online-status").textContent=message;}
function setRoomSession(state){
  onlineSession={code:state.code,token:tokenForRoom()};
  try{sessionStorage.setItem("chessquest-online",JSON.stringify(onlineSession));}catch{}
}
function refreshOnlineLobby(){
  $("resume-room").hidden=!onlineSession?.code;
}
function inviteFromHash(name){
  return /^room-([a-f0-9]{12})$/.exec(name)?.[1];
}
function showInvite(name){
  const code=inviteFromHash(name);
  if(!code) return false;
  showHome("online");
  $("room-code").value=code;
  showRoomStatus("You’ve been invited. Select Join room to play.");
  return true;
}
function onlineMatchMessage(state){
  const color=side=>side==="w"?"White":"Black";
  if(state.ending?.type==="draw") return "Draw.";
  if(state.ending) return color(state.ending.winner)+" wins by "+state.ending.type+".";
  if(!state.ready) return "Waiting for a friend to join.";
  return (state.side===state.turn?"Your turn":"Waiting for your opponent")+
    " · "+color(state.turn)+" to move.";
}
function syncRoom(state){
  if(current?.kind!=="online"||onlineRoom?.code!==state.code||state.revision<onlineRoom.revision) return;
  if(state.revision===onlineRoom.revision) return;
  onlineRoom=state;
  ctrl.syncOnline(state);
  $("msg").textContent=onlineMatchMessage(state);
  draw();
}
function scheduleRoomPoll(){
  clearTimeout(onlineTimer);
  if(current?.kind!=="online"||!onlineRoom||onlineRoom.ending) return;
  const code=onlineRoom.code;
  onlineTimer=setTimeout(async()=>{
    if(current?.kind!=="online"||onlineRoom?.code!==code) return;
    try{
      if(!onlinePending) await pollRoom(code);
    }catch(error){
      if(current?.kind==="online"&&onlineRoom?.code===code) $("room-feedback").textContent=error.message;
    }finally{
      if(current?.kind==="online"&&onlineRoom?.code===code) scheduleRoomPoll();
    }
  },onlineRoom.ready?2200:3500);
}
async function pollRoom(code){
  const state=await roomRequest("state",code);
  if(current?.kind!=="online"||onlineRoom?.code!==code) return;
  syncRoom(state);
  $("room-feedback").textContent="";
}
function closeOnlineRoom(){
  clearTimeout(onlineTimer);onlineTimer=null;onlineRoom=null;
}
async function enterRoom(action,code){
  if(onlinePending) return;
  onlinePending=true;
  showRoomStatus(action==="create"?"Creating room…":"Opening room…");
  try{
    const state=await roomRequest(action,code);
    setRoomSession(state);
    showRoomStatus("");
    if($("online").hidden) return;
    openGame({kind:"online",room:state});
    onlineRoom=state;
    scheduleRoomPoll();
  }catch(error){showRoomStatus(error.message);}
  finally{onlinePending=false;}
}
async function onlineAction(action,move){
  if(onlinePending||!onlineRoom) return;
  const {code,revision}=onlineRoom;
  onlinePending=true;
  try{
    const state=await roomRequest(action,code,{revision,move});
    syncRoom(state);
    if(current?.kind==="online"&&onlineRoom?.code===code) $("room-feedback").textContent="";
  }catch(error){
    if(current?.kind==="online"&&onlineRoom?.code===code){
      $("room-feedback").textContent=error.message;
      $("msg").textContent=onlineMatchMessage(onlineRoom);
    }
  }finally{onlinePending=false;}
}
function setupOnline(){
  $("create-room").onclick=()=>enterRoom("create");
  $("join-room").onsubmit=event=>{
    event.preventDefault();
    enterRoom("join",$("room-code").value.trim().toLowerCase());
  };
  $("resume-room").onclick=()=>enterRoom("state",onlineSession.code);
  $("room-invite").onclick=async()=>{
    const link=new URL(location.pathname,location.origin);
    const code=onlineRoom.code;
    link.hash="room-"+code;
    try{
      await navigator.clipboard.writeText(link.href);
      $("room-feedback").textContent="Invite link copied.";
    }catch{$("room-feedback").textContent="Share room code "+code+".";}
  };
  $("room-resign").onclick=()=>{if(confirm("Resign this match?")) onlineAction("resign");};
}
