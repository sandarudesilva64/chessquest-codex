// Short "watch how it moves" animation shown before a level introduces a new piece
const DEMOS={
  N:["The knight","It jumps in an L shape: two squares one way, then one to the side. It can jump over things."],
  R:["The rook","It slides in straight lines, as far as the way is clear."],
  B:["The bishop","It slides diagonally, so it always stays on the same colour."],
  Q:["The queen","It moves like a rook and a bishop together."],
  K:["The king","It steps one square in any direction."],
  P:["The pawn","It walks one square forward, and captures one square diagonally forward. On its first move it may step two squares (marked 2). That happens on the full board; the small levels use single steps."]
};
function demoSquares(t){ // on a 5x5 board
  const from=t==="P"?17:12, r=Math.floor(from/5), c=from%5, out=[];
  for(let i=0;i<25;i++){
    const dr=Math.floor(i/5)-r, dc=i%5-c, a=Math.abs(dr), b=Math.abs(dc);
    const ok={N:a*b===2,R:(!dr)!==(!dc),B:a===b&&a>0,Q:(a===b||!a||!b)&&a+b>0,K:Math.max(a,b)===1,P:(dr===-1&&b<=1)||(dr===-2&&!b)}[t];
    if(ok) out.push(i);
  }
  return {from,to:out};
}
let demoTimer=null;
function closeDemo(){
  clearInterval(demoTimer);demoTimer=null;
  $("demo").hidden=true;delete $("game").dataset.demo;
}
function openDemo(t){
  closeDemo();
  const [name,text]=DEMOS[t], {from,to}=demoSquares(t), board=$("demo-board");
  $("demo-title").textContent=name;$("demo-text").textContent=text;
  const capture=i=>t==="P"&&i%5!==from%5;
  const squares=Array.from({length:25},(_,i)=>{
    const d=document.createElement("div");
    d.className=(i%2?"d":"")+(to.includes(i)?" go":"")+(capture(i)?" foe":"")+(t==="P"&&i===from-10?" two":"");
    board.appendChild(d);return d;
  });
  board.replaceChildren(...squares);
  const paint=at=>squares.forEach((d,i)=>d.innerHTML=i===at?piece(t,true):capture(i)&&to.includes(i)?piece("P",false):"");
  paint(from);
  $("demo").hidden=false;$("game").dataset.demo="true";
  $("demo-done").focus();
  if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
    let step=0; // go out, come back, try the next square
    demoTimer=setInterval(()=>{paint(step%2?from:to[(step/2)%to.length]);step++;},600);
  }
}
if(typeof module!=="undefined") module.exports={demoSquares};
