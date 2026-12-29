const test = require('node:test');
const assert = require('node:assert/strict');
require('../App/Offline/physics.js');
const {step,launch} = globalThis.PadelPhysics;
const ball = more => ({x:0,y:.95,z:8,vx:0,vy:0,vz:-11,side:1,bounces:0,spin:0,serve:false,box:1,...more});
const near = (a,b,tol=1e-7) => assert.ok(Math.abs(a-b)<tol, a+' vs '+b);

test('Both pairs hit all seven shots at placed targets without artificial net contact',()=>{
  for(const side of [-1,1]) for(const kind of ['serve','drive','smash','lob','slice','bandeja','volley']) {
    for (const power of [0,.5,1]) {
      const b=ball({x:-2*side,z:8*side,y:kind==='smash'?2.8:.87});
      launch(b,side,2*side,-6*side,kind,power);
      assert.equal(b.serve,kind==='serve');
      assert.equal(b.box,side);
      for(let i=0;i<360 && !b.bounces;i++) {
        const before={...b};
        assert.equal(step(b,1/120),null);
        if (b.bounces) {
          // Resolve the final fraction of a frame to locate the first bounce.
          let lo=0, hi=1/120;
          for(let n=0;n<25;n++){
            const probe={...before}, mid=(lo+hi)/2;
            step(probe,mid);
            if(probe.bounces) hi=mid; else lo=mid;
          }
          step(before,hi);
          near(before.x,2*side,.0001);
          near(before.z,-6*side,.0001);
        }
      }
      assert.equal(b.bounces,1);
      assert.equal(b.netCord,false);
      assert.equal(step(b,3).winner,side);
    }
  }
});

test('Low net errors and a let on serve differ from playable tape contact',()=>{
  assert.equal(step(ball({z:.1,y:.3}),.05).winner,-1);
  assert.equal(step(ball({z:.1,y:.3,serve:true}),.05).fault,true);
  const b=ball({z:.1,y:.89,serve:true});
  assert.equal(step(b,1).let,true);
  const drive=ball({z:.1,y:.89});
  assert.equal(step(drive,.1),null);
  assert.ok(drive.z<0 && drive.netCord);
});

test('A tape serve reaching wire before second bounce is a fault, not a let',()=>{
  const b=ball({z:.1,y:.89,x:2,vx:6.7,serve:true});
  const result=step(b,1);
  assert.equal(result.fault,true);
  assert.match(result.reason,/решётку/);
});

test('Service box, centre line and service line are judged at the bounce',()=>{
  for (const [x,z,good] of [[0,-3,true],[-.03,-3,false],[2,-6.95,true],[2,-7,false]]) {
    const b=ball({x,z,serve:true,y:.04,vy:-2,vz:0});
    const result=step(b,.01);
    if(good) assert.equal(result,null);
    else assert.equal(result.fault,true);
  }
});

test('Glass or fence after serve, fence after drive and glass before ground',()=>{
  for(const serve of [true,false]){
    const b=ball({x:4.9,z:-2.1,serve,vx:20,vz:0,bounces:1});
    const result=step(b,.01);
    if(serve) assert.equal(result.fault,true);
    else assert.ok(!result && b.vx<0);
    const g=ball({x:4.9,z:-6.5,serve,vx:20,vz:0,bounces:1});
    assert.equal(step(g,.01),null);
    assert.ok(g.vx<0);
    const direct=ball({z:-9.93,vz:-50,serve});
    assert.equal(step(direct,.033).winner,-1);
  }
});

test('Own glass allowed, own fence prohibited, landing on own half loses',()=>{
  const b=ball({z:9.9,vz:24,y:2,vy:3});
  assert.equal(step(b,.02),null);
  assert.ok(b.vz<0);
  assert.equal(step(ball({x:4.95,vx:7,z:3}),.02).winner,-1);
  assert.equal(step(ball({vy:-5,y:.08}),.05).winner,-1);
});

