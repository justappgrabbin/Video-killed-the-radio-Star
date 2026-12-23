"""Retarget CC0 MakeHuman body mesh to the existing ToonFlow skeleton.
Deterministic vertex clustering and nearest-surface weight/morph transfer.
Requires numpy and scipy. Original body data remains untouched."""
from pathlib import Path
import json
import numpy as np
from scipy.spatial import cKDTree
root=Path(__file__).resolve().parents[1]
base=root/'toonflow-morph-drama/src/swarm/body.json'
d=json.loads(base.read_text()); orig=np.array(d['v']).reshape(-1,3)/1e4
verts=[];faces=[];group=''
for l in (root/'research/makehuman/base.obj').read_text().splitlines():
 if l.startswith('v '):verts.append([float(x) for x in l.split()[1:4]])
 elif l.startswith('g '):group=l.split()[1]
 elif l.startswith('f ') and group=='body':
  f=[int(x.split('/')[0])-1 for x in l.split()[1:]]
  faces.extend([[f[0],f[i],f[i+1]] for i in range(1,len(f)-1)])
v=np.asarray(verts)/10; f=np.asarray(faces)
# Normalize the rest-pose axes and align extended forearms to original arm envelope.
v[:,1]+=0.817; v[:,1]*=1.04
ax=np.abs(v[:,0]); arm=(v[:,1]>.83)&(ax>.23)
v[arm,0]=np.sign(v[arm,0])*(.23+(ax[arm]-.23)*1.57)
v[arm,1]+=(ax[arm]-.23)*.25
v[:,2]-=.045
# Compact only the body group, then cluster into a low-cost mesh.
ids,inv=np.unique(f,return_inverse=True); v=v[ids]; f=inv.reshape(-1,3)
cells=np.floor(v/.013).astype(int);_,inverse=np.unique(cells,axis=0,return_inverse=True); n=inverse.max()+1
new=np.zeros((n,3)); np.add.at(new,inverse,v); new/=np.bincount(inverse)[:,None];f=inverse[f]
f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]
_,unique=np.unique(np.sort(f,axis=1),axis=0,return_index=True); f=f[np.sort(unique)]
dist,nearest=cKDTree(orig).query(new,k=3); mix=1/np.maximum(dist,1e-5);mix/=mix.sum(1)[:,None]
js=np.array(d['j']).reshape(-1,4);ws=np.array(d['w']).reshape(-1,4)
j=[];w=[]
for near,coeff in zip(nearest,mix):
 weights={}
 for k,c in zip(near,coeff):
  for joint,weight in zip(js[k],ws[k]):weights[int(joint)]=weights.get(int(joint),0)+float(weight)*c
 top=sorted(weights.items(),key=lambda x:-x[1])[:4];total=sum(x[1] for x in top)
 j.extend([x[0] for x in top]+[0]*(4-len(top)));w.extend([round(x[1]/total*255) for x in top]+[0]*(4-len(top)))
shapes=[]
for s in d['shapes']:
 a=np.asarray(s).reshape(-1,3);shapes.append(np.rint((a[nearest]*mix[:,:,None]).sum(1)).astype(int).ravel().tolist())
out={'v':np.rint(new*1e4).astype(int).ravel().tolist(),'f':f.ravel().tolist(),'j':j,'w':w,'shapes':shapes}
(root/'toonflow-morph-drama/src/swarm/makehuman-skin.json').write_text(json.dumps(out,separators=(',',':')))
print('retargeted',len(new),'vertices',len(f),'triangles; original skeleton retained')
