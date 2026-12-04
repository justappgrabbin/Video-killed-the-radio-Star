import json
from hexcodec import *
W,H,N=64,64,12
def frame(t):
    cx,cy=12+t*4,32
    return [[min(255,int(x*2+y)+(180 if (x-cx)**2+(y-cy)**2<100 else 0)) for x in range(W)] for y in range(H)]
fr=[frame(t) for t in range(N)]
vid=video_from_frames(fr,W,H,"base",8)
out={"psnr":{t:round(psnr(fr[0],decode_frame(encode_frame(fr[0],W,H,t,8),t)),6) for t in TIERS},
 "stats":vid.stats(),"dec5":decode_frame(vid.encoded[5],"base"),
 "addr":Address(3,7,9,42,987654).pack(),"read":Address(3,7,9,42,987654).readings(),
 "hex":Address(3,7,9,42,987654).as_hexagrams(),"params":Address(3,7,9,42,987654).as_params()}
json.dump(out,open("py.json","w"))
