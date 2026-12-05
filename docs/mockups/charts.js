// Small SVG chart helpers shared by the three mockups. Sample data only.
(function () {
  const NS = 'http://www.w3.org/2000/svg';

  window.MOCK = {
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    revenue: [18400, 22100, 19800, 27600, 31200, 28900, 34500, 30200, 38700, 41300, 36800, 22000],
    won: [3, 4, 3, 5, 5, 4, 6, 5, 6, 7, 6, 1],
  };

  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  window.fmtUSD = (n) => usd.format(n);
  window.fmtK = (n) => (n === 0 ? '$0' : '$' + n / 1000 + 'k');

  function make(tag, attrs, parent, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }

  function setup(svg) {
    const cs = getComputedStyle(svg.parentElement);
    const w = svg.parentElement.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const h = +svg.dataset.h || 220;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('width', w);
    svg.setAttribute('height', h);
    svg.innerHTML = '';
    return { w, h };
  }

  function grid(svg, o, w, h, p) {
    for (let i = 0; i <= o.ticks; i++) {
      const y = p.t + (h - p.t - p.b) * (1 - i / o.ticks);
      make('line', { x1: p.l, x2: w - p.r, y1: y, y2: y, stroke: o.grid || '#E3EAEC', 'stroke-width': 1 }, svg);
      make('text', { x: p.l - 10, y: y + 4, 'text-anchor': 'end', class: 'ax' }, svg, o.yfmt(o.max * i / o.ticks));
    }
  }

  function smooth(pts) {
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2, t = 0.18;
      const c1 = [p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t];
      const c2 = [p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t];
      d += `C${c1} ${c2} ${p2}`;
    }
    return d;
  }

  function callout(svg, x, y, text, o) {
    const wBox = text.length * 7.4 + 18;
    const g = make('g', {}, svg);
    make('rect', { x: x - wBox / 2, y: y - 36, width: wBox, height: 24, rx: 6, fill: o.calloutFill || '#073B4C' }, g);
    make('text', { x, y: y - 20, 'text-anchor': 'middle', class: 'callout', fill: o.calloutText || '#FFFFFF' }, g, text);
  }

  window.lineChart = function (svg, o) {
    const { w, h } = setup(svg);
    const p = Object.assign({ l: 52, r: 24, t: 44, b: 30 }, o.pad);
    grid(svg, o, w, h, p);
    const n = o.values.length, iw = w - p.l - p.r, ih = h - p.t - p.b;
    const X = (i) => p.l + (iw * i) / (n - 1);
    const Y = (v) => p.t + ih * (1 - v / o.max);
    o.labels.forEach((l, i) => make('text', { x: X(i), y: h - 8, 'text-anchor': 'middle', class: 'ax' }, svg, l));
    const pts = o.values.map((v, i) => [X(i), Y(v)]);
    const d = smooth(pts);
    if (o.area) make('path', { d: `${d}L${X(n - 1)},${p.t + ih}L${X(0)},${p.t + ih}Z`, fill: o.area }, svg);
    if (o.partialLast) {
      // draw the last segment dashed: the current month is not over yet
      const solid = smooth(pts.slice(0, n - 1));
      make('path', { d: solid, fill: 'none', stroke: o.stroke, 'stroke-width': o.width || 2.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
      make('path', { d: smooth(pts.slice(n - 2)), fill: 'none', stroke: o.stroke, 'stroke-width': o.width || 2.5, 'stroke-dasharray': '4 5', 'stroke-linecap': 'round' }, svg);
    } else {
      make('path', { d, fill: 'none', stroke: o.stroke, 'stroke-width': o.width || 2.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
    }
    if (o.dots) pts.forEach(([x, y]) => make('circle', { cx: x, cy: y, r: 3.5, fill: o.dotFill || '#FFFFFF', stroke: o.stroke, 'stroke-width': 2 }, svg));
    if (o.highlight != null) {
      const [x, y] = pts[o.highlight];
      make('line', { x1: x, x2: x, y1: y, y2: p.t + ih, stroke: o.stroke, 'stroke-width': 1, 'stroke-dasharray': '2 4' }, svg);
      make('circle', { cx: x, cy: y, r: 6, fill: o.stroke, stroke: '#FFFFFF', 'stroke-width': 2.5 }, svg);
      callout(svg, x, y, `${o.labels[o.highlight]} ${fmtUSD(o.values[o.highlight])}`, o);
    }
  };

  window.barChart = function (svg, o) {
    const { w, h } = setup(svg);
    const p = Object.assign({ l: 36, r: 12, t: 22, b: 30 }, o.pad);
    grid(svg, o, w, h, p);
    const n = o.values.length, iw = w - p.l - p.r, ih = h - p.t - p.b, band = iw / n;
    const bw = Math.min(band * (o.fill || 0.58), o.maxBar || 30), r = Math.min(5, bw / 2), y0 = p.t + ih;
    o.values.forEach((v, i) => {
      const x = p.l + band * i + (band - bw) / 2, y = p.t + ih * (1 - v / o.max);
      const fill = (o.colors && o.colors[i]) || o.color;
      make('path', { d: `M${x},${y0}V${y + r}Q${x},${y} ${x + r},${y}H${x + bw - r}Q${x + bw},${y} ${x + bw},${y + r}V${y0}Z`, fill }, svg);
      if (o.valueLabels) make('text', { x: x + bw / 2, y: y - 6, 'text-anchor': 'middle', class: 'val' }, svg, o.valueFmt ? o.valueFmt(v) : v);
      make('text', { x: x + bw / 2, y: h - 8, 'text-anchor': 'middle', class: 'ax' }, svg, o.labels[i]);
    });
  };
})();
