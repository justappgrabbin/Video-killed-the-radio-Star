import json, sys
from PIL import Image
d = json.load(open("dragon_frames.json")); W, H = d["W"], d["H"]
def im(f, s=4):
    img = Image.new("RGB", (W, H)); img.putdata([(f[0][y][x], f[1][y][x], f[2][y][x]) for y in range(H) for x in range(W)])
    return img.resize((W * s, H * s), Image.NEAREST)
fr = [im(f) for f in d["frames"]]
fr[0].save("dragon_fire.gif", save_all=True, append_images=fr[1:], duration=70, loop=0)
side = [Image.new("RGB", (W * 8 + 8, H * 4)) for _ in range(len(fr))]
for i, (a, b) in enumerate(zip(d["raw"], d["frames"])): side[i].paste(im(a), (0, 0)); side[i].paste(im(b), (W * 4 + 8, 0))
side[12].save("dragon_compare_frame12.png")
print("ok", len(fr))
