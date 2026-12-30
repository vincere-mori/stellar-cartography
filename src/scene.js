import { primeSurfaces, uploadSurface } from "./worlds.js";
import { setDetail } from "./spheres.js";
import {
  Orrery,
  Flyby,
  frameSystem,
  systemDistance,
  systemEye,
  systemLens,
  galaxyZoom,
  zoomCameras,
} from "./orrery.js";
import { approach, flyTo, clearOrbit } from "./approach.js";
import { WheelZoom } from "./wheel.js";
import { MoonSystem, moonBody } from "./moons.js";
import { moonsOf } from "./satellites.js";
import { animateModel } from "./motion.js";
import * as THREE from "three";
import { transitLayer, journey, advanceFlight, flybyRoute, passage } from "./transit.js";
import { OrbitControls } from "../vendor/OrbitControls.js";
import {
  makeGalaxy,
  makeBackground,
  makeObject,
  prepareCrab,
  yieldFrame,
  disposeGroup,
  glow,
  blackHoleFragment,
} from "./models.js";
import { getObject, mapId, mapObjects, solarRoute, atlasOrder } from "./catalog.js";

export class SpaceScene {
  static async create(container, callbacks) {
    const [galaxy, sky, crab] = await Promise.all([
      makeGalaxy(),
      new THREE.TextureLoader().loadAsync(new URL("../assets/deep.webp", import.meta.url).href),
      prepareCrab(),
    ]);
    const scene = new SpaceScene(container, callbacks, galaxy, sky);
    const { renderer, camera } = scene;
    const { layer, curtain, beacon } = scene.ensureSystem();
    // общие сетки и шейдеры готовим под компасом, карты поверхностей только по запросу
    const standby = new THREE.Group();
    scene.standby = standby;
    for (const id of atlasOrder) {
      const object = getObject(id);
      if (object.model === "blackhole") continue;
      const model = id === "crab" ? crab : makeObject(object, true);
      if (id === "sun" || id === "proxima" || object.category === "nebula") await yieldFrame();
      model.name = id;
      standby.add(model);
    }
    for (const parent of ["jupiter", "saturn"])
      for (const moon of moonsOf(parent)) standby.add(moonBody(moon));
    await Promise.all([
      renderer.compileAsync(standby, camera, scene.scene),
      renderer.compileAsync(scene.blackHoleScene, scene.blackHoleCamera),
      renderer.compileAsync(scene.transit, scene.blackHoleCamera),
      renderer.compileAsync(scene.scene, camera),
      renderer.compileAsync(layer, camera),
      renderer.compileAsync(curtain, camera, layer),
    ]);

    // первый вызов render создаёт буферы орбит и загружает текстуры свечения
    scene.spare = primeSurfaces(renderer);
    renderer.setScissor(0, 0, 1, 1);
    renderer.setScissorTest(true);
    beacon.visible = true;
    try {
      renderer.render(scene.scene, camera);
      renderer.render(standby, camera);
      renderer.render(scene.blackHoleScene, scene.blackHoleCamera);
      renderer.render(layer, camera);
      renderer.render(curtain, camera);
    } finally {
      beacon.visible = false;
      renderer.setScissorTest(false);
    }
    return scene;
  }

