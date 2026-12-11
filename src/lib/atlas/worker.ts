/// <reference lib="webworker" />
import { createAtlas, type AtlasCore } from "./scene";

/** The atlas off the main thread: three.js, the scene, the shaders and every
 *  frame run here, on a canvas the page handed over. The page keeps the scroll
 *  and the names, and talks to this through messages. */
let core: AtlasCore | undefined;
const post = (m: unknown) => (self as DedicatedWorkerGlobalScope).postMessage(m);

self.onmessage = async (e: MessageEvent) => {
  const m = e.data;
  switch (m.type) {
    case "init":
      try {
        core = await createAtlas(m.canvas, {
          ...m.env,
          onReadout: (r) => post({ type: "readout", r }),
          onLabels: (l) => post({ type: "labels", l }),
          onFirstFrame: () => post({ type: "first" }),
          onSlow: () => post({ type: "slow" }),
        });
      } catch {
        core = undefined;
      }
      post({ type: core ? "ready" : "failed" });
      break;
    case "progress":
      core?.setProgress(m.p, m.cut);
      break;
    case "pointer":
      core?.setPointer(m.x, m.y);
      break;
    case "lift":
      core?.setLift(m.k);
      break;
    case "goto":
      core?.goto(m.p);
      break;
    case "visibility":
      core?.setVisible(m.visible);
      break;
    case "size":
      core?.setSize(m.w, m.h);
      break;
    case "dispose":
      core?.dispose();
      core = undefined;
      self.close();
  }
};
