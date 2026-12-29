/* Botanika • open-air court. All dimensions in metres. */
globalThis.buildStadium = function(scene, renderer) {
  const T=THREE, pi=Math.PI, half=pi/2;
  let seed=3391;
  function rand(){seed=seed*16807%2147483647;return seed/2147483647}
  const sun=new T.DirectionalLight(0xffefd7,1.94);
  sun.position.set(-6,10,-4);
  scene.add(sun,new T.HemisphereLight(0xe4f6ff,0xd4c4a3,1.69));
  scene.background=new T.Color(0xade1f6);
  scene.fog=new T.FogExp2(0xd7e9ef,.012);
  function paint(w,h,draw){
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    draw(c.getContext('2d'),w,h);
    const t=new T.CanvasTexture(c);
    t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  function gradient(ctx,h,...colors){
    const g=ctx.createLinearGradient(0,0,0,h);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  }
  function panel(mat,x,y,z,w,h,ry=0,rx=0){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat);
    mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,0,'YXZ');scene.add(mesh);return mesh;
  }
  const sky=paint(8,512,(c,w,h)=>{
    c.fillStyle=gradient(c,h,'#4d98d2','#8ecdf2','#f9f8e6');c.fillRect(0,0,w,h);
  });
  panel(new T.MeshBasicMaterial({map:sky,fog:false}),0,16,-66,170,50);
  const batches=[
    [new T.BoxGeometry(),[]],[new T.IcosahedronGeometry(1,1),[]],
    [new T.CylinderGeometry(.8,1,1,9),[]],[new T.ConeGeometry(1,1,12),[]]
  ];
  const tmp=new T.Object3D();
  function shape(type,x,y,z,w,h,d,color,rz=0,ry=0,rx=0){
    tmp.position.set(x,y,z); tmp.scale.set(w,h,d);
    tmp.rotation.set(rx,ry,rz,'YXZ');tmp.updateMatrix();
    batches[type][1].push([tmp.matrix.clone(),new T.Color(color)]);
  }
  const box=(...args)=>shape(0,...args), bush=(...args)=>shape(1,...args);
  const dark=0x14302f, steel=0x19363c, ivory=0xfff6df, wood=0xb98354;
  const turf=paint(1024,2048,(c,w,h)=>{
    const data=c.createImageData(w,h),a=data.data;
    for(let i=0;i<a.length;i+=4){
      const x=(i/4)%w,y=(i/4-x)/w;
      const n=(rand()+rand()-1)*32 + 4*(Math.floor(x/102.4)%2)
        - 20*Math.pow(Math.abs(x/512-1),16) - 13*Math.pow(Math.abs(y/1024-1),20) + y*.007;
      a[i]=10+n*.55;a[i+1]=119+n;a[i+2]=106+n*.92;a[i+3]=255;
    }
    c.putImageData(data,0,0);
    c.scale(w/10,w/10);c.translate(5,10);
    c.fillStyle='#f8ffef';
    for(const s of [-1,1]) c.fillRect(-5,6.95*s-.025,10,.05);
    c.fillRect(-.025,-7.15,.05,14.3);
    c.fillStyle='#001e3445';
    c.beginPath(); c.moveTo(-5,0); c.lineTo(5,0);c.lineTo(5.55,.37);c.lineTo(-4.45,.37);c.fill();
    c.strokeStyle='#021f345e'; c.lineWidth=.07;
    function shadow(x,z,h){
      c.beginPath(); c.moveTo(x,z); c.lineTo(x+.6*h,z+.4*h); c.stroke();
    }
    for(let z=-10;z<=10;z+=2)shadow(-5,z,Math.abs(z)>=8?4:3);
    for(let x=-3;x<=5;x+=2)shadow(x,-10,4);
    c.fillRect(-5,-10,1.8,20); c.fillRect(-5,-10,10,1.2);
    c.fillRect(-5,-8.44,10,.065);c.fillRect(-2.63,-10,.06,2.52);
    c.fillRect(-3.23,-4.8,.06,12);
  });
  panel(new T.MeshBasicMaterial({map:turf}),0,0,0,10,20,0,-half);
  box(0,-.16,0,90,.26,66,0xe3d4b8);
  for(let i=-9;i<=9;i++){
    box(0,-.029,2*i,32,.001,.012,0xb7aa95);box(2*i,-.029,0,.012,.001,35,0xb7aa95);
  }
  function screen(cols,rows,opacity){
    const map=paint(128,128,c=>{
      c.fillStyle='#08191c';
      for(let i=0;i<128;i+=16){c.fillRect(i,0,2,128);c.fillRect(0,i,128,2)}
    });
    map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(cols/8,rows/8);
    return new T.MeshBasicMaterial({map,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  }
  const glass=new T.MeshBasicMaterial({map:paint(512,512,(c,w,h)=>{
    c.fillStyle=gradient(c,h,'#c7fcff49','#7cbcdc2e','#0f617847');c.fillRect(0,0,w,h);
    c.fillStyle='#efffff1b';c.transform(1,0,-.65,1,0,0);
    c.fillRect(392,0,66,h);c.fillRect(468,0,9,h);
  }),transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  panel(screen(170,15,1),0,.44,0,10,.88);
  for(let i=-10;i<10;i++){
    const x=(i+.5)*.5;
    box(x,.84+.04*(x/5)**2,0,.502,.066,.044,0xffffff, .0032*x);
  }
  box(0,.026,0,10,.045,.026,dark);
  const sideMesh=screen(80,60,.74), capMesh=screen(80,20,.75);
  for(const s of [-1,1]){
    const x=5.04*s;
    box(x,.53,0,.135,1.06,.14,steel);
    box(x,1.065,0,.14,.02,.15,ivory);
    for(let z=-10;z<=10;z+=2){
      const h=Math.abs(z)>=8?4:3;
      box(x,h/2,z,.085,h,.084,steel);
      box(x,.09,z,.14,.18,.18,dark);
    }
    for(const end of [-1,1]){
      panel(glass,x,1.5,8*end,4,3,-s*half);
      panel(capMesh,x,3.5,8*end,4,1,-s*half);
      box(x,3.98,8*end,.075,.065,4,steel);
      box(x,3.5,6*end,.075,1,.075,steel);
      panel(sideMesh,x,1.5,4*end,4,3,-s*half);
      box(x,1.5,1.08*end,.065,3,.065,steel);
      panel(screen(18,60,.75),x,1.5,1.54*end,.92,3,-s*half);
      box(x,.036,5.55*end,.068,.07,8.9,steel);
    }
    box(x,3,0,.075,.063,20,steel);
    for(const z of [-5,5]){
      box(5.47*s,3.2,z,.125,6.4,.125,steel);
      for(const dz of [-.37,.37]){
        box(5.43*s,6.38,z+dz,.15,.45,.68,dark);
        box(5.34*s,6.38,z+dz,.05,.38,.6,ivory);
      }
    }
  }
  for(let x=-4;x<=4;x+=2)panel(glass,x,1.5,-10.03,1.99,3);
  for(let x=-3;x<=3;x+=2){
    box(x,1.5,-10.05,.026,3,.036,0x528082);
    for(const y of [.23,2.8])box(x,y,-10,.11,.08,.04,steel);
  }
  panel(screen(200,20,.72),0,3.5,-10.04,10,1);
  for(const y of [3,3.98])box(0,y,-10.04,10,.068,.08,steel);
  for(let x=-3;x<=3;x+=2)box(x,3.5,-10.05,.065,1,.06,steel);
  const brand=new T.MeshBasicMaterial({map:paint(1024,160,(c,w,h)=>{
    c.fillStyle='#073e34';c.fillRect(0,0,w,h);
    c.fillStyle='#f9f4d2';c.textAlign='center';c.font='bold 92px Georgia, serif';
    c.fillText('B O T A N I K A',w/2,94);
    c.font='bold 24px Arial';c.fillText('P A D E L    C L U B',w/2,136);
    c.fillStyle='#c9e585';
    for(const x of [98,926])for(let i=-1;i<=1;i++){
      c.beginPath();c.ellipse(x+i*21,76+Math.abs(i)*16,9,38,i*.76,0,2*pi);c.fill();
    }
  })});
  panel(brand,0,.79,-10.16,10,1.56);
  for(const s of [-1,1]){
    panel(brand,5.17*s,.51,-6.7,6.4,1,-s*half);
    panel(brand,5.17*s,.51,6.7,6.4,1,-s*half);
  }
  // Travertine pavilion with a slatted teak canopy.
  box(0,1.95,-18.7,22,4,5,ivory);
  box(0,1.67,-16.13,21,3.3,.12,0x214448);
  for(let i=-10;i<=10;i++)box(i,1.69,-16.03,.07,3.37,.13,dark);
  box(0,3.68,-17.35,23,.46,7.9,ivory);
  box(0,3.36,-15,22.94,.18,3.2,wood);
  box(0,3.22,-15,22.94,.1,3.2,dark);
  for(let i=-10;i<=10;i+=4)box(i,1.62,-14,.36,3.24,.36,ivory);
  for(const s of [-1,1]){
    for(let i=0;i<20;i++)box(s*(6+i*.21),1.64,-13.93,.11,3.28,.25,wood);
    for(const z of [-11,-6,0,6]){
      const x=s*8.15;
      shape(2,x,1.35,z,.04,2.7,.04,wood);
      shape(3,x,2.58,z,1.95,.72,1.95,ivory);
      shape(2,x,.46,z,.38,.9,.38,wood);
      shape(2,x,.92,z,.78,.08,.78,ivory);
      for(const dz of [-1.12,1.12]){
        box(x,.26,z+dz,.66,.54,.52,wood);
        box(x,.56,z+dz,.68,.11,.56,ivory);
      }
    }
  }
  for(let i=0;i<36;i++){
    const x=rand()*90-45;
    bush(x,-3,-40-rand()*14,8+rand()*6,9+rand()*9,7,0x719398,rand()-.5);
  }
  const greens=[0x426a36,0x628645,0x2d5940,0x87a449,0x326643];
  const green=()=>greens[Math.floor(rand()*greens.length)];
  for(let i=0;i<55;i++){
    const x=rand()*55-27,z=-23-rand()*9,h=4+rand()*7;
    bush(x,h*.46,z,1.1,h*.61,1.14,green(),rand()*.15);
  }
  for(const s of [-1,1]){
    for(let i=0;i<17;i++){
      const z=8-i*1.6,x=s*(11+rand()*3);
      bush(x,2.1,z,1.35,3+rand()*2.2,1.2,green());
    }
    for(let i=0;i<45;i++){
      const z=-12+i*.48;
      bush(s*(10+rand()),.45,z,.86,.46+rand(),.84,green());
      bush(s*(4+i*.18),.58,-12-rand(),.65,.5+rand()*.56,.65,green());
    }
    for(let i=0;i<5;i++){
      const z=-15+i*5.5,x=s*(6.1+rand()*1.7),h=5+rand()*3;
      shape(2,x,h/2,z,.17,h,.17,0x8c704d);
      for(let j=0;j<20;j++){
        const angle=j*2.4, pitch=.2+rand()*.98,r=Math.sin(pitch)*1.13;
        const leaf=green();
        for(let seg=0;seg<2;seg++){
          const dist=r+seg*1.05;
          bush(x+Math.sin(angle)*dist,h+Math.cos(pitch)*.98-seg*.22,z+Math.cos(angle)*dist,
            .29,.105,seg ? .86 : 1.24,leaf,0,angle,seg ? .58 : pitch-half);
        }
      }
    }
  }
  for(const [geo,items] of batches){
    const batch=new T.InstancedMesh(geo,new T.MeshLambertMaterial(),items.length);
    items.forEach(([matrix,color],i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,color)});
    scene.add(batch);
  }
};