test('Two panels reflect in the same frame and a simultaneous corner landing counts',()=>{
  const b=ball({x:4.9,z:-9.9,vx:30,vz:-30,bounces:1});
  assert.equal(step(b,1/30),null);
  assert.ok(b.vx<0 && b.vz>0 && b.bounces===1);
  const corner=ball({x:5-.0328,vx:12,y:.0328,vy:-4,z:-7});
  assert.equal(step(corner,.01),null);
  assert.ok(corner.vx<0 && corner.vy>0 && corner.bounces===1);
});

test('A ball outside wins only after a legal bounce',()=>{
  for(const bounces of [0,1]){
    assert.equal(step(ball({z:-9.9,y:5,bounces}),.1).winner,bounces?1:-1);
  }
});

test('Landing and second bounce survive 30, 60 and 120 fps',()=>{
  function run(fps) {
    const b=launch(ball(),1,4.7,-8.8,'drive',1);
    for(let i=0;i<fps*5;i++){
      const result=step(b,1/fps);
      if(result) return {b,result};
    }
    assert.fail('rally never ended');
  }
  const ref=run(120);
  for(const fps of [30,60]){
    const other=run(fps);
    assert.deepEqual(other.result,ref.result);
    for(const axis of ['x','y','z','vx','vy','vz']) near(other.b[axis],ref.b[axis]);
  }
});

test('1000 trajectories at up to 50 m/s stay inside solid panels',()=>{
  for(let i=1;i<=1000;i++){
    const speed=i/20;
    const b=ball({x:4.89,y:1,z:-9.89,bounces:1,vx:speed*Math.sin(i),vz:speed*Math.cos(i)});
    for(let k=0;k<50;k++){
      const result=step(b,1/30);
      assert.ok(Math.abs(b.x)<5 && Math.abs(b.z)<10 && b.y>=.0328-1e-6);
      if(result)break;
    }
  }
});
function rally(kind,y,z,power=.5,late=0,side=1){
 const b={x:side,y,z:side*z,vx:0,vz:12*side}
 PadelPhysics.strike(b,side,kind,0,power,0,late)
 const initial={...b}
 for(let i=0;i<500;i++){
  const result=PadelPhysics.step(b,1/120)
  if(result||b.bounces)return {initial,b,result}
 }
 assert.fail('No impact')
}
test('Six neutral strokes land on the opposite court in both directions',()=>{
 for(const side of [1,-1]){
  for(const [kind,y,z] of [['drive',1,6],['volley',1.25,3],['slice',.4,6],['lob',.5,7],['bandeja',1.95,4],['smash',2.4,3]]){
   const {b,result}=rally(kind,y,z,.5,0,side)
   assert.equal(result,null,kind)
   assert.ok(b.z*side<0&&b.bounces===1)
  }
 }
})
test('Low volley hits net while slice clears, overhead contact changes the outcome',()=>{
 assert.equal(rally('volley',.4,6).result.reason,'Мяч в сетке')
 assert.equal(rally('slice',.4,6).result,null)
 assert.equal(rally('smash',1,3).result.winner,-1)
 assert.equal(rally('smash',2.25,3).result,null)
 assert.equal(rally('bandeja',1,3).result.reason,'Мяч в сетке')
})
test('Excess pace hits back glass directly, late volley drops into net',()=>{
 assert.equal(rally('drive',1,6,1).result.reason,'Сразу в стекло')
 assert.equal(rally('drive',1,6,.5).result,null)
 assert.equal(rally('volley',1,6,.5,1).result.reason,'Мяч в сетке')
 assert.equal(rally('volley',1,6,.5,0).result,null)
})
test('Ball speed, spin and launch angle distinguish racket faces',()=>{
 const smash=rally('smash',2.25,3).initial
 const bandeja=rally('bandeja',2.25,3).initial
 assert.ok(Math.abs(smash.vz)>Math.abs(bandeja.vz)&&smash.spin>0&&bandeja.spin<0)
 assert.ok(rally('lob',1,5).initial.vy>rally('drive',1,5).initial.vy)
})

