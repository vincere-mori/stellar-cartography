import * as THREE from "three";
import { GLTFLoader } from "../vendor/loaders/GLTFLoader.js";
import { OrbitControls } from "../vendor/OrbitControls.js";
import {
  makeGalaxy,
  makeBackground,
  makeObject,
  disposeGroup,
  randomGenerator,
  glow,
  blackHoleFragment,
} from "./models.js";
import { getObject, objects } from "./catalog.js";

export class SpaceScene {
  constructor(container, callbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.mode = "map";
    this.time = 0;
    this.quality = "auto";
    this.autoRotate = false;
    this.mapSpin = !this.reducedMotion;
    this.hasHover = matchMedia("(hover: hover)");
    this.holdUntil = 0;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.setClearColor(0x040811);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.setAttribute(
      "aria-label",
      "Трёхмерная карта. Для выбора объекта используйте каталог или метки.",
    );
    this.renderer.domElement.setAttribute("role", "img");
    this.container.append(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 900);
    this.scene = new THREE.Scene();
    this.sky = new THREE.TextureLoader().load(new URL("../assets/deep.webp", import.meta.url).href);
    this.sky.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = this.sky;
    this.background = makeBackground();
    this.scene.add(this.background);
    this.galaxy = makeGalaxy();
    this.scene.add(this.galaxy);
    this.objectGroup = null;
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.reducedMotion;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.55;
    this.controls.zoomSpeed = 0.8;
    this.controls.autoRotateSpeed = 0.3;
    this.controls.addEventListener("start", () => {
      this.motion = null;
      this.holdUntil = performance.now() + 3500;
    });
    this.controls.addEventListener("end", () => (this.holdUntil = performance.now() + 3000));
    this.controls.minDistance = 38;
    this.controls.maxDistance = 160;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.minPolarAngle = 0.12;
    this.selectionRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.04, 64),
      new THREE.MeshBasicMaterial({
        color: "#e9bc86",
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      }),
    );
    this.selectionRing.rotation.x = -Math.PI / 2;
    this.galaxy.add(this.selectionRing);
    this.route = null;
    this.blackHoleScene = new THREE.Scene();
    this.blackHoleCamera = new THREE.Camera();
    this.blackHoleMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uCamera: { value: this.camera.position },
        uWorld: { value: this.camera.matrixWorld },
        uProjection: { value: this.camera.projectionMatrixInverse },
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2() },
      },
      vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: blackHoleFragment,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blackHoleMaterial);
    quad.frustumCulled = false;
    this.blackHoleScene.add(quad);
    this.makeWarp();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.resetView();
    this.select("sgr-a");
    this.renderer.domElement.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      this.renderer.setAnimationLoop(null);
      callbacks.onError(
        "Графический контекст потерян. Нажмите «Попробовать снова», чтобы восстановить карту.",
      );
    });
    this.lastFrame = performance.now();
    this.fpsStart = this.lastFrame;
    this.frames = 0;
    this.visibilityHandler = () => {
      this.lastFrame = performance.now();
      this.fpsStart = this.lastFrame;
      this.frames = 0;
      this.renderer.setAnimationLoop(document.hidden ? null : (now) => this.frame(now));
    };
    document.addEventListener("visibilitychange", this.visibilityHandler);
    this.motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
    this.motionHandler = (event) => {
      this.reducedMotion = event.matches;
      this.controls.enableDamping = !event.matches;
      if (event.matches) {
        this.mapSpin = false;
        this.autoRotate = false;
        this.setAutoRotate(false);
        this.motion = null;
        this.callbacks.onRotation(false);
      }
      if (event.matches && this.flight) this.finishFlight();
    };
    this.motionQuery.addEventListener("change", this.motionHandler);
    this.renderer.setAnimationLoop((now) => this.frame(now));
  }

  mapDistance() {
    return (
      (this.camera.aspect < 0.95
        ? Math.max(52, 38 / this.camera.aspect)
        : 43 / Math.min(1.83, this.camera.aspect)) / Math.tan(THREE.MathUtils.degToRad(15))
    );
  }

  orbitDistance(object) {
    const distance = object.radius / Math.min(1, this.camera.aspect);
    if (object.model === "saturn") return distance * (this.camera.aspect < 1 ? 0.97 : 0.89);
    return object.id === "orion" ? distance * 0.83 : distance;
  }

  resize() {
    const width = this.container.clientWidth,
      height = this.container.clientHeight;
    if (!width || !height) return;
    const previousAspect = this.width ? this.camera.aspect : null;
    this.lastProjection = null;
    this.width = width;
    this.height = height;
    const dpr =
      this.quality === "low"
        ? 0.85
        : this.quality === "high"
          ? Math.min(devicePixelRatio, 2)
          : Math.min(devicePixelRatio, 1.4);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.fov = this.activeObject ? 44 : 30;
    this.camera.updateProjectionMatrix();
    this.warpCamera.aspect = width / height;
    this.warpCamera.updateProjectionMatrix();
    this.renderer.getDrawingBufferSize(this.blackHoleMaterial.uniforms.uResolution.value);
    this.scene.traverse((child) => {
      if (child.material?.uniforms?.uHeight) child.material.uniforms.uHeight.value = height * dpr;
      if (child.material?.uniforms?.uSteps)
        child.material.uniforms.uSteps.value =
          this.quality === "high" ? 128 : this.quality === "low" ? 56 : 96;
    });
    this.controls.maxDistance = this.mode === "map" ? Math.max(160, this.mapDistance() * 1.8) : 65;
    if (previousAspect && this.mode !== "flight") {
      if (this.mode === "map" && previousAspect < 0.95 !== this.camera.aspect < 0.95)
        return this.resetView();
      const limit = this.mode === "map" ? (this.camera.aspect < 0.95 ? 38 / 52 : 1.83) : 1;
      const ratio = Math.min(limit, previousAspect) / Math.min(limit, this.camera.aspect);
      const offset = this.camera.position.clone().sub(this.controls.target).multiplyScalar(ratio);
      this.camera.position.copy(this.controls.target).add(offset);
      this.controls.update();
    }
  }

  setQuality(quality) {
    this.quality = quality;
    this.resize();
  }
  rotating() {
    return this.mode === "map" ? this.mapSpin : this.autoRotate;
  }
  setAutoRotate(value) {
    if (this.mode === "map") {
      this.mapSpin = value;
      this.holdUntil = 0;
      return;
    }
    this.autoRotate = value;
    this.controls.autoRotate = value && this.mode === "orbit";
  }
  zoom(multiplier) {
    this.motion = null;
    if (this.mode === "flight") return;
    this.holdUntil = performance.now() + 3000;
    const offset = this.camera.position.clone().sub(this.controls.target);
    const distance = THREE.MathUtils.clamp(
      offset.length() * multiplier,
      this.controls.minDistance,
      this.controls.maxDistance,
    );
    this.camera.position.copy(this.controls.target).add(offset.setLength(distance));
    this.controls.update();
  }
  inspect(view) {
    if (this.mode !== "orbit") return;
    if (!view) return this.resetView();
    const [, , position, target = [0, 0, 0]] = view;
    const orientation = this.objectGroup.quaternion;
    const eye = new THREE.Vector3(...position).applyQuaternion(orientation);
    const focus = new THREE.Vector3(...target).applyQuaternion(orientation);
    eye
      .sub(focus)
      .multiplyScalar(1 / Math.min(1, this.camera.aspect * 1.4))
      .add(focus);
    this.controls.minDistance = focus.lengthSq() > 0.01 ? 0.65 : this.nearest;
    this.motion = {
      from: this.camera.position.clone(),
      to: eye,
      origin: this.controls.target.clone(),
      focus,
      t: 0,
    };
    if (this.reducedMotion) this.advance(1);
  }

  advance(dt) {
    const m = this.motion;
    m.t = Math.min(1, m.t + dt * 1.32);
    const k = m.t * m.t * (3 - 2 * m.t);
    const radius = THREE.MathUtils.lerp(m.from.length(), m.to.length(), k);
    const a = m.from.clone().normalize();
    const arc = new THREE.Quaternion().setFromUnitVectors(a, m.to.clone().normalize());
    const rotation = new THREE.Quaternion().slerp(arc, k);
    this.camera.position.copy(a).applyQuaternion(rotation).multiplyScalar(radius);
    this.controls.target.lerpVectors(m.origin, m.focus, k);
    if (m.t === 1) this.motion = null;
  }

  resetView() {
    this.motion = null;
    if (this.mode === "orbit") this.controls.minDistance = this.nearest;
    this.controls.target.set(0, 0, 0);
    if (this.mode === "map") {
      const d = this.mapDistance();
      if (this.camera.aspect < 0.95) this.camera.position.set(d * 0.34, d * 0.94, 0);
      else this.camera.position.set(0, d * 0.414, d * 0.91);
      this.controls.maxDistance = Math.max(160, d * 1.8);
    } else if (this.activeObject) {
      const radius = this.orbitDistance(this.activeObject);
      const angle = this.activeObject.model === "blackhole" ? 0.17 : 0.3;
      this.camera.position.set(0, radius * angle, radius);
    }
    this.controls.update();
  }

  select(id, origin = "sun", stops = []) {
    this.lastProjection = null;
    this.selectionRing.position.set(...getObject(id).position);
    this.selectionRing.position.y += 0.06;
    if (this.route) {
      this.galaxy.remove(this.route);
      disposeGroup(this.route);
    }
    this.route = new THREE.Group();
    this.galaxy.add(this.route);
    const ids = [origin, ...stops];
    for (let i = 1; i < ids.length; i++) {
      if (ids[i - 1] === ids[i]) continue;
      const a = new THREE.Vector3(...getObject(ids[i - 1]).position);
      const b = new THREE.Vector3(...getObject(ids[i]).position);
      const mid = a.clone().lerp(b, 0.5);
      mid.y += a.distanceTo(b) * 0.15;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(curve.getPoints(80)),
        new THREE.LineBasicMaterial({
          color: "#f0cb8d",
          depthTest: false,
          transparent: true,
          opacity: 0.64,
        }),
      );

      line.renderOrder = 2;
      this.route.add(line);
      const signal = glow("#ffbd41", 1.8, 1);
      signal.userData.path = curve;
      signal.renderOrder = 3;
      this.route.add(signal);
    }
  }

  makeWarp() {
    this.warpScene = new THREE.Scene();
    this.warpScene.background = new THREE.Color("#060b13");
    this.warpCamera = new THREE.PerspectiveCamera(65, 1, 0.1, 150);
    const random = randomGenerator(478);
    this.warpSeeds = Array.from({ length: 600 }, () => ({
      angle: random() * Math.PI * 2,
      r: 1.5 + random() * 32,
      offset: random() * 100,
    }));
    this.warpPositions = new Float32Array(this.warpSeeds.length * 6);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(this.warpPositions, 3).setUsage(THREE.DynamicDrawUsage),
    );
    this.warpLines = new THREE.LineSegments(
      geometry,
      new THREE.LineBasicMaterial({
        color: "#9ec8e4",
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.warpLines.frustumCulled = false;
    this.warpScene.add(this.warpLines);
    const key = new THREE.DirectionalLight(0xfff2df, 3.5);
    key.position.set(5, 8, 4);
    const rim = new THREE.DirectionalLight(0x8dc8ff, 4);
    rim.position.set(-4, 2, -6);
    this.warpScene.add(key, rim, new THREE.HemisphereLight(0xe1eeff, 0x586d9a, 1.15));
    new GLTFLoader().load(
      new URL("../assets/strizh.glb", import.meta.url).href,
      ({ scene }) => {
        this.ship = scene;
        this.ship.rotation.y = Math.PI / 2;
        this.warpScene.add(this.ship);
        for (const [x, y, z, size] of [
          [-7.22, 0, -3.21, 5],
          [-7.22, 0, 3.21, 5],
          [-6.68, -0.5, 0, 2.7],
          [-6.68, 0.58, 0, 2.7],
        ]) {
          const jet = glow("#49aeff", size, 0.92);
          jet.position.set(x, y, z);
          this.ship.add(jet);
        }
        if (this.waitingForShip) this.inspectShip(this.waitingForShip);
      },
      undefined,
      () => {
        this.shipFailed = true;
        if (this.waitingForShip) this.inspectShip(this.waitingForShip);
      },
    );
  }

  inspectShip(container) {
    if (!this.ship) {
      this.waitingForShip = container;
      container.textContent = this.shipFailed ? "Модель недоступна" : "Загрузка модели";
      return;
    }
    const view = new THREE.Scene();
    const ship = this.ship.clone();
    ship.rotation.set(0, 0, 0);
    ship.position.set(0, 0, 0);
    view.add(ship);
    for (const item of this.warpScene.children) if (item.isLight) view.add(item.clone());
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    container.replaceChildren(renderer.domElement);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(11, 11, 19);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.minDistance = 2.6;
    controls.maxDistance = 46;
    const draw = () => renderer.render(view, camera);
    controls.addEventListener("change", draw);
    const observer = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = container;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(0.32 * Math.max(1, 1.6 / camera.aspect)));
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
      renderer.setSize(w, h, false);
      draw();
    });
    observer.observe(container);
    this.hangar = { renderer, controls, observer, camera, draw };
    this.shipAngle(this.angle || "full");
  }

  shipAngle(angle) {
    this.angle = angle;
    if (!this.hangar) return;
    const { camera, controls, draw } = this.hangar;
    const views = {
      full: [
        [7.5, 7.65, 13.3],
        [0, 0.35, 0],
      ],
      bridge: [
        [4.6, 4.2, 6.1],
        [-0.38, 1.42, 0],
      ],
      engines: [
        [-14.9, 3.05, 4.55],
        [-5.4, 0.35, 0],
      ],
      sensors: [
        [11, 2.3, 4],
        [5.8, -0.1, 0],
      ],
    };
    const [position, target] = views[angle];
    controls.target.set(...target);
    camera.position.set(...position);
    controls.update();
    draw();
  }

  closeHangar() {
    this.waitingForShip = null;
    this.angle = "full";
    if (!this.hangar) return;
    const { renderer, controls, observer } = this.hangar;
    observer.disconnect();
    controls.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
    this.hangar = null;
  }

  snapshot() {
    if (this.mode !== "orbit") return;
    this.renderObject();
    const name = this.activeObject.id;
    this.renderer.domElement.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "stellar-" + name + ".png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    });
  }

  startFlight(object) {
    if (this.flight) return;
    if (this.mode === "map")
      this.mapView = {
        position: this.camera.position.clone(),
        target: this.controls.target.clone(),
        aspect: this.camera.aspect,
      };
    this.motion = null;
    this.flight = {
      object,
      elapsed: 0,
      duration: this.reducedMotion ? 0 : 3.6,
      start: this.camera.position.clone(),
      target: this.controls.target.clone(),
      fromMap: this.mode === "map",
      prepared: false,
    };
    this.mode = "flight";
    this.controls.enabled = false;
    this.controls.autoRotate = false;
  }

  prepareOrbit(object) {
    if (this.objectGroup) {
      this.scene.remove(this.objectGroup);
      disposeGroup(this.objectGroup);
    }
    this.scene.background = new THREE.Color(0x030710);
    this.activeObject = object;
    this.objectGroup = makeObject(object);
    this.scene.add(this.objectGroup);
    this.galaxy.visible = false;
    this.controls.target.set(0, 0, 0);
    this.nearest =
      object.model === "blackhole"
        ? 10
        : object.model === "saturn"
          ? 2.46
          : object.category === "nebula" || object.id === "pleiades"
            ? 1.6
            : 2.86;
    this.controls.minDistance = this.nearest;
    this.controls.maxDistance = 78;
    this.controls.minPolarAngle = 0.03;
    this.controls.maxPolarAngle = Math.PI - 0.03;
    this.resize();
  }

  finishFlight(preview = false) {
    if (!this.flight) return;
    const object = this.flight.object;
    if (!this.flight.prepared) this.prepareOrbit(object);
    this.flight = null;
    this.mode = "orbit";
    this.controls.enabled = true;
    this.controls.autoRotate = this.autoRotate;
    this.resetView();
    this.callbacks.onArrive(object, preview);
  }

  showMap() {
    this.motion = null;
    this.flight = null;
    this.mode = "map";
    if (this.objectGroup) {
      this.scene.remove(this.objectGroup);
      disposeGroup(this.objectGroup);
      this.objectGroup = null;
    }
    this.scene.background = this.sky;
    this.activeObject = null;
    this.camera.fov = 30;
    this.camera.updateProjectionMatrix();
    this.galaxy.visible = true;
    this.controls.enabled = true;
    this.controls.autoRotate = false;
    this.controls.minDistance = 40;
    this.controls.maxDistance = Math.max(160, this.mapDistance() * 1.8);
    this.controls.minPolarAngle = 0.12;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    if (this.mapView && this.mapView.aspect < 0.95 === this.camera.aspect < 0.95) {
      const limit = this.camera.aspect < 0.95 ? 38 / 52 : 1.83;
      this.controls.target.copy(this.mapView.target);
      const ratio = Math.min(limit, this.mapView.aspect) / Math.min(limit, this.camera.aspect);
      this.camera.position
        .copy(this.mapView.position)
        .sub(this.mapView.target)
        .multiplyScalar(ratio)
        .add(this.mapView.target);
      this.controls.update();
    } else this.resetView();
  }

  worldPosition(object) {
    return new THREE.Vector3(...object.position).applyMatrix4(this.galaxy.matrixWorld);
  }

  projectLabels() {
    return objects.map((object) => {
      const point = this.worldPosition(object).project(this.camera);
      return {
        id: object.id,
        x: (point.x * 0.5 + 0.5) * this.width,
        y: (-point.y * 0.5 + 0.5) * this.height,
        visible: point.z > -1 && point.z < 1 && Math.abs(point.x) < 1.1 && Math.abs(point.y) < 1.1,
      };
    });
  }

  renderObject() {
    if (this.activeObject?.model === "blackhole") {
      this.camera.updateMatrixWorld();
      this.blackHoleMaterial.uniforms.uTime.value = this.time;
      this.renderer.render(this.blackHoleScene, this.blackHoleCamera);
    } else this.renderer.render(this.scene, this.camera);
  }

  frame(now) {
    const elapsed = THREE.MathUtils.clamp((now - this.lastFrame) / 1000, 0, 0.25);
    const dt = Math.min(elapsed, 0.05);
    this.lastFrame = now;
    if (!this.reducedMotion) this.time += dt;
    this.frames++;
    if (now - this.fpsStart > 1600) {
      const fps = Math.round((this.frames * 1000) / (now - this.fpsStart));
      this.callbacks.onFPS(fps);
      this.frames = 0;
      this.fpsStart = now;
      if (this.quality === "auto" && fps < 27 && this.renderer.getPixelRatio() > 0.9) {
        this.renderer.setPixelRatio(0.85);
        this.renderer.setSize(this.width, this.height, false);
        this.renderer.getDrawingBufferSize(this.blackHoleMaterial.uniforms.uResolution.value);
        this.scene.traverse((child) => {
          if (child.material?.uniforms?.uSteps) child.material.uniforms.uSteps.value = 68;
          if (child.material?.uniforms?.uHeight)
            child.material.uniforms.uHeight.value = this.height * 0.85;
        });
      }
    }
    if (this.objectGroup)
      this.objectGroup.traverse((child) => {
        if (child.material?.uniforms?.uTime) child.material.uniforms.uTime.value = this.time;
        if (child.userData.spin && !this.reducedMotion)
          child.rotation.y += child.userData.spin * dt;
      });
    if (this.flight) {
      const flight = this.flight;
      flight.elapsed += elapsed;
      const p = this.reducedMotion ? 1 : Math.min(flight.elapsed / flight.duration, 1);
      this.callbacks.onFlightProgress(p);
      if (p >= 1) {
        this.finishFlight();
        this.renderObject();
        return;
      }
      if (p < 0.25) {
        const t = p / 0.25,
          eased = t * t * (3 - 2 * t);
        const target = flight.fromMap ? this.worldPosition(flight.object) : flight.target;
        const destination = target
          .clone()
          .add(flight.start.clone().sub(target).multiplyScalar(0.2));
        this.camera.position.copy(flight.start).lerp(destination, eased);
        this.camera.lookAt(flight.target.clone().lerp(target, eased));
        this.renderObject();
      } else if (p < 0.78) {
        for (let i = 0; i < this.warpSeeds.length; i++) {
          const seed = this.warpSeeds[i],
            z = -1 - ((((seed.offset - flight.elapsed * 55) % 100) + 100) % 100);
          const x = Math.cos(seed.angle) * seed.r,
            y = Math.sin(seed.angle) * seed.r;
          this.warpPositions.set([x, y, z, x, y, z - 6], i * 6);
        }
        this.warpLines.geometry.attributes.position.needsUpdate = true;
        this.warpLines.material.opacity = Math.sin(((p - 0.25) / 0.53) * Math.PI) * 0.65;
        if (this.ship) {
          const t = (p - 0.25) / 0.53;
          const d = (16.4 + 17 * t * t + 45 * Math.pow(t, 9)) / Math.min(1, this.camera.aspect);
          this.ship.position.set(0, -1.5, -d);
          this.ship.rotation.set(
            0.29,
            Math.PI * 0.5 + 0.63 * (1 - t),
            -0.26 * Math.sin(t * Math.PI * 2),
            "ZXY",
          );
        }
        this.renderer.render(this.warpScene, this.warpCamera);
      } else {
        if (!flight.prepared) {
          this.prepareOrbit(flight.object);
          flight.prepared = true;
        }
        const t = (p - 0.78) / 0.22,
          smooth = 1 - Math.pow(1 - t, 3);
        const distance = this.orbitDistance(flight.object) * (1.85 - smooth * 0.85);
        this.camera.position.set(
          0,
          distance * (flight.object.model === "blackhole" ? 0.17 : 0.3),
          distance,
        );
        this.camera.lookAt(0, 0, 0);
        this.renderObject();
      }
      return;
    }
    if (this.motion) this.advance(elapsed);
    this.controls.update(dt);
    if (this.mode === "orbit" && this.controls.target.lengthSq() > 0) {
      const min =
        this.activeObject.model === "saturn"
          ? 2.19
          : this.activeObject.category === "star" && this.activeObject.id !== "pleiades"
            ? 2.76
            : 0;
      if (this.camera.position.length() < min) {
        this.camera.position.setLength(min);
        this.camera.lookAt(this.controls.target);
      }
    }
    this.camera.updateMatrixWorld();
    if (this.mode === "map") {
      const moving =
        this.mapSpin &&
        now > this.holdUntil &&
        !document.querySelector(
          this.hasHover.matches ? ".marker:hover,.marker:focus-visible" : ".marker:focus-visible",
        ) &&
        !document.querySelector("dialog[open]");
      if (moving) {
        this.galaxy.rotation.y -= 0.026 * elapsed;
        this.background.rotation.y += 0.0035 * elapsed;
        this.galaxy.updateMatrixWorld();
      }
      for (const item of this.route.children) {
        const path = item.userData.path;
        if (path) path.getPoint((this.time * 0.34 + 0.45) % 1, item.position);
      }
      for (const child of [...this.galaxy.children, this.background])
        if (child.material?.uniforms?.uTime) child.material.uniforms.uTime.value = this.time;
      this.selectionRing.material.opacity = 0.55 + Math.sin(this.time * 1.8) * 0.12;
      if (
        moving ||
        !this.lastProjection?.equals(this.camera.matrixWorld) ||
        this.labelWidth !== this.width ||
        this.labelHeight !== this.height
      ) {
        this.callbacks.onLabels(this.projectLabels(), this.width, this.height);
        this.lastProjection = this.camera.matrixWorld.clone();
        this.labelWidth = this.width;
        this.labelHeight = this.height;
      }
    }
    this.renderObject();
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.closeHangar();
    this.resizeObserver.disconnect();
    this.controls.dispose();
    document.removeEventListener("visibilitychange", this.visibilityHandler);
    this.motionQuery.removeEventListener("change", this.motionHandler);
    this.sky.dispose();
    disposeGroup(this.scene);
    disposeGroup(this.warpScene);
    disposeGroup(this.blackHoleScene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
