import {World,cuboid,link,TICK_S,V} from '../kin_physics.js'
const g=9.80665,m=.02,s=.02,I=m*s*s/6;let all=true,cnt=0,skip=0
const rep=(n,ok,x)=>{cnt++;all&&=ok;if(!ok||process.argv[2])console.log(ok?'PASS':'FAIL',n,x)}
const rel=(a,b)=>Math.abs(a/b-1)
const grid=[['soft',1e2,1e-2],['mid',1e3,1e-1],['stiff',1e4,1]]
const mk=(k,kt,c,ct)=>({k:{axial:k,shear:k,torsion:kt,bend:kt},c:{axial:c,shear:c,torsion:ct,bend:ct}})
function hang(k,kt,st,extra){
 const w=new World({}),A=w.addBody(cuboid({size:[s,s,s],mass:m,pos:[0,0,1],static:true}))
 const B=w.addBody(cuboid({size:[s,s,s],mass:m,pos:[0,0,1-.03]}))
 const L=w.addLink(link({A,B,pa:[0,0,-.01],pb:[0,0,.01],axis:[0,0,-1],L0:.01,...mk(k,kt,2*Math.sqrt(k*m),2*Math.sqrt(kt*I))}))
 extra?.(B);const h=st*TICK_S,N=Math.round(2/h),acc={};let n=0
 for(let i=0;i<N;i++){w.step(st);if(i*h>=1.5){n++;for(const[key,v]of Object.entries({f:L.report.force,mo:L.report.moment,e:L.report.extension,r:L.report.rotation}))acc[key]=(acc[key]||[0,0,0]).map((x,j)=>x+v[j])}}
 for(const k in acc)acc[k]=acc[k].map(x=>x/n);return acc}
