import {World,cuboid,coupler,COUPLER,TICK_S,V} from '../kin_physics.js'
const g=9.80665,m=.02,s=.02,I=m*s*s/6,G=COUPLER,k=G.kFull.axial;let all=true,cnt=0,oob=0
const rep=(n,ok,x)=>{cnt++;all&&=ok;if(!ok||process.argv[2])console.log(ok?'PASS':'FAIL',n,x)}
const rel=(a,b)=>Math.abs(a/b-1),alpha=Math.atan(G.w/G.D),ks=4*G.guide.k*Math.sin(alpha)**2,xSeat=G.rho/Math.sin(alpha)-G.D
function rig(free,{u=G.pawl.uFull,cmd='hold',ballDx=0,fr}={}){
 const w=new World({}),A=w.addBody(cuboid({size:[s,s,s],mass:m,pos:[0,0,1],static:!free,collide:false}))
 const ballz=1-.01-xSeat+ballDx,B=w.addBody(cuboid({size:[s,s,s],mass:m,pos:[0,0,ballz-.014],collide:false}))
 const C=w.addCoupler(coupler({A,B,axisIndex:2,axisSign:-1,u,command:cmd,guideFriction:fr}));w.addLink(C.link);return {w,A,B,C}}
const seatN=(C)=>[...C.guide.values()].reduce((q,r)=>q+r.n,0)/C.guide.values().next().value?.lam
for(const st of [50,100,200]){const h=st*TICK_S,tag='h'+st,steps=t=>Math.round(t/h)
 // C1 seated preload, hanging
 {const {w,B,C}=rig(false);let T=0,S=0,n=0
  for(let i=0;i<steps(.5);i++){w.step(st);if(i*h>=.4){n++;T+=-C.link.report.force[0];S+=[...C.guide.values()].reduce((q,r)=>q+r.n/h*Math.abs(V.dot(r.la? [0,0,0]:[0,0,0],[0,0,1]))+0,0)}}
  // seat force along the axis = link tension − weight (B equilibrium); reference from the series springs
  T/=n;const Sref=ks*(k*G.preload-m*g)/(k+ks),Tref=m*g+Sref
  rep('C1 '+tag,rel(T,Tref)<1e-3,`T/T*=${(T/Tref).toFixed(5)}`)}
 // C2 seat separation threshold: total pull (weight + load) vs F_sep = k δ
 for(const [f,lab] of [[.9,'below'],[1.1,'above']]){const {w,B,C}=rig(false);B.force=[0,0,-(f*k*G.preload-m*g)];let T=0,n=0,Nmax=0
  for(let i=0;i<steps(.5);i++){w.step(st);if(i*h>=.4){n++;T+=-C.link.report.force[0];Nmax=Math.max(Nmax,[...C.guide.values()].reduce((q,r)=>q+r.n/h,0))}}
  T/=n;if(lab=='below')rep('C2-below '+tag,Nmax>0&&rel(T,f*k*G.preload+ks*(k*G.preload-f*k*G.preload)/(k+ks))<1e-3,`T=${T.toFixed(5)} N=${Nmax.toExponential(2)}`)
  else rep('C2-above '+tag,Nmax<=1e-9&&rel(T,f*k*G.preload)<1e-3,`T/F=${(T/(f*k*G.preload)).toFixed(5)} N=${Nmax.toExponential(1)}`)}
 // C3 link limits and separation: link only, free bodies, equal & opposite anchor loads ramped over 0.5 s
 for(const e of [1,.5])for(const [ax,lim] of [['tension',G.limits.tension],['shear',G.limits.shear],['bending',G.limits.bend],['torsion',G.limits.torsion]])for(const [f,lab] of [[.9,'below'],[1.1,'above']]){
  const {w,A,B,C}=rig(true,{u:e*G.pawl.uFull});C.guide=null;w.couplers=[]; // link only
  const Lm=f*e*lim;let sepAt=null,last
  const setLoad=(x)=>{const v=ax=='tension'?{f:[0,0,-x]}:ax=='shear'?{f:[x,0,0]}:null
   if(v){B.loads=[{f:v.f,p:C.pb}];A.loads=[{f:V.mul(v.f,-1),p:C.pa}]}else{const t=ax=='bending'?[0,x,0]:[0,0,x];B.torque=t;A.torque=V.mul(t,-1)}}
  for(let i=0;i<steps(.6);i++){const t=(i+1)*h;setLoad(Lm*Math.min(1,t/.5));w.step(st)
   // separation check (normally done in couplerAfterStep; here link-only, so do it directly)
   const r=C.link.report;if(r&&!C.link.broken){const val={tension:-r.force[0],shear:Math.hypot(r.force[1],r.force[2]),bending:Math.hypot(r.moment[1],r.moment[2]),torsion:Math.abs(r.moment[0])}[ax];last=val;if(val>e*lim){C.link.broken=true;sepAt=val}}}
  const om=ax=='tension'||ax=='shear'?Math.sqrt(e*k/(m/2)):Math.sqrt(e*G.kFull.torsion/(I/2))
  if(lab=='below'){const defl=ax=='tension'?C.link.report.extension[0]:ax=='shear'?Math.hypot(C.link.report.extension[1],C.link.report.extension[2]):ax=='bending'?Math.hypot(C.link.report.rotation[1],C.link.report.rotation[2]):Math.abs(C.link.report.rotation[0])
   const kd=ax=='tension'||ax=='shear'?e*k:e*G.kFull.torsion;rep(`C3 ${ax} e${e} below ${tag}`,!C.link.broken&&rel(Math.abs(defl),Lm/kd)<1e-2,`defl=${(Math.abs(defl)/(Lm/kd)).toFixed(4)}`)}
  else rep(`C3 ${ax} e${e} above ${tag}`,sepAt!=null&&rel(sepAt,e*lim)<1e-2,`sep=${sepAt&&(sepAt/(e*lim)).toFixed(4)}`)}
 // C4 engagement from zero travel, ball at seat point
 {const {w,C}=rig(true,{u:0,cmd:'engage'});let tDone=null,T=0,n=0
  for(let i=0;i<steps(.4);i++){w.step(st);if(tDone==null&&C.u>=G.pawl.uFull)tDone=(i+1)*h;if(i*h>=.3){n++;T+=-C.link.report.force[0]}}
  T/=n;const P=k*G.preload*ks/(k+ks)
  rep('C4 engage '+tag,Math.abs(tDone-G.pawl.uFull/G.pawl.vMax)<=2*h&&rel(T,P)<1e-3,`t=${tDone?.toFixed(5)} P/P*=${(T/P).toFixed(5)}`)
  const b=rig(true,{u:0,cmd:'engage',ballDx:-.001});for(let i=0;i<steps(.1);i++)b.w.step(st);rep('C4 blocked '+tag,b.C.u===0,`u=${b.C.u}`)}
 // C5 release under load (hanging, axial load on B), reference: RK4 one-DOF axial link-only model at 1 µs
 {const Tb=(()=>{const a=k*G.pawl.uFull*G.pawl.muP;return a-Math.sqrt(a*a-2*k*G.pawl.uFull*G.pawl.Fact)})()
  for(const [f,lab] of [[.9,'below'],[1.1,'above']]){const {w,B,C}=rig(false);const load=f*Tb;B.force=[0,0,-(load-m*g)];let sepT=null
   for(let i=0;i<steps(.7);i++){if((i+1)*h>=.5-1e-12)C.command='release';w.step(st);if(sepT==null&&C.link.broken)sepT=(i+1)*h}
   if(lab=='above')rep('C5 blocked '+tag,sepT==null&&C.u===G.pawl.uFull,`u=${C.u}`)
   else{ // reference
    let x=load/k,v=0,u=G.pawl.uFull,t=.5,dt=1e-6,ref=null;const cf=2*G.zeta*Math.sqrt(k*m)
    const acc=(x,v,e)=>(load-e*k*x-e*cf*v)/m
    while(t<.7){const e=u/G.pawl.uFull,Q=.5*k*x*x/G.pawl.uFull;
     const k1=[v,acc(x,v,e)],k2=[v+dt/2*k1[1],acc(x+dt/2*k1[0],v+dt/2*k1[1],e)],k3=[v+dt/2*k2[1],acc(x+dt/2*k2[0],v+dt/2*k2[1],e)],k4=[v+dt*k3[1],acc(x+dt*k3[0],v+dt*k3[1],e)]
     x+=dt/6*(k1[0]+2*k2[0]+2*k3[0]+k4[0]);v+=dt/6*(k1[1]+2*k2[1]+2*k3[1]+k4[1]);t+=dt
     if(e*(k*x+cf*v)>e*G.limits.tension||u<=0){ref=t;break}
     if(G.pawl.Fact+Q>G.pawl.muP*Math.max(0,e*k*x))u=Math.max(0,u-G.pawl.vMax*dt)}
    rep('C5 release '+tag,sepT!=null&&Math.abs(sepT-ref)<=2*h,`t=${sepT?.toFixed(5)} ref=${ref?.toFixed(5)}`)}}}
 // C6 unloaded release, free bodies
 {const {w,C}=rig(true);let rem=null,prevT=null,maxd=0
  for(let i=0;i<steps(.4);i++){if(i*h>=.2)C.command='release';w.step(st);const T=C.link.report?-C.link.report.force[0]:0;if(prevT!=null&&i*h>.21)maxd=Math.max(maxd,Math.abs(T-prevT));prevT=T;if(rem==null&&C.u===0&&i*h>=.2)rem=(i+1)*h}
  const qs=k*G.preload*ks/(k+ks)/(G.pawl.uFull/G.pawl.vMax)*h // quasi-static preload change per step
  rep('C6 '+tag,Math.abs(rem-(.2+G.pawl.uFull/G.pawl.vMax))<=2*h&&maxd<=2*qs*1.0000001+1e-12,`t=${rem?.toFixed(5)} dT/qs=${(maxd/qs).toFixed(3)}`)}
 // C7 stiff link dynamics, link only, pawl held
 for(const e of [1,.5])for(const kind of ['axial','torsion'])for(const zeta of [0,.05]){
  const om=kind=='axial'?Math.sqrt(e*k/(m/2)):Math.sqrt(e*G.kFull.torsion/(I/2));if(om*h>.2){oob++;continue}
  const {w,A,B,C}=rig(true,{u:e*G.pawl.uFull});w.couplers=[]
  const kf=C.link.kFull,cz=(kk,mm)=>2*zeta*Math.sqrt(kk*mm);C.link.k={axial:e*kf.axial,shear:e*kf.shear,torsion:e*kf.torsion,bend:e*kf.bend}
  C.link.c={axial:e*cz(kf.axial,m/2),shear:e*cz(kf.shear,m/2),torsion:e*cz(kf.torsion,I/2),bend:e*cz(kf.bend,I/2)}
  // start: put the link at its rest pose, then stretch or twist
  B.pos=[0,0,1-.01-xSeat+G.preload-.014-(kind=='axial'?5e-5:0)];if(kind=='torsion'){B.q=V.qexp([0,0,.002]);const cW=V.add(A.pos,[0,0,-.01-xSeat+G.preload]);B.pos=V.sub(cW,V.rot(B.q,C.pb))}
  const xs=[],ts=[];for(let i=0;i<steps(.1);i++){w.step(st);const r=C.link.report;xs.push(kind=='axial'?r.extension[0]:r.rotation[0]);ts.push((i+1)*h)}
  const z=[];for(let i=1;i<xs.length;i++)if(xs[i-1]<0&&xs[i]>=0)z.push(ts[i-1]+h*(-xs[i-1])/(xs[i]-xs[i-1]))
  const T=(z.at(-1)-z[0])/(z.length-1),wd=om*Math.sqrt(1-zeta*zeta),pk=[];for(let i=1;i<xs.length-1;i++)if(xs[i]>xs[i-1]&&xs[i]>=xs[i+1]&&xs[i]>0)pk.push(xs[i])
  const zm=Math.log(pk[0]/pk.at(-1))/(2*Math.PI*(pk.length-1))
  if(zeta==0)rep(`C7 ${kind} e${e} ζ0 ${tag}`,rel(T,2*Math.PI/wd)<1e-2&&!(zm>.01),`T=${(T*wd/2/Math.PI).toFixed(5)} ζnum=${zm.toExponential(1)}`)
  else rep(`C7 ${kind} e${e} ζ.05 ${tag}`,rel(T,2*Math.PI/wd)<1e-2&&rel(zm,.05*Math.sqrt(e))<.25,`ζ=${zm.toFixed(4)} ref=${(.05*Math.sqrt(e)).toFixed(4)}`)}
}
// C10 determinism
const run=async()=>{const {w,C}=rig(true,{u:0,cmd:'engage'});for(let i=0;i<3000;i++)w.step(100);return w.hash()}
const [a,b]=await Promise.all([run(),run()]);rep('C10 replay',a===b,a.slice(0,16))
console.log(all?'ALL PASS':'SOME FAIL',cnt,'checks,',oob,'outside envelope')
