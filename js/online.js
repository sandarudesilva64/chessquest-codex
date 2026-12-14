// Private rooms use a player token kept in this browser tab.
let onlineRoom=null,onlineTimer=null,onlinePending=false,opponentAway=false;
let onlineSession,onlineClockAnchor=null,onlineClockTimer=null;
try{onlineSession=JSON.parse(sessionStorage.getItem("chessquest-online"));}catch{}
let playerToken;
function tokenForRoom(){
  return playerToken ||= onlineSession?.token || crypto.randomUUID().replaceAll("-","");
}
async function roomRequest(action,code,fields={}){
  if(location.protocol==="file:") throw Error("Open the website to play online.");
  const response=await fetch("/api/rooms",{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action,code,token:tokenForRoom(),...fields}),
    signal:AbortSignal.timeout(12000)
  });
  if(!response.headers.get("content-type")?.includes("application/json"))
    throw Error("Online rooms are unavailable on this site.");
  const state=await response.json();
  if(!response.ok) throw Object.assign(Error(state.error),{status:response.status});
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
function reconnectRoute(name){
  if(name!=="online-game"||!onlineSession?.code) return false;
  enterRoom("state",onlineSession.code);
  return true;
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
  if(state.ending?.type==="draw") return state.ending.reason?"Draw by "+state.ending.reason+".":"Draw.";
  if(state.ending) return color(state.ending.winner)+(state.ending.type==="time"?" wins on time.":" wins by "+state.ending.type+".");
  if(!state.ready) return "Waiting for a friend to join.";
  return (state.side===state.turn?"Your turn":"Waiting for your opponent")+
    " · "+color(state.turn)+" to move."+(state.check?" "+color(state.turn)+" is in check.":"");
}
function onlineClockView(){
  if(!onlineClockAnchor) return null;
  const clock={...onlineClockAnchor.clock};
  if(clock.active) clock[clock.active]=Math.max(0,clock[clock.active]-(performance.now()-onlineClockAnchor.received));
  return clock;
}
function updateOnlineClock(clock){
  onlineClockAnchor=clock?{clock,received:performance.now()}:null;
  renderClocks(onlineClockView());
  clearInterval(onlineClockTimer);
  onlineClockTimer=clock?.active?setInterval(()=>renderClocks(onlineClockView()),100):null;
}
function syncRoom(state){
  if(current?.kind!=="online"||onlineRoom?.code!==state.code||state.revision<onlineRoom.revision) return;
  roomChat.receive(state);
  updateOnlineClock(state.clock);
  const away=state.ready&&!state.ending&&(state.opponentAway??opponentAway);
  const changed=away!==opponentAway;
  opponentAway=away;
  $("room-connection").textContent=away?"Opponent disconnected. Waiting for reconnection…":"";
  if(state.revision===onlineRoom.revision){
    if(changed) draw();
    return;
  }
  if(state.ending&&!onlineRoom.ending){
    sound(!state.ending.winner?"back":state.ending.winner===state.side?"win":"lose",.15);
  }
  const swapped=state.side!==onlineRoom.side;
  onlineRoom=state;
  if(swapped) $("board").dataset.flipped=String(state.side==="b");
  ctrl.syncOnline(state);
  $("msg").textContent=onlineMatchMessage(state);
  draw();
}
function scheduleRoomPoll(){
  clearTimeout(onlineTimer);
  if(current?.kind!=="online"||!onlineRoom) return;
  const code=onlineRoom.code;
  onlineTimer=setTimeout(async()=>{
    if(current?.kind!=="online"||onlineRoom?.code!==code) return;
    try{
      if(!onlinePending) await pollRoom(code);
    }catch(error){
      if(current?.kind==="online"&&onlineRoom?.code===code){
        if(error.status===404||error.status===403){
          go("online");showRoomStatus(error.message);
        }else $("room-connection").textContent="Connection interrupted. Reconnecting…";
      }
    }finally{
      if(current?.kind==="online"&&onlineRoom?.code===code) scheduleRoomPoll();
    }
  },onlineRoom.ready&&!onlineRoom.ending?2200:3500);
}
async function pollRoom(code){
  const state=await roomRequest("state",code,{chatAfter:roomChat.latest});
  if(current?.kind!=="online"||onlineRoom?.code!==code) return;
  syncRoom(state);
  return state;
}
function closeOnlineRoom(){
  roomChat.attach(null);
  clearTimeout(onlineTimer);onlineTimer=null;onlineRoom=null;opponentAway=false;
  if($("room-resign-dialog").open) $("room-resign-dialog").close("cancel");
  clearInterval(onlineClockTimer);onlineClockTimer=null;onlineClockAnchor=null;
}
async function enterRoom(action,code){
  if(onlinePending) return;
  onlinePending=true;
  showRoomStatus(action==="create"?"Creating room…":"Opening room…");
  try{
    const fields=action==="create"?{control:$("online-time-control").value}:{};
    const state=await roomRequest(action,code,fields);
    setRoomSession(state);
    showRoomStatus("");
    if($("online").hidden) return;
    openGame({kind:"online",room:state});
    onlineRoom=state;
    updateOnlineClock(state.clock);
    scheduleRoomPoll();
  }catch(error){
    if(action==="state"&&(error.status===404||error.status===403)){
      onlineSession=null;
      try{sessionStorage.removeItem("chessquest-online");}catch{}
      refreshOnlineLobby();
    }
    showRoomStatus(error.message);
  }
  finally{onlinePending=false;}
}
async function onlineAction(action,move){
  if(onlinePending||!onlineRoom) return;
  const {code,revision,round}=onlineRoom;
  onlinePending=true;
  try{
    let state;
    try{state=await roomRequest(action,code,{revision,round,move});}
    catch(error){
      if(error.status!==409||!["rematch","offer_draw"].includes(action)) throw error;
      const latest=await pollRoom(code);
      if(!latest) return;
      state=latest;
      if(latest.round===round){
        if(action==="rematch") state=await roomRequest(action,code,{round});
        else if(latest.ready&&!latest.ending&&!latest.drawOffer)
          state=await roomRequest(action,code,{round,revision:latest.revision});
      }
    }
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
  $("room-offer-draw").onclick=()=>onlineAction("offer_draw");
  $("room-accept-draw").onclick=()=>onlineAction("accept_draw");
  $("room-decline-draw").onclick=()=>onlineAction("decline_draw");
  $("room-rematch").onclick=()=>{
    if(current?.kind==="online") onlineAction("rematch");
    else if(current?.kind==="play"&&ctrl.view().over) $("next").click();
  };
  addEventListener("online",()=>{if(onlineRoom){$("room-connection").textContent="Reconnecting…";scheduleRoomPoll();}});
  addEventListener("offline",()=>{if(onlineRoom) $("room-connection").textContent="You’re offline. The room will reconnect when you’re back online.";});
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
  $("room-show-result").onclick=()=>showRoomResult(true);
  $("room-dismiss-result").onclick=()=>showRoomResult(false);
  $("room-result-overlay").addEventListener("keydown",event=>{
    if(event.key==="Escape") showRoomResult(false);
  });
  $("room-review").onclick=()=>{
    showRoomResult(false);
    $("review-game").click();
  };
  const resignDialog=$("room-resign-dialog");
  $("room-resign").onclick=()=>{
    resignDialog.returnValue="cancel";
    resignDialog.showModal();
  };
  resignDialog.addEventListener("close",()=>{
    if(resignDialog.returnValue==="resign"&&onlineRoom&&!onlineRoom.ending) onlineAction("resign");
  });
}
