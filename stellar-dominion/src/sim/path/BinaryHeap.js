/**
 * Min-heap of integer node ids keyed by float priority. Duplicate pushes are allowed
 * (A* uses lazy deletion via a closed set).
 */
export class BinaryHeap {
  constructor(capacity = 1024) {
    this.nodes = new Int32Array(capacity);
    this.prio = new Float64Array(capacity);
    this.size = 0;
  }

  clear() {
    this.size = 0;
  }

  push(node, priority) {
    if (this.size === this.nodes.length) this.grow();
    let i = this.size++;
    const nodes = this.nodes;
    const prio = this.prio;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (prio[p] <= priority) break;
      nodes[i] = nodes[p];
      prio[i] = prio[p];
      i = p;
    }
    nodes[i] = node;
    prio[i] = priority;
  }

  pop() {
    const nodes = this.nodes;
    const prio = this.prio;
    const top = nodes[0];
    const n = --this.size;
    if (n > 0) {
      const lastNode = nodes[n];
      const lastPrio = prio[n];
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        if (l >= n) break;
        const r = l + 1;
        const c = r < n && prio[r] < prio[l] ? r : l;
        if (prio[c] >= lastPrio) break;
        nodes[i] = nodes[c];
        prio[i] = prio[c];
        i = c;
      }
      nodes[i] = lastNode;
      prio[i] = lastPrio;
    }
    return top;
  }

  grow() {
    const n = new Int32Array(this.nodes.length * 2);
    const p = new Float64Array(this.prio.length * 2);
    n.set(this.nodes);
    p.set(this.prio);
    this.nodes = n;
    this.prio = p;
  }
}
