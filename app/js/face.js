/* Live face check in the browser (MediaPipe Face Landmarker). Video frames stay on the device and are never uploaded.
   The user must show a face, blink twice, turn their head and smile. This proves a live person is present. It does not match an ID. */
window.Face = (function () {
  const BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21";
  const MODEL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
  let lm = null;
  async function load() {
    if (lm) return lm;
    const m = await import(BASE + "/vision_bundle.mjs"), files = await m.FilesetResolver.forVisionTasks(BASE + "/wasm");
    const opts = (delegate) => ({ baseOptions: { modelAssetPath: MODEL, delegate }, outputFaceBlendshapes: true, runningMode: "VIDEO", numFaces: 1 });
    try { lm = await m.FaceLandmarker.createFromOptions(files, opts("GPU")); } catch (e) { lm = await m.FaceLandmarker.createFromOptions(files, opts("CPU")); }
    return lm;
  }
  const score = (r, name) => { const b = r.faceBlendshapes && r.faceBlendshapes[0], c = b && b.categories.find((x) => x.categoryName === name); return c ? c.score : 0; };
  const yaw = (r) => { const p = r.faceLandmarks[0]; return (p[1].x - (p[234].x + p[454].x) / 2) / Math.abs(p[454].x - p[234].x); }; // 0 = facing the camera
  const STEPS = [
    { say: "Look straight at the camera", check: (r, s) => { s.n = (s.n || 0) + (r.faceLandmarks.length ? 1 : 0); return s.n >= 8; } },
    { say: "Blink twice", check: (r, s) => {
        if (!r.faceLandmarks.length) return false;
        const e = (score(r, "eyeBlinkLeft") + score(r, "eyeBlinkRight")) / 2;
        if (e < 0.25) { if (s.closed) { s.blinks = (s.blinks || 0) + 1; s.closed = false; } s.open = true; } else if (e > 0.5 && s.open) s.closed = true;
        return (s.blinks || 0) >= 2; } },
    { say: "Turn your head to one side", check: (r, s) => { if (!r.faceLandmarks.length) return false; s.n = (s.n || 0) + (Math.abs(yaw(r)) > 0.15 ? 1 : 0); return s.n >= 4; } },
    { say: "Smile", check: (r, s) => { s.n = (s.n || 0) + ((score(r, "mouthSmileLeft") + score(r, "mouthSmileRight")) / 2 > 0.45 ? 1 : 0); return s.n >= 3; } },
  ];
  // Resolves { ok: true } or { ok: false, failed: "step that timed out" }. Throws if the model cannot load.
  async function run(video, say) {
    say("Loading the face model…"); const l = await load();
    for (const step of STEPS) {
      say(step.say); const s = {}, t0 = performance.now();
      for (;;) {
        if (performance.now() - t0 > 15000) return { ok: false, failed: step.say };
        await new Promise((r) => setTimeout(r, 60));
        if (video.readyState < 2) continue;
        if (step.check(l.detectForVideo(video, performance.now()), s)) break;
      }
    }
    return { ok: true };
  }
  return { run };
})();
