// Chat follows the room, including rematches, independently of chess revisions.
const roomChat=(()=>{
  const mobile=matchMedia("(max-width:739px)");
  const sheet=$("chat-sheet"),dock=$("chat-dock"),panel=$("room-chat");
  const log=$("chat-log"),input=$("chat-input"),feedback=$("chat-status");
  let session=null,open=false,muted=false,unread=0,latest=0;
  const toast=$("chat-toast"),viewport=window.visualViewport;
  const formatTime=new Intl.DateTimeFormat(undefined,{hour:"numeric",minute:"2-digit"});
  let timer,lockedY=null,gesture=null;
  function hideToast(){clearTimeout(timer);toast.hidden=true;toast.textContent="";}
  function preview(body){
    hideToast();
    toast.textContent="Friend · "+body;
    toast.hidden=false;
    timer=setTimeout(hideToast,3600);
  }
  toast.onclick=()=>select(true);
  // iOS pans the visual viewport independently of the layout viewport.
  function fitSheet(){
    if(!sheet.open) return;
    const height=viewport?.height||innerHeight;
    const bottom=Math.max(0,innerHeight-height-(viewport?.offsetTop||0));
    sheet.style.bottom=bottom+"px";
    sheet.style.setProperty("--chat-height",Math.max(160,height-12)+"px");
    sheet.toggleAttribute("data-keyboard",innerHeight-height>100);
    log.scrollTop=log.scrollHeight;
  }
  viewport?.addEventListener("resize",fitSheet);
  viewport?.addEventListener("scroll",fitSheet);
  function lockPage(on){
    if(on&&lockedY===null){
      lockedY=scrollY;
      document.body.style.top=-lockedY+"px";
      document.documentElement.classList.add("chat-locked");
    }else if(!on&&lockedY!==null){
      document.documentElement.classList.remove("chat-locked");
      document.body.style.removeProperty("top");
      window.scrollTo({top:lockedY,behavior:"instant"});
      lockedY=null;
    }
  }
  sheet.addEventListener("click",event=>{
    if(event.target===sheet&&event.clientY<sheet.getBoundingClientRect().top) select(false);
  });
  sheet.addEventListener("touchstart",event=>{
    gesture=event.touches.length===1&&event.target.closest(".chat-header")?event.touches[0]:null;
  },{passive:true});
  sheet.addEventListener("touchend",event=>{
    const end=event.changedTouches[0];
    if(gesture&&end.clientY-gesture.clientY>50&&Math.abs(end.clientX-gesture.clientX)<55) select(false);
    gesture=null;
  });
  function badges(){
    for(const badge of document.querySelectorAll(".chat-badge")){
      badge.textContent=unread>9?"9+":String(unread);
      badge.hidden=!unread;
    }
  }
  function read(){
    unread=0;badges();log.scrollTop=log.scrollHeight;
  }
  function select(chat){
    hideToast();
    open=Boolean(session&&chat);
    $("moves-tab").setAttribute("aria-pressed",String(!open));
    $("chat-tab").setAttribute("aria-pressed",String(open));
    dock.hidden=!open||mobile.matches;
    if(session){
      $("move-history").hidden=open&&!mobile.matches;
      $("move-history").open=!open&&!mobile.matches;
    }
    if(open&&mobile.matches){
      $("more").open=false;
      sheet.append(panel);
      lockPage(true);
      if(!sheet.open) sheet.showModal();
      fitSheet();
    }else{
      if(sheet.open) sheet.close();
      lockPage(false);
      if(panel.parentNode!==dock) dock.append(panel);
    }
    if(open) read();
  }
  sheet.oncancel=event=>{event.preventDefault();select(false);};
  $("chat-close").onclick=$("moves-tab").onclick=()=>select(false);
  $("chat-mobile").onclick=$("chat-tab").onclick=()=>select(true);
  mobile.addEventListener("change",()=>{if(session) select(open);});
  document.addEventListener("visibilitychange",()=>{if(open&&!document.hidden) read();});

  function mute(value){
    hideToast();muted=value;
    $("chat-mute").textContent=muted?"Unmute opponent":"Mute opponent";
    $("chat-mute").setAttribute("aria-pressed",String(muted));
    panel.classList.toggle("muted",muted);
    $("chat-empty").textContent=muted?"Opponent muted. Their messages and notifications are hidden.":"Only you and your friend can chat here. Messages expire with this room.";
    $("chat-empty").hidden=!muted&&log.childElementCount>0;
    read();
  }
  $("chat-mute").onclick=()=>{
    mute(!muted);
    try{sessionStorage.setItem("cq-muted-"+session.code,String(muted));}catch{}
  };
  function attach(room){
    const code=room?.ready?room.code:null;
    if(code===session?.code||(!session&&!code)) return;
    select(false);
    session=code?{code,busy:false}:null;
    $("chat-mobile").hidden=$("chat-tabs").hidden=!session;
    latest=0;input.value="";log.replaceChildren();feedback.textContent="";
    let saved=false;
    try{saved=code&&sessionStorage.getItem("cq-muted-"+code)==="true";}catch{}
    mute(Boolean(saved));
    setBusy(false);
    if(session){select(false);receive(room);}
  }
  function receive({code,messages}){
    if(!messages||session?.code!==code) return;
    let incoming=0,added=false,lastBody="";
    for(const m of messages){
      if(m.id<=latest) continue;
      latest=m.id;
      if(!m.mine&&muted) continue;
      const li=document.createElement("li"),name=document.createElement("b");
      li.className=m.mine?"mine":"theirs";
      name.textContent=m.mine?"You":"Friend";
      const body=document.createElement("span");
      body.dir="auto";body.textContent=m.body;
      li.append(name,body);
      if(Number.isFinite(m.at)){
        const time=document.createElement("time");
        time.dateTime=new Date(m.at).toISOString();
        time.textContent=formatTime.format(m.at);
        li.append(time);
      }
      log.append(li);added=true;
      if(!m.mine){incoming++;lastBody=m.body;}
      while(log.childElementCount>50) log.firstElementChild.remove();
    }
    if(!added) return;
    $("chat-empty").hidden=!muted;
    if(open&&!document.hidden) read();
    else if(incoming){unread+=incoming;badges();sound("chat");if(!open&&!document.hidden) preview(lastBody);}
  }
  function setBusy(value){
    $("chat-send").disabled=value;
    for(const button of $("chat-quick").children) button.disabled=value;
  }
  async function send(body,typed=false){
    const target=session;
    if(!target||target.busy||!body.trim()) return;
    target.busy=true;setBusy(true);feedback.textContent="";
    try{
      const response=await roomRequest("chat",target.code,{message:body.trim()});
      if(session!==target) return;
      if(typed&&input.value===body) input.value="";
      receive(response);
    }catch(error){
      if(session===target) feedback.textContent=error.status?error.message:"Couldn’t confirm delivery. Check chat before retrying.";
    }finally{
      target.busy=false;
      if(session===target) setBusy(false);
    }
  }
  // Keep the input focused during touch sends so iOS keeps its keyboard up.
  $("chat-send").onpointerdown=event=>{
    if(document.activeElement===input) event.preventDefault();
  };
  $("chat-form").onsubmit=event=>{event.preventDefault();input.focus({preventScroll:true});send(input.value,true);};
  for(const phrase of ["Good luck!","Nice move!","Good game!","Rematch?","👏","😂","🤝","😮"]){
    const button=document.createElement("button");
    button.type="button";button.textContent=phrase;button.onclick=()=>send(phrase);
    $("chat-quick").append(button);
  }
  return {attach,receive,select,get latest(){return latest;},get desktopOpen(){return open&&!mobile.matches;}};
})();
