import {World,cuboid,TICK_S} from '../kin_physics.js'
const g=9.80665;let all=true;const rep=(n,ok,x)=>{all&&=ok;console.log(ok?'PASS':'FAIL',n,x)}
for(const [ms,mk] of [[.3,.2],[.6,.45],[.9,.7]])for(const st of [500,1000,2000]){
 const h=st*TICK_S,n=Math.round(.1/h)
 // free fall: 0.1 m clearance, 0.1 s
 let w=new World({mu_static:ms,mu_kinetic:mk}),b=w.addBody(cuboid({size:[.04,.04,.02],mass:.04,pos:[0,0,.11]}))
 for(let i=0;i<n;i++)w.step(st)
 const t=n*h,ve=-g*t,ze=.11-g*t*t/2,ztol=1.0*g*h*t/2
 rep(`fall μ${ms} h${st}`,Math.abs(b.v[2]-ve)<=Math.max(1e-9*Math.abs(ve),1e-12)&&Math.abs(b.pos[2]-ze)<=ztol+1e-12,`dv=${(b.v[2]-ve).toExponential(1)} dz/tol=${(Math.abs(b.pos[2]-ze)/ztol).toFixed(3)}`)
 // tipping: tall block, body-x force at (-0.01,0,0.02); threshold F* = m g (half width)/(height of point above floor)
 const Fs=.03*g*.01/.05
 for(const [f,lab] of [[.9,'below'],[1.1,'above']]){
  w=new World({mu_static:ms,mu_kinetic:mk});b=w.addBody(cuboid({size:[.02,.02,.06],mass:.03}))
  for(let i=0;i<Math.round(.2/h);i++)w.step(st)
  b.loads=[{f:[f*Fs,0,0],p:[-.01,0,.02]}]
  const piv0=[.01+b.pos[0]];let maxTilt=0,slipEarly=0
  for(let i=0;i<Math.round(1/h);i++){w.step(st)
   const up=[2*(b.q[1]*b.q[3]+b.q[0]*b.q[2]),2*(b.q[2]*b.q[3]-b.q[0]*b.q[1]),1-2*(b.q[1]**2+b.q[2]**2)]
   const tilt=Math.acos(Math.min(1,up[2]));maxTilt=Math.max(maxTilt,tilt)
   if(tilt<.05){const ps=b.report.contacts.filter(c=>c.r[0]>0).map(c=>c.point[0]);if(ps.length)slipEarly=Math.max(slipEarly,Math.abs(Math.min(...ps)-piv0[0]))}
   if(tilt>1.2)break}
  if(lab=='below')rep(`tip-below μ${ms} h${st}`,maxTilt<1e-3,`tilt=${maxTilt.toExponential(2)}`)
  else rep(`tip-above μ${ms} h${st}`,maxTilt>.1&&slipEarly<1e-4,`tilt=${maxTilt.toFixed(3)} slip=${slipEarly.toExponential(1)}`)
 }}
console.log(all?'ALL PASS':'SOME FAIL')
