const test=require('node:test'), assert=require('node:assert/strict')
require('../App/Offline/physics.js')
require('../App/Offline/match3d.js')
function play(m,limit=30000){
 const touches=new Set()
 for(let n=0;n<limit&&m.mode!=='over';n++){
   if(m.mode==='ready'&&m.srv===0)m.gesture()
   if(m.mode==='play'&&m.turn===0&&m.plan.t-m.elapsed<.19){
     if(m.state.training&&m.state.drill===2)assert.ok(m.usedWall)
     m.gesture(m.state.drill===3?'lob':'drive',.32,.56)
   }
   if(m.mode==='play'&&m.elapsed===0)touches.add(m.plan?.p.i)
   m.tick(1/120)
   assert.ok(Number.isFinite(m.ball.y))
 }
 assert.equal(m.mode,'over',JSON.stringify(m.state))
 return touches
}
test('Порядок подачи и перевес в два',()=>{
 assert.deepEqual(Array.from({length:9},(_,i)=>tieBreak.server(i)),[0,2,2,1,1,3,3,0,0])
 assert.ok(!tieBreak.won(7,6)&&tieBreak.won(9,11))
})
test('Повтор, сохранение второй подачи, двойная ошибка',()=>{
 let data
 const m=new BotanikaMatch({},()=>{},s=>data=structuredClone(s))
 m.finish({let:true}); assert.equal(data,undefined)
 m.ready();m.finish({fault:true,winner:-1})
 const r=new BotanikaMatch(data)
 assert.equal(r.state.second,true)
 r.finish({fault:true,winner:-1});assert.deepEqual(r.state.scores,[0,1])
})
for(const wing of [1,-1]){
 test('Все четыре упражнения '+wing,()=>{
 const m=new BotanikaMatch({training:true,drill:0,wing},()=>{},()=>assert.fail())
 play(m,11000);assert.equal(m.state.drill,4)
 })
 test('Полные матчи на трёх уровнях '+wing,()=>{
 let seed=217,old=Math.random
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 try{for(let level=0;level<3;level++){
 let saved
 const m=new BotanikaMatch({level,wing},()=>{},s=>saved=s)
 const turns=play(m,80000)
 for(let i=0;i<4;i++)assert.ok(turns.has(i))
 assert.ok(tieBreak.won(...m.state.scores));assert.equal(saved,null)
 }}finally{Math.random=old}
 })
}
test('Прогноз и реальная подача совпадают для 54 комбинаций',()=>{
 for(const box of [-1,1])for(const width of [.52,2.55,4.35])for(const power of [0,.55,1]){
 let prev=0
 for(const arc of [-1,0,1]){
 const m=new BotanikaMatch({scores:box===1?[0,0]:[4,3]})
 const cmd={arc,width,depth:5.6,power},path=m.preview(cmd)
 const height=Math.max(...path.map(p=>p.y))
 assert.ok(height>prev,[box,width,power,arc,height,prev].join(' '))
 prev=height
 m.gesture('drive',0,power,cmd)
 while(m.mode==='toss')m.tick(1/120)
 for(const point of path.slice(0,-1)){
  assert.ok(Math.hypot(point.x-m.ball.x,point.y-m.ball.y,point.z-m.ball.z)<.00001)
  for(let i=0;i<4;i++)m.tick(1/120)
 }
 assert.equal(m.ball.bounces,1)
 }
 }
})
test('Свайп в обе стороны, направление, сила и повторяемость',()=>{
 for(const box of [1,-1]){
 const m=new BotanikaMatch({scores:box===1?[0,0]:[4,3]})
 const short=m.pull(18*box,30,393,5.6)
 const long=m.pull(54*box,90,393,5.6)
 assert.equal(short.width,long.width)
 assert.ok(short.power<long.power)
 assert.ok(short.width>m.pull(12*box,30,393,5.6).width)
 assert.ok(short.width<m.pull(26*box,30,393,5.6).width)
 assert.deepEqual(short,m.pull(18*box,30,393,5.6))
 assert.equal(m.pull(90,180,393,5.6).power,1)
 }
})
test('Выбранный удар не заменяется, ошибка засчитывается один раз',()=>{
 const m=new BotanikaMatch()
 m.mode='play'
 Object.assign(m.ball,{x:1,y:.4,z:6,vx:0,vz:12,serve:false,side:-1,bounces:1})
 Object.assign(m.players[0],{x:.5,z:6.4})
 m.fire(m.players[0],{kind:'volley',aim:0,power:.5})
 assert.equal(m.lastKind,'volley')
 for(let n=0;n<150;n++)m.tick(1/120)
 assert.deepEqual(m.state.scores,[0,1])
 assert.equal(m.state.errors['Мяч в сетке'],1)
})

