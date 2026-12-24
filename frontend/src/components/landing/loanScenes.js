/*
 * Looping scenes for the loan cards on the landing page. Each one is SVG markup
 * animated by CSS keyframes that move only transform, opacity and dash offset,
 * so it needs no timers and no scrolling.
 *
 * Coordinates are in the 480 x 220 viewBox set in LoanCards.vue. `G` is ground
 * level and `FH` the height of one floor. Times are fractions of a scene's loop.
 */
const keyframes = []
const pct=n=>+(n*100).toFixed(2)+'%'
/* Registers keyframes from [[time, css], ...] and returns the style attribute that runs them. */
function anim(name,sec,stops,ease='ease-in-out'){keyframes.push(`@keyframes ${name}{${stops.map(([t,c])=>`${[].concat(t).map(pct).join(',')}{${c}}`).join('')}}`);return `style="animation:${name} ${sec}s ${ease} infinite"`}
const mv=(x,y,o)=>`transform:translate(${x}px,${y}px)${o==null?'':`;opacity:${o}`}`
const rect=(x,y,w,h,f,r=0,e='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${e}/>`
const G=198,FH=22
const ground=c=>rect(-600,G,1700,30,c)
const stars=n=>Array.from({length:n},(_,i)=>`<circle class="tw" style="animation-delay:${-(i*.7)%4}s" cx="${8+(i*83)%460}" cy="${-8+(i*47)%96}" r="${i%3?1:1.6}" fill="#fff"/>`).join('')
const cloud=(y,s,d,sec)=>`<g class="drift" style="animation-duration:${sec}s;animation-delay:${d}s"><g transform="translate(0 ${y}) scale(${s})" fill="#fff" opacity=".22"><rect y="10" width="86" height="18" rx="9"/><circle cx="30" cy="12" r="14"/><circle cx="52" cy="9" r="18"/></g></g>`
const far=(c,o=.5)=>[[-60,60,80],[6,44,120],[56,58,66],[372,48,104],[426,60,140],[492,70,90]].map(([x,w,h],i)=>rect(x,G-h,w,h,c,0,`opacity="${o}"`)+Array.from({length:Math.floor(h/24)},(_,a)=>rect(x+10+(a*17+i*9)%(w-20),G-h+12+a*22,6,9,'#BBD0FF',0,`opacity="${o}"`)).join('')).join('')
const tree=(x,k,d=0)=>`<g transform="translate(${x} ${G}) scale(${k})"><g class="sway" style="animation-delay:${d}s">${rect(-3,-26,6,26,'#0B2A5E')}<circle cy="-40" r="21" fill="#2F7D5B"/><circle cx="8" cy="-48" r="13" fill="#3F9A70"/></g></g>`
function floor(x,w,i,kind){const y=G-(i+1)*FH,n=Math.floor((w-8)/25),gap=(w-n*17)/(n+1)
 let s=rect(x,y,w,FH,'#F4F7FF')+rect(x+w-26,y,26,FH,'#D6E1FB')+rect(x-5,y+FH-3,w+10,3,'#B7C9F5')
 if(kind==='door')s+=rect(x+w/2-10,y+3,20,FH-3,'#0B2A5E')+[10,w-27].map(d=>rect(x+d,y+4,17,12,'#F5D477',1)).join('')
 else if(kind==='shop')s+=rect(x-3,y,w+6,6,'#D9A323')+[0,1,2].map(j=>rect(x+6+j*(w-8)/3,y+8,(w-8)/3-6,14,j%2?'#17397D':'#F5D477')).join('')
 else for(let j=0;j<n;j++){const lit=(i*3+j*5)%7<4;s+=rect(x+gap+j*(17+gap),y+4,17,12,'#17397D',1)+(lit?rect(x+gap+j*(17+gap),y+4,17,12,'#F5D477',1,`class="${(i+j)%2?'tw2':''}" style="animation-delay:${-((i*1.3+j*.9)%5)}s"`):'')}
 return s}
const roof=(x,w,y)=>rect(x-5,y-5,w+10,5,'#fff')+rect(x+18,y-19,24,14,'#0B2A5E',2)+`<path d="M${x+w-24} ${y-5}v-20" stroke="#fff" stroke-width="2"/><circle cx="${x+w-24}" cy="${y-27}" r="3" fill="#F5D477"/>`

const SCENES={
/* a key opens the finished house: the lights come on and the sign changes to "Sold" */
'Purchase - Ready Property'(){const T=9,X=142,W=184,H=100,top=G-H
 const pane=(x,y,i)=>rect(x,y,30,24,'#17397D',2)+rect(x,y,30,24,'#F5D477',2,anim('rw'+i,T,[[[0,.46+i*.045],'opacity:0'],[[.48+i*.045,.93],'opacity:1'],[[.96,1],'opacity:0']]))+`<path d="M${x+15} ${y}v24" stroke="#F4F7FF" stroke-width="2"/>`
 let s=stars(14)+cloud(4,.9,-16,48)+far('#3A66DB',.45)
 s+=rect(X+W-46,top-46,16,40,'#D6E1FB')+rect(X,top,W,H,'#F4F7FF')+rect(X+W-28,top,28,H,'#D6E1FB')+`<path d="M${X-14} ${top+2}L${X+W/2} ${top-52}L${X+W+14} ${top+2}Z" fill="#EE6A45"/>`+rect(X-4,G-50,W+8,4,'#B7C9F5')
 ;[[X+16,top+14],[X+77,top+14],[X+138,top+14],[X+20,G-38],[X+134,G-38]].forEach(([x,y],i)=>{s+=pane(x,y,i)})
 s+=rect(X+76,G-42,32,42,'#F5D477')+`<g class="hinge" ${anim('rd',T,[[[0,.38],'transform:scaleX(1)'],[[.46,.93],'transform:scaleX(.16)'],[[.97,1],'transform:scaleX(1)']])}>${rect(X+76,G-42,32,42,'#0B2A5E')}<circle cx="${X+101}" cy="${G-20}" r="2.5" fill="#F5D477"/></g>`
 s+=rect(X+68,G-4,48,4,'#B7C9F5')
 s+=rect(383,G-44,6,44,'#fff')+rect(341,G-78,90,36,'#fff',5)
 s+=`<g text-anchor="middle" font-family="Anek Latin, Space Grotesk" font-weight="600" font-size="17"><text x="386" y="${G-54}" fill="#061B42" opacity="0" ${anim('rs',T,[[[0,.5],'opacity:1'],[[.54,.93],'opacity:0'],[[.97,1],'opacity:1']])}>For sale</text><text x="386" y="${G-54}" fill="#12803C" ${anim('rt',T,[[[0,.52],'opacity:0'],[[.56,.92],'opacity:1'],[[.95,1],'opacity:0']])}>Sold</text></g>`
 s+=`<g transform="translate(${X+103} ${G-20})"><g opacity="0" ${anim('rk',T,[[[0,.04],mv(150,-128,0)],[.09,mv(150,-128,1)],[.3,mv(8,0,1)],[.35,mv(0,0,1)],[.39,mv(0,0,1)],[[.43,1],mv(0,0,0)]])}><circle cx="38" r="11" fill="none" stroke="#F5D477" stroke-width="6"/><path d="M27 0H0M4 0v8M12 0v6" fill="none" stroke="#F5D477" stroke-width="5"/></g></g>`
 return s+tree(112,.95)+tree(462,.8,-1.3)+ground('#0B2A5E')},
/* a hoist takes material up the scaffolding and the open floors are finished one by one */
'Purchase - Under Construction'(){const T=13,X=150,W=138,N=6,S=.185,top=G-N*FH,HX=X+W+26
 let s=cloud(0,.9,-12,46)+cloud(50,.6,-36,54)+far('#5C86F0',.42)+floor(X,W,0,'door')+floor(X,W,1)
 const hoist=[[0,mv(0,0)]]
 for(let c=0;c<N-2;c++){const f=c+2,o=.02+c*S,y=G-(f+1)*FH
  hoist.push([o,mv(0,0)],[o+.075,mv(0,-f*FH)],[o+.115,mv(0,-f*FH)],[o+.175,mv(0,0)])
  s+=`<path d="M${X+2} ${y}v${FH}M${X+W/3} ${y}v${FH}M${X+2*W/3} ${y}v${FH}M${X+W-2} ${y}v${FH}M${X} ${y+2}H${X+W}" fill="none" stroke="#C9D8FB" stroke-width="4"/>`
  s+=`<g ${anim('uf'+c,T,[[[0,o+.085],'opacity:0'],[[o+.115,.94],'opacity:1'],[[.98,1],'opacity:0']])}>${floor(X,W,f)}</g>`}
 hoist.push([1,mv(0,0)])
 s+=`<g ${anim('ur',T,[[[0,.79],mv(0,-34,0)],[.83,mv(0,0,1)],[.94,mv(0,0,1)],[[.98,1],mv(0,0,0)]])}>${roof(X,W,top)}</g>`
 /* scaffolding and the hoist mast come down once the last floor is in */
 s+=`<g ${anim('us',T,[[[0,.8],'opacity:1'],[[.85,.94],'opacity:0'],[[.98,1],'opacity:1']])}><path d="M${X-14} ${G}V${top-8}M${X+W+12} ${G}V${top-8}${Array.from({length:N},(_,i)=>`M${X-18} ${G-(i+1)*FH}h16M${X+W+2} ${G-(i+1)*FH}h16M${X-14} ${G-i*FH}l12 ${-FH}`).join('')}" stroke="#F5D477" stroke-width="2.5" fill="none"/>`
 s+=`<path d="M${HX+2} ${G}V${top-14}M${HX+26} ${G}V${top-14}M${HX-2} ${top-14}h32${Array.from({length:7},(_,i)=>`M${HX+2} ${G-i*20}l24 -20`).join('')}" stroke="#E3EAFA" stroke-width="2" fill="none"/>`
 s+=`<g ${anim('uh',T,hoist)}>${rect(HX-3,G-22,34,22,'#D9A323',2)}${rect(HX+3,G-14,10,6,'#EE6A45',1)}${rect(HX+15,G-14,10,6,'#EE6A45',1)}${rect(HX+3,G-7,10,6,'#EE6A45',1)}${rect(HX+15,G-7,10,6,'#EE6A45',1)}</g></g>`
 return s+tree(96,.9)+tree(398,.85,-1.1)+tree(436,.7,-.5)+ground('#0B2A5E')},
/* floors stack up one by one */
'Self Construction / Renovation'(){const X=174,W=132,N=6,T=10,inn=i=>.03+(i-1)*.085,out=i=>.86+(N-1-i)*.022
 let s=stars(14)+cloud(12,.9,-8,46)+far('#3A66DB')+floor(X,W,0,'door')
 for(let i=1;i<N;i++)s+=`<g ${anim('hl'+i,T,[[[0,inn(i)],mv(0,-5,0)],[inn(i)+.025,mv(0,0,1)],[out(i),mv(0,0,1)],[[out(i)+.02,1],mv(0,-14,0)]])}>${floor(X,W,i)}</g>`
 const r=[[0,mv(0,-FH)]];for(let i=1;i<N;i++)r.push([inn(i)-.022,mv(0,-i*FH)],[inn(i)+.006,mv(0,-(i+1)*FH)]);for(let i=N-1;i>0;i--)r.push([out(i)+.001,mv(0,-(i+1)*FH)],[out(i)+.021,mv(0,-i*FH)]);r.push([1,mv(0,-FH)])
 return s+`<g class="hlroof" ${anim('hlr',T,r)}>${roof(X,W,G)}</g>`+tree(140,.9)+tree(338,.75,-1.4)+ground('#0B2A5E')},
/* the property pays out: coins travel from the building to a growing stack */
'Loan Against Property'(){const X=86,W=132,T=9,K=5
 let s=stars(8)+cloud(10,.8,-20,52)+far('#3A66DB',.42)
 for(let i=0;i<5;i++)s+=floor(X,W,i,i?'':'shop')
 s+=roof(X,W,G-5*FH)+tree(62,.8)+ground('#0B2A5E')
 const bx=346
 for(let c=0;c<K;c++){const land=.14+c*.13,st=land-.12,y=G-9-c*9
  s+=`<g ${anim('lf'+c,T,[[[0,land-.004],mv(0,-4,0)],[land+.012,mv(0,0,1)],[.9,mv(0,0,1)],[[.95,1],mv(0,0,0)]])}>${rect(bx-25,y,50,9,'#D9A323',4)}${rect(bx-25,y,50,4,'#F5D477',2)}</g>`
  const p=[[[0,st],mv(0,0,0)]],x0=X+W-8,y0=G-60,dx=bx-x0,dy=y-6-y0;for(let k=0;k<=10;k++){const u=k/10;p.push([st+.002+u*.118,mv(+(dx*u).toFixed(1),+(dy*u-150*u*(1-u)*1.15).toFixed(1),u===0?0:1)])}p.push([[land+.012,1],mv(dx,dy,0)])
  s+=`<g opacity="0" ${anim('lc'+c,T,p,'linear')}><circle cx="${x0}" cy="${y0}" r="13" fill="#F5D477" stroke="#D9A323" stroke-width="2.5"/><text x="${x0}" y="${y0+5}" text-anchor="middle" font-family="Inter" font-weight="700" font-size="14" fill="#061B42">₹</text></g>`}
 return s},
/* a truck carries the home loan from one bank to another */
'Balance Transfer'(){const T=11,P=186,D=170
 const bank=(x,c)=>`<g>${rect(x,P-8,100,8,'#D6E1FB')}${rect(x+6,P-64,88,56,'#fff')}${[0,1,2,3].map(i=>rect(x+13+i*22,P-60,8,52,c)).join('')}<path d="M${x-2} ${P-64}L${x+50} ${P-94}L${x+102} ${P-64}Z" fill="#F4F7FF"/><circle cx="${x+50}" cy="${P-75}" r="6" fill="${c}"/></g>`
 const L=26,R=354
 let s=cloud(4,.9,-4,40)+cloud(40,.6,-26,50)+far('#5C86F0',.45)+rect(-600,P,1700,12,'#C9D8FB')+ground('#16336F')
 s+=`<g fill="#7E9BE6"><g class="road">${Array.from({length:26},(_,i)=>rect(-120+i*40,212,20,2.5,'#7E9BE6')).join('')}</g></g>`
 s+=bank(L,'#9DB4E8')+bank(R,'#D9A323')
 s+=`<g opacity="0" ${anim('btg',T,[[[0,.67],'opacity:0'],[[.72,.92],'opacity:1'],[[.96,1],'opacity:0']])}><circle cx="${R+50}" cy="${P-118}" r="14" fill="#F5D477"/><path d="M${R+44} ${P-118}l5 5 8-9" fill="none" stroke="#061B42" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`
 const hx=146
 s+=`<g ${anim('bth',T,[[0,mv(0,0,1)],[.24,mv(0,0,1)],[.275,mv(0,-22,1)],[.31,mv(0,-3,1)],[.34,mv(0,-3,1)],[.62,mv(D,-3,1)],[.65,mv(D,-3,1)],[.68,mv(D,-22,1)],[.715,mv(D,0,1)],[.93,mv(D,0,1)],[.955,mv(D,0,0)],[.956,mv(0,0,0)],[1,mv(0,0,1)]])}>${rect(hx+4,P-24,30,24,'#fff')}<path d="M${hx-1} ${P-23}L${hx+19} ${P-41}L${hx+39} ${P-23}Z" fill="#EE6A45"/>${rect(hx+14,P-14,10,14,'#17397D')}</g>`
 s+=`<g transform="translate(-300 0)"><g ${anim('btt',T,[[[0,.02],mv(130,0)],[.22,mv(436,0)],[.34,mv(436,0)],[.62,mv(436+D,0)],[.74,mv(436+D,0)],[[.94,1],mv(980,0)]])}>${rect(0,183,62,8,'#F5D477',2)}<path d="M64 162h18l12 14v17H64z" fill="#F5D477"/><path d="M69 166h11l8 10H69z" fill="#17397D"/>${[15,80].map(c=>`<g class="wheel"><circle cx="${c}" cy="195" r="8" fill="#061B42"/><path d="M${c-5} 195h10M${c} 190v10" stroke="#C9D8FB" stroke-width="2"/></g>`).join('')}</g></g>`
 return s},
/* the boundary is drawn, then the sign goes up */
'Plot'(){const T=9,pts=[[104,G],[160,136],[320,136],[376,G]]
 let s=`<circle class="sun" cx="372" cy="78" r="26" fill="#F5D477"/>`+cloud(6,.9,-14,44)+cloud(44,.6,-32,54)+`<path d="M-300 150Q-60 96 120 138T480 126T900 140V220H-300Z" fill="#2F7D5B" opacity=".75"/>`+rect(-600,146,1700,90,'#3F9A70')
 s+=`<path d="M${pts.map(p=>p.join(' ')).join('L')}Z" fill="#8CC79B" ${anim('pf',T,[[[0,.3],'opacity:0'],[[.42,.92],'opacity:1'],[[.97,1],'opacity:0']])}/>`
 s+=`<path d="M${pts.map(p=>p.join(' ')).join('L')}Z" pathLength="100" stroke-dasharray="100" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round" ${anim('pl',T,[[[0,.03],'stroke-dashoffset:100;opacity:1'],[.4,'stroke-dashoffset:0;opacity:1'],[.92,'stroke-dashoffset:0;opacity:1'],[.97,'stroke-dashoffset:0;opacity:0'],[1,'stroke-dashoffset:100;opacity:0']])}/>`
 pts.forEach(([x,y],i)=>{const t=.03+[0,.1,.2,.3][i];s+=`<g ${anim('pp'+i,T,[[[0,t],mv(0,-18,0)],[t+.04,mv(0,0,1)],[.92,mv(0,0,1)],[[.97,1],mv(0,0,0)]])}>${rect(x-3.5,y-24,7,27,'#F5D477',1)}</g>`})
 s+=`<g ${anim('ps',T,[[[0,.42],mv(0,-60,0)],[.5,mv(0,4,1)],[.53,mv(0,0,1)],[.92,mv(0,0,1)],[[.97,1],mv(0,0,0)]])}>${rect(237,118,6,52,'#fff')}${rect(192,84,96,38,'#fff',5)}<text x="240" y="109" text-anchor="middle" font-family="Anek Latin, Space Grotesk" font-weight="600" font-size="17" fill="#061B42">Your plot</text></g>`
 return s+tree(62,1)+tree(424,1.1,-1.8)+tree(462,.8,-.9)},
/* the crane lifts each floor into place */
'Plot + Construction'(){const T=14,X=126,W=122,PX=318,BX=X+W/2,C=.27,up=84
 let s=cloud(2,.8,-10,48)+cloud(60,.6,-34,56)+far('#5C86F0',.4)+floor(X,W,0,'door')+floor(X,W,1)
 const frame=i=>{const y=G-(i+1)*FH;return `<path d="M${X} ${y}h${W}v${FH}h${-W}zM${X+W/3} ${y}v${FH}M${X+2*W/3} ${y}v${FH}" fill="#D9A32333" stroke="#F5D477" stroke-width="2.5"/>`}
 const hx=[],hy=[],ld=[]
 for(let c=0;c<3;c++){const o=c*C,t=u=>o+u*C,drop=G-(2+c)*FH,f=2+c
  hx.push([t(0),mv(0,0)],[t(.24),mv(0,0)],[t(.48),mv(BX-PX,0)],[t(.78),mv(BX-PX,0)],[t(.94),mv(0,0)])
  hy.push([t(0),mv(0,G)],[t(.24),mv(0,up)],[t(.48),mv(0,up)],[t(.68),mv(0,drop)],[t(.71),mv(0,drop)],[t(.79),mv(0,up)],[t(.88),mv(0,up)])
  ld.push([t(0)+.001,'opacity:1'],[t(.69),'opacity:1'],[t(.695),'opacity:0'],[t(1)-.001,'opacity:0'])
  s+=`<g ${anim('cf'+c,T,[[[0,t(.69)],'opacity:0'],[[t(.695),.95],'opacity:1'],[[.985,1],'opacity:0']])}>${frame(f)}<g ${anim('cs'+c,T,[[[0,.84+c*.02],'opacity:0'],[[.87+c*.02,1],'opacity:1']])}>${floor(X,W,f)}</g></g>`}
 hx.push([1,mv(0,0)]);hy.push([3*C,mv(0,up)],[.95,mv(0,up)],[1,mv(0,G)]);ld.push([.995,'opacity:0'],[1,'opacity:1'])
 s+=`<g stroke="#F5D477" fill="none"><path d="M372 ${G}V34M386 ${G}V34" stroke-width="2.5"/><path d="${Array.from({length:8},(_,i)=>`M372 ${G-i*20}L386 ${G-20-i*20}`).join('')}" stroke-width="1.5"/><path d="M150 34H424M379 10L160 34M379 10L424 34M379 10V34" stroke-width="2.5"/></g>${rect(402,34,20,16,'#D9A323',2)}`
 s+=`<clipPath id="lk-crane-clip"><rect x="-100" y="34" width="700" height="200"/></clipPath><g clip-path="url(#lk-crane-clip)"><g ${anim('chx',T,hx)}>${rect(PX-8,34,16,5,'#fff',1)}<g ${anim('chy',T,hy)}><path d="M${PX} -220V${-FH-12}M${PX} ${-FH-12}L${PX-W/2+6} ${-FH}M${PX} ${-FH-12}L${PX+W/2-6} ${-FH}" stroke="#fff" stroke-width="1.6" fill="none"/><g ${anim('cld',T,ld,'linear')}><path d="M${PX-W/2} ${-FH}h${W}v${FH}h${-W}zM${PX-W/6} ${-FH}v${FH}M${PX+W/6} ${-FH}v${FH}" fill="#D9A32333" stroke="#F5D477" stroke-width="2.5"/></g></g></g></g>`
 return s+tree(92,.85)+tree(444,.7,-1.2)+ground('#0B2A5E')}
}
keyframes.push(`@keyframes tw{0%,100%{opacity:.25}50%{opacity:1}}@keyframes tw2{0%,42%{opacity:1}50%,78%{opacity:0}86%,100%{opacity:1}}@keyframes drift{from{transform:translateX(-260px)}to{transform:translateX(640px)}}@keyframes sway{from{transform:rotate(-1.6deg)}to{transform:rotate(1.6deg)}}@keyframes spin{to{transform:rotate(360deg)}}@keyframes sun{from{transform:translateY(5px)}to{transform:translateY(-5px)}}
.tw{animation:tw 4s ease-in-out infinite}.tw2{animation:tw2 6s linear infinite}.drift{animation:drift 45s linear infinite}.sway{animation:sway 2.6s ease-in-out infinite alternate}.wheel{animation:spin 1.1s linear infinite;transform-box:fill-box;transform-origin:center}.sun{animation:sun 4s ease-in-out infinite alternate}.hlroof{transform:translateY(-132px)}.hinge{transform-box:fill-box;transform-origin:left center}
@media(prefers-reduced-motion:reduce){.scene *{animation:none!important}}`)

const markup = Object.fromEntries(Object.entries(SCENES).map(([name, draw]) => [name, draw()]))

export const SCENE_CSS = keyframes.join('')

export function getLoanScene(loanType) {
  return markup[loanType] ?? ''
}
