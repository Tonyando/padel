(() => {
  const T=THREE, V=(...a)=>new T.Vector3(...a), up=V(0,1,0);
  const {sin,cos,abs,max,min,PI}=Math;
  const clamp=(n,a,b)=>max(a,min(b,n));
  const shapes=[new T.SphereGeometry(1,12,9),new T.CylinderGeometry(.76,1,1,14),
    new T.CylinderGeometry(1,1,1,16),new T.BoxGeometry()];
  const cloth=new T.MeshStandardMaterial({roughness:.79});
  const face=new T.Shape();
  face.absellipse(0,0,.136,.154,0,2*PI);
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
    if(i*i+j*j>11)continue;
    const bore=new T.Path();
    bore.absarc(.033*i,j*.037,.009,0,2*PI,true);
    face.holes.push(bore);
  }
  shapes.push(new T.ExtrudeGeometry(face,{depth:.038,bevelEnabled:false,curveSegments:5}).translate(0,0,-.019),
    new T.TorusGeometry(1,.068,8,32));
  const pixels=new Uint8Array(64*64*4).fill(255);
  for(let i=0;i<4096;i++){
    const r=Math.hypot(i%64-31.5,(i>>6)-31.5)/32;
    pixels[i*4+3]=255*max(0,1-r*r)**2;
  }
  const fade=new T.DataTexture(pixels,64,64);
  fade.magFilter=T.LinearFilter;
  fade.needsUpdate=true;
  const patch=new T.PlaneGeometry(1,1);
  globalThis.buildAthlete=function(scene,index){
    const dir=index<2?1:-1, slim=index%2;
    const [jersey,shorts,trim,skin,hair]=[
      [0x096048,0x102b32,0xcaff46,0xca8051,0x291913],
      [0xfff6df,0x06543e,0x63d64e,0xe5a87d,0x703817],
      [0xff5544,0x211c46,0xffd69d,0x884727,0x171217],
      [0x413782,0x181737,0xff7357,0xd78b5c,0x23151b]
    ][index];
    const white=0xfffbea, ink=0x101825;
    const pieces=shapes.map(()=>[]);
    function group(parent,x=0,y=0,z=0){
      const o=new T.Object3D();
      o.position.set(x,y,z);
      if(parent)parent.add(o);
      return o;
    }
    function part(parent,type,color,x,y,z,w,h,d){
      const o=group(parent,x,y,z);
      o.scale.set(w,h,d);
      pieces[type].push([o,color]);
      return o;
    }
    const oval=(p,...args)=>part(p,0,...args);
    const band=(p,...args)=>part(p,2,...args);
    const box=(p,...args)=>part(p,3,...args);
    function segment(p,c,y,h,w,d=w){
      return part(p,1,c,0,y,0,w,h,d);
    }
    const root=group(), torso=group(root), head=group(torso,0,.685,-.035);
    root.rotation.y=dir===1?0:PI;
    oval(torso,shorts,0,.006,0,.187,.134,.131);
    band(torso,shorts,0,.066,0,.167,.094,.117);
    segment(torso,jersey,.283,.397,slim?.215:.237,.143).rotation.z=PI;
    oval(torso,jersey,0,.45,0,slim?.207:.237,.099,.136);
    band(torso,jersey,0,.105,0,slim?.17:.185,.05,.118);
    band(torso,trim,0,.09,0,slim?.172:.187,.012,.12);
    band(torso,skin,0,.56,0,.075,.15,.077);
    band(torso,trim,0,.529,0,.094,.026,.097);
    // Two diagonal kit marks high on the back.
    for(const x of [-.023,.023])box(torso,trim,x,.417,.14,.026,.092,.008).rotation.z=-.42;
    oval(head,skin,0,0,0,.119,.15,.123);
    oval(head,skin,0,-.045,-.022,.097,.106,.106);
    oval(head,skin,0,-.025,-.12,.022,.035,.026);
    oval(head,hair,0,.075,.017,.127,.105,.132);
    oval(head,hair,0,.012,.072,.113,.113,.076);
    band(head,index===1?shorts:white,0,.044,0,.13,.04,.14);
    if(slim){
      oval(head,hair,0,.1,.132,.075,.072,.076);
      oval(head,hair,0,.004,.184,.051,.131,.054).rotation.x=-.26;
    }else{
      for(let j=-2;j<=2;j++) oval(head,hair,.039*j,.146-.008*j*j,-.025,.046,.048,.077);
    }
    const legs=[],arms=[];
    function shadow(width,length,opacity){
      const m=new T.Mesh(patch,new T.MeshBasicMaterial({map:fade,color:0x061127,transparent:true,opacity,depthWrite:false}));
      m.rotation.x=-PI/2;
      m.scale.set(width,length,1);
      scene.add(m);
      return m;
    }
    const shade=shadow(1.46,2.1,.35);
    for(const s of [-1,1]){
      oval(head,skin,.116*s,-.013,.003,.022,.036,.023);
      oval(head,hair,.047*s,-.003,-.117,.012,.01,.007);
      const thigh=group(root),shin=group(root),foot=group(root);
      legs.push({thigh,shin,foot,s,shade:shadow(.43,.64,.5)});
      segment(thigh,skin,.61,.8,.084);
      segment(thigh,shorts,.206,.52,.104);
      band(thigh,trim,0,.45,0,.083,.026,.085);
      oval(shin,skin,0,0,0,.068,.15,.07);
      segment(shin,skin,.45,.87,.067);
      oval(shin,skin,0,.31,.022,.067,.265,.059);
      segment(shin,white,.815,.43,.061);
      band(shin,jersey,0,.65,0,.061,.048,.062);
      oval(foot,white,0,-.016,-.052,.076,.061,.156);
      oval(foot,white,0,.012,.012,.071,.074,.096);
      oval(foot,shorts,0,-.058,-.052,.08,.029,.16);
      oval(foot,trim,.067*s,-.012,-.052,.013,.022,.07).rotation.x=-.28;
      const arm=group(root),fore=group(root),hand=group(root);
      arms.push({arm,fore,hand,s});
      oval(arm,jersey,0,.04,0,.092,.264,.098);
      segment(arm,jersey,.206,.456,.099);
      band(arm,trim,0,.425,0,.078,.045,.08);
      segment(arm,skin,.694,.64,.064);
      oval(fore,skin,0,0,0,.052,.17,.052);
      segment(fore,skin,.45,.93,.056);
      band(fore,white,0,.802,0,.052,.179,.053);
      oval(hand,skin,0,0,0,.049,.067,.052);
    }
    const bat=group(root);
    band(bat,white,0,.009,0,.024,.18,.024);
    band(bat,ink,0,-.072,0,.03,.021,.03);
    for(const s of [-1,1])box(bat,shorts,.043*s,.126,0,.031,.153,.036).rotation.z=-s*.56;
    part(bat,4,ink,0,.283,0,1,1,1);
    part(bat,5,trim,0,.283,0,.134,.152,.31);
    const batches=pieces.map((list,i)=>{
      const mesh=new T.InstancedMesh(shapes[i],cloth,list.length);
      mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      list.forEach(([,color],j)=>mesh.setColorAt(j,new T.Color(color)));
      mesh.instanceColor.needsUpdate=true;
      scene.add(mesh);
      return mesh;
    });
    function aim(o,a,b){
      const axis=b.clone().sub(a);
      o.position.copy(a);
      o.scale.y=axis.length();
      o.quaternion.setFromUnitVectors(up,axis.normalize());
    }
    function chain(a,b,start,end,pole,length){
      const axis=end.clone().sub(start), d=axis.length();
      axis.normalize();
      pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      const joint=start.clone().lerp(end,.5).addScaledVector(pole,Math.sqrt(max(.0004,length*length-d*d*.25)));
      aim(a,start,joint);
      aim(b,joint,end);
    }
    let stride=index*1.76,last=0;
    function update(x,z,vx,vz,phase,kind,bx,by,bz,time){
      const speed=Math.hypot(vx,vz), run=min(1,speed/4.5);
      stride+=clamp(time-last,0,.06)*(10+speed*1.3);
      last=time;
      const t=clamp(phase,0,1), weight=sin(PI*t)**2, arc=sin((t-.5)*PI);
      const target=V((bx-x)*dir,by,(bz-z)*dir);
      const side=target.x<-.075?-1:1;
      const high=kind==='smash'||kind==='bandeja', cut=kind==='slice'||kind==='bandeja';
      const jump=high?clamp(by-2.22,0,.41)*weight:0;
      const low=weight*clamp((1.02-by)*.35,0,.22);
      const step=sin(stride), breath=sin(time*4+index);
      const split=(1-run)*(1-weight)*max(0,sin(7*time+index))**4;
      const hips=.855-.04*slim+.009*breath+.048*run*abs(step)-low+jump+.046*split;
      root.position.set(x,0,z);
      shade.position.set(x+.11,.012,z+.18);
      torso.position.set(.085*side*weight,hips,0);
      torso.rotation.set(-.19-.11*run-low+.19*weight*Number(high),
        -.36*run*dir*vx/(speed||1)+weight*side*(arc*1.55+(side<0?.85:-.24)),
        -.24*side*weight-.06*run*step,'YXZ');
      head.rotation.y=clamp(-Math.atan2(target.x,max(.3,-target.z))-torso.rotation.y,-1,1);
      head.rotation.x=.14+clamp((by-1.42)*.34,-.42,.58);
      for(const {thigh,shin,foot,s,shade} of legs){
        const lift=.242*max(0,s*cos(stride))*run, travel=s*step*.36*run/(speed||1);
        foot.position.set(s*(.226+.09*weight-.088*run-.025*split)+travel*vx*dir,.088+lift+jump+.024*split,
          travel*vz*dir+s*(.067+.124*side*weight));
        foot.rotation.set(-lift*2,-s*.2-.46*vx*dir*run/(speed||1),0);
        shade.position.set(x+dir*foot.position.x,.014,z+dir*(foot.position.z-.047));
        shade.material.opacity=.52/(1+6*(jump+lift));
        chain(thigh,shin,V(.098*s+torso.position.x,hips,0),foot.position,V(s*.36,0,-1),.429-.018*slim);
      }
      const reach=kind==='volley'?.48:1;
      const swing=target.clone();
      swing.x+=side*reach*(arc<0?-.32*arc:-1.28*arc);
      swing.z-=reach*(arc<0?1.57:.84)*arc;
      swing.y+=reach*arc*(high?-1.35:cut?-.46:kind==='lob'?1.39:kind==='serve'?.65:1.04);
      for(const {arm,fore,hand,s} of arms){
        const shoulder=V(s*(slim?.181:.204),.455,0).applyQuaternion(torso.quaternion).add(torso.position);
        const wrist=V(s*.15,hips+.375-run*.107,run*step*s*.28-.544);
        if(s===1){
          const goal=V(.055,hips+.613,-.736).lerp(swing,weight);
          const axis=goal.clone().sub(shoulder).normalize();
          const grip=V(-.3,.83,-.5).lerp(axis,weight).normalize();
          wrist.copy(goal).addScaledVector(grip,-.283);
          const delta=wrist.clone().sub(shoulder).clampLength(.18,.693);
          wrist.copy(shoulder).add(delta);
          bat.position.copy(wrist);
          const normal=V(0,weight*(kind==='lob'?.62:high?-.33:.13),-1);
          const across=normal.clone().cross(grip);
          if(across.lengthSq()<.001)across.set(1,0,0);
          across.normalize();
          bat.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(across,grip,across.clone().cross(grip)));
          hand.quaternion.copy(bat.quaternion);
        }else{
          wrist.lerp(V(-.61,hips+(high?.68-.48*arc:.33),.16+arc*.43),weight);
        }
        hand.position.copy(wrist);
        chain(arm,fore,shoulder,wrist,V(.66*s,-1,.59),.332);
      }
      root.updateMatrixWorld(true);
      batches.forEach((mesh,i)=>{
        pieces[i].forEach(([obj],j)=>mesh.setMatrixAt(j,obj.matrixWorld));
        mesh.instanceMatrix.needsUpdate=true;
      });
    }
    update(0,0,0,0,-1,'drive',0,1,0,0);
    return {update};
  };
})();
