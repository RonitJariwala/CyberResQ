// Works out where things go on the map. No React here, so it's easy to test.

const BOX_H = 72, GAP_Y = 24;

export function pathTo(map, id) {
  const via = Object.fromEntries(map.accounts.map((a) => [a.id, a.via]));
  const path = [];
  for (let node = id; node && !path.includes(node); node = via[node]) path.unshift(node);
  return path;
}

// Phone layout: a tree, using the strongest route to each account.
export function treeRows(map) {
  const others = map.accounts.filter((a) => a.id !== map.start.id);
  const known = new Set(others.map((a) => a.id));
  const rows = [], seen = new Set();
  const visit = (account, depth) => {
    if (seen.has(account.id)) return;
    seen.add(account.id);
    rows.push({ account, depth });
    others.filter((a) => a.via === account.id).forEach((a) => visit(a, depth + 1));
  };
  others.filter((a) => !known.has(a.via)).forEach((a) => visit(a, 1));
  others.forEach((a) => visit(a, 1)); // nothing is ever left out
  // "up" is how many rows the connecting line must climb to reach the parent.
  return rows.map((row, n) => {
    const parent = rows.findIndex((r) => r.account.id === row.account.via);
    return { ...row, up: row.depth > 1 && parent >= 0 ? n - parent : n + 1 };
  });
}

// Wide layout: one column for each hop away from the hacked item.
export function columns(map, width) {
  const others = map.accounts.filter((a) => a.id !== map.start.id);
  const hops = [...new Set(others.map((a) => Math.max(1, a.hops)))].sort((a, b) => a - b);
  const colOf = (a) => hops.indexOf(Math.max(1, a.hops)) + 1;
  const count = hops.length + 1;
  const boxW = Math.min(200, (width - (count - 1) * 56 - 24) / count);
  if (boxW < 132) return null; // too narrow: use the tree instead
  const step = count > 1 ? (width - 24 - boxW) / (count - 1) : 0;
  const groups = hops.map((_, i) => others.filter((a) => colOf(a) === i + 1));
  const height = Math.max(1, ...groups.map((g) => g.length)) * (BOX_H + GAP_Y);
  const pos = { [map.start.id]: { x: 0, y: (height - BOX_H) / 2, col: 0 } };
  groups.forEach((group, i) => group.forEach((a, row) => {
    pos[a.id] = { x: (i + 1) * step, y: ((row + 0.5) * height) / group.length - BOX_H / 2, col: i + 1 };
  }));
  const lines = map.links.filter((l) => pos[l.from] && pos[l.to]).map((l) => {
    const a = pos[l.from], b = pos[l.to], ay = a.y + BOX_H / 2, by = b.y + BOX_H / 2;
    let d;
    if (a.col === b.col) {
      const x = a.x + boxW; // same column: curve around the side
      d = `M${x} ${ay} C${x + 24} ${ay} ${x + 24} ${by} ${x} ${by}`;
    } else {
      const forward = b.col > a.col;
      const x1 = forward ? a.x + boxW : a.x, x2 = forward ? b.x : b.x + boxW, mid = (x1 + x2) / 2;
      d = `M${x1} ${ay} C${mid} ${ay} ${mid} ${by} ${x2} ${by}`;
    }
    return { ...l, d };
  });
  return { pos, lines, height, boxW, boxH: BOX_H };
}
