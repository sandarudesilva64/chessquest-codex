// Endless puzzles: random board, checked by the solver so it can always be won
const PIECES={N:"knight",R:"rook",B:"bishop",Q:"queen",K:"king"};
function makePuzzle(random=Math.random){
  for(;;){
    const t="NRBQK"[Math.floor(random()*5)], grid=Array(36).fill(".");
    const drop=c=>{let i;do{i=Math.floor(random()*36);}while(grid[i]!==".");grid[i]=c;};
    drop(t);for(let k=0;k<3;k++){drop("p");drop("T");} drop("T");drop("T");
    const map=[0,1,2,3,4,5].map(r=>grid.slice(r*6,r*6+6).join(""));
    const l={id:"puzzle",title:"Puzzle: the "+PIECES[t],map,text:"Capture all three pawns with your "+PIECES[t]+".",start:"A fresh puzzle.",win:"Solved!"};
    const best=solve(l,setup(l));
    if(best&&best.length>=(t==="Q"?3:4)) return l;
  }
}
if(typeof module!=="undefined") module.exports={makePuzzle};
