(() => {
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const minimal = matchMedia('(prefers-reduced-motion: reduce)');
const icons = {
 mark: '<path fill="currentColor" stroke="none" d="M1 18 7 6h5l-6 12zm8 0 6-12h5l-6 12zM17 18l4-8 2 4-2 4z"/>',
 wallet: '<path d="M20 8V6.5H5a2 2 0 0 1-.4-4L16 1v5M3 5v13a3 3 0 0 0 3 3h14v-4m1-6h-5a3 3 0 1 0 0 6h5z"/><path d="M16 14h.2"/>',
 date: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M7 15l3 3 6-5"/>',
 purpose: '<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
 down: '<path d="m5 9 7 7 7-7"/>',
 right: '<path d="m9 5 7 7-7 7"/>',
 signal:'<path d="M2 13h5l3-8 4 14 3-8 2 2h3"/>',
 arrow:'<path d="M2 12h19M14 5l7 7-7 7"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>'
};
for(const node of $$('[data-icon]')){
 node.setAttribute('aria-hidden','true');
 node.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[node.dataset.icon]+'</svg>';
}

// Guilloché lines pick up the materials in each illustration.
function decorate(){
 let paths='';
 for(let n=0;n<32;n++){
   const d='M-8 '+(102+n)+' l80 -17 51 9 77 -23 22 4 59 -35 20 9 58 -29';
   paths += '<path d="'+d+'"/>';
 }
 $('.engraving').innerHTML='<svg viewBox="0 0 340 110" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width=".62">'+paths+'</svg>';
}
decorate();

// app.js owns amounts, rates and submission. Only format the rendered quote here.
const range=$('#amount');
let frame, current;
function setCurrency(node,value){
 const currency=document.createElement('small');
 currency.textContent='NT$';
 node.replaceChildren(currency,document.createTextNode(' '+value));
}
function update(first){
 const progress=(range.valueAsNumber-Number(range.min))/(Number(range.max)-Number(range.min));
 range.style.setProperty('--progress',progress*100+'%');
 document.documentElement.style.setProperty('--position',progress);
 range.setAttribute('aria-valuetext','新台幣 '+range.valueAsNumber.toLocaleString('zh-TW')+' 元');
 setCurrency($('#amount-value'),range.valueAsNumber.toLocaleString('zh-TW'));
 const dst=$('#payment');
 const value=Number(dst.textContent.replace(/[^0-9]/g,''));
 cancelAnimationFrame(frame);
 const start=current??value, time=performance.now();
 function roll(now){
   const t=first||minimal.matches?1:Math.min(1,Math.max(0,(now-time)/240));
   current=start+(value-start)*(1-Math.pow(1-t,3));
   setCurrency(dst,Math.round(current).toLocaleString('zh-TW'));
   if(t<1)frame=requestAnimationFrame(roll);
 }
 roll(time);
 if(!first)document.dispatchEvent(new CustomEvent('reprice',{detail:{progress}}));
}
range.addEventListener('input',()=>update(false));
for(const b of $$('[data-term]'))b.addEventListener('click',()=>{
 update(false);
 if(!minimal.matches&&b.animate){
  b.animate([{transform:'scale(.92)'},{transform:'scale(1.04)'},{transform:'none'}],{duration:290});
  $('.engraving').animate([{translate:'0 0'},{translate:'-2% -8%'},{translate:'0 0'}],{duration:550});
 }
});
update(true);
for(const [id,selector] of [['#costs','#detail'],['#uses','#purpose']]){
 const modal=$(id);
 const close=()=>modal.close?modal.close():modal.removeAttribute('open');
 $(selector).onclick=()=>modal.showModal?modal.showModal():modal.setAttribute('open','');
 modal.querySelector('.dialog-head button').onclick=close;
 modal.addEventListener('click',e=>{
  if(e.target!==modal)return;
  const box=modal.getBoundingClientRect();
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)close();
 });
 for(const choice of modal.querySelectorAll('.purposes button')){
  choice.addEventListener('click',()=>{$('#purpose-value').textContent=choice.textContent;close()});
 }
}
})();

