"""
hexcodec.py — address packer, Fuxi/Walsh hexagram block codec, tiers,
XOR-transition video, mask extraction and transition recorder.

Pure Python, no GPU, no AI model, no third-party packages.

Layers built here (each one is usable on its own):
  1. Address      : 13-place address <-> one 36-bit mixed-radix number,
                    progression step at the arc-second place, every other
                    reading (zodiac/deg/min/arcsec, wheel slot/line/color/
                    tone/base) derived from the one stored wheel position.
  2. Patterns     : the 64 hexagrams as 8x8 Walsh-Hadamard patterns in
                    Fuxi (natural binary) order. lower trigram = horizontal,
                    upper trigram = vertical. Values are only +1 / -1.
  3. Block codec  : image block -> fill + hexagram terms with strength
                    levels; strength depth set by tier (line/color/tone/base).
  4. XOR video    : keyframe + 6-bit change masks per block; play forward
                    by XOR, rewind by XOR-ing the same masks again.
  5. Extraction   : real frames -> block hexagram states -> mask stream.
  6. Recorder     : counts which mask sequences occur (the swarm's way to
                    watch transitions). It records; it does not decide.
"""

from __future__ import annotations
from dataclasses import dataclass, field
from collections import Counter, defaultdict
import math

# ---------------------------------------------------------------- 1. ADDRESS

DIMENSIONS = ["Movement", "Evolution", "Being", "Design", "Space"]  # M-E-B-D-S frame
PLANETS = ["Sun", "Earth", "Moon", "North Node", "South Node", "Mercury", "Venus",
           "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"]  # 13 activations
ZODIAC = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra",
          "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"]

ARCSEC_PER_CIRCLE = 360 * 3600          # 1,296,000
BASE_UNITS_PER_CIRCLE = 64 * 6 * 6 * 6 * 5  # 69,120  (one base = 18.75")

# mixed radix, most significant first. Arc-second position is the lowest
# place, so one progression step = +1 arc second; a full turn rolls into
# the time second, and so on upward (like kin -> uinal -> tun).
RADIX = [("dimension", 5), ("planet", 13), ("house", 12),
         ("second", 60), ("position", ARCSEC_PER_CIRCLE)]
TOTAL_STATES = math.prod(r for _, r in RADIX)   # 60,652,800,000
ADDRESS_BITS = math.ceil(math.log2(TOTAL_STATES))  # 36


@dataclass
class Address:
    dimension: int   # 0..4 index into DIMENSIONS
    planet: int      # 0..12 index into PLANETS
    house: int       # 1..12
    second: int      # 0..59  time second (the "When" reading)
    position: int    # 0..1,295,999 arc seconds on the wheel (the "Where" reading)

    def pack(self) -> int:
        vals = {"dimension": self.dimension, "planet": self.planet,
                "house": self.house - 1, "second": self.second,
                "position": self.position}
        n = 0
        for name, r in RADIX:
            v = vals[name]
            if not 0 <= v < r:
                raise ValueError(f"{name}={v} out of range 0..{r-1}")
            n = n * r + v
        return n

    @staticmethod
    def unpack(n: int) -> "Address":
        if not 0 <= n < TOTAL_STATES:
            raise ValueError("number outside the address space")
        vals = {}
        for name, r in reversed(RADIX):
            n, vals[name] = divmod(n, r)
        return Address(vals["dimension"], vals["planet"], vals["house"] + 1,
                       vals["second"], vals["position"])

    def step(self, k: int = 1) -> "Address":
        """Progression: +k at the arc-second place, carrying upward."""
        return Address.unpack((self.pack() + k) % TOTAL_STATES)

    def readings(self, wheel_offset_arcsec: int = 0) -> dict:
        """Every other place, derived by rule from the one stored position.
        wheel_offset_arcsec: where wheel slot 0 starts on the zodiac.
        Left at 0 here; set it to your chart engine's wheel start."""
        p = self.position
        zod, in_sign = divmod(p, 108000)          # 30 deg = 108,000"
        deg, rem = divmod(in_sign, 3600)
        minute, arcsec = divmod(rem, 60)
        q = (p - wheel_offset_arcsec) % ARCSEC_PER_CIRCLE
        unit = (q * 4) // 75                       # 18.75" = 75/4 "
        slot, r = divmod(unit, 1080)
        line, r = divmod(r, 180)
        color, r = divmod(r, 30)
        tone, base = divmod(r, 5)
        return {
            "dimension": DIMENSIONS[self.dimension],
            "planet": PLANETS[self.planet],
            "zodiac": ZODIAC[zod], "degree": deg, "minute": minute,
            "arc_second": arcsec, "time_second": self.second,
            "wheel_slot": slot, "line": line + 1, "color": color + 1,
            "tone": tone + 1, "base": base + 1, "house": self.house,
        }

    def as_hexagrams(self) -> list[int]:
        """The 36-bit address as 6 hexagrams (most significant first)."""
        n = self.pack()
        return [(n >> (6 * i)) & 63 for i in reversed(range(6))]

    def as_params(self) -> list[int]:
        """The 36-bit address as 9 params (4 bits = 2 bigrams each)."""
        n = self.pack()
        return [(n >> (4 * i)) & 15 for i in reversed(range(9))]


