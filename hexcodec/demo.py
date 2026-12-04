"""Demo: the 64 hexagram patterns, tiers, and XOR-played video frames as PNGs."""
import zlib, struct
from hexcodec import *

def write_png(path, img, scale=4):
    img = [[v for v in row for _ in range(scale)] for row in img for _ in range(scale)]
    h, w = len(img), len(img[0])
    raw = b"".join(b"\x00" + bytes(r) for r in img)
    def chunk(t, d): return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    open(path, "wb").write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 0, 0, 0, 0))
                           + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))

# 64 patterns, Fuxi order: row = upper trigram, column = lower trigram
grid = [[255] * (8 * 9 + 1) for _ in range(8 * 9 + 1)]
for h in range(64):
    oy, ox = (h >> 3) * 9 + 1, (h & 7) * 9 + 1
    for y in range(8):
        for x in range(8):
            grid[oy + y][ox + x] = 230 if PATTERNS[h][y][x] > 0 else 30
write_png("hexagram_patterns_fuxi.png", grid, 6)

W, H, N = 64, 64, 12
def frame(t):
    cx, cy = 12 + t * 4, 32
    return [[min(255, int(x * 2 + y) + (180 if (x - cx) ** 2 + (y - cy) ** 2 < 100 else 0)) for x in range(W)] for y in range(H)]
frames = [frame(t) for t in range(N)]
gap = lambda img: [r + [255] * 4 for r in img]
row = []
for tier in ["line", "color", "tone", "base"]:
    row.append(gap(decode_frame(encode_frame(frames[0], W, H, tier, 8), tier)))
tiers = [sum((r[y] for r in [gap(frames[0])] + row), []) for y in range(H)]
write_png("tiers_original_line_color_tone_base.png", tiers, 3)

vid = video_from_frames(frames, W, H, "base", 8)
shots = [gap(decode_frame(vid.keyframe, "base"))]
for i in range(1, N):
    st = vid.forward()
    if i % 3 == 0: shots.append(gap(decode_frame(st, "base")))
write_png("xor_video_playback.png", [sum((s[y] for s in shots), []) for y in range(H)], 3)
print("written")
