import {World,cuboid,TICK_S} from '../kin_physics.js'
const g=9.80665,grid=[[.3,.2],[.6,.45],[.9,.7]],steps=[500,1000,2000];let all=true
const rep=(n,ok,x)=>{all&&=ok;console.log((ok?'PASS':'FAIL'),n,x)}
for(const [ms,mk] of grid)for(const st of steps){
 // rest
 let w=new World({mu_static:ms,mu_kinetic:mk}),b=w.addBody(cuboid({size:[.04,.04,.02],mass:.04}))
 const N=Math.round(2/(st*TICK_S));let p0
 for(let i=0;i<N;i++){w.step(st);if(i==N/2)p0=[...b.pos]}
 const Fn=b.report.contacts.reduce((s,c)=>s+c.normal,0)
 rep(`rest μ${ms} h${st}`,Math.abs(Fn/(.04*g)-1)<1e-3&&Math.abs(b.pos[0]-p0[0])<1e-6&&-Math.min(...b.report.contacts.map(c=>c.point[2]))<1e-4,`N/W=${(Fn/(.04*g)).toFixed(6)}`)
 // friction threshold
 for(const [f,lab] of [[.9,'below'],[1.1,'above']]){
  w=new World({mu_static:ms,mu_kinetic:mk});b=w.addBody(cuboid({size:[.04,.04,.02],mass:.04}))
  for(let i=0;i<Math.round(.2/(st*TICK_S));i++)w.step(st)
  const x0=b.pos[0];b.force=[f*ms*.04*g,0,0]
  const n=Math.round(1/(st*TICK_S));let v5
  for(let i=0;i<n;i++){w.step(st);if(i==n/2-1)v5=b.v[0]}
  if(lab=='below')rep(`below μ${ms} h${st}`,Math.abs(b.pos[0]-x0)<1e-5,`dx=${(b.pos[0]-x0).toExponential(2)}`)
  else{const a=(b.v[0]-v5)/.5,ae=(f*ms-mk)*g;rep(`above μ${ms} h${st}`,Math.abs(a/ae-1)<.01,`a/a*=${(a/ae).toFixed(4)}`)}
 }
 // slide to stop
 w=new World({mu_static:ms,mu_kinetic:mk});b=w.addBody(cuboid({size:[.04,.04,.02],mass:.04}))
 for(let i=0;i<Math.round(.2/(st*TICK_S));i++)w.step(st)
 const x0=b.pos[0];b.v[0]=.5;for(let i=0;i<Math.round(1/(st*TICK_S));i++)w.step(st)
 const d=b.pos[0]-x0,de=.25/(2*mk*g);rep(`slide μ${ms} h${st}`,Math.abs(d/de-1)<.01||Math.abs(d-de)<.5*st*TICK_S,`d/d*=${(d/de).toFixed(4)}`)
}
console.log(all?'ALL PASS':'SOME FAIL')
