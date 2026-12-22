import numpy as np, json
from pathlib import Path
root=Path('.release')
for name in ('before','after'):
 move=[];stops=[];still=[]
 for level in ('free','entry','physics'):
  path=root/f'{name}-{level}.json'
  d=json.loads(path.read_text());ref=json.loads((root/f'before-{level}.json').read_text())
  a=np.array(d['stats'])[:,0];b=np.array(d['stops'])
  print(level,d['pixels']==ref['pixels'],name,'move',np.round([a.mean(),*np.percentile(a,[50,95,99])],2),'stops',np.round([b[:,0].mean(),*np.percentile(b[:,0],[50,95])],2),'still',round(b[:,1:].mean(),2))
  move.extend(a);stops.extend(b[:,0]);still.extend(b[:,1:].flatten())
 print('overall',name,'moving, first stop, still, combined. Each row gives count, mean, median, P95, P99 and maximum in ms.')
 for a in (move,stops,still,move+stops+still):print(len(a),np.round([np.mean(a),*np.percentile(a,[50,95,99]),np.max(a)],2))