# ------------------------------------------------------------- 2. PATTERNS

def _walsh(i: int, x: int) -> int:
    """Natural-order (Fuxi / binary) Hadamard entry: +1 or -1."""
    return -1 if bin(i & x).count("1") % 2 else 1


def hexagram_pattern(h: int) -> list[list[int]]:
    """8x8 pattern for hexagram h (0..63). Lower trigram (bits 0-2) =
    horizontal, upper trigram (bits 3-5) = vertical. Bit 0 = bottom line."""
    lower, upper = h & 7, h >> 3
    return [[_walsh(upper, y) * _walsh(lower, x) for x in range(8)] for y in range(8)]


PATTERNS = [hexagram_pattern(h) for h in range(64)]


def zero_crossings(h: int) -> tuple[int, int]:
    """How many sign changes across (horizontal, vertical): how busy it is."""
    row = PATTERNS[h][0]
    col = [PATTERNS[h][y][0] for y in range(8)]
    c = lambda s: sum(1 for a, b in zip(s, s[1:]) if a != b)
    return c(row), c(col)


def _fwht8(v: list[int]) -> list[int]:
    """Fast Walsh-Hadamard on 8 values: additions and subtractions only."""
    v = list(v)
    h = 1
    while h < 8:
        for i in range(0, 8, h * 2):
            for j in range(i, i + h):
                a, b = v[j], v[j + h]
                v[j], v[j + h] = a + b, a - b
        h *= 2
    return v


def block_transform(block: list[list[int]]) -> list[int]:
    """8x8 block -> 64 coefficients indexed by hexagram (upper<<3 | lower).
    coefficient[h] = sum(block * PATTERNS[h]). Adds/subtracts only."""
    rows = [_fwht8(r) for r in block]                    # horizontal -> lower trigram
    cols = [_fwht8([rows[y][u] for y in range(8)]) for u in range(8)]  # vertical -> upper
    return [cols[h & 7][h >> 3] for h in range(64)]


def block_inverse(coeffs: list[float]) -> list[list[float]]:
    """64 coefficients -> 8x8 block (exact inverse of block_transform)."""
    out = [[0.0] * 8 for _ in range(8)]
    for h, c in enumerate(coeffs):
        if c:
            P = PATTERNS[h]
            for y in range(8):
                for x in range(8):
                    out[y][x] += c * P[y][x]
    return [[v / 64 for v in row] for row in out]


# ---------------------------------------------------------- 3. BLOCK CODEC

# how deep into the address the strength is read
TIERS = {"line": 6, "color": 36, "tone": 216, "base": 1080}


@dataclass
class BlockState:
    fill: int                                   # hexagram 0 term: the flat level
    terms: list[tuple[int, int]] = field(default_factory=list)  # (hexagram, signed level)

    @property
    def primary(self) -> int:
        return self.terms[0][0] if self.terms else 0


def encode_block(block, tier="tone", keep=4, max_amp=255 * 64) -> BlockState:
    """Keep the `keep` strongest non-flat hexagrams; quantize their strength
    to the tier's number of levels."""
    levels = TIERS[tier]
    c = block_transform(block)
    fill = c[0]
    ranked = sorted(range(1, 64), key=lambda h: -abs(c[h]))[:keep]
    terms = []
    for h in ranked:
        lv = round(c[h] / max_amp * levels)
        if lv:
            terms.append((h, max(-levels, min(levels, lv))))
    return BlockState(fill, terms)


def decode_block(state: BlockState, tier="tone", max_amp=255 * 64):
    levels = TIERS[tier]
    coeffs = [0.0] * 64
    coeffs[0] = state.fill
    for h, lv in state.terms:
        if lv and h:                     # empty slots and the flat term are skipped
            coeffs[h] = lv / levels * max_amp
    return block_inverse(coeffs)


def split_blocks(img, w, h):
    bw, bh = w // 8, h // 8
    return [[[img[by * 8 + y][bx * 8:bx * 8 + 8] for y in range(8)]
             for bx in range(bw)] for by in range(bh)]


def join_blocks(blocks):
    out = []
    for brow in blocks:
        for y in range(8):
            out.append([max(0, min(255, round(v))) for b in brow for v in b[y]])
    return out


def encode_frame(img, w, h, tier="tone", keep=4):
    return [[encode_block(b, tier, keep) for b in row] for row in split_blocks(img, w, h)]


def decode_frame(states, tier="tone"):
    return join_blocks([[decode_block(s, tier) for s in row] for row in states])


# ------------------------------------------------------------ 4. XOR VIDEO

