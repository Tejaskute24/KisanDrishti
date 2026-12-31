"use client";

import React, { useEffect, useRef, useState } from "react";
import { Rotate3DIcon } from "./Icons";

/**
 * Exact client-only Three.js port of Kisan-Drishti-Reference/source/scene.js.
 * Only mounted on the public landing page. Preserves geometry, 768x1024 painted
 * pouch textures, lighting, elliptical gold scan hoop, starting pose, pointer
 * drag, touch pan-y, keyboard rotation, pause/play, reduced-motion, idle pause,
 * WebGL fallback still, and full GPU disposal on unmount.
 */
export function PouchScene({
  dragLabel = "Drag to rotate",
  pauseLabel = "Pause motion",
  playLabel = "Play motion",
}: {
  dragLabel?: string;
  pauseLabel?: string;
  playLabel?: string;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [still, setStill] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setPaused(true);
      pausedRef.current = true;
    }

    let disposed = false;
    let cleanupFn: (() => void) | null = null;

    (async () => {
      const T = await import("three");
      if (disposed) return;

      const gl = canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
      });
      if (!gl) {
        setStill(true);
        return;
      }

      let renderer: InstanceType<typeof T.WebGLRenderer>;
      try {
        renderer = new T.WebGLRenderer({
          canvas,
          alpha: true,
          antialias: true,
        });
      } catch {
        setStill(true);
        return;
      }

      const world = new T.Scene();
      const camera = new T.PerspectiveCamera(34, 1, 0.1, 50);
      const bag = new T.Group();
      world.add(bag);
      camera.position.z = 8;

      const fill = new T.HemisphereLight(0xfffdf6, 0xc1af91, 1.65);
      world.add(fill);

      const lamps: Array<[number, number, number, number]> = [
        [-4, 5, 3, 2.25],
        [4, 2, -3, 2.5],
      ];
      for (const [x, y, z, p] of lamps) {
        const lamp = new T.DirectionalLight(0xfffaf1, p);
        lamp.position.set(x, y, z);
        world.add(lamp);
      }

      for (const sign of [1, -1]) {
        const paper = document.createElement("canvas");
        paper.width = 768;
        paper.height = 1024;
        const c = paper.getContext("2d");
        if (c) {
          c.fillStyle = "#f8f6eb";
          c.fillRect(0, 0, 768, 1024);
          c.fillStyle = "#134933";
          c.fillRect(0, 723, 768, 301);
          c.fillStyle = "#c79b4b";
          c.fillRect(0, 716, 768, 7);
          c.fillStyle = "#163e29";
          c.textAlign = "center";

          if (sign === 1) {
            c.font = "bold 24px sans-serif";
            c.fillText("S A M P L E    /    0 1", 384, 226);
            c.font = "italic 93px Georgia,serif";
            c.fillText("Onion", 384, 333);

            c.save();
            c.translate(384, 566);
            c.strokeStyle = "#244d2b";
            c.lineWidth = 3;
            for (const side of [-1, 1]) {
              for (let a = 1; a <= 11; a++) {
                c.beginPath();
                c.moveTo(0, -93);
                c.bezierCurveTo(
                  2 * a * side,
                  -35,
                  side * a * 17,
                  -55,
                  side * a * 13,
                  47
                );
                c.bezierCurveTo(side * a * 11, 96, side * a * 6, 110, 0, 108);
                c.stroke();
              }
            }
            for (let a = -6; a <= 6; a++) {
              c.beginPath();
              c.moveTo(a, 109);
              c.quadraticCurveTo(a * 2, 123, a * 5, 129 - Math.abs(a));
              c.stroke();
              c.beginPath();
              c.moveTo(a, -81);
              c.quadraticCurveTo(a * 3, -138, a * 8, -166 + Math.abs(a) * 6);
              c.stroke();
            }
            c.restore();

            c.fillStyle = "#eeddac";
            c.font = "bold 28px sans-serif";
            c.fillText("L A B E L    C H E C K", 384, 825);
            c.font = "24px sans-serif";
            c.fillText("Illustration only", 384, 876);
          } else {
            c.font = "bold 36px sans-serif";
            c.fillText("SAMPLE ONLY", 384, 250);
            for (let a = 0; a < 16; a++) {
              c.fillRect(144, 310 + a * 20, a % 4 === 3 ? 260 : 480, 6);
            }
            for (let a = 0; a < 90; a++) {
              c.fillRect(165 + a * 5, 799, 1 + (a % 4), 91);
            }
          }

          for (const a of [30, 38, 46, 105, 110, 126, 131, 1005]) {
            c.fillStyle = "#0002";
            c.fillRect(0, a, 768, 3);
            c.fillStyle = "#fff8";
            c.fillRect(0, a + 3, 768, 4);
          }
          for (let a = 0; a < 70000; a++) {
            c.fillStyle = a % 2 ? "#00000009" : "#ffffff14";
            c.fillRect(Math.random() * 768, Math.random() * 1024, 1.6, 1.6);
          }
        }

        const tex = new T.CanvasTexture(paper);
        tex.colorSpace = T.SRGBColorSpace;
        tex.anisotropy = 4;

        const geo = new T.PlaneGeometry(2, 2, 48, 60);
        const pos = geo.attributes.position;
        for (let a = 0; a < pos.count; a++) {
          const u = pos.getX(a);
          const v = pos.getY(a);
          const x = u * sign;
          const y = v * 1.75;
          const d = Math.max(0, Math.min(1, (0.78 - v) * 3.3, (v + 1) * 16));
          const bulge = Math.pow(Math.max(0, 1 - x * x), 0.72) * d;
          const wrinkles =
            (0.012 * Math.sin(23 * x + v * 6) +
              0.009 * Math.cos(37 * x + v * 14) +
              0.022 * Math.sin(11 * x + v * 15)) *
            Math.pow(Math.abs(x), 2) *
            d;
          const z =
            sign *
            (bulge * (0.39 - 0.1 * v) +
              wrinkles * (1 - x * x) * 6 +
              0.021 * Math.sin(6 * x) * (1 - x * x) +
              0.04 * Math.exp(-Math.pow((v - 0.77) * 79, 2)) * (1 - x * x));
          pos.setXYZ(
            a,
            x * (1.24 - 0.085 * d + 0.035 * Math.sin(5 * v) * d),
            y + 0.033 * Math.sin(x * 4) * (1 - v * v),
            z * (1 - Math.pow(v, 18))
          );
        }
        geo.computeVertexNormals();
        const mat = new T.MeshStandardMaterial({
          map: tex,
          roughness: 0.69,
          side: T.DoubleSide,
        });
        bag.add(new T.Mesh(geo, mat));
      }

      const hoop = new T.Mesh(
        new T.TorusGeometry(1.94, 0.019, 14, 160),
        new T.MeshStandardMaterial({
          color: 0xf3b74e,
          metalness: 0.32,
          roughness: 0.28,
          emissive: 0x784400,
        })
      );
      world.add(hoop);
      hoop.rotation.set(1.26, 0.19, -0.12);

      let angle = -0.32;
      let tilt = 0.12;
      let drag: [number, number, number, number] | null = null;
      let clock = 0;
      let last = performance.now();
      let raf = 0;
      let inView = true;

      const draw = (now: number, force = false) => {
        const dt = Math.min(50, Math.max(0, now - last));
        last = now;
        if (!pausedRef.current && !drag && !document.hidden && inView) {
          clock += dt * 0.001;
          angle += dt * 0.000115;
        }
        if (force || !pausedRef.current || drag) {
          bag.rotation.set(tilt, angle, -0.105);
          bag.position.y = 0.1 + 0.055 * Math.sin(clock * 1.5);
          hoop.position.y = 0.81 * Math.sin(clock * 1.25);
          renderer.render(world, camera);
        }
      };

      const shouldRun = () =>
        !disposed && inView && !document.hidden && (!pausedRef.current || Boolean(drag));

      const startLoop = () => {
        if (!raf && shouldRun()) {
          last = performance.now();
          raf = requestAnimationFrame(tick);
        }
      };

      const stopLoop = () => {
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      };

      const tick = (t: number) => {
        raf = 0;
        if (!shouldRun()) return;
        if (t - last > 32) draw(t);
        raf = requestAnimationFrame(tick);
      };

      const size = () => {
        const w = host.clientWidth || 320;
        const h = host.clientHeight || 320;
        renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.position.z = Math.max(8, 7.8 / camera.aspect);
        camera.updateProjectionMatrix();
        draw(performance.now(), true);
      };

      const obs = new ResizeObserver(size);
      obs.observe(host);

      const io = new IntersectionObserver(
        (entries) => {
          inView = Boolean(entries[0]?.isIntersecting);
          if (inView) {
            draw(performance.now(), true);
            startLoop();
          } else {
            stopLoop();
          }
        },
        { threshold: 0.05 }
      );
      io.observe(host);

      const onVisibility = () => {
        if (document.hidden) stopLoop();
        else startLoop();
      };
      document.addEventListener("visibilitychange", onVisibility);

      const onPointerDown = (e: PointerEvent) => {
        canvas.setPointerCapture(e.pointerId);
        drag = [e.clientX, angle, e.clientY, tilt];
        startLoop();
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!drag) return;
        angle = drag[1] + (e.clientX - drag[0]) * 0.014;
        tilt = Math.min(0.7, Math.max(-0.7, drag[3] + (e.clientY - drag[2]) * 0.009));
        draw(performance.now(), true);
      };
      const onLostPointer = () => {
        drag = null;
      };
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          angle += e.key === "ArrowRight" ? 0.28 : -0.28;
          e.preventDefault();
          e.stopPropagation();
          draw(performance.now(), true);
        }
      };

      canvas.addEventListener("pointerdown", onPointerDown);
      canvas.addEventListener("pointermove", onPointerMove);
      canvas.addEventListener("lostpointercapture", onLostPointer);
      canvas.addEventListener("pointerup", onLostPointer);
      canvas.addEventListener("keydown", onKeyDown);

      size();
      startLoop();

      cleanupFn = () => {
        stopLoop();
        document.removeEventListener("visibilitychange", onVisibility);
        obs.disconnect();
        io.disconnect();
        canvas.removeEventListener("pointerdown", onPointerDown);
        canvas.removeEventListener("pointermove", onPointerMove);
        canvas.removeEventListener("lostpointercapture", onLostPointer);
        canvas.removeEventListener("pointerup", onLostPointer);
        canvas.removeEventListener("keydown", onKeyDown);
        world.traverse((obj) => {
          const mesh = obj as {
            geometry?: { dispose: () => void };
            material?: { map?: { dispose: () => void }; dispose: () => void };
          };
          if (mesh.geometry) mesh.geometry.dispose();
          if (mesh.material) {
            mesh.material.map?.dispose();
            mesh.material.dispose();
          }
        });
        renderer.dispose();
        renderer.forceContextLoss();
      };
    })();

    return () => {
      disposed = true;
      cleanupFn?.();
    };
  }, []);

  return (
    <div ref={hostRef} className={`kd-stage${still ? " still" : ""}`}>
      <canvas
        ref={canvasRef}
        tabIndex={0}
        aria-label="3D sample pouch. Drag or use left and right arrows to rotate."
      />
      <div className="kd-caption">
        <Rotate3DIcon size={20} />
        <span>{dragLabel}</span>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
        >
          {paused ? playLabel : pauseLabel}
        </button>
      </div>
    </div>
  );
}

