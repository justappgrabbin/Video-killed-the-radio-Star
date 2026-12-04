"""Same test, relational situations: a block is described by its patterns
and by how it differs from its left neighbour, not by absolute values.
The change it learns is 'become like the neighbour was', also relative."""
import test_learning as T
from hexcodec import *

def rel_context(states, y, x):
    s = states[y][x]
    if x == 0: return ("edge", tuple(h for h, _ in s.terms[:2]))
    l = states[y][x - 1]
    return (round((l.fill - s.fill) / 2048), tuple(h for h, _ in s.terms[:2]), tuple(h for h, _ in l.terms[:2]))

class Relational(T.CountingLearner):
    def watch(self, encoded, k=T.KEEP):
        for a, b in zip(encoded, encoded[1:]):
            for y in range(len(a)):
                for x in range(len(a[0])):
                    # relative change: does it take on its neighbour's content? by how much?
                    src = a[y][x - 1] if x else a[y][x]
                    took = round((b[y][x].fill - a[y][x].fill) / max(1, abs(src.fill - a[y][x].fill)) * 4) if x else 0
                    self.counts[rel_context(a, y, x)][took] += 1
    def predict_masks(self, states, k=T.KEEP):
        grid, known = [], 0
        for y in range(len(states)):
            row = []
            for x in range(len(states[0])):
                c = self.counts.get(rel_context(states, y, x))
                s = states[y][x]
                if c and x:
                    known += 1
                    took = c.most_common(1)[0][0] / 4
                    l = states[y][x - 1]
                    target = BlockState(round(s.fill + took * (l.fill - s.fill)),
                                        l.terms if took >= 0.5 else s.terms)
                    row.append(delta_between(s, target, k))
                else:
                    row.append(BlockDelta((0,) * k, 0, (0,) * k))
            grid.append(row)
        return grid, known

T.CountingLearner = Relational
T.context = rel_context
T.run("A. same row, new start position", [(12, 32)], (20, 32))
T.run("B. new row it never saw", [(12, 32)], (12, 16))
T.run("C. trained on two rows, tested on a third", [(12, 32), (12, 16)], (12, 48))
