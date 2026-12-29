// Coordinates are metres, near court is +Z. One fixed 120 Hz clock.
(() => {
const {step,launch,strike}=PadelPhysics, clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),dist=(p,b)=>Math.hypot(p.x-b.x,p.z-b.z)
function server(n){ return [0,2,1,3][Math.floor((n+1)/2)%4] }
function won(a,b){return Math.max(a,b)>=7&&Math.abs(a-b)>=2}
class Match{
 constructor(save={},sound=()=>{},persist=()=>{}){
  this.state={scores:[0,0],level:1,wing:1,second:false,training:false,hits:0,best:0,errors:{},...save}
  this.players=[1,1,-1,-1].map((side,i)=>({side,i,wing:(i%2?-1:1)*side*(i<2?this.state.wing:1)}))
  this.ball={};this.sound=sound;this.persist=persist;this.time=0;this.joy={x:0,z:0};this.ready()
 }
 place(p,x,z){Object.assign(p,{x,z,tx:x,tz:z,vx:0,vz:0,swing:null})}
 ready(){
  const s=this.state,n=s.scores[0]+s.scores[1]
  this.feedback='';this.usedWall=false;this.n=n;this.srv=s.training?(s.drill===0?0:2):server(n)
  this.box=s.training?s.wing:(n%2?-1:1)
  this.mode='ready';this.elapsed=0;this.intent=null;this.hint='';this.result='';this.streak=0
  const p=this.players[this.srv],side=p.side,sign=this.box*side
  this.receiver=this.players.find(q=>q.side!==side&&q.wing===-sign).i
  for(const q of this.players){
    if(q===p)this.place(q,sign*2,side*7.85)
    else if(q.side===side)this.place(q,-sign*2.35,side*2.8)
    else this.place(q,q.wing*2.4,q.side*7.6)
  }
  Object.assign(this.ball,{x:p.x+.57*side,y:.88,z:p.z-.32*side,side,bounces:0,vx:0,vy:0,vz:0,serve:true})
  this.turn=p.i;this.plan=null
 }
 pull(dx,dy,height,depth){
  const length=Math.hypot(dx,dy)
  const power=Math.min(1,length/Math.min(106,height*.255))
  const slope=dx/Math.max(14,Math.abs(dy))
  // Match the angle of the projected line from ball to court for either server.
  const width=this.box*(slope*(depth+this.ball.z)*.62-this.ball.x)
  return {power,width:clamp(width,.18,4.78)}
 }
 serveTarget(cmd){
  const x=cmd.width==null?-this.box*2.55+cmd.aim*2.85:-this.box*cmd.width
  return {x,z:cmd.depth??(4.4+cmd.power*2.72)}
 }
 preview(cmd){
  const b={...this.ball,y:.04+4.1*.345-4.9*.345**2},target=this.serveTarget(cmd)
  launch(b,1,target.x,-target.z,'serve',cmd.power,cmd.arc)
  b.box=-this.box
  const path=[]
  for(let i=0;i<360;i++){
    if(i%4===0)path.push({x:b.x,y:b.y,z:b.z})
    if(step(b,1/120)||b.bounces)break
  }
  path.push({x:target.x,y:.045,z:-target.z})
  return path
 }
 gesture(kind='drive',aim=0,power=.46,settings={}){
  const cmd={kind,aim:clamp(aim,-1,1),power:clamp(power,0,1)}
  if(this.mode==='ready'&&this.srv===0){
    this.intent={...cmd,...settings};this.mode='toss';this.elapsed=0;return
  }
  if(this.mode!=='play'||this.ball.side===1)return
  if(this.turn!==0){this.hint='Мяч напарника';return}
  this.intent=cmd;this.expiry=this.time+.34
 }
 beginSwing(p,kind,b,dt=.13){
  p.swing={kind,at:this.time+dt,b:{x:b.x,y:b.y,z:b.z}}
 }
 finish(r){
  const s=this.state
  this.mode='result';this.elapsed=0;this.intent=null
  if(s.training){
    const ok=r.practice
    if(ok)s.done=(s.done||0)+1
    this.result=(ok?'Получилось!':r.reason)+' · '+(s.done||0)+'/3'
    if(s.done>=3){s.done=0;s.drill++;this.result='Упражнение пройдено'}
    if(s.drill===4){this.mode='over';this.result='Тренировка завершена'}
    return
  }
  if(r.let){this.result='Повтор подачи';return}
  if(r.fault&&!s.second){s.second=true;this.result=r.reason+' · Вторая подача'}
  else {
    const k=r.winner===1?0:1, reason=r.fault?'Двойная ошибка':r.reason
    s.scores[k]++;s.second=false
    s.best=Math.max(s.best,this.streak)
    if(k===1)s.errors[reason]=(s.errors[reason]||0)+1
    this.result=(k?'Соперники':'Ваше очко')+' · '+reason
    if(won(...s.scores))this.mode='over'
    else if((this.n+1)%6===0)this.result+=' · Смена сторон'
  }
  this.sound('point');this.persist(this.mode==='over'?null:s)
 }
 // Search the first controllable return, including a rebound behind a player.
 forecast(){
  const b={...this.ball},s=this.state,opts=[]
  if(s.training&&b.side===1){this.turn=-1;this.plan=null;this.intent=null;return}
  this.delay=[.32,.24,.18][s.level]
  const incoming=this.players.filter(p=>p.side!==b.side&&(!b.serve||p.i===this.receiver))
  for(let n=1;n<155;n++){
    const end=step(b,1/60)
    if(end){
      if(b.side===1&&!b.bounces&&end.winner===-1)opts.length=0
      break
    }
    if(s.training&&s.drill===2&&b.vz>0)continue
    if(b.side*b.z>-.3||b.y<.27||b.y>2.55||b.serve&&!b.bounces)continue
    for(const p of incoming){
      const t=n/60,x=clamp(b.x+(b.x*p.side>0?-.54:.54)*p.side,-4.55,4.55),z=p.side*clamp(Math.abs(b.z)+.38,.8,9.52)
      const reach=Math.max(0,t-(p.i===0?.08:this.delay))*5.3+.44, d=dist(p,{x,z})
      const cost=Math.max(0,d-reach)*4+t*.78+d*.23+(this.lastKind==='lob'&&!b.bounces&&b.vy<0?Math.abs(b.y-2.22)*.35-.32:Math.abs(b.y-1.08)*.36)+(b.x*p.wing<-.65?.48:0)
      opts.push({cost,t,x,z,p,b:{x:b.x,y:b.y,z:b.z,bounces:b.bounces}})
    }
  }
  this.plan=opts.sort((a,b)=>a.cost-b.cost)[0]||null
  this.turn=this.plan?.p.i??-1
  this.hint='';this.intent=null
 }
 fire(p,cmd){
  const b=this.ball,s=this.state,isServe=this.mode==='toss',ai=p.i!==0
  let kind=isServe?'serve':cmd.kind
  this.feedback=''
  if(s.training&&p.i===2){
    kind='drive'
    launch(b,p.side,s.wing*2.95,s.drill===2?9.46:5.6,kind,cmd.power)
  }else if(isServe){
    const {x,z}=ai?{x:-this.box*p.side*2.55+cmd.aim*2.85,z:4.4+cmd.power*2.72}:this.serveTarget(cmd)
    launch(b,p.side,x,-p.side*z,kind,cmd.power,cmd.arc)
    b.box=-this.box*p.side
  }else{
    const stretch=clamp((dist(p,b)-.86)*2,0,1)
    const late=clamp((this.elapsed-(this.plan?.t??this.elapsed))/.11,0,1)
    if(!ai){
      if(kind==='smash'&&b.y<2.03||kind==='bandeja'&&b.y<1.68)this.feedback='Низко для удара сверху'
      else if(kind==='volley'&&(b.y<.9||b.bounces))this.feedback='Поздно для воллея'
      else if(late>.45)this.feedback='Поздний контакт'
      else if(stretch>.6)this.feedback='Удар в растяжке'
      else if(cmd.power>.75)this.feedback='Слишком сильно'
    }
    strike(b,p.side,kind,cmd.aim,cmd.power,stretch,late)
  }
  if(!p.swing||p.swing.at<this.time-.08)this.beginSwing(p,kind,b,0)
  p.swing.kind=kind;p.swing.b={x:b.x,y:b.y,z:b.z};p.swing.at=this.time
  this.sound('hit');this.mode='play';this.elapsed=0;this.streak++;this.lastKind=kind
  if(!ai)s.hits++
  this.forecast()
 }
 move(dt){
  const b=this.ball,plan=this.plan
  for(const p of this.players){
    const manual=p.i===0&&Math.hypot(this.joy.x,this.joy.z)>.1
    if(manual){p.tx=p.x+this.joy.x*2;p.tz=p.z+this.joy.z*2}
    else if(plan?.p===p&&this.elapsed>=(p.i===0?.04:this.delay)){p.tx=plan.x;p.tz=plan.z}
    else if(this.elapsed>this.delay){
      p.tx=clamp(p.wing*2.22+b.x*.23,-4,4)
      p.tz=p.side*(b.side===p.side?(this.lastKind==='lob'||Math.abs(p.z)<5?2.45:4.7):(this.lastKind==='lob'?7.35:Math.abs(p.z)<5?3:7))
    }
    const dx=p.tx-p.x,dz=p.tz-p.z,f=Math.min(8,5.6/Math.max(.01,Math.hypot(dx,dz)))
    for(const [k,v] of [['vx',dx*f],['vz',dz*f]])p[k]+=clamp(v-p[k],-29*dt,29*dt)
    p.x=clamp(p.x+dt*p.vx,-4.65,4.65);p.z=p.side*clamp((p.z+dt*p.vz)*p.side,.59,9.57)
  }
  for(const i of [0,2]){
    const a=this.players[i],q=this.players[i+1],d=dist(a,q)
    if(d<.78){const avoid=this.turn===q.i?a:q,other=avoid===a?q:a
      avoid.x=clamp(other.x+Math.sign(avoid.x-other.x||avoid.wing)*.79,-4.65,4.65)
      if(dist(avoid,other)<.76)avoid.z=other.z-avoid.side*.8*Math.sign(Math.abs(other.z)-5)
    }
  }
 }
 tick(dt){
  this.time+=dt;this.elapsed+=dt
  const s=this.state,b=this.ball,p=this.players[this.srv]
  if(this.mode==='over')return
  if(this.mode==='result'){if(this.elapsed>1.75)this.ready();return}
  if(this.mode==='ready'){
    if(this.srv&&this.elapsed>1.2){this.intent={kind:'serve',power:.52,aim:(Math.random()-.5)*.8};this.mode='toss';this.elapsed=0}
    return
  }
  if(this.mode==='toss'){
    const t=this.elapsed
    b.y=t<.43?1-.96*(t/.43)**2:.04+4.1*(t-.43)-4.9*(t-.43)**2
    if(t>=.43&&t-dt<.43)this.sound('floor')
    if(t>=.64&&t-dt<.64)this.beginSwing(p,'serve',{...b,y:.88},.13)
    if(t>=.77)this.fire(p,this.intent)
    return
  }
  this.move(dt)
  const v=b.vz,u=b.vx,k=b.bounces
  const r=step(b,dt)
  if(r){
    const note=this.feedback&&b.side===1&&!b.bounces&&r.winner===-1?this.feedback:''
    this.finish(r)
    if(note)this.hint=note
    return
  }
  if(b.bounces!==k){
    this.sound('floor')
    if(s.training&&b.side===1){
      const ok=s.drill===0||s.drill===1||s.drill===2&&this.usedWall||s.drill===3&&this.lastKind==='lob'
      this.finish({practice:ok,reason:s.drill===2?'Дождитесь стекла':'Нужна свеча'});this.usedWall=false;return
    }
  }else if(v*b.vz<0||u*b.vx<0){this.sound('glass');if(b.side===-1)this.usedWall=true}
  const a=this.plan
  if(!a)return
  const q=a.p,left=a.t-this.elapsed
  const possible=b.z*q.side>.12&&(!b.serve||b.bounces===1)&&b.y>.17&&b.y<2.66&&dist(b,q)<1.36
  if(!q.i){
    if(this.intent&&this.time>this.expiry){this.intent=null;this.hint='Рано'}
    if(this.intent&&possible&&left<.14){
      if(!q.swing||q.swing.at<this.time-.2)this.beginSwing(q,this.intent.kind,a.b,Math.max(0,left))
      if(left<=0)this.fire(q,this.intent)
    }
  }else{
    if(left<=.14&&!a.cmd){
      const high=a.b.y>1.72, deep=Math.abs(a.b.z)>5
      const kind=high?(a.b.y>2.12&&!deep?'smash':'bandeja'):
        deep&&Math.random()<.24?'lob':a.b.y<.63?'slice':
        !a.b.bounces&&a.b.y>.94?'volley':Math.random()<.22?'slice':'drive'
      const spread=[.38,.26,.17][s.level]
      a.cmd={kind,power:.49+(Math.random()-.5)*spread,aim:(Math.random()<.5?-1:1)*(.18+Math.random()*.74)}
      this.beginSwing(q,a.cmd.kind,a.b,.14)
    }
    if(left<=0&&possible&&this.elapsed>=this.delay)this.fire(q,a.cmd)
  }
 }
}
globalThis.BotanikaMatch=Match
globalThis.tieBreak={server,won}
})()
