'use strict';
const $=id=>document.getElementById(id)
const overlay=$('overlay'),panel=$('panel'),hud=$('hud'),pad=$('pad'),stick=$('stick'),canvas=$('world')
let saved=null,match,mode='menu',ctx,soundOn=true,vibrate=true,autoCam=true
const native=window.webkit?.messageHandlers
try{saved=JSON.parse(window.b3Saved?new TextDecoder().decode(Uint8Array.from(atob(window.b3Saved),c=>c.charCodeAt(0))):localStorage.getItem('botanika3d')||'null')}catch{}
let saveError=false
window.saveFailed3d=()=>{saveError=true}
function persist(data){
 saveError=false
 saved=data?JSON.parse(JSON.stringify(data)):null
 try{const json=JSON.stringify(saved)
 if(native?.matchSave)native.matchSave.postMessage(json)
 else localStorage.setItem('botanika3d',json)
 }catch{window.saveFailed3d()}
}
function sound(key){
 if(vibrate&&key==='hit'&&match?.turn===0){navigator.vibrate?.(12);native?.tap3d?.postMessage(1)}
 if(!ctx||!soundOn)return
 const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime
 const freq={hit:335,glass:970,point:530,floor:190}[key]
 osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(key==='glass'?650:freq*.34,t+.075)
 gain.gain.setValueAtTime(.14,t);gain.gain.exponentialRampToValueAtTime(.001,t+.13)
 osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(t+.14)
}
const action=(id,label,primary=false)=>'<button data-act="'+id+'" class="'+(primary?'prime':'')+'">'+label+'</button>'
function modal(title,body){
 hud.hidden=true;overlay.hidden=false
 panel.innerHTML='<div class="brand">BOTANIKA &nbsp; / &nbsp; PADEL 3D</div><h1>'+title+'</h1>'+body+'<a href="index.html">На главную</a>'
}
const settings=()=>'<div class="row"><select aria-label="Сложность" id="level"><option>Новичок</option><option selected>Клуб</option><option>Профи</option></select><select id="side" aria-label="Позиция"><option>Справа</option><option>Слева</option></select></div>'
function menu(){
 mode='menu'
 modal('Матч 2×2','<p>Ты и напарник против двух соперников. До 7 очков с преимуществом в два.</p>'+(saved?action('continue','Продолжить · '+saved.scores.join(' : '),true):'')+settings()+action('start',saved?'Новый матч':'Выйти на корт',!saved)+'<div class="row">'+action('practice','Тренировка')+action('guide','Управление')+'</div>')
}
function options(){return '<div class="row">'+action('sound',soundOn?'Звук ✓':'Без звука')+action('vib',vibrate?'Отклик ✓':'Отклик выкл.')+'</div>'+action('camera',autoCam?'Камера · плавная':'Камера · статичная')}
function pause(){
 if(!['game','pause','count'].includes(mode))return
 mode='pause';resetControls()
 modal('Пауза','<p>Движение слева. Справа коснись «Удар» или проведи в сторону цели.</p>'+action('resume','Продолжить',true)+options()+action('menu','К выбору матча'))
}
function run(s){
 match=new BotanikaMatch(s,sound,persist)
 if(!s.training)persist(match.state)
 mode='game';hud.hidden=false;overlay.hidden=true;resetControls()
}
let countdown=0,config
panel.onclick=e=>{
 const a=e.target.dataset.act;if(!a)return
 try{ctx??=new AudioContext();ctx.resume()}catch{}
 if(a==='menu')menu()
 if(a==='guide')modal('Как играть','<p>Оттяни мяч назад. Угол задаёт направление, длина — силу. Двигай ↕ вверх или вниз для изменения дуги. Точку приземления можно перетащить в квадрате подачи. Отпусти и нажми «Подать».<br>Слева — движение. Без джойстика игрок сам подходит к мячу. Ты отмечен кольцом.</p><p>Когда увидишь «Бей!», коснись удара или веди палец от кнопки к цели. Длина задаёт силу. Подсветка подсказывает подходящий удар. Выбор остаётся за тобой.</p><p>Прямой — после отскока. Воллей — с лёта перед собой. Срезка — низко и с обратным вращением. Свеча — за спины соперников. Бандеха — контролируемый удар сверху. Смэш — атака высокого мяча у сетки.</p><p>На ПК — WASD — движение. Пробел — прямой, V — воллей, K — срезка, L — свеча, B — бандеха, M — смэш. Стрелки — направление, Shift — усиление. Esc — пауза.</p>'+action('menu','Понятно',true))
 if(a==='start'||a==='practice'){
   config={level:$('level').selectedIndex,wing:$('side').selectedIndex?-1:1,training:a==='practice',drill:0}
   if(saved&&a==='start')modal('Новый матч?','<p>Незавершённый тай-брейк будет заменён.</p>'+action('replace','Начать заново',true)+action('menu','Отмена'))
   else run(config)
 }
 if(a==='replace')run(config)
 if(a==='continue'&&saved)run(saved)
 if(a==='again'){const {level,wing,training}=match.state;run({level,wing,training,drill:0})}
 if(a==='resume'){mode='count';countdown=3;overlay.hidden=true;hud.hidden=false}
 if(a==='sound'){soundOn=!soundOn;pause()}
 if(a==='vib'){vibrate=!vibrate;pause()}
 if(a==='camera'){autoCam=!autoCam;pause()}
}
$('pause').onclick=pause
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
let serve={width:2.55,arc:0,depth:5.6},revision=0
function tune(){
 $('pct').textContent=$('power').value+'%'
 revision++
}
$('power').oninput=tune
tune()
function serveReady(){return match.mode==='ready'&&match.srv===0}
function shoot(kind,aim,force){
 if(serveReady())match.gesture('drive',0,Number($('power').value)/100,serve)
 else match.gesture(kind,aim,force)
}
let drag=null,mover=null,keys=new Set()
function resetControls(){
 drag=null;mover=null;keys.clear();match.joy={x:0,z:0};stick.firstChild.style.transform='';$('aim').style.width='0'
}
function move(e){
 const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2,d=Math.max(34,Math.hypot(x,z))
 match.joy={x:x/d,z:z/d}
 stick.firstChild.style.transform='translate('+x/d*30+'px,'+z/d*30+'px)'
}
stick.onpointerdown=e=>{if(mode!=='game')return;stick.setPointerCapture(e.pointerId);mover=e.pointerId;move(e)}
stick.onpointermove=e=>{if(e.pointerId===mover)move(e)}
stick.onpointerup=stick.onpointercancel=e=>{if(e.pointerId===mover){mover=null;match.joy={x:0,z:0};stick.firstChild.style.transform=''}}
pad.onpointerdown=e=>{
 if(drag||!e.target.dataset.shot||mode!=='game')return
 pad.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,kind:e.target.dataset.shot}
}
pad.onpointermove=e=>{
 if(drag?.id!==e.pointerId)return
 const x=e.clientX-drag.x,y=e.clientY-drag.y
 if(serveReady())return
 text('status',shotButtons.find(btn=>btn.dataset.shot===drag.kind).textContent+' · '+Math.min(100,Math.round(Math.hypot(x,y)/.9))+'%')
 Object.assign($('aim').style,{left:drag.x+'px',top:drag.y+'px',width:Math.min(90,Math.hypot(x,y))+'px',transform:'rotate('+Math.atan2(y,x)+'rad)'})
}
pad.onpointerup=e=>{
 if(drag?.id!==e.pointerId)return
 const x=e.clientX-drag.x,y=e.clientY-drag.y,d=Math.hypot(x,y)
 shoot(drag.kind,d<10?0:x/Math.max(28,d*.67),d<10?.47:d/90)
 drag=null;$('aim').style.width='0'
}
pad.onpointercancel=resetControls
const bindings={Space:'drive',KeyV:'volley',KeyK:'slice',KeyL:'lob',KeyB:'bandeja',KeyM:'smash'}
const shotButtons=Array.from(pad.querySelectorAll('button'))
window.addEventListener('keydown',e=>{
 if(e.code==='Escape')pause()
 if(mode!=='game')return
 keys.add(e.code)
 if(!e.repeat&&bindings[e.code]){
 e.preventDefault();shoot(bindings[e.code],Number(keys.has('ArrowRight'))*.74-Number(keys.has('ArrowLeft'))*.74,keys.has('ShiftLeft')?.92:.5)
 }
})
window.addEventListener('keyup',e=>keys.delete(e.code))
function text(id,v){if($(id).textContent!==v)$(id).textContent=v}
const drills=['Подай по диагонали','Отбей мяч','Сыграй после стекла','Отправь свечу']
function display(){
 const m=match,s=m.state,[a,b]=s.scores
 if(m.mode==='over'){
 mode='end'
 modal(s.training?'Отлично!':a>b?'Победа!':'Матч окончен',s.training?'<p>Четыре упражнения пройдены.</p>'+action('menu','К матчу',true):'<h1>'+a+' : '+b+'</h1><p>Твои удары · '+s.hits+'<br>Лучшая серия · '+s.best+' ударов</p><p>'+Object.entries(s.errors).map(([k,v])=>k+' · '+v).join('<br>')+'</p>'+action('again','Реванш',true)+action('menu','К выбору матча'))
 return
 }
 $('serve').hidden=!serveReady()
 hud.classList.toggle('serving',serveReady())
 text('us',a);text('them',b)
 const left=m.plan?m.plan.t-m.elapsed:9
 let msg=m.mode==='ready'?(m.srv===0?(s.second?'Вторая подача':'Твоя подача'):'Подача '+(m.srv===1?'напарника':'соперника')):m.mode==='result'?m.result:m.mode==='toss'?'Подача':m.turn===0?(left<.28?'Бей!':m.hint||'Твой мяч'):m.turn===1?'Напарник':''
 if(mode==='count')msg=String(Math.ceil(countdown))
 text('hint',msg);if(!drag||serveReady())text('status',saveError?'Ошибка сохранения':m.mode==='result'&&m.hint?m.hint:s.training&&s.drill===0&&serveReady()?'Тяни мяч назад · ↕ высота':s.training?drills[s.drill]+' · '+(s.done||0)+'/3':m.mode==='ready'&&m.srv===0?'Тяни назад по диагонали · ↕ высота':'')
 text('hit',m.mode==='ready'&&m.srv===0?'Подать':'Прямой')
 const contact=m.mode==='play'&&m.turn===0?m.plan?.b:null
 const suggestion=!contact?'':s.training&&s.drill===3?'lob':
   contact.y>2.08&&Math.abs(contact.z)<5?'smash':contact.y>1.68?'bandeja':
   contact.y<.64?'slice':!contact.bounces&&contact.y>.96?'volley':'drive'
 for(const btn of shotButtons){
   const selected=btn.dataset.shot===suggestion
   btn.classList.toggle('suggest',selected)
   btn.classList.toggle('now',selected&&msg==='Бей!')
 }
}
function init(){
 const T=THREE,r=new T.WebGLRenderer({canvas,antialias:true}),scene=new T.Scene(),camera=new T.PerspectiveCamera(49,1,.08,120)
 buildStadium(scene,r)
 const actors=[0,1,2,3].map(i=>buildAthlete(scene,i))
 const ball=new T.Mesh(new T.SphereGeometry(.118,18,12),new T.MeshBasicMaterial({color:0xe8ff32}))
 const border=new T.Mesh(new T.SphereGeometry(.135,16,12),new T.MeshBasicMaterial({color:0x394919,side:T.BackSide}));ball.add(border)
 const disc=(geo,color,opacity)=>{const a=new T.Mesh(geo,new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false}));a.rotation.x=-Math.PI/2;scene.add(a);return a}
 const ring=disc(new T.RingGeometry(.53,.61,36),0xe2ff40,1),shadow=disc(new T.CircleGeometry(.15,16),0x071410,.65)
 scene.add(ball)
 const target=disc(new T.RingGeometry(.28,.44,40),0xe2ff40,1)
 const route=new T.Line(new T.BufferGeometry(),new T.LineDashedMaterial({color:0xf2ff80,dashSize:.21,gapSize:.13,depthTest:false,transparent:true}))
 route.renderOrder=10;scene.add(route)
 let drawn=''
 const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),0)
 let cue=null,bendPoint=null
 const project=p=>{
   const v=new T.Vector3(p.x,p.y,p.z).project(camera)
   return {x:(1+v.x)*innerWidth/2,y:(1-v.y)*innerHeight/2}
 }
 function position(id,pos){Object.assign($(id).style,{left:pos.x+'px',top:pos.y+'px'})}
 function aimAt(e,limit){
   ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
   const point=ray.ray.intersectPlane(plane,new T.Vector3())
   if(!point||(!limit&&(point.z>0||point.z< -7.5||point.x*match.box>.15||Math.abs(point.x)>5.5)))return false
   serve.width=Math.min(4.78,Math.max(.18,-point.x*match.box))
   serve.depth=Math.min(6.83,Math.max(1.7,-point.z));tune()
   return true
 }
 function release(){cue=null;$('pull').hidden=true}
 hud.addEventListener('pointerdown',e=>{
   if(cue||mode!=='game'||!serveReady()||e.target.closest('button,#serve,#pad'))return
   const x=e.clientX,y=e.clientY,mid=project(bendPoint||match.ball)
   const type=Math.hypot(x-mid.x,y-mid.y)<22?'bend':aimAt(e,false)?'target':'pull'
   cue={id:e.pointerId,x,y,type,arc:serve.arc}
   hud.setPointerCapture(e.pointerId)
 })
 hud.addEventListener('pointermove',e=>{
   if(cue?.id!==e.pointerId||mode!=='game'||!serveReady())return
   const dx=e.clientX-cue.x,dy=e.clientY-cue.y
   if(cue.type==='target'){aimAt(e,true);return}
   if(cue.type==='bend'){
     serve.arc=Math.max(-1,Math.min(1,cue.arc-dy/52));tune();return
   }
   const length=Math.hypot(dx,dy)
   if(length<4)return
   const {power,width}=match.pull(dx,dy,innerHeight,serve.depth)
   serve.width=width
   $('power').value=Math.round(power*100)
   const origin=project(match.ball)
   position('pull',origin);$('pull').hidden=false
   Object.assign($('pull').style,{width:Math.min(length,105)+'px',transform:'rotate('+Math.atan2(dy,dx)+'rad)'})
   tune()
 })
 for(const event of ['pointerup','pointercancel','lostpointercapture'])hud.addEventListener(event,e=>{if(cue?.id===e.pointerId)release()})
 let last=0,acc=0,zoom=0,wide=innerWidth>innerHeight
 let rendered=''
 function resize(){
  rendered=''
  const ratio=innerWidth/innerHeight
  if(wide!==(ratio>1))pause()
  wide=ratio>1
  camera.aspect=ratio;r.setPixelRatio(Math.min(1.6,devicePixelRatio));r.setSize(innerWidth,innerHeight,false)
 }
 resize();window.addEventListener('resize',resize)
 canvas.onwebglcontextlost=e=>{e.preventDefault();pause();modal('Графика на паузе','<p>Перезапусти корт. Счёт завершённых очков сохранён.</p><a href="play.html">Перезапустить</a>')}
 match=new BotanikaMatch();menu()
 function frame(time){
 const dt=Math.min(.09,(time-last)/1000);last=time
 if(rendered===mode&&mode!=='game'&&mode!=='count'){requestAnimationFrame(frame);return}
 rendered=mode
 if(mode==='count'){countdown-=dt;if(countdown<=0)mode='game'}
 if(mode==='game'){
 if(mover===null)match.joy={x:Number(keys.has('KeyD'))-Number(keys.has('KeyA')),z:Number(keys.has('KeyS'))-Number(keys.has('KeyW'))}
 acc+=dt
 while(acc>=1/120){match.tick(1/120);acc-=1/120}
 }
 const m=match,b=m.ball,q=m.players[0]
 if(mode==='game'||mode==='count')display()
 route.visible=target.visible=mode==='game'&&serveReady()
 if(route.visible&&drawn!==revision+':'+m.box){
  drawn=revision+':'+m.box
  const path=m.preview({...serve,power:Number($('power').value)/100})
  route.geometry.dispose()
  route.geometry=new T.BufferGeometry().setFromPoints(path)
  route.computeLineDistances()
  bendPoint=path[Math.floor(path.length*.4)]
  target.position.copy(path[path.length-1])
 }
 for(const p of m.players){
  const sw=p.swing,phase=sw?.at==null?-1:.5+(m.time-sw.at)/.32,hit=sw?.b||b
  actors[p.i].update(p.x,p.z,p.vx,p.vz,phase>1?-1:phase,sw?.kind||'drive',hit.x,hit.y,hit.z,m.time)
 }
 ring.position.set(q.x,.035,q.z);ball.position.set(b.x,b.y,b.z);shadow.position.set(b.x,.038,b.z)
 shadow.material.opacity=.7/(1+.24*b.y)
 const portrait=camera.aspect<1
 zoom+=(Math.max(0,b.y-2)*(autoCam?1:0)-zoom)*Math.min(1,dt*4)
 camera.position.set(0,portrait?10:7.6,portrait?21:17.3)
 camera.fov=Math.max(portrait?54:47,2*Math.atan((portrait?.47:.61)/camera.aspect)*180/Math.PI)+zoom*3
 camera.lookAt(0,portrait?0:.65,portrait?1.8:3.1)
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
 ball.scale.setScalar(Math.max(.86,ball.position.distanceTo(camera.position)/17))
 $('bend').hidden=$('reticle').hidden=!route.visible
 if(route.visible){
   position('bend',project(bendPoint));position('reticle',project(b))
 }else if(cue)release()
 const v=new T.Vector3(q.x,2.14,q.z).project(camera)
 $('tag').style.left=((1+v.x)*50)+'%';$('tag').style.top=((1-v.y)*50)+'%'
 $('tag').hidden=mode!=='game'||m.turn!==0
 r.render(scene,camera)
 requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
}
try{init()}catch(e){console.error(e);modal('Корт недоступен','<p>Проверь поддержку WebGL и вернись в меню.</p>')}
