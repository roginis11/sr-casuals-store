// TEST DOUBLE ONLY - NOT Fabric.js. A tiny stand-in with the few calls the designer uses,
// so the page's own glue code (add text/image, save design, preview, cart) can be tested.
// It does not test touch, resizing handles, clipping or real Fabric behaviour.
(function () {
  class Obj {
    constructor(o) { Object.assign(this, { left: 0, top: 0, scaleX: 1, scaleY: 1, angle: 0, visible: true, originX: "center", originY: "center" }, o); }
    set(k, v) { if (typeof k === "object") Object.assign(this, k); else this[k] = v; return this; }
    setCoords() {}
    getScaledHeight() { return (this.height || 50) * this.scaleY; }
    scaleToWidth(w) { const s = w / (this.width || 1); this.scaleX = this.scaleY = s; }
    scaleToHeight(h) { const s = h / (this.height || 1); this.scaleX = this.scaleY = s; }
  }
  class Rect extends Obj {}
  class IText extends Obj { constructor(text, o) { super(o); this.text = text; this.fontSize = this.fontSize || 20; this.width = text.length * this.fontSize * 0.6; this.height = this.fontSize * 1.2; } }
  class FabricImage extends Obj {
    static fromURL(url) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => { const o = new FabricImage(); o.el = i; o.width = i.width; o.height = i.height; res(o); }; i.onerror = () => rej(new Error("bad image")); i.src = url; }); }
  }
  class Canvas {
    constructor(id, opts) {
      const el = document.getElementById(id);
      const wrap = document.createElement("div"); wrap.className = "canvas-container"; wrap.style.width = opts.width + "px"; wrap.style.height = opts.height + "px";
      el.parentNode.insertBefore(wrap, el); wrap.appendChild(el);
      el.width = opts.width; el.height = opts.height; this.lowerCanvasEl = el; this.w = opts.width; this.h = opts.height;
      this._objects = []; this._active = null; this._h = {};
    }
    on(ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); }
    _emit(ev) { (this._h[ev] || []).forEach((f) => f()); }
    add(o) { this._objects.push(o); this.renderAll(); }
    remove(o) { this._objects = this._objects.filter((x) => x !== o); this.renderAll(); }
    getObjects() { return this._objects.slice(); }
    setActiveObject(o) { this._active = o; this._emit("selection:created"); }
    getActiveObject() { return this._active; }
    discardActiveObject() { this._active = null; }
    requestRenderAll() { this.renderAll(); }
    renderAll() {
      const c = this.lowerCanvasEl.getContext("2d"); c.clearRect(0, 0, this.w, this.h);
      for (const o of this._objects) {
        if (o.visible === false) continue;
        c.save(); c.translate(o.left, o.top); c.rotate((o.angle * Math.PI) / 180); c.scale(o.scaleX, o.scaleY);
        const originLeft = o.originX === "left";
        if (o instanceof Rect) { c.setLineDash(o.strokeDashArray || []); c.strokeStyle = o.stroke || "#000"; c.strokeRect(originLeft ? 0 : -o.width / 2, originLeft ? 0 : -o.height / 2, o.width, o.height); }
        else if (o instanceof IText) { c.fillStyle = o.fill; c.font = `${o.fontWeight === "bold" ? "bold " : ""}${o.fontSize}px ${o.fontFamily}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(o.text, 0, 0); }
        else if (o instanceof FabricImage) c.drawImage(o.el, -o.width / 2, -o.height / 2);
        c.restore();
      }
    }
  }
  window.fabric = { Canvas, Rect, IText, FabricImage, version: "fake-test-double" };
})();
