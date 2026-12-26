import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildResidenceModel } from '../three/buildResidenceModel';
import {
  computeSunLightParams,
  createApartmentEnvironmentScene,
} from '../three/sunLighting';
import {
  clampWalkPosition,
  computeWalkBounds,
  getCameraPresetForState,
} from '../three/walkthroughCamera';

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

export function Viewport3D({
  mode,
  selectedRoomId,
  rooms,
  layout,
  exteriorHex,
  interiorHex,
  roofHex,
  floorTexture,
  sunTime = 50,
  onSelectRoom,
}) {
  const mountRef = useRef(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const sceneRef = useRef(null);
  const modelRef = useRef(null);
  const renderCapsRef = useRef({ isSoftwareGl: false, maxAnisotropy: 1 });
  const controlsRef = useRef(null);
  const walkBoundsRef = useRef(computeWalkBounds(rooms));
  const requestRenderRef = useRef(() => {});
  const cameraTransitionRef = useRef({
    active: false,
    pos: new THREE.Vector3(32, 24, 38),
    look: new THREE.Vector3(0, 7.5, 0),
  });
  const modeRef = useRef(mode);
  const onSelectRoomRef = useRef(onSelectRoom);
  const keyLightRef = useRef(null);
  const hemiLightRef = useRef(null);
  const interiorLightRef = useRef(null);
  const upperLightRef = useRef(null);
  const styleRef = useRef({
    exteriorHex,
    interiorHex,
    roofHex,
    floorTexture,
    selectedRoomId,
    mode,
    sunTime,
  });

  useEffect(() => {
    styleRef.current = {
      exteriorHex,
      interiorHex,
      roofHex,
      floorTexture,
      selectedRoomId,
      mode,
      sunTime,
    };
  }, [exteriorHex, interiorHex, roofHex, floorTexture, selectedRoomId, mode, sunTime]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    walkBoundsRef.current = computeWalkBounds(rooms);
  }, [rooms]);

  useEffect(() => {
    onSelectRoomRef.current = onSelectRoom;
  }, [onSelectRoom]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    let disposed = false;
    let frameId = 0;
    let renderer = null;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return undefined;
    }

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';

    const handleContextLost = (e) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    const handleContextRestored = () => {
      setWebglUnavailable(false);
      requestRenderRef.current();
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0xefece6, 1);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    container.appendChild(canvas);

    const initialSun = computeSunLightParams(sunTime);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initialSun.bgHex);
    sceneRef.current = scene;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const aptEnv = createApartmentEnvironmentScene();
    const envTex = pmremGenerator.fromScene(aptEnv.scene, 0.04).texture;
    scene.environment = envTex;
    aptEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.25, 400);
    camera.position.set(32, 24, 38);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2;
    controls.maxDistance = 95;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.target.set(0, 7.5, 0);
    controls.update();
    controlsRef.current = controls;

    const ambientLight = new THREE.AmbientLight(0xfffdf8, 0.42);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xfffdf7, 0xd6cfc2, initialSun.hemiIntensity);
    scene.add(hemiLight);
    hemiLightRef.current = hemiLight;

    const keyLight = new THREE.DirectionalLight(initialSun.sunHex, initialSun.sunIntensity);
    keyLight.position.set(...initialSun.position);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 5;
    keyLight.shadow.camera.far = 160;
    keyLight.shadow.radius = 2.5;
    keyLight.shadow.bias = -0.0003;
    keyLight.shadow.normalBias = 0.035;
    scene.add(keyLight);
    keyLightRef.current = keyLight;

    const rimLight = new THREE.DirectionalLight(0xe2e8f0, 0.65);
    rimLight.position.set(-32, 24, -36);
    scene.add(rimLight);

    const interiorLight = new THREE.PointLight(0xffdfa8, 28, 42, 1.45);
    scene.add(interiorLight);
    interiorLightRef.current = interiorLight;

    const upperLight = new THREE.PointLight(0xffdfa8, 22, 38, 1.45);
    scene.add(upperLight);
    upperLightRef.current = upperLight;

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    renderCapsRef.current = { isSoftwareGl, maxAnisotropy };
    const model = buildResidenceModel(isSoftwareGl, maxAnisotropy, rooms, layout);
    const d = model.interiorLightAnchors?.shadowHalfSpan || 38;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.camera.updateProjectionMatrix();

    if (model.interiorLightAnchors?.ground) {
      interiorLight.position.set(...model.interiorLightAnchors.ground);
    }
    if (model.interiorLightAnchors?.upper) {
      upperLight.position.set(...model.interiorLightAnchors.upper);
      upperLight.visible = true;
    } else {
      upperLight.visible = false;
    }

    model.setExteriorColor(exteriorHex);
    model.setInteriorColor(interiorHex);
    model.setRoofColor(roofHex);
    model.setFloorTexture(floorTexture);
    model.setSelectedRoom(selectedRoomId, rooms);
    model.setModeAppearance(mode);
    scene.add(model.root);
    modelRef.current = model;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    const afterDraw = (cb) => {
      if (!renderer) return;
      const gl = renderer.getContext();
      if (typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed || !renderer) return;
        renderDirty = false;

        const now = performance.now();
        const dt = Math.min((now - lastTime) / 1000, 0.08);
        lastTime = now;

        const tr = cameraTransitionRef.current;
        if (tr.active) {
          const lambda = isSoftwareGl ? 18 : 7.5;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, tr.pos.x, lambda, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, tr.pos.y, lambda, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, tr.pos.z, lambda, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, tr.look.x, lambda, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, tr.look.y, lambda, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, tr.look.z, lambda, dt);

          const distPos = camera.position.distanceTo(tr.pos);
          const distLook = controls.target.distanceTo(tr.look);
          if (distPos < 0.08 && distLook < 0.08) {
            camera.position.copy(tr.pos);
            controls.target.copy(tr.look);
            tr.active = false;
          } else {
            renderDirty = true;
          }
        }

        controls.update();
        if (modeRef.current === 'walk' && !tr.active) {
          const clamped = clampWalkPosition(
            camera.position.x,
            camera.position.z,
            walkBoundsRef.current,
          );
          camera.position.x = clamped.x;
          camera.position.z = clamped.z;
        }
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    };

    requestRenderRef.current = requestRender;

    controls.addEventListener('start', () => {
      cameraTransitionRef.current.active = false;
    });
    controls.addEventListener('change', () => {
      requestRender();
    });

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e) => {
      if (modeRef.current === 'walk') return;
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved > 5) return;
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const currentModel = modelRef.current;
      if (!currentModel) return;
      const hits = raycaster.intersectObjects(currentModel.clickTargets, false);
      if (hits.length > 0) {
        const roomId = hits[0].object.userData.roomId;
        if (roomId) {
          onSelectRoomRef.current(roomId);
        }
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);

    const onKeyDown = (e) => {
      if (modeRef.current !== 'walk') return;
      const activeEl = document.activeElement;
      if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) {
        return;
      }
      const step = 1.2;
      camera.getWorldDirection(_forward);
      _forward.y = 0;
      if (_forward.lengthSq() < 0.0001) return;
      _forward.normalize();
      _right.crossVectors(_forward, _up).normalize();

      let moved = false;
      if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        _targetPos.copy(_forward).multiplyScalar(step);
        moved = true;
      } else if (e.code === 'KeyS' || e.code === 'ArrowDown') {
        _targetPos.copy(_forward).multiplyScalar(-step);
        moved = true;
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        _targetPos.copy(_right).multiplyScalar(step);
        moved = true;
      } else if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        _targetPos.copy(_right).multiplyScalar(-step);
        moved = true;
      }

      if (moved) {
        cameraTransitionRef.current.active = false;
        const clamped = clampWalkPosition(
          camera.position.x + _targetPos.x,
          camera.position.z + _targetPos.z,
          walkBoundsRef.current,
        );
        const dx = clamped.x - camera.position.x;
        const dz = clamped.z - camera.position.z;
        camera.position.x = clamped.x;
        camera.position.z = clamped.z;
        controls.target.x += dx;
        controls.target.z += dz;
        requestRender();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver((entries) => {
            if (!renderer || disposed) return;
            for (const entry of entries) {
              const w = Math.max(1, Math.floor(entry.contentRect.width));
              const h = Math.max(1, Math.floor(entry.contentRect.height));
              camera.aspect = w / h;
              camera.updateProjectionMatrix();
              renderer.setSize(w, h, false);
              requestRender();
            }
          })
        : null;
    resizeObserver?.observe(container);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver?.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      window.removeEventListener('keydown', onKeyDown);
      controls.dispose();
      if (modelRef.current) {
        scene.remove(modelRef.current.root);
        modelRef.current.dispose();
      }
      envTex.dispose();
      renderer?.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
      sceneRef.current = null;
      modelRef.current = null;
    };
    // Initial scene setup runs once on mount; material and mode updates run in separate effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    const prev = modelRef.current;
    if (prev) {
      scene.remove(prev.root);
      prev.dispose();
    }

    const { isSoftwareGl, maxAnisotropy } = renderCapsRef.current;
    const nextModel = buildResidenceModel(isSoftwareGl, maxAnisotropy, rooms, layout);
    const s = styleRef.current;
    nextModel.setExteriorColor(s.exteriorHex);
    nextModel.setInteriorColor(s.interiorHex);
    nextModel.setRoofColor(s.roofHex);
    nextModel.setFloorTexture(s.floorTexture);
    nextModel.setSelectedRoom(s.selectedRoomId, rooms);
    nextModel.setModeAppearance(s.mode);
    scene.add(nextModel.root);
    modelRef.current = nextModel;

    if (keyLightRef.current) {
      const d = nextModel.interiorLightAnchors?.shadowHalfSpan || 38;
      keyLightRef.current.shadow.camera.left = -d;
      keyLightRef.current.shadow.camera.right = d;
      keyLightRef.current.shadow.camera.top = d;
      keyLightRef.current.shadow.camera.bottom = -d;
      keyLightRef.current.shadow.camera.updateProjectionMatrix();
    }
    if (interiorLightRef.current && nextModel.interiorLightAnchors?.ground) {
      interiorLightRef.current.position.set(...nextModel.interiorLightAnchors.ground);
    }
    if (upperLightRef.current) {
      if (nextModel.interiorLightAnchors?.upper) {
        upperLightRef.current.position.set(...nextModel.interiorLightAnchors.upper);
        upperLightRef.current.visible = true;
      } else {
        upperLightRef.current.visible = false;
      }
    }

    requestRenderRef.current();
  }, [layout, rooms]);

  useEffect(() => {
    const keyLight = keyLightRef.current;
    const hemiLight = hemiLightRef.current;
    const scene = sceneRef.current;
    if (!keyLight || !hemiLight || !scene) return;

    const sun = computeSunLightParams(sunTime);
    keyLight.position.set(...sun.position);
    keyLight.color.setHex(sun.sunHex);
    keyLight.intensity = sun.sunIntensity;
    hemiLight.intensity = sun.hemiIntensity;
    if (scene.background instanceof THREE.Color) {
      scene.background.setHex(sun.bgHex);
    }
    requestRenderRef.current();
  }, [sunTime]);

  useEffect(() => {
    const model = modelRef.current;
    if (!model) return;
    model.setExteriorColor(exteriorHex);
    requestRenderRef.current();
  }, [exteriorHex]);

  useEffect(() => {
    const model = modelRef.current;
    if (!model) return;
    model.setInteriorColor(interiorHex);
    requestRenderRef.current();
  }, [interiorHex]);

  useEffect(() => {
    const model = modelRef.current;
    if (!model) return;
    model.setRoofColor(roofHex);
    requestRenderRef.current();
  }, [roofHex]);

  useEffect(() => {
    const model = modelRef.current;
    if (!model) return;
    model.setFloorTexture(floorTexture);
    requestRenderRef.current();
  }, [floorTexture]);

  useEffect(() => {
    const model = modelRef.current;
    if (!model) return;

    model.setModeAppearance(mode);
    model.setSelectedRoom(selectedRoomId, rooms);

    if (interiorLightRef.current && upperLightRef.current) {
      const boost = mode === 'walk' || mode === 'dollhouse' ? 1.55 : 1.0;
      interiorLightRef.current.intensity = 28 * boost;
      upperLightRef.current.intensity = 22 * boost;
    }

    const activeRoom =
      rooms.find((r) => r.id === selectedRoomId) ??
      rooms.find((r) => r.id === 'living' || /living/i.test(r.name || '')) ??
      rooms[0];

    const controls = controlsRef.current;
    if (controls) {
      if (mode === 'walk') {
        controls.minDistance = 0.5;
        controls.maxDistance = 12;
        controls.maxPolarAngle = Math.PI * 0.65;
      } else {
        controls.minDistance = 2;
        controls.maxDistance = 95;
        controls.maxPolarAngle = Math.PI / 2 - 0.03;
      }
    }

    if (activeRoom && mode !== 'blueprint') {
      const preset = getCameraPresetForState(mode, activeRoom, rooms);
      _targetPos.set(...preset.pos);
      _targetLook.set(...preset.look);
      cameraTransitionRef.current.pos.copy(_targetPos);
      cameraTransitionRef.current.look.copy(_targetLook);
      cameraTransitionRef.current.active = true;
    }

    requestRenderRef.current();
  }, [mode, selectedRoomId, rooms]);

  if (webglUnavailable) {
    const patternUrl = `url(#fallback-tex-${floorTexture})`;
    return (
      <div className="w-full h-full flex items-center justify-center p-6 pt-16 pb-20 bg-daylight">
        <svg
          viewBox="0 0 680 460"
          className="w-full max-w-2xl h-auto rounded-xl bg-drafting-paper border border-warm-border shadow-sm p-2"
          role="img"
          aria-label="Interactive architectural model viewport"
        >
          <defs>
            <pattern id="fallback-tex-wood" width="20" height="8" patternUnits="userSpaceOnUse">
              <rect width="20" height="8" fill="#EFE0CE" />
              <line x1="0" y1="4" x2="20" y2="4" stroke="#D8C0A6" strokeWidth="0.8" />
              <line x1="10" y1="0" x2="10" y2="4" stroke="#D8C0A6" strokeWidth="0.8" />
            </pattern>
            <pattern id="fallback-tex-tile" width="16" height="16" patternUnits="userSpaceOnUse">
              <rect width="16" height="16" fill="#F4F2EE" />
              <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#DDD9D2" strokeWidth="0.8" />
            </pattern>
            <pattern id="fallback-tex-granite" width="12" height="12" patternUnits="userSpaceOnUse">
              <rect width="12" height="12" fill="#E7E5E4" />
              <circle cx="3" cy="3" r="0.8" fill="#A8A29E" />
              <circle cx="9" cy="8" r="0.9" fill="#78716C" />
            </pattern>
          </defs>
          {mode === 'walk' ? (
            <g>
              <polygon points="80,50 600,50 480,140 200,140" fill="#F3F1EC" stroke="#E7E5E4" strokeWidth="1.5" />
              <polygon points="80,50 200,140 200,320 80,410" fill={interiorHex} stroke="#1C1917" strokeWidth="1.2" />
              <polygon points="600,50 480,140 480,320 600,410" fill="#E7E5E4" stroke="#1C1917" strokeWidth="1.2" />
              <rect x="200" y="140" width="280" height="180" fill={interiorHex} stroke="#1C1917" strokeWidth="1.5" />
              <polygon points="200,320 480,320 600,410 80,410" fill={patternUrl} stroke="#1C1917" strokeWidth="1.5" />
              <rect x="240" y="165" width="200" height="105" fill="rgba(2, 132, 199, 0.14)" stroke="#0284C7" strokeWidth="1.5" />
              <text x="340" y="295" textAnchor="middle" fill="#1C1917" fontFamily="Spline Sans Mono, monospace" fontSize="11">
                {`EYE-LEVEL VIEW · 5' 6" CAMERA`}
              </text>
            </g>
          ) : (
            <g>
              <polygon points="340,400 590,280 340,160 90,280" fill="#FAF7F2" stroke="#A8A29E" strokeWidth="1.5" strokeDasharray="5 4" />
              <polygon points="340,375 535,280 340,185 145,280" fill={patternUrl} stroke="#1C1917" strokeWidth="1.4" />
              <polygon points="145,280 340,375 340,285 145,190" fill={exteriorHex} stroke="#1C1917" strokeWidth="1.2" />
              <polygon points="340,375 535,280 535,190 340,285" fill={exteriorHex} stroke="#1C1917" strokeWidth="1.2" />
              <polygon points="250,235 430,322 430,252 250,165" fill={interiorHex} stroke="#57534E" strokeWidth="1" />
              <polygon points="180,255 245,286 245,232 180,201" fill="rgba(2, 132, 199, 0.22)" stroke="#0284C7" strokeWidth="1.2" />
              <polygon points="375,320 455,281 455,227 375,266" fill="rgba(2, 132, 199, 0.22)" stroke="#0284C7" strokeWidth="1.2" />
              {(layout?.floors === 2 || rooms.some((r) => r.floor === 'upper')) && (
                <g style={{ opacity: mode === 'dollhouse' ? 0.45 : 1 }}>
                  <polygon points="165,198 340,283 340,205 165,120" fill={exteriorHex} stroke="#1C1917" strokeWidth="1.2" />
                  <polygon points="340,283 515,198 515,120 340,205" fill={exteriorHex} stroke="#1C1917" strokeWidth="1.2" />
                  <polygon points="390,224 475,183 475,139 390,180" fill="rgba(2, 132, 199, 0.22)" stroke="#0284C7" strokeWidth="1.2" />
                </g>
              )}
              {mode !== 'dollhouse' && (
                <g>
                  <polygon points="340,205 525,115 340,40 155,115" fill={roofHex} stroke="#1C1917" strokeWidth="1.8" />
                  <line x1="340" y1="40" x2="340" y2="205" stroke="rgba(28, 25, 23, 0.35)" strokeWidth="1" strokeDasharray="4 3" />
                </g>
              )}
              <line x1="145" y1="395" x2="340" y2="435" stroke="#C2410C" strokeWidth="1" />
              <text x="235" y="428" textAnchor="middle" fill="#1C1917" fontFamily="Spline Sans Mono, monospace" fontSize="11">
                {`${Number(layout?.plotWidth || 0)}×${Number(layout?.plotLength || 0)} ft · ${layout?.roofStyle || 'Flat Modern'}`}
              </text>
            </g>
          )}
        </svg>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full min-h-105 bg-daylight">
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D architectural model viewport"
      />
      {mode === 'walk' && (
        <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-surface/95 border border-warm-border shadow-xs font-mono text-[11px] text-warm-slate whitespace-nowrap">
          {`EYE-LEVEL VIEW · 5.5 ft CAMERA · Drag to look · WASD to walk`}
        </div>
      )}
    </div>
  );
}
