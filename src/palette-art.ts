const pigments=[
  ['#477483','#fff3d1','#fff4c0','#8ca797','#416265','#1a3746','#ffcc73','#872f28','#f47738'],
  ['#28a8ff','#d9fbff','#fff9a9','#92cdfa','#546cbe','#262a60','#ffe989','#9f1949','#ff4744'],
  ['#596ab0','#ffb093','#fff7d5','#bd8eaa','#6c6090','#3c3461','#ffe3a4','#982f50','#ff9845'],
  ['#d2d8b6','#f6ebca','#c6412c','#8bb8a2','#3c847b','#133d3e','#ffda86','#9f281d','#cf5033'],
  ['#9dcfc9','#fff3d3','#fff7da','#aab699','#779189','#5f655d','#ffe1a0','#b26459','#f9976d'],
  ['#648290','#f1e4c8','#fffbe0','#abb4ae','#68786e','#273737','#eed0a2','#602e22','#d66039'],
  ['#94bee6','#ffe7bc','#fffbdc','#ccb8c5','#637d8d','#41344c','#ffe5a0','#9b3142','#ff8755']
]
const inkRiver=`<defs>
  <linearGradient id="palette-sky-7" x2="0" y2="1"><stop stop-color="#d9d4c7"/><stop offset=".66" stop-color="#fffdf3"/></linearGradient>
</defs>
<rect width="148" height="54" fill="url(#palette-sky-7)"/>
<circle cx="63" cy="16" r="9" fill="#c43a24"/>
<path d="M93 24Q91 14 99 10l7 4 11-13 18 14 13 1V35H58L82 22Zm-93 7V4l12 2 17 13 9-8q7 4 9 14l13 6Z" fill="#676a65" opacity=".31"/>
<path d="M12 34 24 9 19 24 31 6l6 12-5 9 9-10 7 11 6 1 10 7ZM148 4q-29 1-34 21l-12-4-16 15 62 1Z" fill="#626460" opacity=".66"/>
<path d="M17 36q46-5 73-1l-52-7 40 1 39 2-21 2 38 1 14 5H0Z" fill="#fffdf6" opacity=".78"/>
<path d="M0 38Q24 27 43 36l18 2-42 3 24 2-34 3H0ZM47 39q32 0 42-6h23l-5-3 41-11v23l-66-2 38-1Z" fill="#2a302e"/>
<path d="M82 19q6 2 12-8 7 10 12 8l-4 4H87ZM76 28q10 0 18-6 15 8 18 6l-5 3H82Z" fill="#1a201e"/>
<path d="M89 22v5m10-6v6m-13 2v9m8-29V6m9 23v8M45 45l40-3m-24 6 37-2m-21 5 30-2" stroke="#2b302d" stroke-width="1.4"/>
<path d="M0 50q24-10 43-10-15 3-20 8l43-1-21 3 13 4H0ZM148 42q-8 3-16-1l-29 2 16 1-12 6 8-3-19 7h52Z" fill="#242823"/>
<path d="M9 54Q6 10 26-2M2 48Q17 12 8 0m3 19L50 6m-19 8 22 5M18 26l8 8" fill="none" stroke="#292d2b" stroke-width="2"/>
<path d="M17 19Q19 6 34 0ZM26 15Q39 4 47 10ZM37 10l20-6Q45 11 37 10ZM23 16q12 23 6 16ZM36 15q3 6 18 11ZM13 33Q23 42 10 45Z" fill="#292d2b"/>
<path d="M31 34l13 2-19 2m66-3 31-1m-18 18 32-3M9 52l29-9m-21-31 11-9" stroke="#fffdf3" opacity=".77"/>
<path d="M88 31v4m13-4v4" stroke="#d22d1b" stroke-width="3"/>
<path d="M72 23q4 0 5 3l3-4m-22 6 4 2 3-3" stroke="#343531" fill="none"/>`
// No external image fetches or filters while changing the paused scene.
export function paletteDrawing(i:number){
  if(i===7)return `<svg viewBox="0 0 148 54" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${inkRiver}</svg>`
  const [sky,low,orb,far,bank,ink,lamp,dark,red]=pigments[i]
  const cel=i===1,film=i===2,scroll=i===3,wash=i===4,real=i===5,soft=i===6
  const roof=(y:number,k:number)=>`<g transform="translate(103 ${y}) scale(${k})">
    <path d="M-10-1H10V8H-10Z" fill="${scroll?dark:ink}"/>
    <path d="M-7 4H8" stroke="${lamp}" stroke-width="3" stroke-dasharray="2 1.25"/>
    <path d="M-18-5Q-15-1-1-8V-12H1V-8Q15-1 18-5L14 0Q0 2-14 0Z" fill="${ink}" stroke="${scroll||i===0?lamp:ink}" stroke-width="${cel?1.5:.5}"/>
    <path d="M-14-2Q0 .4 14-2" stroke="${real?low:lamp}" fill="none" stroke-width=".7"/>
  </g>`
  const hills=scroll?`<path fill="${far}" d="M17 33l18-17 5 6L51 7l5 2 8 14 9-5 7 5L90 2l6 3 4 16 14-8 17 19Z"/>
    <path d="M17 33l18-17 4 7L51 7l4 1 9 15M67 30l6-12 6 7L90 2l6 3 4 16M48 14l-6 16m9-18-6 18m8-18-2 9m36-11-6 15m10-20-7 22m10-21-4 15" stroke="${ink}" stroke-width=".8" fill="none"/>
    <path d="M25 26Q39 21 81 25T144 22M38 32Q52 28 92 31" fill="none" stroke="${low}" stroke-width="3"/>`:
    `<path fill="${far}" d="M0 21L14 11 22 17 34 15 48 28 59 17 68 26 77 22 84 25 95 13 107 20 122 7 148 23V36H0Z"/>
    <g fill="#fff" opacity="${cel?.96:real?.43:.63}">
      <path d="M68 15q1-5 10-4 2-7 9-5 9-11 20 1 10-2 13 7Z"/>
      <path d="M12 16q4-7 11-5 8-13 15 2 9-1 11 3ZM35 6l26 3H40Z"/>
    </g>`
  const lake=scroll?`<path d="M30 45h16l4-2h6m-3 5h28m5-3h10l4 2h5" stroke="${bank}" stroke-width=".7" fill="none"/>`:
    `<path d="M28 39H148V54H28Z" fill="${cel?'#5bc8f6':wash?'#b2d2bc':bank}" opacity="${cel?1:.72}"/>
    <path d="M82 39h42l-10 4H90l6 5h14l-6 5H98Z" fill="${ink}" opacity="${wash?.15:.37}"/>
    <path d="M48 41h22m-18 2h10m-3 2h12m-16 3h8m33-7h13m-8 5h10" stroke="${film?orb:low}" stroke-width="${cel?2:1.1}"/>`
  const sphere=cel?`<path d="M25 26Q25 14 35 14H43Q53 14 53 26Q53 38 43 38H35Q25 38 25 26Z" fill="${red}" stroke="${ink}" stroke-width="1.5"/>
    <path d="M29 17L49 16 35 22 32 35Q22 29 29 17Z" fill="${dark}"/>
    <path d="M46 18q5 3 4 9" stroke="${lamp}" stroke-width="2" fill="none"/>`:
    `<rect x="25" y="14" width="28" height="24" rx="11" fill="${scroll?red:`url(#lamp-${i})`}" stroke="${dark}" stroke-width="${wash?1.7:.7}"/>
    <path d="M34 15q-8 10 0 22m10-22q8 10 0 22m-5-22v22" stroke="${scroll?dark:lamp}" opacity="${wash?.21:.6}" stroke-width=".65" fill="none"/>
    ${real?`<path d="M37 15q-5 12 0 22m4-22q5 12 0 22m6-21q9 10 0 20" stroke="${dark}" stroke-width=".6" fill="none"/>`:''}`
  return `<svg viewBox="0 0 148 54" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <defs><linearGradient id="palette-sky-${i}" x2="0" y2="1">
      <stop stop-color="${sky}"/><stop offset=".75" stop-color="${low}"/>
    </linearGradient>${soft?'<radialGradient id="art-sun-6"><stop stop-color="#fffef2"/><stop offset="1" stop-color="#ffdbad" stop-opacity="0"/></radialGradient>':''}
    ${cel||scroll?'':`<radialGradient id="lamp-${i}" cx=".67" cy=".5" r=".66">
      <stop stop-color="${red}"/><stop offset="1" stop-color="${dark}"/></radialGradient>`}</defs>
    <rect width="148" height="54" fill="url(#palette-sky-${i})"/>
    ${film?`<circle cx="58" cy="22" r="21" opacity=".28" fill="${orb}"/>`:''}
    <circle cx="${film?58:scroll?68:71}" cy="${film?21:15}" r="${film?9:6}" fill="${orb}"/>
    ${hills}
    <path d="M0 18Q19 14 31 25T57 33Q70 31 81 24T100 23L115 15L148 23V39H0Z" fill="${bank}" opacity="${wash?.57:.9}"/>
    ${roof(19,.65)}${roof(25,.83)}${roof(32,1)}
    ${lake}
    <path d="M31 34H125V40H112Q106 34 99 40H90Q81 32 72 40H65Q58 34 51 40H31Z" fill="${low}" stroke="${cel?ink:bank}" stroke-width="${cel?1.3:.6}"/>
    <path d="M50 33H121" stroke="${low}" stroke-width="4" stroke-dasharray="1 6"/>
    <path d="M0 0H63L38 7H13V54H0Z" fill="${ink}"/>
    <path d="M13 7L56 2M39 4V13M33 39H45M39 39v10" stroke="${ink}" stroke-width="2"/>
    ${sphere}
    ${soft?`<circle cx="71" cy="15" r="24" fill="url(#art-sun-6)"/>
      <path d="M29 20Q35 12 46 16M85 28q4 3 16 2m-14-8q4 3 12 2M51 34h68" stroke="#ffefbf" stroke-width="1.1" fill="none"/>
      <path d="M14 7L38 8 54 4M47 39h65l-13 2H53" fill="#8f5973" opacity=".38"/>
      <path d="M69 40h13m-17 4h9m-5 3h10m-17 3h10" stroke="#fff1c2" stroke-width="1.5"/>`:''}
    <path d="M32 14H46M33 38H45M39 39V46" stroke="${lamp}" stroke-width="1.8"/>
    <circle cx="40" cy="26" r="3.8" fill="none" stroke="${scroll?lamp:'#fff3d6'}" stroke-width="3" stroke-dasharray="2.7 1.3"/>
    ${wash?`<path d="M123 52L126 22 111 8M126 26L146 7" stroke="${ink}" stroke-width="3" fill="none"/>
      <g fill="#e59587" opacity=".8"><circle cx="133" cy="9" r="15"/><circle cx="118" cy="14" r="10"/><circle cx="142" cy="21" r="14"/></g>
      <path d="M106 8Q117-3 127 6T152 11M54 48Q81 39 118 50" stroke="#fff2dc" stroke-width="6" fill="none" opacity=".72"/>
      <path d="M119 29l4-2m9 4 3-1m-11 8-3 2M60 18l4-3" stroke="#ff8793" stroke-width="2"/>`:
      `<path fill="${ink}" d="M0 54V37l9-3 10 9 9-3 3 5 12 5 4 4ZM148 54V35l-9 2-7-5-4 11-12 3-15 8Z"/>
       <path d="M148 38Q144 23 115 12M134 21L134 7" stroke="${ink}" stroke-width="3" fill="none"/>
       <path d="M109 12Q113 3 125 8Q135-4 147 6L149 22Q141 16 134 18L128 13Z" fill="${scroll?ink:bank}" stroke="${ink}" stroke-width="${cel?2:.8}"/>`}
    ${film?'<path d="M76 2L49 52H42L69 4ZM83 2L70 52H62L80 3Z" fill="#fff7bf" opacity=".32"/>':''}
    ${real?'<path d="M44 41h37m-36 4h7m24-1h11m-22 7h9m13-4h9m-19 3h6m21-8h13" stroke="#fff" stroke-width=".7" opacity=".8"/>':''}
  </svg>`
}
