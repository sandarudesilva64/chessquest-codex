import assert from "node:assert/strict";
import test from "node:test";
import { handleRoom } from "../server/rooms.mjs";

function setup(){
  const entries = new Map();
  let version = 0, now = 0;
  const seen = new Map();
  const store = {
    async getWithMetadata(key){ return structuredClone(entries.get(key)); },
    async setJSON(key,data,{onlyIfNew,onlyIfMatch}){
      const previous = entries.get(key);
      if ((onlyIfNew && previous) || (onlyIfMatch && previous?.etag !== onlyIfMatch)) return {modified:false};
      entries.set(key,{data:structuredClone(data),etag:String(++version)});
      return {modified:true};
    }
  };
  return {
    advance(ms){now+=ms;},
    async send(action, token, payload = {}){
      const request = new Request("https://test.invalid/rooms",{
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action,token,...payload})
      });
      const response=await handleRoom(request,store,now,seen);
      return {status:response.status, body:await response.json()};
    }
  };
}

const white="a".repeat(32), black="b".repeat(32), guest="c".repeat(32);

test("invite rooms synchronize legal moves and protect both seats",async()=>{
  const {send}=setup();
  const created=await send("create",white);
  const {code}=created.body;
  assert.equal(created.status,201);
  assert.equal(created.body.ready,false);
  assert.equal((await send("state",guest,{code})).status,403);
  const joined=await send("join",black,{code});
  assert.equal(joined.body.side,"b");
  assert.equal(joined.body.ready,true);
  assert.equal((await send("join",guest,{code})).status,409);
  let revision=joined.body.revision;
  const move=(token,from,to)=>send("move",token,{code,revision,move:{from,to}});
  assert.equal((await move(black,"e7","e5")).status,409);
  assert.equal((await move(white,"e2","e5")).status,422);
  for(const [token,from,to] of [[white,"f2","f3"],[black,"e7","e5"],[white,"g2","g4"],[black,"d8","h4"]]){
    const response=await move(token,from,to);
    assert.equal(response.status,200);
    revision=response.body.revision;
  }
  const current=(await send("state",white,{code})).body;
  assert.deepEqual(current.ending,{type:"checkmate",winner:"b"});
  assert.equal(current.moves.length,4);
  assert.equal(current.white,undefined);
  assert.equal((await move(white,"h2","h3")).status,409);
});

test("simultaneous joins, reconnect, resignation and expiry",async()=>{
  const {send,advance}=setup();
  const {code}=(await send("create",white)).body;
  const joins=await Promise.all([send("join",black,{code}),send("join",guest,{code})]);
  assert.deepEqual(joins.map(x=>x.status).sort(),[200,409]);
  const player=joins[0].status===200?black:guest;
  const state=(await send("state",player,{code})).body;
  assert.equal(state.side,"b");
  const {body}=await send("resign",player,{code,revision:state.revision});
  assert.deepEqual(body.ending,{type:"resignation",winner:"w"});
  advance(24*60*60*1000);
  assert.equal((await send("state",white,{code})).status,404);
});

test("rematch requires both players and swaps colors without changing the code",async()=>{
  const {send}=setup();
  const {code}=(await send("create",white)).body;
  const start=(await send("join",black,{code})).body;
  assert.equal((await send("rematch",white,{code,round:1})).status,409);
  await send("resign",black,{code,revision:start.revision});
  const vote=await send("rematch",white,{code,round:1});
  assert.deepEqual(vote.body.rematch,["w"]);
  assert.equal((await send("rematch",white,{code,round:1})).body.revision,vote.body.revision);
  const replay=(await send("rematch",black,{code,round:1})).body;
  assert.equal(replay.code,code);
  assert.equal(replay.side,"w");
  assert.equal(replay.round,2);
  assert.equal(replay.ending,null);
  assert.deepEqual(replay.moves,[]);
  assert.equal((await send("state",white,{code})).body.side,"b");
  assert.equal((await send("rematch",white,{code,round:1})).status,409);
});

test("server clocks wait for White, award increment, and decide timeouts",async()=>{
  const {send,advance}=setup();
  const {code}=(await send("create",white,{control:"180+2"})).body;
  const joined=(await send("join",black,{code})).body;
  advance(200000);
  assert.deepEqual((await send("state",white,{code})).body.clock,{w:180000,b:180000,active:null});
  const first=await send("move",white,{code,revision:joined.revision,move:{from:"e2",to:"e4"}});
  assert.deepEqual(first.body.clock,{w:182000,b:180000,active:"b"});
  advance(5000);
  const second=await send("move",black,{code,revision:first.body.revision,move:{from:"e7",to:"e5"}});
  assert.deepEqual(second.body.clock,{w:182000,b:177000,active:"w"});
  advance(182000);
  const expired=(await send("state",black,{code})).body;
  assert.deepEqual(expired.ending,{type:"time",winner:"b"});
  assert.deepEqual(expired.clock,{w:0,b:177000,active:null});
  await send("rematch",white,{code,round:1});
  const rematch=(await send("rematch",black,{code,round:1})).body;
  assert.deepEqual(rematch.clock,{w:180000,b:180000,active:null});
});

