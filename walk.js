'use strict';
const el=id=>document.getElementById(id),canvas=el('world'),views=el('views'),choose=el('choose'),stick=el('stick'),sheet=el('sheet'),player=el('player'),video=document.querySelector('video');
const presets=[
 ['扶梯口',5.22,-15.68,6.99,1.42,6,10.06,64],
 ['餐桌旁',-9.48,-18.66,6.85,-3,1,10.44,64],
 ['街机厅',1.88,-19.88,6.89,4.58,-20.88,6.74,68],
 ['红栏杆',12.83,-15.56,6.96,3,1,9.45,64],
 ['一楼',1.36,-1.58,1.61,-8.28,3.75,5,63],
 ['吊旗间',7.4,-5.44,14.53,-3.6,4,12.36,68],
 ['屋架下',-6,-6.3,21.97,2,2,6,68]
];
let eye,yaw,pitch,fov,walking=false,index=0,keys={},joy=[0,0],vertical=0,drag=null,last=0,stamp=0,dirty=true;
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
function notice(msg,ms=3200){el('hint').textContent=msg;el('hint').style.opacity=1;clearTimeout(stamp);stamp=setTimeout(()=>el('hint').style.opacity=0,ms)}
function mode(w){
 walking=w;el('mode').querySelector('span').textContent=w?'步行':'飞行';el('lift').hidden=w;
}
function pick(i){
 index=i;const [label,x,y,z,u,v,w,a]=presets[i];eye=[x,y,z];yaw=Math.atan2(u-x,v-y);pitch=Math.atan2(w-z,Math.hypot(u-x,v-y));fov=a;
 if(i>4)mode(false);if(walking&&i===0){yaw=0;pitch=-.255;}dirty=true;
 [...views.children].forEach((b,j)=>b.classList.toggle('sel',i===j));choose.textContent=label+'  ﹀';views.classList.remove('open');
}
presets.forEach(([name],i)=>{let b=document.createElement('button');b.textContent=name;b.onclick=()=>pick(i);views.append(b)});
choose.onclick=()=>{views.classList.toggle('open');el('hint').style.opacity=0};
el('home').onclick=()=>{mode(false);pick(0)};
el('hide').onclick=()=>document.body.classList.toggle('clean');
el('mode').onclick=()=>{
 if(!walking){
  let z=surface(...eye);if(z==null||Math.abs(z+1.6-eye[2])>1.95){pick(0);notice('已回到二楼扶梯口，向前可下楼')}
  else{eye[2]=z+1.6;notice('步行中 · 对准扶梯中央前进可换层')}
 }else notice('自由飞行 · 可以升降和越过栏杆');mode(!walking);if(walking&&index===0&&Math.hypot(eye[0]-5.22,eye[1]+15.68)<.1){yaw=0;pitch=-.255}dirty=true
};
function reset(){keys={};vertical=0;joy=[0,0];stick.firstElementChild.style.transform='';drag=null}
function close(){sheet.hidden=player.hidden=true;video.pause();reset();if(location.hash==='#film')history.replaceState(null,'',location.pathname+location.search);dirty=true}
function movie(){reset();player.hidden=false;video.play().catch(()=>{})}
el('movie').onclick=movie;el('help').onclick=()=>{reset();sheet.hidden=false};
for(const b of document.querySelectorAll('.close'))b.onclick=close;
sheet.onclick=e=>{if(e.target===sheet)close()};
addEventListener('blur',reset);addEventListener('keydown',e=>{
 if(e.key==='Escape'){close();document.body.classList.remove('clean');views.classList.remove('open')}
 if(!sheet.hidden||!player.hidden)return;
 const k=e.key.toLowerCase();keys[k]=1;
 if(!e.repeat&&k==='h')el('hide').click();
 if(/^[1-7]$/.test(k))pick(+k-1);
 if(k.startsWith('arrow'))e.preventDefault();
});
addEventListener('keyup',e=>delete keys[e.key.toLowerCase()]);
canvas.onpointerdown=e=>{if(drag)return;views.classList.remove('open');canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId,d:0}};
canvas.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return;
 let dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.d+=Math.hypot(dx,dy);
 const s=fov*.022/Math.min(innerWidth,innerHeight);
 yaw-=dx*s;pitch=clamp(pitch+dy*s,-1.535,1.535);dirty=true;
};
canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId){if(drag.d<5)document.body.classList.remove('clean');drag=null}};
canvas.onwheel=e=>{e.preventDefault();fov=clamp(fov+e.deltaY*.034,34,88);dirty=true};
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)};
stick.onpointermove=e=>{
 if(!stick.hasPointerCapture(e.pointerId))return;
 let r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,l=Math.max(r.width*.31,Math.hypot(x,y));
 joy=[x/l,-y/l];stick.firstElementChild.style.transform='translate('+joy[0]*31+'px,'+(-joy[1]*31)+'px)';
};
stick.onlostpointercapture=()=>{joy=[0,0];stick.firstElementChild.style.transform=''};
for(let [id,d] of [['higher',1],['lower',-1]]){let b=el(id);b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);vertical=d};b.onlostpointercapture=()=>vertical=0}
const H=5.35;
function surface(x,y,z){
 const foot=z-1.6,l=Math.max(0,Math.min(3,Math.round(foot/H)));
 for(let s of [1,-1]){
  for(let [a,b,top] of [[6,-14,1],[19.72,-14,3],[19.72,0,2]]){
   const dx=Math.abs(s*x-a),u=s*y-b;
   if(dx<1.49&&u>-.36&&u<12.36&&Math.abs(dx-.86)<.6){
    const h=H*(top-clamp((u-1)/10,0,1));if(Math.abs(h-foot)<.62)return h;
   }
  }
  if(l===2&&s*x>17.96&&s*x<22.35&&Math.abs(y)<1.85)return l*H;
  if(l===1&&s*x>17.96&&s*x<22.35&&s*y>=12&&s*y<=14.4)return H;
 }
 if(Math.abs(x)>27.5||Math.abs(y)>(l===1&&Math.abs(x)<15.9&&y<0?22.69:19.52))return null;
 if(l>0&&Math.abs(x)<22.19&&Math.abs(y)<14.19)return null;
 if(l===1){
  for(const [a,b,w,d] of [[-3.42,-14.91,.8,1.04],[1.47,-14.91,.8,1.04],[.45,-16.46,.55,.36],[3.53,-14.5,.69,.52],[4.53,-21.85,2.12,.89],[-10.22,-19.38,4.7,.41],[-10.21,-15.47,4.89,.67],[-10.21,-17.83,4.89,.67],[17.39,-15.53,1.56,.73]]){
   if(Math.abs(x-a)<w&&Math.abs(y-b)<d)return null;
  }
 }
 if(l===0){
  for(let [a,b] of [[0,-6],[-14,-7],[14,6]])if(Math.abs(x-a)<2.88&&Math.abs(y-b)<1.93)return null;
 }
 return l*H;
}
function move(dt){
 let a=joy[0]+(keys.d||keys.arrowright||0)-(keys.a||keys.arrowleft||0),b=joy[1]+(keys.w||keys.arrowup||0)-(keys.s||keys.arrowdown||0);
 let dz=vertical+(keys.e||0)-(keys.q||0);if(!a&&!b&&!dz)return;
 let scale=dt*(keys.shift?7.6:walking?2.38:3.55)/Math.max(1,Math.hypot(a,b)),s=Math.sin(yaw),c=Math.cos(yaw);
 let dx=(a*c+b*s)*scale,dy=(b*c-a*s)*scale;
 if(walking){
  for(let [u,v] of [[dx,0],[0,dy]]){
   let x=eye[0]+u,y=eye[1]+v,h=surface(x,y,eye[2]);if(h!=null&&Math.abs(h+1.6-eye[2])<.46)eye=[x,y,h+1.6];
  }
 }else{
  eye=[clamp(eye[0]+dx,-27.36,27.36),clamp(eye[1]+dy,-22.93,19.58),clamp(eye[2]+dz*scale,.42,23.7)];
 }
 dirty=true
}
pick(0);addEventListener('resize',()=>dirty=true);
if(location.hash==='#film')movie();
addEventListener('hashchange',()=>{if(location.hash==='#film')movie()});
canvas.addEventListener('webglcontextrestored',()=>location.reload());
loadWorld(canvas).then(draw=>{
 el('loading').hidden=true;
 if(player.hidden)notice(matchMedia('(pointer:coarse)').matches?'左手摇杆移动 · 右手滑动环顾 · 箭头升降':'拖动环顾　WASD 移动　E 升 Q 降　H 隐藏界面',4800);
 let shown=-500;
 function tick(ms){
  if(sheet.hidden&&player.hidden){
   move(Math.min(.06,(ms-last)/1000));
   if(dirty||ms-shown>85){draw(ms/1000,eye,yaw,pitch,Math.min(94,fov+(innerWidth<innerHeight?20:0)));dirty=false;shown=ms}
  }
  last=ms;requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
}).catch(e=>{console.error(e);el('loading').textContent='场景载入失败，请刷新页面或点击右上角观看短片。'+e.message});
