// Run with: node tests/levels.test.js
// Checks that every level is set up correctly and can be won.
const LEVELS=require("../js/levels.js"), rules=require("../js/rules.js");
Object.assign(globalThis,rules);
let failed=false;
LEVELS.forEach((l,k)=>{
  const shaped=l.map.length===N&&l.map.every(r=>r.length===N)&&l.map.join("").split("N").length===2;
  let s=shaped?fresh(l):null, moves=0;
  while(s&&!s.over&&moves<100){const t=hint(l,s);if(t===null)break;s=play(l,s,t);moves++;}
  const ok=s&&s.over==="win";
  if(!ok) failed=true;
  console.log(`${ok?"PASS":"FAIL"} level ${k+1} "${l.title}"`+(ok?`: can be won in ${moves} moves`:""));
});
const P=require("../js/progress.js");
const unlockOk=P.unlocked(LEVELS,{},0)&&!P.unlocked(LEVELS,{},1)&&P.unlocked(LEVELS,{escape:6},1)&&!P.unlocked(LEVELS,{escape:6},2);
const bestOk=P.withWin(P.withWin({},"escape",9),"escape",6).escape===6&&P.withWin({escape:6},"escape",9).escape===6;
if(!unlockOk||!bestOk) failed=true;
console.log(`${unlockOk&&bestOk?"PASS":"FAIL"} unlocking and best scores`);
process.exit(failed?1:0);
