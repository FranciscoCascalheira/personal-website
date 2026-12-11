import type { AtlasCore, AtlasHandle, Colors, LabelState, Opts } from "./scene";

/** Puts the atlas in `host`. Where the browser can draw WebGL in a worker
 *  (OffscreenCanvas), the whole scene runs there and the page's main thread
 *  only moves the names; elsewhere the same scene runs on the page. */
export async function mountAtlas(host: HTMLElement, opts: Opts = {}): Promise<AtlasHandle | undefined> {
  // the zone the atlas stands in decides its colours (the cover is night)
  const css = getComputedStyle(host);
  const tok = (name: string) => css.getPropertyValue(name).trim();
  const colors = (): Colors => ({
    ink: tok("--text"),
    accent: tok("--accent"),
    bg: tok("--bg"),
    field: tok("--field"),
    atlas: {
      low: tok("--atlas-low"),
      high: tok("--atlas-high"),
      ambient: tok("--atlas-ambient"),
      water: tok("--atlas-water"),
      shore: tok("--atlas-shore"),
      building: tok("--atlas-building"),
      roof: tok("--text"),
      edge: tok("--bg"),
      landmark: tok("--accent"),
      road: tok("--atlas-road"),
      rail: tok("--accent"),
      tram: tok("--accent"),
      window: tok("--atlas-window"),
    },
  });
  const newCanvas = () => {
    const c = document.createElement("canvas");
    c.setAttribute("aria-hidden", "true");
    c.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
    host.appendChild(c);
    return c;
  };

  // the names: page type, so they stay in the DOM; the scene says where
  const names: { el: HTMLSpanElement; dot: HTMLSpanElement; leader: HTMLSpanElement }[] = [];
  const onLabels = (states: LabelState[]) =>
    states.forEach((s, i) => {
      let n = names[i];
      if (!n) {
        const el = document.createElement("span");
        el.className = "mono-label pointer-events-none absolute left-0 top-0 whitespace-nowrap bg-bg/85 px-1.5 py-0.5";
        // inline: .mono-label sets its own (faint) colour outside the utility layer
        el.style.color = s.accent ? "var(--accent-text)" : "var(--text)";
        el.textContent = s.text;
        // the point the name belongs to: a small dot on the ground, and a leader up to the name
        const dot = document.createElement("span");
        dot.className = `pointer-events-none absolute left-0 top-0 size-1.5 rounded-full ${s.accent ? "bg-accent" : "bg-text"}`;
        const leader = document.createElement("span");
        leader.className = `pointer-events-none absolute left-0 top-0 h-6 w-px ${s.accent ? "bg-accent" : "bg-text"}`;
        for (const x of [el, dot, leader]) {
          x.style.opacity = "0";
          x.style.transition = "opacity 0.45s var(--ease-press)";
          host.appendChild(x);
        }
        n = names[i] = { el, dot, leader };
      }
      n.el.style.opacity = n.dot.style.opacity = n.leader.style.opacity = String(s.opacity);
      if (s.opacity > 0) {
        n.el.style.transform = `translate(${s.x}px, ${s.y - 24}px) translate(${s.flip ? "-100%" : "0"}, -100%)`;
        n.dot.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%)`;
        n.leader.style.transform = `translate(${s.x}px, ${s.y - 24}px)`;
      }
    });

  const rect = host.getBoundingClientRect();
  const env = { ...opts, width: rect.width, height: rect.height, dpr: Math.min(window.devicePixelRatio || 1, 2), colors: colors() };
  const { onReadout, onFirstFrame, onSlow, ...data } = env;

  let core: Pick<AtlasCore, "setProgress" | "goto" | "setPointer" | "setLift" | "setSize" | "setVisible" | "dispose"> | undefined;
  let workerTried = false;
  let canvas = newCanvas();
  if (typeof canvas.transferControlToOffscreen === "function" && typeof Worker === "function") {
    workerTried = true;
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    const offscreen = canvas.transferControlToOffscreen();
    const ok = await new Promise<boolean>((resolve) => {
      worker.onmessage = (e: MessageEvent) => {
        const m = e.data;
        if (m.type === "ready" || m.type === "failed") resolve(m.type === "ready");
        else if (m.type === "readout") onReadout?.(m.r);
        else if (m.type === "labels") onLabels(m.l);
        else if (m.type === "first") onFirstFrame?.();
        else if (m.type === "slow") onSlow?.();
      };
      worker.onerror = () => resolve(false);
      worker.postMessage({ type: "init", canvas: offscreen, env: data }, [offscreen]);
    });
    if (ok) {
      core = {
        setProgress: (p, cut) => worker.postMessage({ type: "progress", p, cut }),
        goto: (p) => worker.postMessage({ type: "goto", p }),
        setPointer: (x, y) => worker.postMessage({ type: "pointer", x, y }),
        setLift: (k) => worker.postMessage({ type: "lift", k }),
        setSize: (w, h) => worker.postMessage({ type: "size", w, h }),
        setVisible: (visible) => worker.postMessage({ type: "visibility", visible }),
        dispose: () => worker.postMessage({ type: "dispose" }),
      };
    } else {
      // no WebGL in a worker here (Safari before 17): the page draws it instead
      worker.terminate();
      canvas.remove();
      canvas = newCanvas();
    }
  }
  if (!core) {
    // The scene is not worth a second download of three.js (the worker already
    // fetched its own copy) on a machine with no WebGL at all. A throwaway
    // context here costs a main-thread stall, so it is paid only after the worker has failed.
    const gl = document.createElement("canvas");
    if (workerTried && !(gl.getContext("webgl2") ?? gl.getContext("webgl"))) {
      canvas.remove();
      return undefined;
    }
    const { createAtlas } = await import("./scene");
    core = await createAtlas(canvas, { ...env, onLabels });
  }
  if (!core) {
    canvas.remove();
    return undefined;
  }

  const c = core;
  const ro = new ResizeObserver(() => {
    const r = host.getBoundingClientRect();
    c.setSize(r.width, r.height);
  });
  ro.observe(host);
  // a hidden tab, or a page that does not want the atlas, draws nothing:
  // the signatures' loop stops until it shows again
  let wanted = true;
  const onVisibility = () => c.setVisible(wanted && document.visibilityState === "visible");
  document.addEventListener("visibilitychange", onVisibility);
  onVisibility();
  return {
    setProgress: c.setProgress,
    goto: c.goto,
    setPointer: c.setPointer,
    setLift: c.setLift,
    setVisible(visible) {
      wanted = visible;
      onVisibility();
    },
    dispose() {
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      c.dispose();
      canvas.remove();
      for (const n of names) {
        n.el.remove();
        n.dot.remove();
        n.leader.remove();
      }
    },
  };
}
