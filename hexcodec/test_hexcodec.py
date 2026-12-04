import math, random
from hexcodec import *

def check(name, cond):
    print(("PASS " if cond else "FAIL ") + name)
    assert cond

# 1. address
check("address space fits 36 bits", ADDRESS_BITS == 36 and TOTAL_STATES == 60_652_800_000)
random.seed(1)
for _ in range(2000):
    a = Address(random.randrange(5), random.randrange(13), random.randrange(1, 13),
                random.randrange(60), random.randrange(ARCSEC_PER_CIRCLE))
    assert Address.unpack(a.pack()) == a
check("pack/unpack round trip x2000", True)
a = Address(2, 0, 1, 0, ARCSEC_PER_CIRCLE - 1)
b = a.step()
check("step rolls full turn into the time second", b.position == 0 and b.second == 1)
r = Address(0, 0, 1, 0, 0).readings()
check("position 0 reads slot 0 line 1 color 1 tone 1 base 1",
      (r["wheel_slot"], r["line"], r["color"], r["tone"], r["base"]) == (0, 1, 1, 1, 1))
r = Address(0, 0, 1, 0, ARCSEC_PER_CIRCLE - 1).readings()
check("last arc second reads slot 63 line 6 color 6 tone 6 base 5",
      (r["wheel_slot"], r["line"], r["color"], r["tone"], r["base"]) == (63, 6, 6, 6, 5))
r = Address(0, 0, 1, 0, 20250).readings()   # 5 deg 37' 30" = one gate width
check("one gate width (5d37'30\") starts slot 1", r["wheel_slot"] == 1 and r["line"] == 1)
check("6 hexagrams / 9 params per address", len(a.as_hexagrams()) == 6 and len(a.as_params()) == 9)

# 2. patterns
check("hexagram 0 is flat", all(v == 1 for row in PATTERNS[0] for v in row))
dots = [[sum(PATTERNS[i][y][x] * PATTERNS[j][y][x] for y in range(8) for x in range(8))
         for j in range(64)] for i in range(64)]
check("64 patterns are orthogonal", all(dots[i][j] == (64 if i == j else 0) for i in range(64) for j in range(64)))
blk = [[random.randrange(256) for _ in range(8)] for _ in range(8)]
c = block_transform(blk)
direct = [sum(blk[y][x] * PATTERNS[h][y][x] for y in range(8) for x in range(8)) for h in range(64)]
check("fast transform equals direct sum", c == direct)
back = block_inverse(c)
check("transform is exactly invertible", all(abs(back[y][x] - blk[y][x]) < 1e-9 for y in range(8) for x in range(8)))

# 3+4+5. synthetic video: a bright disc moving across a gradient
W, H, N = 64, 64, 12
def frame(t):
    cx, cy = 12 + t * 4, 32
    return [[min(255, int(x * 2 + y) + (180 if (x - cx) ** 2 + (y - cy) ** 2 < 100 else 0))
             for x in range(W)] for y in range(H)]
frames = [frame(t) for t in range(N)]
for tier in TIERS:
    q = psnr(frames[0], decode_frame(encode_frame(frames[0], W, H, tier, keep=8), tier))
    print(f"     tier {tier:5s}: PSNR {q:5.1f} dB (keep 8 patterns/block)")
vid = video_from_frames(frames, W, H, tier="base", keep=8)
ok = True
for i in range(1, N):
    st = vid.forward()
    ok &= decode_frame(st, "base") == decode_frame(vid.encoded[i], "base")
check("XOR playback reproduces every encoded frame", ok)
for i in range(N - 1):
    st = vid.back()
check("back button returns exactly to the keyframe",
      decode_frame(st, "base") == decode_frame(vid.keyframe, "base"))
print("     video stats:", vid.stats())

# 6. recorder
rec = TransitionRecorder(n=2)
rec.watch(vid.mask_grids())
check("recorder sees transitions", len(rec.overall) > 0)
print("     most common mask pairs:", rec.most_common(3))

write_pgm("frame0_original.pgm", frames[0])
write_pgm("frame0_line.pgm", decode_frame(encode_frame(frames[0], W, H, "line", 8), "line"))
write_pgm("frame0_base.pgm", decode_frame(encode_frame(frames[0], W, H, "base", 8), "base"))
print("ALL PASS")
