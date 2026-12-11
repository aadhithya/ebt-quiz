import { ICONS } from "./icons.js";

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

const SVG = "http://www.w3.org/2000/svg";

function svg(tag, attributes) {
  const node = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

export function icon(name) {
  const node = svg("svg", { viewBox: "0 0 56 56", class: "icon", "aria-hidden": "true" });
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

export function meter(value) {
  const fill = h("span", {});
  // Set through the style object: the content security policy blocks style attributes.
  fill.style.width = `${Math.round(value * 100)}%`;
  return h("span", { class: "meter", "aria-hidden": "true" }, fill);
}