@dataclass
class BlockDelta:
    """What changes in one block between two frames.
    hex_masks: 6-bit XOR mask per term slot (the changing lines).
    fill_delta / level_deltas: the change in strength. Everything here is
    reversible: XOR undoes itself, deltas are subtracted on the way back."""
    hex_masks: tuple
    fill_delta: int
    level_deltas: tuple

    @property
    def primary_mask(self) -> int:
        return self.hex_masks[0] if self.hex_masks else 0

    def is_still(self) -> bool:
        return self.fill_delta == 0 and not any(self.hex_masks) and not any(self.level_deltas)


def _pad(terms, k):
    return list(terms) + [(0, 0)] * (k - len(terms))


def delta_between(a: BlockState, b: BlockState, k: int) -> BlockDelta:
    ta, tb = _pad(a.terms, k), _pad(b.terms, k)
    return BlockDelta(tuple(x[0] ^ y[0] for x, y in zip(ta, tb)),
                      b.fill - a.fill,
                      tuple(y[1] - x[1] for x, y in zip(ta, tb)))


def apply_delta(s: BlockState, d: BlockDelta, k: int, reverse=False) -> BlockState:
    sign = -1 if reverse else 1
    t = _pad(s.terms, k)
    terms = [(hx ^ m, lv + sign * dl) for (hx, lv), m, dl in zip(t, d.hex_masks, d.level_deltas)]
    return BlockState(s.fill + sign * d.fill_delta, terms)  # slots kept so rewind is exact


def masks_between(a, b, k):
    return [[delta_between(sa, sb, k) for sa, sb in zip(ra, rb)] for ra, rb in zip(a, b)]


def apply_masks(states, deltas, k, reverse=False):
    return [[apply_delta(s, d, k, reverse) for s, d in zip(sr, dr)] for sr, dr in zip(states, deltas)]


@dataclass
class HexVideo:
    keyframe: list
    keep: int = 4
    masks: list = field(default_factory=list)   # one delta grid per later frame
    frame_index: int = 0
    _current: list = None

    def __post_init__(self):
        self._current = self.keyframe

    def forward(self):
        if self.frame_index < len(self.masks):
            self._current = apply_masks(self._current, self.masks[self.frame_index], self.keep)
            self.frame_index += 1
        return self._current

    def back(self):
        """The back button: XOR the same masks again, subtract the deltas."""
        if self.frame_index > 0:
            self.frame_index -= 1
            self._current = apply_masks(self._current, self.masks[self.frame_index], self.keep, reverse=True)
        return self._current

    def mask_grids(self):
        """Just the primary 6-bit masks, frame by frame (what the recorder watches)."""
        return [[[d.primary_mask for d in row] for row in g] for g in self.masks]

    def stats(self):
        blocks = sum(len(r) for r in self.keyframe)
        changed = sum(1 for g in self.masks for r in g for d in r if not d.is_still())
        total = blocks * len(self.masks)
        return {"blocks_per_frame": blocks, "frames": len(self.masks) + 1,
                "changed_blocks": changed, "still_blocks": total - changed}


# ---------------------------------------------------------- 5. EXTRACTION

def video_from_frames(frames, w, h, tier="tone", keep=4) -> HexVideo:
    """Real frames -> keyframe states + delta stream."""
    encoded = [encode_frame(f, w, h, tier, keep) for f in frames]
    vid = HexVideo(encoded[0], keep)
    for prev, cur in zip(encoded, encoded[1:]):
        vid.masks.append(masks_between(prev, cur, keep))
    vid.encoded = encoded
    return vid


# ------------------------------------------------------------ 6. RECORDER

class TransitionRecorder:
    """Watches mask streams and counts which sequences of masks occur, per
    block and overall. It is a way to watch; what to learn from it is the
    swarm's job."""

    def __init__(self, n=3):
        self.n = n
        self.overall = Counter()
        self.by_block = defaultdict(Counter)

    def watch(self, masks_stream):
        if not masks_stream:
            return
        H, W = len(masks_stream[0]), len(masks_stream[0][0])
        for y in range(H):
            for x in range(W):
                seq = [g[y][x] for g in masks_stream]
                for i in range(len(seq) - self.n + 1):
                    gram = tuple(seq[i:i + self.n])
                    if any(gram):
                        self.overall[gram] += 1
                        self.by_block[(y, x)][gram] += 1

    def most_common(self, k=10):
        return self.overall.most_common(k)


# ---------------------------------------------------------------- IMAGE IO

def write_pgm(path, img):
    h, w = len(img), len(img[0])
    with open(path, "wb") as f:
        f.write(f"P5 {w} {h} 255\n".encode())
        f.write(bytes(v for row in img for v in row))


def psnr(a, b):
    se = sum((x - y) ** 2 for ra, rb in zip(a, b) for x, y in zip(ra, rb))
    n = len(a) * len(a[0])
    return float("inf") if se == 0 else 10 * math.log10(255 ** 2 / (se / n))
