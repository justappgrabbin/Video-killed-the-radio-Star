"""
Learning compatibility test: can transitions learned from one video
predict the motion in a video it has never seen? No neural nets: the
learner only counts which change follows which situation.

Loop 1  watch real video   -> count (situation -> next change)
Loop 2  watch own output    -> predict, compare with the target, add the
                               corrections to the counts, try again
Score   PSNR of predicted frames vs. the real ones, against a baseline
        that just freezes the first frame.
"""
from collections import Counter, defaultdict
from hexcodec import *

W, H, N, TIER, KEEP = 64, 64, 12, "base", 8


def disc_video(x0, y0, dx=4, radius2=100):
    def frame(t):
        cx, cy = x0 + t * dx, y0
        return [[min(255, int(x * 2 + y) + (180 if (x - cx) ** 2 + (y - cy) ** 2 < radius2 else 0))
                 for x in range(W)] for y in range(H)]
    return [frame(t) for t in range(N)]


def sig(s: BlockState):
    return (s.fill, tuple(s.terms))


def context(states, y, x):
    """The situation one block is in: itself and its left neighbour.
    Motion to the right shows up as the left neighbour's content
    arriving here next."""
    left = states[y][x - 1] if x > 0 else None
    return (sig(states[y][x]), sig(left) if left else None)


class CountingLearner:
    def __init__(self):
        self.counts = defaultdict(Counter)

    def watch(self, encoded, k=KEEP):
        for a, b in zip(encoded, encoded[1:]):
            for y in range(len(a)):
                for x in range(len(a[0])):
                    d = delta_between(a[y][x], b[y][x], k)
                    self.counts[context(a, y, x)][(d.hex_masks, d.fill_delta, d.level_deltas)] += 1

    def predict_masks(self, states, k=KEEP):
        grid, known = [], 0
        for y in range(len(states)):
            row = []
            for x in range(len(states[0])):
                c = self.counts.get(context(states, y, x))
                if c:
                    known += 1
                    hm, fd, ld = c.most_common(1)[0][0]
                    row.append(BlockDelta(hm, fd, ld))
                else:
                    row.append(BlockDelta((0,) * k, 0, (0,) * k))   # unknown situation: stay still
            grid.append(row)
        return grid, known

    def rollout(self, keyframe, steps):
        states, frames, seen = keyframe, [], 0
        for _ in range(steps):
            masks, known = self.predict_masks(states)
            seen += known
            states = apply_masks(states, masks, KEEP)
            frames.append(states)
        return frames, seen


def score(pred_states, real_frames):
    return sum(psnr(r, decode_frame(p, TIER)) for p, r in zip(pred_states, real_frames)) / len(real_frames)


def run(name, train_starts, test_start):
    learner = CountingLearner()
    for x0, y0 in train_starts:                       # loop 1: watch real video
        learner.watch([encode_frame(f, W, H, TIER, KEEP) for f in disc_video(x0, y0)])
    test = disc_video(*test_start)
    key = encode_frame(test[0], W, H, TIER, KEEP)
    pred, seen = learner.rollout(key, N - 1)
    frozen = score([key] * (N - 1), test[1:])
    learned = score(pred, test[1:])
    total = 64 * (N - 1)
    print(f"{name}\n  frozen baseline {frozen:5.1f} dB | learned {learned:5.1f} dB | "
          f"situations recognised {seen}/{total}")

    # loop 2: watch own output, correct, try again
    enc_test = [encode_frame(f, W, H, TIER, KEEP) for f in test]
    for rnd in range(1, 4):
        states = key
        for t in range(1, N):
            masks, _ = learner.predict_masks(states)
            nxt = apply_masks(states, masks, KEEP)
            if decode_frame(nxt, TIER) != decode_frame(enc_test[t], TIER):
                learner.watch([states, enc_test[t]])      # add the correction
            states = enc_test[t]                          # continue from the truth
        pred, seen = learner.rollout(key, N - 1)
        print(f"  after self-correction round {rnd}: {score(pred, test[1:]):5.1f} dB")
    return pred, test


if __name__ == "__main__":
    run("A. same row, new start position (block-aligned)", [(12, 32)], (20, 32))
    run("B. new row it never saw", [(12, 32)], (12, 16))
    pred, test = run("C. trained on two rows, tested on a third", [(12, 32), (12, 16)], (12, 48))
    gap = lambda img: [r + [255] * 4 for r in img]
    pics = [gap(test[i]) for i in (3, 6, 9)] + [gap(decode_frame(pred[i - 1], TIER)) for i in (3, 6, 9)]
    import demo  # noqa: reuse its PNG writer
    demo.write_png("learning_real_vs_predicted.png",
                   [sum((p[y] for p in pics), []) for y in range(H)], 3)