for(const [id,k,kt] of grid)for(const st of [500,1000,2000]){
 const h=st*TICK_S,tag=`${id} h${st}`
 let a=hang(k,kt,st)
 rep('L1 '+tag,rel(-a.f[0],m*g)<1e-3&&rel(a.e[0],m*g/k)<1e-2,`T/W=${(-a.f[0]/(m*g)).toFixed(6)} e/e*=${(a.e[0]/(m*g/k)).toFixed(5)}`)
 const F=.1*m*g; a=hang(k,kt,st,B=>B.force=[F,0,0])
 // Q53 reference: k_bend·φ = hc·(F cosφ − m g sinφ), hc = cube half size
 let phi=0;for(let i=0;i<200;i++){const f=kt*phi-.01*(F*Math.cos(phi)-m*g*Math.sin(phi)),df=kt+.01*(F*Math.sin(phi)+m*g*Math.cos(phi));phi-=f/df}
 const sh=Math.hypot(a.f[1],a.f[2]),bm=Math.hypot(a.mo[1],a.mo[2]),sd=Math.hypot(a.e[1],a.e[2]),ba=Math.hypot(a.r[1],a.r[2])
 rep('L2 '+tag,rel(sh,F)<1e-3&&rel(bm,kt*phi)<1e-3&&rel(sd,F/k)<2e-2&&rel(ba,phi)<2e-2,`sh=${(sh/F).toFixed(5)} M=${(bm/(kt*phi)).toFixed(5)} d=${(sd/(F/k)).toFixed(4)} φ=${(ba/phi).toFixed(4)}`)
 a=hang(k,kt,st,B=>B.torque=[0,0,-1e-4])
 rep('L3 '+tag,rel(Math.abs(a.mo[0]),1e-4)<1e-3&&rel(Math.abs(a.r[0]),1e-4/kt)<1e-2,`τ=${(Math.abs(a.mo[0])/1e-4).toFixed(5)} θ=${(Math.abs(a.r[0])/(1e-4/kt)).toFixed(4)}`)
 // dynamics: two free cubes in free fall, axis world x
 const free=(stretch,twist,zeta,kind)=>{
  const w=new World({}),A=w.addBody(cuboid({size:[s,s,s],mass:m,pos:[0,0,1],collide:false})),B=w.addBody(cuboid({size:[s,s,s],mass:m,pos:[.03+stretch,0,1],collide:false}))
  const mu=m/2,Ir=I/2,L=w.addLink(link({A,B,pa:[.01,0,0],pb:[-.01,0,0],axis:[1,0,0],L0:.01,...mk(k,kt,2*zeta*Math.sqrt(k*mu),2*zeta*Math.sqrt(kt*Ir))}))
  if(twist)B.q=V.qexp([twist,0,0])
  const xs=[],ts=[],p0=[0,0,0],N=Math.round(1/h);let pErr=0
  for(let i=0;i<N;i++){w.step(st);xs.push(kind=='t'?L.report.rotation[0]:L.report.extension[0]);ts.push((i+1)*h)
   const p=V.add(V.mul(A.v,m),V.mul(B.v,m)),pe=[0,0,-2*m*g*(i+1)*h];pErr=Math.max(pErr,Math.hypot(...V.sub(p,pe))-(1e-9*2*m*g*(i+1)*h+1e-12))}
  const z=[];for(let i=1;i<xs.length;i++)if(xs[i-1]<0&&xs[i]>=0)z.push(ts[i-1]+h*(-xs[i-1])/(xs[i]-xs[i-1]))
  const T=z.length>1?(z.at(-1)-z[0])/(z.length-1):NaN
  const pk=[];for(let i=1;i<xs.length-1;i++)if(xs[i]>xs[i-1]&&xs[i]>=xs[i+1]&&xs[i]>0)pk.push(xs[i])
  const d=pk.length>1?Math.log(pk[0]/pk.at(-1))/(pk.length-1):NaN,zm=d/Math.sqrt(4*Math.PI**2+d*d)
  return {T,zm,pErr,w:await_hash(w)}}
 const await_hash=w=>w
 const wa=Math.sqrt(k/(m/2)),wt=Math.sqrt(kt/(I/2))
 if(wa*h<=.2){
  const r4=free(5e-4,0,0,'a');rep('L4 '+tag,rel(r4.T,2*Math.PI/wa)<1e-2,`T/T*=${(r4.T*wa/2/Math.PI).toFixed(5)}`)
  rep('L7 '+tag,!(r4.zm>.01),`ζnum=${r4.zm.toExponential(2)}`)
  rep('L8 '+tag,r4.pErr<=0,`excess=${r4.pErr.toExponential(1)}`)
  const r6=free(5e-4,0,.05,'a');rep('L6 '+tag,rel(r6.zm,.05)<.25,`ζ=${r6.zm.toFixed(4)}`)
 } else skip+=4
 if(wt*h<=.2){const r5=free(0,.05,0,'t');rep('L5 '+tag,rel(r5.T,2*Math.PI/wt)<1e-2,`T/T*=${(r5.T*wt/2/Math.PI).toFixed(5)}`)} else skip++
 // L9 contact–link consistency, pretension 0.5 m g
 {const w=new World({mu_static:.6,mu_kinetic:.45}),B=w.addBody(cuboid({size:[s,s,s],mass:m}))
  const pre=.5*m*g/k,A=w.addBody(cuboid({size:[s,s,s],mass:m,pos:[0,0,.02+.01+pre+.01],static:true}))
  const L=w.addLink(link({A,B,pa:[0,0,-.01],pb:[0,0,.01],axis:[0,0,-1],L0:.01,...mk(k,kt,2*Math.sqrt(k*m),2*Math.sqrt(kt*I))}))
  let sn=0,st2=0,n=0;for(let i=0;i<Math.round(2/h);i++){w.step(st);if(i*h>=1.5){n++;sn+=B.report.contacts.reduce((q,c)=>q+c.normal,0);st2+=-L.report.force[0]}}
  sn/=n;st2/=n;rep('L9 '+tag,sn>0&&st2>0&&rel(sn+st2,m*g)<1e-3,`N=${(sn/(m*g)).toFixed(4)} T=${(st2/(m*g)).toFixed(4)}`)}
}
// L10 determinism
const run=async()=>{const w=new World({}),A=w.addBody(cuboid({size:[s,s,s],mass:m,pos:[0,0,1],static:true})),B=w.addBody(cuboid({size:[s,s,s],mass:m,pos:[.001,0,.97]}));w.addLink(link({A,B,pa:[0,0,-.01],pb:[0,0,.01],axis:[0,0,-1],L0:.01,...mk(1e3,.1,1,1e-4)}));for(let i=0;i<500;i++)w.step(1000);return w.hash()}
const [h1,h2]=await Promise.all([run(),run()]);rep('L10 replay',h1===h2,h1.slice(0,16))
console.log(all?'ALL PASS':'SOME FAIL',cnt,'checks,',skip,'outside envelope')
