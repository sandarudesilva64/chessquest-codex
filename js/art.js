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
const TREE='<svg viewBox="0 0 100 100"><path d="M44 70h12v24H44z" fill="#6b4226"/><path d="M50 4 80 42H66l22 32H12l22-32H20z" fill="#1f5c3a"/></svg>';
const FLAG='<svg viewBox="0 0 100 100"><path d="M28 8h7v86h-7z" fill="#1d2b22"/><path d="M35 12 84 29 35 48z" fill="#f2b705" stroke="#1d2b22" stroke-width="3"/></svg>';
