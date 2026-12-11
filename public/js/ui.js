// Small DOM building blocks. Text is always set as text, never parsed as HTML.

export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (value !== false && value !== null && value !== undefined) {
      node.setAttribute(key, value === true ? "" : value);
    }
  }
  node.append(...children.flat().filter((c) => c !== null && c !== false && c !== undefined));
  return node;
}

// 24x24 outline icons, drawn with the current text colour.
const ICONS = {
  home: "M4 11 12 4l8 7M6 10v10h12V10",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2",
  repeat: "M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5",
  chart: "M5 20v-7M12 20V5M19 20v-10",
  settings: "M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4",
  list: "M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1",
  pin: "M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5",
  bookmark: "M6 4h12v17l-6-4-6 4z",
  chevron: "m9 5 7 7-7 7",
  back: "m15 5-7 7 7 7",
  check: "m5 13 4 4L19 7",
};

const SVG = "http://www.w3.org/2000/svg";

function svg(tag, attributes) {
  const node = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

export function icon(name) {
  const node = svg("svg", { viewBox: "0 0 24 24", class: "icon", "aria-hidden": "true" });
  node.append(svg("path", { d: ICONS[name] }));
  return node;
}

// A donut showing `value` (0 to 1) with a short text in the middle.
export function ring(value, text, caption) {
  const chart = svg("svg", { viewBox: "0 0 36 36", "aria-hidden": "true" });
  const circle = (name) => svg("circle", { class: name, cx: 18, cy: 18, r: 15.9155 });
  chart.append(circle("track"));
  if (value > 0) {
    const arc = circle("arc");
    arc.setAttribute("stroke-dasharray", `${value * 100} 100`);
    chart.append(arc);
  }
  return h(
    "div",
    { class: "ring", role: "img", "aria-label": `${text} ${caption}` },
    chart,
    h("div", {}, h("strong", {}, text), h("span", {}, caption)),
  );
}

export function meter(value, tone = "") {
  const fill = h("span", {});
  // Set through the style object: the content security policy blocks style attributes.
  fill.style.width = `${Math.round(value * 100)}%`;
  return h("span", { class: `meter ${tone}`, "aria-hidden": "true" }, fill);
}
