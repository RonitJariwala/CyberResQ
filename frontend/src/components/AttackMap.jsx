import { useEffect, useRef, useState } from "react";
import { columns, pathTo, treeRows } from "../mapLayout.js";
import { Proofs } from "./Findings.jsx";

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  return [ref, width];
}

const riskText = (a) => `${a.risk} risk${a.two_factor ? ", two-factor" : ""}`;

export default function AttackMap({ map, show }) {
  const [ref, width] = useWidth();
  const others = map.accounts.filter((a) => a.id !== map.start.id);
  const [picked, setPicked] = useState(map.accounts[0]?.id);
  const account = map.accounts.find((a) => a.id === picked);
  const path = picked ? pathTo(map, picked) : [];
  const onPath = (l) => path.some((id, n) => id === l.from && path[n + 1] === l.to);
  const wide = width > 0 && others.length > 0 ? columns(map, width) : null;

  const start = <><b>{map.start.label}</b><span>Hacked {map.start.kind}</span></>;
  const node = (a, style) => (
    <button key={a.id} style={style} className={`node ${a.risk}`} aria-pressed={a.id === picked} onClick={() => setPicked(a.id)}>
      <b>{a.label}</b><span>{riskText(a)}</span>
    </button>
  );

  return (
    <div ref={ref}>
      {!others.length && <p>We found no route from {map.start.label} to your other accounts.</p>}
      {others.length > 0 && <p className="quiet">Choose an account to see how an attacker could get there.</p>}

      {wide && (
        <div className="map-wide" style={{ height: wide.height }}>
          <svg width={width} height={wide.height} aria-hidden="true">
            {[...wide.lines].sort((a, b) => onPath(a) - onPath(b)).map((l) => (
              <path key={`${l.from}-${l.to}`} d={l.d} className={`line ${l.basis}${onPath(l) ? " lit" : ""}`} />
            ))}
          </svg>
          <div className="node start" style={{ left: 0, top: wide.pos[map.start.id].y, width: wide.boxW, height: wide.boxH }}>{start}</div>
          {others.map((a) => node(a, { left: wide.pos[a.id].x, top: wide.pos[a.id].y, width: wide.boxW, height: wide.boxH }))}
        </div>
      )}
      {!wide && width > 0 && others.length > 0 && (
        <div className="map-tree">
          <div className="node start">{start}</div>
          {treeRows(map).map(({ account: a, depth, up }) => (
            <div key={a.id} className="branch" style={{ marginLeft: Math.min(depth, 5) * 22, "--up": up - 1 }}>{node(a)}</div>
          ))}
        </div>
      )}

      {account && (
        <div className="why" aria-live="polite">
          <h3>{account.label}</h3>
          <p>At risk because {account.reason}.</p>
          <Proofs ids={account.evidence} show={show} />
        </div>
      )}
      {wide && <p className="quiet">Solid thick line: evidence shows sign-in details were read. Solid thin line: malware ran, so they may have been. Dashed line: possible, based on how your accounts are set up.</p>}
      {map.not_reached.length > 0 && <p>No route found to {map.not_reached.join(", ")}.</p>}
    </div>
  );
}
