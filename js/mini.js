// Controller for the small levels and puzzles
function miniGame(l,adventure=false){
  let state=setup(l), history=[], picked=state.mine.length===1?state.mine[0].s:null, used=0, shown=null;
  const par=solve(l,state).length, one=()=>state.mine.length===1;
  const sel=()=>state.mine.find(m=>m.s===picked);
  const step=m=>{history.push(state);const before=state;state=play(l,state,m);picked=m.to;shown=null;
    const left=before.foes.find(f=>f.s!==m.to&&!state.foes.some(g=>g.s===f.s));
    const came=state.foes.find(g=>!before.foes.some(f=>f.s===g.s));
    state.marks={w:[m.from,m.to],b:left&&came?[left.s,came.s]:[]}; // kept in state, so Take back restores it
    if(!state.mine.some(x=>x.s===picked)) picked=null;};
  const result=()=>({moved:true,sound:state.over==="win"?"win":state.over?"lose":state.took?"capture":adventure&&sel()?.t==="N"?"knight":"move",
    msg:state.over==="win"?l.win:state.over==="caught"?"A pawn caught you. Take the move back and try another square.":
      state.over==="queened"?"A pawn got through. Take the move back or restart.":state.took?"Captured!":l.moving?"Your turn.":"Keep going.",
    stars:state.over==="win"?rate(state.moves-par+used):0});
  return {
    title:l.title, text:l.text, start:l.start, size:6,
    view(){
      const pieces={};
      state.mine.forEach(m=>pieces[m.s]={t:m.t,white:true});
      state.foes.forEach(f=>pieces[f.s]={t:f.t,white:false});
      return {marks:state.marks||{w:[],b:[]}, pieces, trees:state.trees, flag:state.exit, selected:one()?null:picked, shown,
        legal:!state.over&&sel()?targets(l,state,sel()):[], risk:!state.over&&(l.moving||l.safe)?danger(state):[],
        moves:state.moves,par,starLimit:rate(Math.max(0,state.moves-par)+used),
        count:"Moves: "+state.moves+"  (3 stars: "+par+")", over:state.over, canUndo:history.length>0};
    },
    canDrag(i){return !state.over&&state.mine.some(piece=>piece.s===i);},
    tap(i){
      if(state.over) return null;
      if(state.mine.some(m=>m.s===i)){picked=i;shown=null;return {msg:one()?"That is your hero. Now tap an orange mark.":"Now tap where it should go.",sound:null};}
      if(!sel()) return {msg:"Tap one of your heroes first.",sound:"no"};
      if(!targets(l,state,sel()).includes(i)) return {msg:"You can't move there.",sound:"no"};
      step({from:picked,to:i});return result();
    },
    hint(){
      const path=solve(l,state); used++;
      if(!path) return {msg:"You can't win from here. Take a move back, then ask again.",sound:"no"};
      picked=path[0].from;shown=path[0].to;
      return {msg:"Try the square with the gold border.",sound:"hint"};
    },
    undo(){state=history.pop();picked=one()&&state.mine.length?state.mine[0].s:null;shown=null;used++;return {msg:"Move taken back.",sound:"back"};},
    auto(){const path=!state.over&&solve(l,state);if(!path)return null;step(path[0]);return result();},
    status(){if(state.over)return "Level finished.";const p=solve(l,state);return p?"Fastest win from here: "+p.length:"No way to win from here.";}
  };
}
