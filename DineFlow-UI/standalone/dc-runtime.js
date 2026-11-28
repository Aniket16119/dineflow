/*
 * dc-runtime.js — a tiny runtime that lets the DineFlow prototype screens
 * (written in the Design Component ".dc.html" format) run in any browser.
 *
 * Supports: {{path}} holes in text and attributes, <sc-for list as>,
 * <sc-if value>, onClick / onChange handlers, and a DCLogic base class with
 * state / setState / forceUpdate. Re-renders the whole screen on each change.
 *
 * This is for the clickable prototype only. The real app should be rebuilt
 * as a proper frontend (e.g. React) calling the Spring Boot API.
 */
(function () {
  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; this.__render = null; }
    setState(update) {
      const patch = typeof update === "function" ? update(this.state, this.props) : update;
      this.state = Object.assign({}, this.state, patch || {});
      if (this.__render) this.__render();
    }
    forceUpdate() { if (this.__render) this.__render(); }
  }
  window.DCLogic = DCLogic;

  const WHOLE = /^\s*\{\{\s*([^{}]+?)\s*\}\}\s*$/;
  const ANY = /\{\{\s*([^{}]+?)\s*\}\}/g;

  function lookup(path, scope) {
    path = path.trim();
    if (path === "true") return true;
    if (path === "false") return false;
    if (path === "null") return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    if (/^(['"]).*\1$/.test(path)) return path.slice(1, -1);
    let v = scope;
    for (const part of path.split(".")) {
      if (v == null) return undefined;
      v = v[part];
    }
    return v;
  }
  const str = (v) => (v == null ? "" : String(v));

  function processAttrs(el, scope) {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name, raw = attr.value;
      if (name.startsWith("hint-")) { el.removeAttribute(name); continue; }
      if (!raw.includes("{{")) continue;
      const whole = raw.match(WHOLE);
      if (/^on[a-z]+$/i.test(name) && whole) {
        el.removeAttribute(name);
        const fn = lookup(whole[1], scope);
        if (typeof fn !== "function") continue;
        let evt = name.slice(2).toLowerCase();
        if (evt === "change" && (el.tagName === "INPUT" || el.tagName === "TEXTAREA")) evt = "input";
        el.addEventListener(evt, (e) => fn(e));
        continue;
      }
      const val = whole ? lookup(whole[1], scope) : raw.replace(ANY, (_, p) => str(lookup(p, scope)));
      if (val === false && /^(checked|disabled|readonly|selected|hidden)$/i.test(name)) { el.removeAttribute(name); continue; }
      el.setAttribute(name, str(val));
      if (name === "value" && "value" in el) el.value = str(val);
    }
  }

  function processNode(node, scope) {
    if (node.nodeType === 3) {
      if (node.nodeValue.includes("{{")) node.nodeValue = node.nodeValue.replace(ANY, (_, p) => str(lookup(p, scope)));
      return;
    }
    if (node.nodeType !== 1) return;
    const tag = node.tagName.toLowerCase();
    if (tag === "sc-for") {
      const listExpr = (node.getAttribute("list") || "").match(WHOLE);
      const list = listExpr ? lookup(listExpr[1], scope) : [];
      const as = node.getAttribute("as") || "item";
      const frag = document.createDocumentFragment();
      (Array.isArray(list) ? list : []).forEach((item, i) => {
        const child = Object.assign(Object.create(scope), { [as]: item, $index: i });
        for (const c of Array.from(node.childNodes)) {
          const copy = c.cloneNode(true);
          const holder = document.createElement("div");
          holder.appendChild(copy);
          processChildren(holder, child);
          while (holder.firstChild) frag.appendChild(holder.firstChild);
        }
      });
      node.replaceWith(frag);
      return;
    }
    if (tag === "sc-if") {
      const expr = (node.getAttribute("value") || "").match(WHOLE);
      const ok = expr ? !!lookup(expr[1], scope) : false;
      if (!ok) { node.remove(); return; }
      const holder = document.createElement("div");
      while (node.firstChild) holder.appendChild(node.firstChild);
      processChildren(holder, scope);
      const frag = document.createDocumentFragment();
      while (holder.firstChild) frag.appendChild(holder.firstChild);
      node.replaceWith(frag);
      return;
    }
    processAttrs(node, scope);
    processChildren(node, scope);
  }
  function processChildren(parent, scope) {
    for (const c of Array.from(parent.childNodes)) processNode(c, scope);
  }

  function focusKey(el) {
    if (!el || el === document.body) return null;
    return el.getAttribute("placeholder") || el.getAttribute("aria-label") || el.getAttribute("name") || null;
  }

  function boot() {
    const host = document.querySelector("x-dc");
    const script = document.querySelector('script[data-dc-script]');
    if (!host) return;
    // Move <helmet> contents (fonts, styles) into <head>.
    const helmet = host.querySelector("helmet");
    if (helmet) { for (const c of Array.from(helmet.children)) document.head.appendChild(c); helmet.remove(); }
    const template = host.innerHTML;
    let props = {};
    try {
      const raw = JSON.parse(script.getAttribute("data-props") || "{}");
      for (const k of Object.keys(raw)) if (!k.startsWith("$") && raw[k] && "default" in raw[k]) props[k] = raw[k].default;
    } catch (e) { /* no props */ }
    const Component = new Function("DCLogic", script.textContent + "\n;return Component;")(DCLogic);
    const comp = new Component(props);
    let queued = false;
    const render = () => {
      queued = false;
      const active = document.activeElement, key = focusKey(active);
      const caret = active && "selectionStart" in active ? active.selectionStart : null;
      const scrolls = Array.from(host.querySelectorAll("*")).map((el) => el.scrollTop);
      const vals = comp.renderVals ? comp.renderVals() || {} : {};
      const holder = document.createElement("div");
      holder.innerHTML = template;
      processChildren(holder, vals);
      host.replaceChildren(...holder.childNodes);
      Array.from(host.querySelectorAll("*")).forEach((el, i) => { if (scrolls[i]) el.scrollTop = scrolls[i]; });
      if (key) {
        const again = Array.from(host.querySelectorAll("input,textarea,select,button")).find((el) => focusKey(el) === key);
        if (again) { again.focus(); try { if (caret != null) again.setSelectionRange(caret, caret); } catch (e) { /* not text */ } }
      }
      if (!comp.__mounted) { comp.__mounted = true; if (comp.componentDidMount) comp.componentDidMount(); }
    };
    comp.__render = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };
    render();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
