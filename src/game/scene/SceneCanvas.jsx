import { useEffect, useRef, useState } from 'react';

export default function SceneCanvas({ build, onSelect, data, className = '', fallback, backdrop, transparent = false }) {
  const host = useRef(null);
  const display = useRef({ data, update: null });

  useEffect(() => {
    display.current.data = data;
    display.current.update?.(data);
  }, [data]);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    const element = host.current;
    const displayState = display.current;
    const controller = new AbortController();
    let renderer, world, observer;
    let currentTarget = null;
    const timeout = window.setTimeout(() => setStatus('unavailable'), 8000);

    async function start() {
      try {
        const three = await import('./threeSceneKit.js');
        if (controller.signal.aborted) return;
        renderer = new three.WebGLRenderer({ alpha: transparent, antialias: true, powerPreference: 'low-power' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.toneMapping = three.ACESFilmicToneMapping;
        world = build(three);
        element.append(renderer.domElement);
        const { scene, camera, targets = [], resize } = world;
        const draw = () => renderer.render(scene, camera);
        if (world.update) {
          displayState.update = next => { world.update(next); draw(); };
          world.update(displayState.data);
        }
        const layout = () => {
          renderer.setSize(element.clientWidth, element.clientHeight);
          resize(element.clientWidth / Math.max(1, element.clientHeight));
          draw();
        };
        observer = new ResizeObserver(layout);
        observer.observe(element);
        const ray = new three.Raycaster();
        const pointer = new three.Vector2();
        function hit(event) {
          const rect = element.getBoundingClientRect();
          pointer.set(2 * (event.clientX - rect.left) / rect.width - 1,
            1 - 2 * (event.clientY - rect.top) / rect.height);
          ray.setFromCamera(pointer, camera);
          // The first solid surface blocks objects behind it.
          const nearest = ray.intersectObjects(scene.children, true)[0]?.object;
          for (let object = nearest; object; object = object.parent) {
            if (targets.includes(object)) return object;
          }
          return null;
        }
        const options = { signal: controller.signal };
        if (onSelect) {
          function highlight(target) {
            if (target === currentTarget) return;
            currentTarget?.userData.highlight(false);
            element.style.cursor = target ? 'pointer' : '';
            element.dataset.target = target?.userData.label ?? '';
            target?.userData.highlight(true);
            currentTarget = target;
            draw();
          }
          element.addEventListener('pointermove', event => highlight(hit(event)), options);
          element.addEventListener('pointerleave', () => highlight(null), options);
          element.addEventListener('click', event => {
            const target = hit(event);
            if (target) onSelect(target.userData.to);
          }, options);
        }
        renderer.domElement.addEventListener('webglcontextlost', event => {
          event.preventDefault();
          setStatus('unavailable');
        }, options);
        renderer.domElement.addEventListener('webglcontextrestored', () => {
          layout();
          setStatus('ready');
        }, options);
        layout();
        setStatus('ready');
      } catch {
        if (!controller.signal.aborted) setStatus('unavailable');
      } finally {
        window.clearTimeout(timeout);
      }
    }
    start();
    return () => {
      controller.abort();
      window.clearTimeout(timeout);
      displayState.update = null;
      observer?.disconnect();
      const geometries = new Set();
      const materials = new Set();
      world?.scene.traverse(object => {
        const { geometry, material } = object;
        if (geometry) geometries.add(geometry);
        if (material) for (const entry of [material].flat()) materials.add(entry);
        if (object.isInstancedMesh) object.dispose();
      });
      geometries.forEach(geometry => geometry.dispose());
      materials.forEach(material => material.dispose());
      renderer?.dispose();
      renderer?.forceContextLoss();
      renderer?.domElement.remove();
      element.style.cursor = '';
      delete element.dataset.target;
    };
  }, [build, onSelect, transparent]);

  return <div className={`sa-scene ${className}`}>
    <div className="sa-scene__canvas" ref={host} aria-hidden="true" />
    {status !== 'ready' && <div className="sa-scene__fallback" role="status">
      {backdrop}
      <span>{status === 'loading' ? 'Loading 3D scene…' : fallback}</span>
    </div>}
  </div>;
}