(() => {
'use strict';
const art=document.querySelector('.art');
const img=art.querySelector('img'),canvas=art.querySelector('canvas');
const g=canvas.getContext('2d',{alpha:false});
if(!g||!window.IntersectionObserver||!img.decode)return;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const {sin,cos,PI,pow}=Math, W=390,H=195;
let phase=0, last=-1, token, onScreen=false, loaded=false;
let px=0, py=0, mx=0, my=0, energy=0, amount=0, goal=0;
const scale=2;
g.scale(scale,scale);
const hero=document.querySelector('header');
function follow(e){
 const b=hero.getBoundingClientRect();
 mx=(e.clientX-b.left)/b.width-.5;
 my=(e.clientY-b.top)/b.height-.5;
}
hero.addEventListener('pointermove',follow);
hero.addEventListener('pointerleave',()=>{mx=my=0;});
hero.addEventListener('pointerdown',e=>{follow(e);energy=1});
document.addEventListener('reprice',e=>{energy=1;goal=e.detail.progress});
function halo(x,y,r,color){
 const grad=g.createRadialGradient(x,y,0,x,y,r);
 grad.addColorStop(0,color);grad.addColorStop(1,'#fff0');
 g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);
}
function sparkle(x,y,r){
 if(r<.5)return;
 halo(x,y,r*1.95,'#fffffff0');
 g.fillStyle='white';g.beginPath();
 g.moveTo(x,y-r);
 g.quadraticCurveTo(x,y,x+r*.85,y);
 g.quadraticCurveTo(x,y,x,y+r);
 g.quadraticCurveTo(x,y,x-r*.85,y);
 g.quadraticCurveTo(x,y,x,y-r);
 g.fill();
}
function valley(t){
 halo(282,52,58+sin(t*2)*9,'#ffebad96');
 g.save();g.scale(1,.26);
 for(let i=0;i<7;i++){
  halo(241+sin(t*.56+i*1.7)*90,302+i*58,70+(i%2)*20,'#fffef5ae');
 }
 g.restore();
 g.lineWidth=1.22;g.strokeStyle='#2b4d43cf';
 const p=(t*.091+.21)%1;
 g.globalAlpha=sin(PI*p);
 for(const [x,y,s] of [[0,0,5],[14,5,4],[23,-5,3.3],[-16,-7,3.3]]){
  g.save();g.translate(176+233*p+x,26+sin(t*.91)*6+y+pow(p-.5,2)*110);
  const a=sin(t*5+x)*s*.9;
  g.beginPath();g.moveTo(-s,a);g.quadraticCurveTo(-s*.4,-2,0,0);
  g.quadraticCurveTo(s*.3,-2,s,a);g.stroke();g.restore();
 }
 g.globalAlpha=1;
}

const glints=[[207,134],[288,105],[313,128],[365,55],[240,82]];
function paint(now){
 token=requestAnimationFrame(paint);
 if(last!==-1&&now-last<32)return;
 const dt=last===-1 ? .03 : Math.min(.09,(now-last)/1000);
 last=now;phase+=dt*(1+energy*.68);
 const t=phase;
 px+=(mx-px)*.16;py+=(my-py)*.16;amount+=(goal-amount)*.19;
 energy*=Math.exp(-3.1*dt);
 g.save();
 const x=sin(t*.61)*3, y=cos(t*.95)*2;
 g.drawImage(img,-8+x,-6+y,W+16,H+12);
 valley(t);
 glints.forEach(([x,y],i)=>{
   const f=pow((cos(i*2.81+t*2.55)+1)/2,6);
   sparkle(x,y,f*(7+2*sin(i))+energy*4);
 });
 g.restore();
 const drift=.55;
 canvas.style.transform='translate('+(px*9+sin(t)*2*drift)+'px,'+(py*9+cos(t)*2.5*drift-energy*2)+'px) scale('+(1.077+amount*.042+energy*.016)+')';
 art.classList.add('ready');
}
function refresh(){
 cancelAnimationFrame(token);last=-1;
 if(!loaded||reduce.matches){art.classList.remove('ready');return}
 if(onScreen&&!document.hidden)token=requestAnimationFrame(paint);
}
new IntersectionObserver(entries=>{onScreen=entries[0].isIntersecting;refresh()}).observe(hero);
if(reduce.addEventListener)reduce.addEventListener('change',refresh);
document.addEventListener('visibilitychange',refresh);
img.decode().then(()=>{loaded=true;refresh()}).catch(()=>{});
})();