  constructor(container, callbacks, galaxy, sky) {
    this.container = container;
    this.callbacks = callbacks;
    this.reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.mode = "map";
    this.time = 0;
    this.quality = "auto";
    this.budget = { map: 1, system: 1, orbit: 1 };
    this.slowFrames = 0;
    this.projected = mapObjects.map(({ id }) => ({ id }));
    this.projectPoint = new THREE.Vector3();
    this.nextIdleFrame = 0;
    this.dragging = false;
    this.view = "full";
    this.bodyTime = 0;
    this.still = this.reducedMotion;
    this.autoRotate = false;
    this.mapSpin = !this.reducedMotion;
    this.hasHover = matchMedia("(hover: hover)");
    this.holdUntil = 0;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.setClearColor(0x030710);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.setAttribute(
      "aria-label",
      "Трёхмерная карта. Для выбора объекта используйте каталог или метки.",
    );
    this.renderer.domElement.setAttribute("role", "img");
    this.container.append(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 900);
    this.scene = new THREE.Scene();
    this.sky = sky;
    this.sky.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = this.sky;
    this.background = makeBackground();
    this.scene.add(this.background);
    this.galaxy = galaxy;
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
      this.wheel = null;
      this.dolly = null;
      this.dragging = true;
      if (!this.motion?.offset) this.motion = null;
      this.holdUntil = performance.now() + 3500;
    });
    this.controls.addEventListener("end", () => {
      this.dragging = false;
      this.holdUntil = performance.now() + 3000;
    });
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
    this.models = new Map();
    this.transit = transitLayer();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.resetView();

    this.renderer.domElement.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      this.renderer.setAnimationLoop(null);
      callbacks.onError(
        "Графический контекст потерян. Нажмите «Попробовать снова», чтобы восстановить карту.",
      );
    });
    this.lastFrame = this.fpsStart = performance.now();
    this.frames = 0;
    this.paused = true;
    this.visibilityHandler = () => {
      if (!this.paused) this.resume();
    };
    document.addEventListener("visibilitychange", this.visibilityHandler);
    this.motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
    this.motionHandler = (event) => {
      this.reducedMotion = event.matches;
      this.still = event.matches;
      this.callbacks.onStill(this.still);
      this.controls.enableDamping = !event.matches;
      if (event.matches) {
        this.mapSpin = false;
        this.autoRotate = false;
        this.setAutoRotate(false);
        if (this.motion?.offset) this.advance();
        this.motion = null;
        this.callbacks.onRotation(false);
      }
      if (event.matches && this.flight) this.finishFlight();
    };
    this.motionQuery.addEventListener("change", this.motionHandler);
  }

  pause() {
    this.paused = true;
    this.renderer.setAnimationLoop(null);
  }
  resume() {
    this.paused = false;
    this.lastFrame = this.fpsStart = performance.now();
    this.frames = 0;
    this.renderer.setAnimationLoop(document.hidden ? null : (now) => this.frame(now));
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
    this.dolly = null;
    const width = this.container.clientWidth,
      height = this.container.clientHeight;
    if (!width || !height) return;
    const previousAspect = this.width ? this.camera.aspect : null;
    this.lastProjection = null;
    this.width = width;
    this.height = height;
    this.applyQuality();
    this.camera.aspect = width / height;
    this.camera.fov = this.activeObject
      ? 44
      : this.mode === "system" || this.flight?.zoom
        ? 28
        : 30;
    this.camera.updateProjectionMatrix();
    this.controls.maxDistance =
      this.mode === "map" ? Math.max(160, this.mapDistance() * 1.8) : this.system ? 120 : 65;
    if (this.mode === "system" || this.flight?.zoom || this.flight?.galactic) {
      this.orrery.resize(this.camera.aspect);
      if (!this.activeObject) systemLens(this.camera);
    }
    if (this.mode === "system") {
      const aspect = this.camera.aspect;
      this.controls.maxDistance = systemDistance(aspect) * 1.8;
      if (previousAspect) {
        if (aspect < 1 !== previousAspect < 1) this.camera.position.copy(systemEye(aspect));
        else
          this.camera.position.multiplyScalar(
            systemDistance(aspect) / systemDistance(previousAspect),
          );
        this.controls.update();
      }
      return;
    }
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

  applyQuality() {
    const { width, height, quality } = this;
    const view = this.activeObject ? "orbit" : this.mode === "system" ? "system" : "map";
    const autoLevel = solarRoute.includes(this.activeObject?.id) ? 1 : this.budget[view];
    const level = quality === "high" ? 2 : quality === "low" || this.flight?.light ? 0 : autoLevel;
    const limit = level === 0 ? 0.78 : level === 2 ? 2 : view === "orbit" ? 1.4 : 1.2;
    const dpr = Math.min(
      devicePixelRatio,
      limit,
      level === 2 ? 2 : Math.sqrt((level === 0 ? 850000 : 1800000) / (width * height)),
    );
    if (
      this.renderer.getPixelRatio() !== dpr ||
      this.renderer.domElement.width !== Math.floor(width * dpr) ||
      this.renderer.domElement.height !== Math.floor(height * dpr)
    ) {
      this.renderer.setDrawingBufferSize(width, height, dpr);
    }
    this.renderer.getDrawingBufferSize(this.blackHoleMaterial.uniforms.uResolution.value);
    this.pixelHeight = this.renderer.domElement.height;
    this.galaxy.userData.setDensity(level);
    this.background.geometry.setDrawRange(0, level === 0 ? 3100 : level === 1 ? 6200 : Infinity);
    this.scene.traverse((child) => {
      const uniforms = child.material?.uniforms;
      if (uniforms?.uHeight) uniforms.uHeight.value = height * dpr;
      if (uniforms?.uSteps) uniforms.uSteps.value = [56, 96, 128][level];
    });
  }

  setQuality(quality) {
    this.quality = quality;
    if (quality === "auto") this.budget = { map: 1, system: 1, orbit: 1 };
    this.resize();
  }
  rotating() {
    if (this.mode === "system") return !!this.systemSpin;
    return this.mode === "map" ? this.mapSpin : this.autoRotate;
  }
  setAutoRotate(value) {
    if (this.mode === "map") {
      this.mapSpin = value;
      this.holdUntil = 0;
      return;
    }
    if (this.mode === "system") {
      this.systemSpin = value;
      this.controls.autoRotate = value;
      return;
    }
    this.autoRotate = value;
    this.controls.autoRotate = value && this.mode === "orbit";
  }
  zoom(multiplier) {
    this.dolly = null;
    if (!this.motion?.offset) this.motion = null;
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

  clearMoons() {
    if (!this.system) return;
    this.callbacks?.onApproach?.(false);
    this.system.dispose();
    this.scene.remove(this.system.group);
    disposeGroup(this.system.group, this.spare);
    this.system = null;
    this.camera.near = 0.1;
    this.camera.updateProjectionMatrix();
  }

  inspectMoon(id, mode = "full", manual = false) {
    this.wheel = null;
    const system = this.system;
    if (!system || this.mode !== "orbit") return;
    const item = system.bodies.find((entry) => entry.moon.id === id);
    // при смене спектра оставляем тот же участок Титана в кадре
    if (
      id === "titan" &&
      system.focus === item &&
      (mode === "infrared" || (mode === "close" && system.mode === "infrared"))
    ) {
      system.mode = mode;
      return;
    }
    const wide = id === "moons";
    const center = new THREE.Vector3();
    const aspect = Math.min(1, this.camera.aspect);
    const offset = new THREE.Vector3(0, 0.3, 1);
    this.view = "full";
    const source =
      !this.motion &&
      system.focus &&
      this.controls.target.distanceToSquared(system.focus.body.position) < 1e-7
        ? system.focus
        : null;
    system.focus = item;
    system.mode = mode;
    system.track = mode === "close" && (id === "io" || id === "europa");
    system.wide = wide;
    system.show = true;
    this.controls.maxDistance = 120;
    this.camera.near = 0.008;
    this.camera.updateProjectionMatrix();
    if (item) {
      const { moon, body } = item;
      center.copy(body.position);
      const close = mode === "close";
      offset.set(0, 0.16, 1);
      if (system.track) {
        if (id === "io") offset.set(0.14, -0.24, 1);
        else offset.set(0.21, 0.28, 1);
        offset.applyQuaternion(body.quaternion);
      }
      const closeDistance = id === "titan" ? 2.55 / Math.pow(aspect, 0.82) : 2.17;
      offset.setLength(moon.size * (close ? closeDistance : 4.3 / aspect));
      clearOrbit(offset, system.axis, moon.axis, moon.parent === "saturn" ? 2.25 : 2.82);
      this.controls.minDistance = moon.size * (moon.parent === "mars" ? 1.36 : 1.17);
      system.load(item, "map");
    } else {
      this.controls.minDistance = this.nearest;
      if (wide) {
        const max = system.bodies.at(-1).moon.axis;
        offset.set(0, 0.62, 1).applyQuaternion(system.plane);
        offset.setLength(max * Math.max(2.8, 2.94 / aspect));
      } else offset.multiplyScalar(this.orbitDistance(this.activeObject));
    }
    this.motion = approach(
      this.camera.position,
      this.controls.target,
      center,
      offset,
      system.axis,
      source,
      this.controls.minDistance,
    );
    this.callbacks?.onApproach?.(!this.paused && !this.reducedMotion);
    this.controls.minDistance = 0.04;
    if (!manual && (this.reducedMotion || this.paused)) this.advance();
  }

  followMoon(step, elapsed) {
    const system = this.system;
    system.update(step, this.still || this.paused ? 0 : elapsed);
    if (this.motion?.source) this.motion.origin.copy(this.motion.source.body.position);
    if (!system.focus || this.flight) return;
    const point = system.focus.body.position;
    const offset = this.motion?.offset || this.camera.position.sub(this.controls.target);
    if (system.track) {
      const spin = (step * 2 * Math.PI) / system.focus.moon.seconds;
      offset.applyAxisAngle(system.axis, spin);
      if (this.motion) this.motion.spin += spin;
    }
    if (this.motion) {
      this.motion.focus.copy(point);
    } else {
      this.camera.position.add(point);
      this.controls.target.copy(point);
    }
  }

  inspect(view) {
    this.wheel = null;
    if (this.mode !== "orbit") return;
    if (this.system) {
      if (!view && (this.system.focus || this.system.wide)) return this.inspectMoon("full");
      this.callbacks?.onApproach?.(false);
      this.system.focus = null;
      this.system.wide = false;
      this.system.show = !view;
    }
    if (!view) return this.resetView();
    this.view = view[0];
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
    if (this.reducedMotion) this.advance();
  }

  advance(dt = Infinity) {
    const m = this.motion;
    if (m.offset) {
      flyTo(m, dt, this.camera.position, this.controls.target);
      if (m.t === 1) {
        this.controls.minDistance = m.minDistance;
        this.motion = null;
        this.callbacks?.onApproach?.(false);
      }
      return;
    }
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
    this.dolly = null;
    this.wheel = null;
    this.view = "full";
    this.motion = null;
    if (this.mode === "orbit") this.controls.minDistance = this.nearest;
    this.controls.target.set(0, 0, 0);
    if (this.mode === "system") {
      this.camera.position.copy(systemEye(this.camera.aspect));
    } else if (this.mode === "map") {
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
    clearTimeout(this.warmTimer);
    if (id !== "sun" && !this.models.has(id))
      this.warmTimer = setTimeout(() => this.warm(getObject(id)), 140);
    this.lastProjection = null;
    this.selectionRing.position.set(...getObject(mapId(id)).position);
    this.selectionRing.position.y += 0.06;
    if (this.route) {
      this.galaxy.remove(this.route);
      disposeGroup(this.route);
    }
    this.route = new THREE.Group();
    this.galaxy.add(this.route);
    const ids = [origin, ...stops].map(mapId);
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

  forgetModel(id) {
    const entry = this.models.get(id);
    if (!entry) return;
    this.models.delete(id);
    if (entry.ready) disposeGroup(entry.model, this.spare);
    else entry.done.then(() => disposeGroup(entry.model, this.disposed ? undefined : this.spare));
  }

  warm(object) {
    let entry = this.models.get(object.id);
    if (entry) return entry;
    // в памяти остаются две последние планеты с крупными текстурами
    if (object.category === "planet" || object.category === "moon") {
      const maps = [...this.models].filter(([, item]) => item.model.userData.ready);
      for (const [id, item] of maps) {
        if (maps.length < 2) break;
        if (item.model === this.objectGroup) continue;
        this.forgetModel(id);
        break;
      }
    }
    const model = this.standby?.getObjectByName(object.id) || makeObject(object, true);
    model.removeFromParent();
    if (model.userData.loadMaps) model.userData.ready = model.userData.loadMaps(this.spare);
    const blackHole = object.model === "blackhole";
    entry = { model, ready: false };
    this.models.set(object.id, entry);
    const task = blackHole
      ? this.renderer.compileAsync(this.blackHoleScene, this.blackHoleCamera)
      : this.renderer.compileAsync(model, this.camera, this.scene);
    entry.done = Promise.all([task, model.userData.ready])
      .then(async () => {
        if (this.disposed || this.models.get(object.id) !== entry) return;
        const textures = new Set();
        model.traverse((child) => {
          const material = child.material;
          if (material?.map) textures.add(material.map);
          for (const uniform of Object.values(material?.uniforms || {})) {
            if (uniform.value?.isTexture) textures.add(uniform.value);
          }
        });
        // карты дня, ночи и облаков не должны загружаться на GPU в одном кадре
        for (const texture of textures) {
          if (texture.image?.decode) await texture.image.decode();
          if (!this.paused && texture.image?.width >= 1024)
            await new Promise(requestAnimationFrame);
          if (this.disposed || this.models.get(object.id) !== entry) return;
          await uploadSurface(
            this.renderer,
            texture,
            () => this.disposed || this.models.get(object.id) !== entry,
            this.paused,
          );
        }
        entry.ready = true;
      })
      .catch((error) => {
        if (this.disposed || this.models.get(object.id) !== entry) return;
        console.error(error);
        entry.ready = true;
        if (this.flight?.object?.id === object.id || this.activeObject?.id === object.id)
          this.callbacks.onError("Не удалось загрузить модель. Проверьте соединение.");
        else this.forgetModel(object.id);
      });
    return entry;
  }

  makeSystem(object, model) {
    if (!moonsOf(object.id).length) return null;
    const system = new MoonSystem(
      object.id,
      this.container,
      this.callbacks.onMoon,
      model.children[0].material.uniforms.satellites?.value,
      this.renderer,
      this.spare,
    );
    system.show = true;
    return system;
  }

  nearbyBodies() {
    const f = this.flight;
    if (!f?.galactic || !this.wheel || this.wheel.value < 0.62 || this.wheel.target > 1) return [];
    return frameSystem(this.orrery, f.wide, this.width, this.height);
  }

  nearbyMoons() {
    if (!this.flight?.zoom || !this.system || !this.wheel || this.wheel.value < 1.6) return [];
    const radius = this.activeObject.model === "saturn" ? 2 : 2.45;
    return this.system.project(this.camera, this.width, this.height, radius, false);
  }

  // удерживаем под курсором точку плоскости, проходящей через центр вращения
  zoomAt(delta, x, y) {
    const { camera, controls } = this;
    const system = this.mode === "system";
    const base = system ? systemDistance(camera.aspect) : this.mapDistance();
    const start = camera.position.distanceTo(controls.target);
    if (delta < 0 && start >= base - 0.01 && !this.dolly) return false;
    const depth = controls.target.clone().project(camera).z;
    const point = new THREE.Vector3(
      (x * 2) / this.width - 1,
      1 - (y * 2) / this.height,
      depth,
    ).unproject(camera);
    const previous = this.dolly?.end ?? start;
    const end = THREE.MathUtils.clamp(
      previous * Math.exp(-delta * 1.35),
      controls.minDistance,
      base,
    );
    const target = controls.target.clone();
    if (end < start) target.lerp(point, 1 - end / start);
    else if (start < base) target.multiplyScalar((base - end) / (base - start));
    this.dolly = {
      start,
      end,
      target,
      origin: controls.target.clone(),
      eye: camera.position.clone().sub(controls.target),
      t: 0,
    };
    this.holdUntil = performance.now() + 3500;
    return true;
  }

  advanceDolly(dt) {
    const d = this.dolly;
    d.t = this.reducedMotion ? 1 : Math.min(1, d.t + dt / 0.26);
    const k = 1 - (1 - d.t) ** 3;
    this.controls.target.lerpVectors(d.origin, d.target, k);
    this.camera.position
      .copy(this.controls.target)
      .addScaledVector(d.eye, 1 + k * (d.end / d.start - 1));
    if (d.t === 1) this.dolly = null;
  }

  startMoonZoom(id, back) {
    const system = this.system;
    const item = system.bodies.find((b) => b.moon.id === id);
    const wheel = this.wheel;
    const initial = {
      min: this.controls.minDistance,
      wide: system.wide,
      mode: system.mode,
      track: system.track,
    };
    this.inspectMoon(back ? "full" : id, "full", true);
    this.flight = {
      lunar: true,
      manual: true,
      back,
      item,
      path: this.motion,
      initial,
      aim: new THREE.Vector3(),
    };
    this.motion = null;
    this.wheel = wheel;
    this.mode = "flight";
    system.show = false;
    this.controls.enabled = false;
    this.setAutoRotate(false);
    this.callbacks.onScrollStart(this.activeObject, item.moon);
  }

  moonFrame(t) {
    const { item, path, back } = this.flight;
    const point = item.body.position;
    if (back) path.origin.copy(point);
    else path.focus.copy(point);
    path.t = back ? 1 - t : t;
    flyTo(path, 0, this.camera.position, this.controls.target);
    const aim = this.flight.aim.lerpVectors(
      this.controls.target,
      point,
      THREE.MathUtils.smoothstep(t, 0, 0.53),
    );
    this.camera.lookAt(aim);
  }

  landMoon(t) {
    const { item, initial, back, path, light } = this.flight;
    this.moonFrame(t);
    const returning = Boolean(t) === back;
    const system = this.system;
    system.focus = t ? item : null;
    system.wide = returning && initial.wide;
    system.track = returning && initial.track;
    system.mode = returning ? initial.mode : "full";
    system.show = true;
    this.controls.minDistance = returning ? initial.min : path.minDistance;
    this.controls.enabled = true;
    this.controls.update();
    this.flight = null;
    this.wheel = null;
    this.mode = "orbit";
    if (light) this.applyQuality();
    this.callbacks.onApproach(false);
    this.callbacks.onMoonStop(system.focus?.moon, system.mode, system.wide);
  }

  startDeepZoom(object, back) {
    this.startFlight(object, false, true);
    const f = this.flight;
    f.deep = true;
    f.back = back;
    f.prepared = back;
    f.fromMap = true;
    const origin = this.mapOrigin();
    f.start = origin.position;
    f.target = origin.target;
    if (back) f.eye = this.camera.position.clone();
    this.selectionRing.visible = false;
  }

  scroll(delta, id, moon, x, y) {
    const chart = this.mode === "map" || this.mode === "system";
    if (chart && !this.flight && !id && x != null && this.zoomAt(delta, x, y)) {
      this.wheel = null;
      return;
    }
    this.dolly = null;
    if (moon && !this.flight && !this.system?.focus && this.wheel?.moon !== moon) this.wheel = null;
    if (!this.wheel) {
      let value = 0;
      if (this.mode === "system") {
        value = 1;
        if (!id) id = "system";
      }
      if (this.mode === "orbit") {
        id = this.activeObject.id;
        const focus = this.system?.focus?.moon;
        if (focus) {
          moon = focus.id;
          const base = (focus.size * 4.3) / Math.min(1, this.camera.aspect);
          const radius = this.camera.position.distanceTo(this.controls.target);
          value = 3 + Math.max(0, Math.log(base / radius));
        } else {
          const base =
            this.orbitDistance(this.activeObject) *
            Math.hypot(1, this.activeObject.model === "blackhole" ? 0.17 : 0.3);
          const scale = solarRoute.includes(id) ? 2 : 1;
          value = scale + (moon ? 0 : Math.max(0, Math.log(base / this.camera.position.length())));
        }
      }
      this.wheel = new WheelZoom(value, id, moon);
    }
    const wheel = this.wheel;
    if (wheel.value <= 1 && wheel.target <= 1 && id && delta > 0) wheel.id = id;
    if (moon && delta > 0 && wheel.target <= 2) {
      wheel.moon = moon;
      if (this.flight?.zoom) {
        const item = this.system?.bodies.find((entry) => entry.moon.id === moon);
        if (item) this.system.load(item, "map");
      }
    }
    wheel.push(delta, wheel.id === "system" ? 1 : 5);
    if (this.reducedMotion && wheel.target < (wheel.moon ? 3 : 2))
      wheel.target = delta > 0 ? Math.ceil(wheel.target) : Math.floor(wheel.target);
    this.holdUntil = performance.now() + 1500;
  }

  advanceWheel(dt) {
    if (dt <= 0) return;
    const wheel = this.wheel;
    if (!this.flight) {
      if (wheel.value === wheel.target) return;
      const back = wheel.target < wheel.value;
      const orbit = this.mode === "orbit";
      const deep = wheel.id && wheel.id !== "system" && !solarRoute.includes(wheel.id);
      const focused = this.system?.focus;
      const local = focused ? 3 : deep ? 1 : 2;
      if (orbit && (wheel.value > local || (!back && (focused || !wheel.moon)))) {
        const start = wheel.value;
        const value = wheel.step(dt, local, 5, this.reducedMotion);
        this.zoom(Math.exp(start - value));
        if (
          value === wheel.target ||
          (!back &&
            this.camera.position.distanceTo(this.controls.target) <=
              this.controls.minDistance + 0.001)
        )
          this.wheel = null;
        return;
      }
      if (orbit && ((back && focused) || (!back && wheel.moon)))
        this.startMoonZoom(wheel.moon, back);
      else {
        if (deep && (orbit || this.mode === "map")) this.startDeepZoom(getObject(wheel.id), back);
        else if (this.mode === "map" || (this.mode === "system" && back))
          this.startGalaxy(back, true);
        else this.startFlight(back ? this.activeObject : getObject(wheel.id), back, true);
        this.flight.manual = true;
        this.callbacks.onScrollStart(this.flight.object);
      }
    }
    const f = this.flight;
    if (f.zoom?.exit) return;
    const base = f.lunar ? 2 : f.zoom ? 1 : 0;
    const waiting = f.entry && !f.entry.ready && !f.prepared && !f.zoom?.back;
    // при медленной сети оставляем запас для плавной смены модели
    const limit = waiting ? (f.zoom ? 0.78 : 0.27) : 1;
    const value = wheel.step(dt, base, base + limit, this.reducedMotion, waiting);
    const t = value - base;
    if (f.galactic && wheel.target > 1 && !this.models.has(wheel.id))
      this.warm(getObject(wheel.id));
    if (f.scale !== t) {
      this.callbacks.onScale(t);
      f.scale = t;
    }
    if (t === 0 || t === 1) {
      f.continuing = wheel.target !== value;
      this.land(t);
      if (f.continuing) {
        if (f.lunar && t === 0) wheel.moon = null;
        this.wheel = wheel;
      }
      return;
    }
    // компенсируем замедление автоматического пролёта по краям каждого участка
    const progress = Math.acos(1 - 2 * t) / Math.PI;
    f.progress = f.deep || f.lunar ? progress : f.back || f.zoom?.back ? 1 - progress : progress;
  }

  land(t) {
    const f = this.flight;
    if (!f?.manual) return;
    if (f.lunar) return this.landMoon(t);
    if (f.galactic || f.deep) f.back = t === 0;
    else {
      f.prepared ||= f.zoom.back;
      f.zoom.back = t === 0;
    }
    this.finishFlight();
  }

  startGalaxy(back, manual = false) {
    this.dolly = null;
    if (!manual) this.wheel = null;
    clearTimeout(this.warmTimer);
    this.ensureSystem().resize(this.camera.aspect);
    if (back) {
      this.overviewEye = {
        position: this.camera.position.clone(),
        target: this.controls.target.clone(),
        aspect: this.camera.aspect,
      };
    } else {
      this.mapView = {
        position: this.camera.position.clone(),
        target: this.controls.target.clone(),
        aspect: this.camera.aspect,
      };
    }
    this.galaxy.visible = true;
    this.scene.background = this.sky;
    this.galaxy.updateMatrixWorld();
    this.orrery.fade(null, 0);
    this.controls.enabled = false;
    this.controls.autoRotate = false;
    this.selectionRing.visible = false;
    this.flight = {
      galactic: true,
      back,
      progress: 0,
      sun: this.worldPosition(getObject("sun")),
      map: new THREE.PerspectiveCamera(30, this.camera.aspect, 0.1, 1200),
      wide: new THREE.PerspectiveCamera(28, this.camera.aspect, 0.1, 60000),
    };
    this.mode = "flight";
    if (!manual) this.lastFrame = performance.now();
  }

  updateStars() {
    for (const child of this.galaxy.children)
      if (child.material?.uniforms?.uTime) child.material.uniforms.uTime.value = this.time;
  }

  galaxyFrame(seconds) {
    const f = this.flight;
    if (!f.manual) f.progress = Math.min(1, f.progress + Math.min(seconds, 1) / 3.8);
    if (f.progress === 1 || this.reducedMotion) {
      this.finishFlight();
      this.renderObject();
      return;
    }
    const t = f.back ? 1 - f.progress : f.progress;
    const aspect = this.camera.aspect;
    const { map, wide, sun } = f;
    if (aspect !== f.aspect) {
      f.aspect = aspect;
      f.origin = this.mapOrigin();
      f.eye = this.savedEye(aspect);
      f.center = this.savedCenter(aspect);
      map.aspect = wide.aspect = aspect;
      map.updateProjectionMatrix();
      wide.updateProjectionMatrix();
    }
    const { position, target } = f.origin;
    const veil = galaxyZoom(t, map, position, target, sun, wide, f.eye, f.center);
    const { layer, curtain } = this.orrery;
    if (!this.still) this.orrery.update(seconds);
    this.background.material.uniforms.uTime.value = this.time;
    const opacity = this.background.material.uniforms.uOpacity;
    if (veil < 0.99) {
      this.updateStars();
      opacity.value = 0.75;
      this.renderer.render(this.scene, map);
    } else this.renderer.clear();
    this.renderer.autoClear = false;
    if (veil < 0.99) this.renderer.clearDepth();
    if (veil > 0) {
      if (veil < 1) {
        curtain.material.uniforms.alpha.value = veil;
        this.renderer.render(curtain, wide);
      }
      this.background.position.copy(wide.position);
      opacity.value = veil;
      this.renderer.render(this.background, wide);
      this.background.position.set(0, 0, 0);
    }
    this.orrery.appear(t, wide.position.length());
    this.renderer.render(layer, wide);
    this.renderer.autoClear = true;
  }

  mapOrigin() {
    const aspect = this.camera.aspect;
    const saved = this.mapView;
    if (!saved || aspect < 0.95 !== saved.aspect < 0.95) {
      const d = this.mapDistance();
      const position =
        aspect < 0.95
          ? new THREE.Vector3(d * 0.34, d * 0.94, 0)
          : new THREE.Vector3(0, d * 0.414, d * 0.91);
      return { position, target: new THREE.Vector3() };
    }
    const limit = aspect < 0.95 ? 38 / 52 : 1.83;
    const ratio = Math.min(limit, saved.aspect) / Math.min(limit, aspect);
    const position = saved.position
      .clone()
      .sub(saved.target)
      .multiplyScalar(ratio)
      .add(saved.target);
    return { position, target: saved.target };
  }
  ensureSystem() {
    if (!this.orrery)
      this.orrery = new Orrery((texture) => {
        if (!this.disposed) this.renderer.initTexture(texture);
      });
    return this.orrery;
  }

  showSystem() {
    this.dolly = null;
    this.wheel = null;
    clearTimeout(this.warmTimer);
    if (this.mode === "map")
      this.mapView = {
        position: this.camera.position.clone(),
        target: this.controls.target.clone(),
        aspect: this.camera.aspect,
      };
    this.releasePassage(true);
    this.clearMoons();
    if (this.objectGroup) this.scene.remove(this.objectGroup);
    this.objectGroup = null;
    this.activeObject = null;
    this.flight = null;
    this.motion = null;
    this.mode = "system";
    this.galaxy.visible = false;
    this.scene.background = new THREE.Color(0x030710);
    this.background.material.uniforms.uOpacity.value = 1;
    this.ensureSystem().fade(null, 0);
    this.controls.target.set(0, 0, 0);
    this.controls.enabled = true;
    this.controls.autoRotate = this.systemSpin || false;
    this.controls.minDistance = 58;
    this.controls.minPolarAngle = 0.06;
    this.controls.maxPolarAngle = 1.36;
    this.resize();
    const aspect = this.camera.aspect;
    this.controls.target.copy(this.savedCenter(aspect));
    this.camera.position.copy(this.savedEye(aspect));
    this.controls.update();
    this.lastFrame = this.fpsStart = performance.now();
    this.frames = 0;
    this.slowFrames = 0;
  }

  savedCenter(aspect) {
    const saved = this.overviewEye;
    return saved?.target && aspect < 1 === saved.aspect < 1 ? saved.target : new THREE.Vector3();
  }

  savedEye(aspect) {
    const saved = this.overviewEye;
    if (!saved || aspect < 1 !== saved.aspect < 1) return systemEye(aspect);
    return saved.position
      .clone()
      .sub(this.savedCenter(aspect))
      .multiplyScalar(systemDistance(aspect) / systemDistance(saved.aspect))
      .add(this.savedCenter(aspect));
  }

  startOverview(f, back) {
    this.ensureSystem().resize(this.camera.aspect);
    if (!back)
      this.overviewEye = {
        position: f.start.clone(),
        target: f.target.clone(),
        aspect: this.camera.aspect,
      };
    const wide = new THREE.PerspectiveCamera(28, this.camera.aspect, 0.08, 1200);
    const orientation = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(1, 0, 0),
      -Math.atan(0.3),
    );
    f.zoom = {
      back,
      wide,
      sky: wide.clone(),
      preview: new THREE.PerspectiveCamera(44, this.camera.aspect, 0.1, 6000),
      orientation,
      body: this.orrery.bodies.get(f.object.id),
      blend: back ? 1 : 0,
    };
    if (!back) return;
    const zoom = f.zoom;
    if (f.target.lengthSq() > 0.0001 || this.system?.wide) {
      const eye = new THREE.Vector3(0, 0.3, 1).multiplyScalar(this.orbitDistance(f.object));
      zoom.exit = approach(
        f.start,
        f.target,
        new THREE.Vector3(),
        eye,
        this.system?.axis || new THREE.Vector3(0, 1, 0),
        this.system?.focus || null,
        this.nearest,
      );
      if (this.system) {
        this.system.focus = null;
        this.system.show = false;
      }
    } else {
      orientation.copy(this.camera.quaternion);
      zoom.distance = this.camera.position.length() * Math.min(1, this.camera.aspect);
    }
  }

  renderSystem(camera) {
    this.renderer.autoClear = false;
    this.renderer.clearDepth();
    this.renderer.render(this.orrery.layer, camera);
    this.renderer.autoClear = true;
  }

  flySystem(elapsed) {
    const f = this.flight;
    const { back, wide, sky, body, orientation, exit, distance } = f.zoom;
    const dt = Math.min(0.14, elapsed);
    if (exit) {
      if (exit.source) exit.origin.copy(exit.source.body.position);
      flyTo(exit, (dt * exit.duration) / 1.75, this.camera.position, this.controls.target);
      this.camera.lookAt(this.controls.target);
      if (exit.t === 1) f.zoom.exit = null;
      this.renderObject();
      return;
    }
    if (!f.manual)
      f.progress = Math.min(
        f.entry.ready || back ? 1 : 0.68,
        f.progress + Math.min(elapsed, 1) / 3.65,
      );
    if (f.progress === 1) {
      this.finishFlight();
      this.renderObject();
      return;
    }
    const t = back ? 1 - f.progress : f.progress;
    const camera = this.camera;
    if (!this.still && t < 0.45)
      this.orrery.update(dt * (1 - THREE.MathUtils.smoothstep(t, 0, 0.45)));
    this.background.material.uniforms.uTime.value = this.time;
    if (!back && !f.prepared && f.entry.ready && t >= 0.066) {
      this.prepareOrbit(f.object);
      f.prepared = true;
    }
    if (f.prepared) f.zoom.blend = Math.min(1, f.zoom.blend + dt / 0.16);
    const detail = this.activeObject ? camera : f.zoom.preview;
    if (detail.aspect !== camera.aspect) {
      detail.aspect = camera.aspect;
      detail.updateProjectionMatrix();
    }
    if (f.zoom.aspect !== camera.aspect) {
      f.zoom.aspect = camera.aspect;
      wide.aspect = camera.aspect;
      wide.updateProjectionMatrix();
      systemLens(wide);
      f.zoom.eye = this.savedEye(camera.aspect);
      f.zoom.center = this.savedCenter(camera.aspect);
    }
    const eye = f.zoom.eye;
    const end = distance
      ? distance / Math.min(camera.aspect, 1)
      : this.orbitDistance(f.object) * Math.hypot(1, 0.3);
    zoomCameras(t, wide, eye, body, detail, orientation, end, 0, f.zoom.center);

    // звёздное поле сохраняет направление, пока меняется масштаб двух моделей
    const k = THREE.MathUtils.smootherstep(t, 0, 1);
    sky.aspect = camera.aspect;
    sky.fov = THREE.MathUtils.lerp(28, 44, k);
    sky.updateProjectionMatrix();
    sky.projectionMatrix.elements[9] = wide.projectionMatrix.elements[9] * (1 - k);
    sky.quaternion.copy(detail.quaternion);
    sky.position.copy(detail.position).multiplyScalar(THREE.MathUtils.smoothstep(t, 0.65, 1));
    this.background.layers.set(1);
    sky.layers.set(1);
    this.renderer.render(this.background, sky);
    const colour = this.scene.background;
    this.scene.background = null;
    this.renderer.autoClear = false;
    this.renderer.clearDepth();
    if (this.activeObject) this.renderObject();
    this.renderer.autoClear = true;
    this.scene.background = colour;
    this.background.layers.set(0);
    if (t < 0.65 || f.zoom.blend < 1) {
      this.orrery.fade(f.object.id, t, 1, f.zoom.blend);
      this.renderSystem(wide);
    }
  }

  startPassage(flight) {
    const model = flight.entry.model;
    const stage = new THREE.Scene();
    stage.add(model);
    const system = flight.moons;
    if (system) stage.add(system.group);
    animateModel(model, this.bodyTime, 0, "full", true);
    const direction = Math.sign(
      solarRoute.indexOf(flight.object.id) - solarRoute.indexOf(this.activeObject.id),
    );
    const planets = flybyRoute(this.activeObject.id, flight.object.id);
    flight.pair = {
      duration: 5.8 + planets.length * 1.12,
      flyby: planets.length ? new Flyby(this.ensureSystem(), planets) : null,
      stage,
      system,
      direction,
      departure: new THREE.Scene(),
      outgoing: this.camera.clone(),
      incoming: this.camera.clone(),
      orientation: this.camera.quaternion.clone(),
      initial: this.camera.position.length(),
      aspect: this.camera.aspect,
      yaw: this.background.rotation.y,
      exit: null,
      lead: 0,
    };
    // первый участок уводит камеру от спутника или от колец
    if (
      flight.target.lengthSq() > 0.0001 ||
      this.camera.position.length() > this.orbitDistance(this.activeObject) * 1.7
    ) {
      const center = new THREE.Vector3();
      const offset = new THREE.Vector3(0, 0.3, 1).multiplyScalar(
        this.orbitDistance(this.activeObject),
      );
      const axis = this.system?.axis || new THREE.Vector3(0, 1, 0);
      const source = this.system?.focus;
      const onMoon = source && source.body.position.distanceToSquared(flight.target) < 0.0001;
      flight.pair.lead = 2;
      flight.pair.exit = approach(
        flight.start,
        flight.target,
        center,
        offset,
        axis,
        onMoon ? source : null,
        this.nearest,
      );
      if (this.system) {
        this.system.show = false;
        this.system.focus = null;
      }
    }
  }

  flyBetween(elapsed) {
    const f = this.flight;
    const pair = f.pair;
    const camera = this.camera;
    const dt = Math.min(elapsed, 0.22);
    const step = this.still ? 0 : dt;
    pair.system?.update(step, dt);
    animateModel(f.entry.model, this.bodyTime, step, "full", this.still);
    if (pair.exit) {
      const exit = pair.exit;
      if (exit.source) exit.origin.copy(exit.source.body.position);
      flyTo(exit, (dt * exit.duration) / pair.lead, camera.position, this.controls.target);
      this.callbacks.onTransit?.((exit.t * pair.lead) / (pair.lead + pair.duration));
      camera.lookAt(this.controls.target);
      if (exit.t === 1) {
        pair.exit = null;
        pair.orientation.copy(camera.quaternion);
        pair.initial = camera.position.length();
        pair.aspect = camera.aspect;
      }
      this.renderObject();
      return;
    }

    if (!pair.departure.children.length) {
      pair.departure.add(this.objectGroup);
      if (this.system) pair.departure.add(this.system.group);
    }
    const progress = Math.min(
      f.entry.ready ? 1 : 0.095,
      f.progress + Math.min(elapsed, 1) / pair.duration,
    );
    f.progress = progress;
    if (progress === 1) {
      this.finishFlight();
      this.renderObject();
      return;
    }
    const start = (pair.initial * Math.min(pair.aspect, 1)) / Math.min(camera.aspect, 1);
    const end = this.orbitDistance(f.object) * Math.hypot(1, 0.3);
    passage(
      progress,
      start,
      pair.orientation,
      pair.direction,
      end,
      camera,
      pair.outgoing,
      pair.incoming,
      pair.duration,
    );

    const k = THREE.MathUtils.smoothstep(progress, 0, 1);
    this.background.rotation.y = pair.yaw - pair.direction * 0.48 * k;
    this.background.material.uniforms.uTime.value = this.time;
    this.callbacks.onTransit?.(
      (pair.lead + progress * pair.duration) / (pair.lead + pair.duration),
    );
    // при переходе к полной модели Луны убираем её орбитальную копию
    if (this.activeObject.id === "earth" && f.object.id === "moon")
      this.system.setLunarScale(1 - THREE.MathUtils.smoothstep(progress, 0, 0.22));
    if (this.activeObject.id === "moon" && f.object.id === "earth")
      pair.system.setLunarScale(THREE.MathUtils.smoothstep(progress, 0.78, 1));
    this.renderObject();
    this.renderer.autoClear = false;
    if (!pair.flyby || progress * pair.duration < 3.5) {
      setDetail(pair.outgoing, this.pixelHeight, this.objectGroup, this.system);
      this.renderer.render(pair.departure, pair.outgoing);
    }
    if (f.entry.ready) {
      setDetail(pair.incoming, this.pixelHeight, f.entry.model, pair.system);
      this.renderer.render(pair.stage, pair.incoming);
    }
    if (pair.flyby) {
      const id = pair.flyby.update(progress * pair.duration, camera.aspect, pair.direction);
      if (id !== pair.passing) {
        pair.passing = id;
        this.callbacks.onFlyby(id);
      }
      this.renderer.render(pair.flyby.layer, pair.flyby.camera);
    }
    this.renderer.autoClear = true;
  }

  releasePassage(cancelled) {
    const flight = this.flight;
    if (
      cancelled &&
      flight?.entry &&
      !flight.entry.ready &&
      flight.entry.model !== this.objectGroup
    )
      this.forgetModel(flight.object.id);
    if (cancelled && flight?.moons && flight.moons !== this.system) {
      flight.moons.dispose();
      disposeGroup(flight.moons.group, this.spare);
    }
    const pair = this.flight?.pair;
    if (!pair) return;
    if (!cancelled && this.activeObject.id === "moon" && this.flight.object.id === "earth")
      pair.system.setLunarScale(1);
    pair.departure.clear();
    pair.stage.clear();
  }

  travel(elapsed) {
    const flight = this.flight;
    if (flight.lunar) {
      this.moonFrame(flight.progress);
      this.renderObject();
      return;
    }
    if (flight.galactic) return this.galaxyFrame(elapsed);
    if (this.reducedMotion) {
      this.finishFlight();
      this.renderObject();
      return;
    }
    if (flight.zoom) return this.flySystem(elapsed);
    if (flight.pair) return this.flyBetween(elapsed);
    const p = flight.deep
      ? flight.progress
      : advanceFlight(flight.progress, elapsed, flight.entry.ready);
    flight.progress = p;
    if (p >= 1) {
      this.finishFlight();
      this.renderObject();
      return;
    }
    const { aim, dive, cover, speed, remaining } = journey(p);
    flight.distance += elapsed * speed * 2.6;
    if (p < 0.46) {
      if (flight.deep && flight.prepared) {
        this.scene.remove(this.objectGroup);
        this.activeObject = this.objectGroup = null;
        this.galaxy.visible = true;
        this.scene.background = this.sky;
        this.camera.fov = 30;
        this.camera.clearViewOffset();
        flight.prepared = false;
      }
      if (flight.fromMap) {
        this.camera.position.lerpVectors(flight.start, flight.destination, 0.89 * dive);
        this.camera.lookAt(flight.focus.lerpVectors(flight.target, flight.destination, aim));
      } else {
        this.camera.position.copy(flight.start).multiplyScalar(1 + 0.45 * dive);
        this.camera.lookAt(flight.target);
      }
    } else {
      if (!flight.prepared) {
        this.prepareOrbit(flight.object);
        flight.prepared = true;
      }
      const distance = this.orbitDistance(flight.object) * (1 + 2.7 * remaining);
      const elevation = flight.object.model === "blackhole" ? 0.17 : 0.3;
      this.camera.position.set(
        distance * 0.21 * remaining,
        distance * (elevation + 0.08 * remaining),
        distance,
      );
      if (flight.eye) this.camera.position.lerp(flight.eye, 1 - remaining);
      this.camera.lookAt(0, 0, 0);
    }
    if (cover < 1) this.renderObject();
    if (speed > 0 || cover > 0) {
      const uniforms = this.transit.children[0].material.uniforms;
      uniforms.uTime.value = flight.distance;
      uniforms.uSpeed.value = speed;
      uniforms.uCover.value = cover;
      uniforms.uAspect.value = this.camera.aspect;
      this.renderer.autoClear = false;
      this.renderer.render(this.transit, this.blackHoleCamera);
      this.renderer.autoClear = true;
    }
  }

  snapshot() {
    if (this.mode !== "orbit" && this.mode !== "system") return;
    this.renderObject();
    const name = this.activeObject?.id || "system";
    this.renderer.domElement.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "stellar-" + name + ".png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    });
  }

  startFlight(object, back = false, manual = false) {
    this.dolly = null;
    if (!manual) this.wheel = null;
    if (this.flight) return;
    clearTimeout(this.warmTimer);
    if (this.mode === "map")
      this.mapView = {
        position: this.camera.position.clone(),
        target: this.controls.target.clone(),
        aspect: this.camera.aspect,
      };
    this.motion = null;
    this.callbacks.onApproach?.(false);
    if (!manual) this.lastFrame = performance.now();
    this.flight = {
      object,
      progress: 0,
      distance: 0,
      entry: this.warm(object),
      destination: this.worldPosition(object),
      focus: new THREE.Vector3(),
      start: this.camera.position.clone(),
      target: this.controls.target.clone(),
      fromMap: this.mode === "map",
      prepared: false,
    };
    if (!back && moonsOf(object.id).length) {
      const { entry } = this.flight;
      const moons = this.makeSystem(object, entry.model);
      this.flight.moons = moons;
      if (this.mode === "system" && !navigator.connection?.saveData) {
        const preferred =
          this.wheel?.moon ||
          (object.id === "jupiter" ? "europa" : object.id === "saturn" ? "titan" : null);
        const target =
          moons.bodies.find(({ moon }) => moon.id === preferred) ||
          (moons.bodies.length === 1 ? moons.bodies[0] : null);
        if (target) moons.load(target, "map");
      }
      const programs = this.renderer.compileAsync(moons.group, this.camera, this.scene);
      const target = { model: entry.model, ready: false };
      target.done = Promise.all([entry.done, programs]).then(() => {
        target.ready = true;
      });
      this.flight.entry = target;
    }
    if (back || (this.mode === "system" && solarRoute.includes(object.id)))
      this.startOverview(this.flight, back);
    else if (
      !this.reducedMotion &&
      this.mode === "orbit" &&
      this.activeObject.id !== object.id &&
      solarRoute.includes(this.activeObject.id) &&
      solarRoute.includes(object.id)
    )
      this.startPassage(this.flight);
    this.mode = "flight";
    this.controls.enabled = false;
    this.controls.autoRotate = false;
  }

  prepareOrbit(object) {
    this.clearMoons();
    if (this.objectGroup) {
      this.scene.remove(this.objectGroup);
    }
    this.scene.background = new THREE.Color(0x030710);
    this.activeObject = object;
    this.objectGroup = this.warm(object).model;
    this.background.material.uniforms.uOpacity.value = solarRoute.includes(object.id) ? 1 : 0.75;
    this.view = "full";
    animateModel(this.objectGroup, this.bodyTime, 0, this.view, true);
    this.scene.add(this.objectGroup);
    this.system = this.flight?.moons || this.makeSystem(object, this.objectGroup);
    if (this.system) this.scene.add(this.system.group);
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
    this.wheel = null;
    if (!this.flight) return;
    const flight = this.flight;
    if (flight.lunar) return this.landMoon(flight.back ? 0 : 1);
    if ((flight.galactic || flight.deep) && flight.back) {
      this.showMap();
      this.callbacks.onMap(flight.manual, flight.object?.id);
      return;
    }
    if (flight.galactic || flight.zoom?.back) {
      this.showSystem();
      this.callbacks.onOverview(flight.continuing, flight.manual);
      return;
    }
    if (flight.zoom) this.camera.updateProjectionMatrix();
    if (!preview && !flight.entry.ready && flight.entry.model.userData.ready) {
      if (!flight.skipping) {
        flight.skipping = true;
        flight.entry.done.then(() => {
          if (this.flight === flight) this.finishFlight();
        });
      }
      return;
    }
    const object = flight.object;
    this.releasePassage(false);
    if (!this.flight.prepared) this.prepareOrbit(object);
    this.flight = null;
    this.mode = "orbit";
    if (flight.light) this.applyQuality();
    this.fpsStart = performance.now();
    this.frames = 0;
    this.controls.enabled = true;
    this.controls.autoRotate = this.autoRotate;
    this.resetView();
    if (flight.eye) {
      this.camera.position.copy(flight.eye);
      this.controls.update();
    }
    if (flight.manual && flight.zoom?.distance) {
      this.camera.position
        .set(0, 0, flight.zoom.distance / Math.min(this.camera.aspect, 1))
        .applyQuaternion(flight.zoom.orientation);
      this.controls.update();
    }
    this.callbacks.onArrive(object, preview || flight.manual, flight.manual);
  }

  showMap() {
    this.dolly = null;
    this.wheel = null;
    this.releasePassage(true);
    this.clearMoons();
    this.motion = null;
    this.flight = null;
    this.mode = "map";
    if (this.objectGroup) {
      this.scene.remove(this.objectGroup);
      this.objectGroup = null;
    }
    this.scene.background = this.sky;
    this.background.material.uniforms.uOpacity.value = 0.75;
    this.activeObject = null;
    this.applyQuality();
    this.camera.fov = 30;
    this.camera.clearViewOffset();
    this.galaxy.visible = true;
    this.selectionRing.visible = true;
    this.controls.enabled = true;
    this.controls.autoRotate = false;
    this.controls.minDistance = 40;
    this.controls.maxDistance = Math.max(160, this.mapDistance() * 1.8);
    this.controls.minPolarAngle = 0.12;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    const { position, target } = this.mapOrigin();
    this.controls.target.copy(target);
    this.camera.position.copy(position);
    this.controls.update();
    this.lastProjection = null;
    this.lastFrame = this.fpsStart = performance.now();
    this.frames = this.slowFrames = 0;
  }

  worldPosition(object) {
    return new THREE.Vector3(...getObject(mapId(object.id)).position).applyMatrix4(
      this.galaxy.matrixWorld,
    );
  }

  projectLabels() {
    for (const [i, object] of mapObjects.entries()) {
      const p = this.projectPoint
        .set(...object.position)
        .applyMatrix4(this.galaxy.matrixWorld)
        .project(this.camera);
      const item = this.projected[i];
      item.x = (p.x * 0.5 + 0.5) * this.width;
      item.y = (-p.y * 0.5 + 0.5) * this.height;
      item.visible = p.z > -1 && p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1;
    }
    return this.projected;
  }

  renderObject() {
    if (this.activeObject?.model === "blackhole") {
      this.camera.updateMatrixWorld();
      this.blackHoleMaterial.uniforms.uTime.value = this.bodyTime;
      this.renderer.render(this.blackHoleScene, this.blackHoleCamera);
    } else {
      if (this.mode === "system" || (this.flight?.zoom && !this.activeObject))
        this.background.position.copy(this.camera.position);
      if (this.objectGroup?.parent === this.scene)
        setDetail(this.camera, this.pixelHeight, this.objectGroup, this.system);
      this.renderer.render(this.scene, this.camera);
      this.background.position.set(0, 0, 0);
      if (this.mode === "system") this.renderSystem(this.camera);
    }
  }

  frame(now) {
    const idle = !this.motion && !this.dragging && now > this.holdUntil;
    const continuous =
      this.mode === "map" ||
      this.mode === "system" ||
      this.flight?.galactic ||
      this.flight?.deep ||
      this.flight?.zoom ||
      this.flight?.lunar ||
      (this.mode === "orbit" && solarRoute.includes(this.activeObject?.id));
    const limited = this.quality === "low" || (this.quality === "auto" && !continuous);
    if ((idle || this.flight) && limited) {
      if (now + 0.6 < this.nextIdleFrame) return;
      const budget = 1000 / (this.quality === "low" && !this.flight ? 30 : 60);
      this.nextIdleFrame = (now - this.nextIdleFrame >= budget ? now : this.nextIdleFrame) + budget;
    } else this.nextIdleFrame = now;
    const frameSeconds = Math.max(0, (now - this.lastFrame) / 1000);
    if (this.flight && !continuous && this.quality === "auto" && !this.flight.light) {
      // одиночный долгий кадр при загрузке не меняет разрешение
      this.flight.slow = frameSeconds > 0.032 ? (this.flight.slow || 0) + 1 : 0;
      if (this.flight.slow >= 10) {
        this.flight.light = true;
        this.applyQuality();
      }
    }
    const elapsed = Math.min(frameSeconds, 0.25);
    const dt = Math.min(elapsed, 0.05);
    this.lastFrame = now;
    if (!this.reducedMotion) this.time += dt;
    this.frames++;
    if (now - this.fpsStart > 1600) {
      const fps = Math.round((this.frames * 1000) / (now - this.fpsStart));
      this.callbacks.onFPS(fps);
      this.frames = 0;
      this.fpsStart = now;
      if (!continuous && !this.flight && this.quality === "auto" && this.budget[this.mode] === 1) {
        this.slowFrames = fps < 39 ? this.slowFrames + 1 : 0;
        if (this.slowFrames >= 2 || fps < 24) {
          this.budget[this.mode] = 0;
          this.slowFrames = 0;
          this.applyQuality();
        }
      }
    }
    if (this.mode === "system") {
      if (!this.still) this.orrery.update(elapsed);
      this.background.material.uniforms.uTime.value = this.time;
    }
    if (this.mode === "orbit") this.background.material.uniforms.uTime.value = this.time;
    if (this.objectGroup) {
      const step = this.still ? 0 : elapsed;
      this.bodyTime += step;
      if (this.system) this.followMoon(step, elapsed);
      animateModel(this.objectGroup, this.bodyTime, step, this.view, this.still || this.paused);
    }
    if (this.dolly) this.advanceDolly(frameSeconds);
    if (this.wheel) this.advanceWheel(frameSeconds);
    if (this.flight) return this.travel(frameSeconds);
    if (this.motion) this.advance(elapsed);
    this.controls.update(dt);
    if (this.mode === "orbit" && this.controls.target.lengthSq() > 0) {
      const min =
        this.activeObject.model === "blackhole"
          ? 5.5
          : this.activeObject.model === "saturn"
            ? 2.19
            : this.activeObject.category === "planet"
              ? 2.76
              : this.activeObject.category === "star" && this.activeObject.id !== "pleiades"
                ? 2.76
                : 0;
      if (this.camera.position.length() < min) {
        this.camera.position.setLength(min);
        this.motion?.previous?.subVectors(this.camera.position, this.controls.target);
        this.camera.lookAt(this.controls.target);
      }
    }
    this.camera.updateMatrixWorld();
    if (this.mode === "system")
      this.callbacks.onBodies(
        frameSystem(this.orrery, this.camera, this.width, this.height),
        this.width,
        this.height,
      );
    if (this.system && this.mode === "orbit")
      this.system.project(
        this.camera,
        this.width,
        this.height,
        this.activeObject.id === "saturn" ? 2 : 2.45,
      );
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
        this.galaxy.updateWorldMatrix(false, false);
      }
      for (const item of this.route?.children ?? []) {
        const path = item.userData.path;
        if (path) path.getPoint((this.time * 0.34 + 0.45) % 1, item.position);
      }
      this.background.material.uniforms.uTime.value = this.time;
      this.updateStars();
      this.selectionRing.material.opacity = 0.55 + Math.sin(this.time * 1.8) * 0.12;
      if (
        moving ||
        !this.lastProjection?.equals(this.camera.matrixWorld) ||
        this.labelWidth !== this.width ||
        this.labelHeight !== this.height
      ) {
        this.callbacks.onLabels(this.projectLabels(), this.width, this.height);
        this.lastProjection ??= new THREE.Matrix4();
        this.lastProjection.copy(this.camera.matrixWorld);
        this.labelWidth = this.width;
        this.labelHeight = this.height;
      }
    }
    this.renderObject();
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.disposed = true;
    if (this.flight?.pair) this.scene.add(this.objectGroup);
    this.releasePassage(true);
    this.clearMoons();
    clearTimeout(this.warmTimer);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    document.removeEventListener("visibilitychange", this.visibilityHandler);
    this.motionQuery.removeEventListener("change", this.motionHandler);
    if (this.orrery) {
      disposeGroup(this.orrery.layer);
      disposeGroup(this.orrery.curtain);
    }
    this.sky.dispose();
    disposeGroup(this.scene);
    for (const entry of this.models.values())
      if (entry.model !== this.objectGroup) disposeGroup(entry.model);
    for (const texture of this.spare) texture.dispose();
    disposeGroup(this.standby);
    disposeGroup(this.transit);
    disposeGroup(this.blackHoleScene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