test("a declined draw offer is forgotten after the next move",async()=>{
  const {send}=setup();
  const {code}=(await send("create",white)).body;
  const joined=(await send("join",black,{code})).body;
  const offered=(await send("offer_draw",white,{code,revision:joined.revision})).body;
  const declined=(await send("decline_draw",black,{code,revision:offered.revision})).body;
  assert.equal(declined.drawDeclinedFor,"w");
  const moved=(await send("move",white,{code,revision:declined.revision,move:{from:"e2",to:"e4"}})).body;
  assert.equal(moved.drawDeclinedFor,null);
});

test("a player who stops asking for news shows as away until they return",async()=>{
  const {send,advance}=setup();
  const {code}=(await send("create",white)).body;
  await send("join",black,{code});
  assert.equal((await send("state",white,{code})).body.opponentAway,false);
  advance(13000);
  assert.equal((await send("state",white,{code})).body.opponentAway,true);
  await send("state",black,{code});
  assert.equal((await send("state",white,{code})).body.opponentAway,false);
});

async function chatRoom(){
  const api=setup();
  const {code}=(await api.send("create",white)).body;
  const {body}=await api.send("join",black,{code});
  return {...api,code,revision:body.revision};
}

test("chat delivers plain text privately without changing the move revision",async()=>{
  const {send,code,revision}=await chatRoom();
  const message="<b>Hello</b> 👋";
  assert.equal((await send("chat",guest,{code,message})).status,403);
  const own=await send("chat",white,{code,message});
  assert.deepEqual(own.body.messages,[{id:1,at:0,body:message,mine:true}]);
  const other=await send("state",black,{code});
  assert.deepEqual(other.body.messages,[{id:1,at:0,body:message,mine:false}]);
  assert.equal((await send("state",black,{code,chatAfter:1})).body.messages,undefined);
  assert.equal((await send("move",white,{code,revision,move:{from:"e2",to:"e4"}})).status,200);
});

test("chat limits apply per player and recover after the cooldown",async()=>{
  const {send,advance,code}=await chatRoom();
  const post=(message,who=white)=>send("chat",who,{code,message});
  for(const invalid of ["   ","x".repeat(201)]) assert.equal((await post(invalid)).status,400);
  assert.equal((await post("hello")).status,200);
  assert.equal((await post("again")).status,429);
  assert.equal((await post("hi",black)).status,200);
  for(let i=0;i<5;i++){advance(1000);assert.equal((await post("ok")).status,200);}
  advance(1000);
  assert.equal((await post("too many")).status,429);
  advance(4000);
  assert.equal((await post("back")).status,200);
});

test("chat remains available after resignation and tracks authors across rematches",async()=>{
  const {send,code,revision}=await chatRoom();
  await send("resign",white,{code,revision});
  await send("chat",black,{code,message:"Good game!"});
  await send("rematch",white,{code,round:1});
  await send("rematch",black,{code,round:1});
  const {body}=await send("state",black,{code});
  assert.equal(body.round,2);
  assert.equal(body.side,"w");
  assert.equal(body.messages[0].mine,true);
  assert.equal((await send("state",white,{code})).body.messages[0].mine,false);
});

test("chat retains 50 messages and does not extend room expiry",async()=>{
  const {send,advance,code}=await chatRoom();
  for(let i=1;i<=51;i++){
    advance(2000);
    await send("chat",white,{code,message:String(i)});
  }
  const {body}=await send("state",black,{code});
  assert.equal(body.messages.length,50);
  assert.equal(body.messages[0].id,2);
  advance(86400000-102000);
  assert.equal((await send("state",black,{code})).status,404);
});

import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

test("both players recover a full room after closing their tabs",async()=>{
  const {send}=setup();
  const script=readFileSync(new URL("../js/online.js",import.meta.url),"utf8");
  function tab(storage){
    const nodes={};
    const $=id=>nodes[id]??={value:"0+0"};
    const page={$,crypto,AbortSignal,location:{protocol:"https:"},
      sessionStorage:browser(),localStorage:storage,
      openGame({room}){page.room=room;},
      fetch:async(url,{body})=>{
        const {action,token,...fields}=JSON.parse(body);
        const reply=await send(action,token,fields);
        return Response.json(reply.body,{status:reply.status});
      }};
    runInNewContext(script+"\nupdateOnlineClock=()=>{};scheduleRoomPoll=()=>{};",page);
    return page;
  }
  function browser(){
    const data=new Map();
    return {getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
  }
  const a=browser(),b=browser(),host=tab(a);
  await host.enterRoom("create");
  const {code}=host.room;
  await tab(b).enterRoom("join",code);
  const restored=tab(a);
  await restored.enterRoom("join",code);
  assert.equal(restored.room.side,"w");
  assert.equal(restored.room.ready,true);
  a.removeItem("chessquest-seats");
  const backup=tab(a);
  await backup.enterRoom("join",code);
  assert.equal(backup.room.side,"w");
  const friend=tab(b);
  await friend.enterRoom("state",code);
  assert.equal(friend.room.side,"b");
  const fresh=tab(browser());
  await fresh.enterRoom("join",code);
  assert.equal(fresh.room,undefined);
  assert.equal(fresh.$("seat-recovery").open,true);
  await fresh.enterRoom("state",code,guest);
  assert.equal(fresh.room,undefined);
  await fresh.enterRoom("state",code,friend.savedSeat(code).token);
  assert.equal(fresh.room.side,"b");
});
