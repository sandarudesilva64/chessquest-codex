// Board pictures (inline SVG)
const SHAPES={
 P:"M22 90h56v-10c-12-4-18-18-19-32h9v-8h-8a17 17 0 1 0-20 0h-8v8h9c-1 14-7 28-19 32z",
 N:"M27 90h52v-9H27zM33 79h42c3-22 1-44-12-56-5-5-11-7-17-7l-3-10-9 13C27 27 21 40 14 51c-3 6 3 14 10 12 6-2 9-8 18-8 4 0 8-2 10-5 0 10-18 14-19 29z",
 R:"M24 90h52V80h-6l-5-42h9V14H62v10h-7V14H45v10h-7V14H26v24h9l-5 42h-6z",
 B:"M26 90h48v-9c-9-3-13-8-14-15 12-9 14-26-4-43a8 8 0 1 0-12 0C26 40 28 57 40 66c-1 7-5 12-14 15z",
 Q:"M27 90h46l-3-22 16-42-20 20-9-32a7 7 0 1 0-14 0l-9 32-20-20 16 42z",
 K:"M27 90h46l-3-18c22-14 14-42-12-32v-8h10V20H58V8H42v12H32v12h10v8C16 30 8 58 30 72z"
};
function piece(t,white){
  const fill=white?"#fffdf6":"#2b2233", edge=white?"#1d2b22":"#fffdf6";
  const eye=t==="N"?'<circle cx="38" cy="33" r="4" fill="'+edge+'"/>':"";
  return '<svg viewBox="0 0 100 100"><path d="'+SHAPES[t]+'" fill="'+fill+'" stroke="'+edge+'" stroke-width="4" stroke-linejoin="round"/>'+eye+'</svg>';
}
const OWL='<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M18 40C16 22 14 14 16 8l18 12c10-4 22-4 32 0L84 8c2 6 0 14-2 32 8 30-8 54-32 54S10 70 18 40z" fill="#8a5a36"/><ellipse cx="50" cy="70" rx="20" ry="20" fill="#e8c99a"/><circle cx="35" cy="40" r="15" fill="#fff"/><circle cx="65" cy="40" r="15" fill="#fff"/><circle cx="37" cy="41" r="6" fill="#1d2b22"/><circle cx="63" cy="41" r="6" fill="#1d2b22"/><path d="M43 52h14l-7 11z" fill="#f2b705"/></svg>';
// A layered pine: each tier has a shaded right side and a light edge
const pine=(dark,mid,light)=>'<svg viewBox="0 0 100 100"><ellipse cx="50" cy="91" rx="31" ry="6" fill="#000" opacity=".22"/>'+
  '<path d="M44 72h12l2 19q-8 4-16 0z" fill="#7a4a2a"/><path d="M50 72h6l2 19q-4 2-8 2z" fill="#56331d"/>'+
  [["M50 40 87 78Q69 73 61 82Q50 74 39 82Q31 73 13 78z","M50 40 87 78Q69 73 61 82Q55 77 50 77z"],
   ["M50 23 79 59Q64 55 58 63Q50 56 42 63Q36 55 21 59z","M50 23 79 59Q64 55 58 63Q54 59 50 59z"],
   ["M50 6 71 39Q59 36 55 43Q50 37 45 43Q41 36 29 39z","M50 6 71 39Q59 36 55 43Q53 40 50 40z"]]
  .map(([tier,shade])=>'<path d="'+tier+'" fill="'+mid+'" stroke="'+dark+'" stroke-width="2.5" stroke-linejoin="round"/><path d="'+shade+'" fill="'+dark+'" opacity=".65"/>').join("")+
  '<path d="M48 13 37 32M45 33 29 54M41 52 22 72" stroke="'+light+'" stroke-width="3" stroke-linecap="round" fill="none"/></svg>';
const TREES=[pine("#143d28","#24704a","#5fae74"),pine("#17432a","#2f7d46","#79bd6c"),pine("#10372c","#1f6552","#56a58a")];
const treeArt=i=>TREES[(i*7+3)%TREES.length]; // the same square always grows the same tree
const FLAG='<svg viewBox="0 0 100 100"><ellipse cx="34" cy="90" rx="24" ry="6" fill="#000" opacity=".22"/>'+
  '<path d="M18 91q2-11 16-11t16 11z" fill="#9aa19a" stroke="#4d554f" stroke-width="2.5" stroke-linejoin="round"/>'+
  '<path d="M31 13h6v70h-6z" fill="#8a5a36" stroke="#3f2816" stroke-width="2"/><circle cx="34" cy="11" r="6" fill="#ffd34d" stroke="#8a6100" stroke-width="2.5"/>'+
  '<path d="M37 17C53 8 66 28 87 19L76 34 87 49C66 58 53 38 37 47z" fill="#f2b705" stroke="#8a4b00" stroke-width="3" stroke-linejoin="round"/>'+
  '<path d="M37 37C53 28 66 48 80 42L87 49C66 58 53 38 37 47z" fill="#e07a10"/>'+
  '<path d="m55 24 3 6 6 1-5 4 2 7-6-4-6 3 2-6-4-5 6-1z" fill="#fff6cf"/></svg>';
