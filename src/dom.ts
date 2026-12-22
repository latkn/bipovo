import { effect, type Signal } from "./signals";

type Attributes = Record<string, unknown>;
interface ElementSpec {
  tag: string;
  attrs: Attributes;
  children: Child[];
}
export type Child = ElementSpec | string | number | boolean | null | undefined | Child[];
type Events = { [K in keyof HTMLElementEventMap as `on${K}`]?: (event: HTMLElementEventMap[K]) => unknown };
declare global {
  namespace JSX {
    type Element = Child;
    interface ElementChildrenAttribute {
      children: unknown;
    }
    interface IntrinsicElements {
      [tag: string]: Attributes & Events;
    }
  }
}

export function group({ children }: { children: Child[] }) {
  return children;
}
export function dom(
  tag: string | ((props: Attributes) => Child),
  attrs: Attributes | null,
  ...children: Child[]
): Child {
  if (typeof tag === "function") return tag({ ...attrs, children });
  return { tag, attrs: attrs || {}, children };
}
export function classes(...tokens: (string | Record<string, unknown>)[]) {
  return tokens.flatMap((t) => (typeof t === "string" ? [t] : Object.keys(t).filter((k) => t[k]))).join(" ");
}

function attribute(el: Element, key: string, value: unknown) {
  if (key === "key" || key === "ref") return;
  if (key.startsWith("on")) {
    Reflect.set(el, key, value ?? null);
  } else if (key === "art") {
    // Only application-owned SVG strings. Names and messages always use text nodes.
    el.innerHTML = String(value ?? "");
  } else if (
    (key === "value" && el instanceof HTMLSelectElement) ||
    (key === "value" && el instanceof HTMLInputElement)
  ) {
    const text = String(value ?? "");
    if (el.value !== text) el.value = text;
  } else if (key === "checked" && el instanceof HTMLInputElement) {
    el.checked = !!value;
  } else if (key === "style" && value && typeof value === "object") {
    Object.assign((el as HTMLElement).style, value);
  } else if (value == null || (value === false && !key.startsWith("aria-") && key !== "value")) {
    el.removeAttribute(key);
  } else
    el.setAttribute(key, value === true && !key.startsWith("aria-") && key !== "value" ? "" : String(value));
}

interface Entry {
  node: Node;
  tag: string;
  attrs: Attributes;
  children: Entry[];
}
function detach(entry: Entry) {
  const ref = entry.attrs.ref as Signal<Node | undefined> | undefined;
  if (ref?.value === entry.node) ref.value = undefined;
  entry.children.forEach(detach);
}
function flatten(input: Child, out: (string | ElementSpec)[]) {
  if (Array.isArray(input)) for (const item of input) flatten(item, out);
  else if (input != null && typeof input !== "boolean")
    out.push(typeof input === "number" ? String(input) : input);
}
// Keep existing controls, selection, open dialogs and pointer capture on updates.
// Only nodes owned by this view are touched (the studio manages its own elements).
function patch(parent: Element, old: Entry[], content: Child): Entry[] {
  const items: (string | ElementSpec)[] = [];
  flatten(content, items);
  const remaining = new Set(old);
  const result: Entry[] = [];
  let cursor = parent.firstChild;
  for (const item of items) {
    const tag = typeof item === "string" ? "#text" : item.tag;
    const attrs: Attributes = typeof item === "string" ? {} : item.attrs;
    let entry: Entry | undefined;
    for (const candidate of remaining) {
      if (candidate.tag === tag && candidate.attrs.key === attrs.key && candidate.attrs.ref === attrs.ref) {
        entry = candidate;
        break;
      }
    }
    const fresh = !entry;
    if (entry) remaining.delete(entry);
    else {
      const node =
        tag === "#text"
          ? document.createTextNode("")
          : tag === "svg" || parent instanceof SVGElement
            ? document.createElementNS("http://www.w3.org/2000/svg", tag)
            : document.createElement(tag);
      entry = { node, tag, attrs: {}, children: [] };
    }
    const { node } = entry;
    if (typeof item === "string") {
      if (node.nodeValue !== item) node.nodeValue = item;
    } else {
      const el = node as Element;
      for (const key of Object.keys(entry.attrs)) if (!(key in attrs)) attribute(el, key, null);
      for (const [key, value] of Object.entries(attrs)) {
        if (key !== "value" && !Object.is(entry.attrs[key], value)) attribute(el, key, value);
      }
      if (!("art" in attrs)) entry.children = patch(el, entry.children, item.children);
      if ("value" in attrs && (el instanceof HTMLSelectElement || entry.attrs.value !== attrs.value))
        attribute(el, "value", attrs.value);
      entry.attrs = attrs;
    }
    if (cursor !== node) parent.insertBefore(node, cursor);
    cursor = node.nextSibling;
    if (fresh && attrs.ref) (attrs.ref as Signal<Node>).value = node;
    result.push(entry);
  }
  for (const entry of remaining) {
    detach(entry);
    entry.node.parentNode?.removeChild(entry.node);
  }
  return result;
}
export function mount(root: HTMLElement, view: () => Child) {
  root.replaceChildren();
  let entries: Entry[] = [];
  return effect(() => {
    entries = patch(root, entries, view());
  });
}
