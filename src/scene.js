import { approach, flyTo, clearOrbit } from "./approach.js";
import { MoonSystem } from "./moons.js";
import { moonsOf } from "./satellites.js";
import { animateModel } from "./motion.js";
import * as THREE from "three";
import { transitLayer, journey, advanceFlight, passage } from "./transit.js";
import { OrbitControls } from "../vendor/OrbitControls.js";
import {
  makeGalaxy,
  makeBackground,
  makeObject,
  disposeGroup,
  glow,
  blackHoleFragment,
} from "./models.js";
import { getObject, objects, solarRoute } from "./catalog.js";

const passageSeconds = 5.8;

export class SpaceScene {
  static async create(container, callbacks) {
    const [galaxy, sky] = await Promise.all([
      makeGalaxy(),
      new THREE.TextureLoader().loadAsync(new URL("../assets/deep.webp", import.meta.url).href),
    ]);
    const scene = new SpaceScene(container, callbacks, galaxy, sky);
    await Promise.all([
      scene.renderer.compileAsync(scene.transit, scene.blackHoleCamera),
      scene.renderer.compileAsync(scene.scene, scene.camera),
    ]);

    return scene;
  }

  constructor(container, callbacks, galaxy, sky) {
    this.container = container;
    this.callbacks = callbacks;
    this.reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.mode = "map";
    this.time = 0;
    this.quality = "auto";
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
    if (this.renderer.getPixelRatio() !== dpr) this.renderer.setPixelRatio(dpr);
    const canvas = this.renderer.domElement;
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr))
      this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.fov = this.activeObject ? 44 : 30;
    if (
      this.activeObject &&
      solarRoute.includes(this.activeObject.id) &&
      width >= 1000 &&
      window.innerHeight > 540 &&
      !document.body.classList.contains("cinematic")
    )
      this.camera.setViewOffset(width, height, -width * 0.105, 0, width, height);
    else this.camera.clearViewOffset();
    this.renderer.getDrawingBufferSize(this.blackHoleMaterial.uniforms.uResolution.value);
    this.scene.traverse((child) => {
      if (child.material?.uniforms?.uHeight) child.material.uniforms.uHeight.value = height * dpr;
      if (child.material?.uniforms?.uSteps)
        child.material.uniforms.uSteps.value =
          this.quality === "high" ? 128 : this.quality === "low" ? 56 : 96;
    });
    this.controls.maxDistance =
      this.mode === "map" ? Math.max(160, this.mapDistance() * 1.8) : this.system ? 120 : 65;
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
    disposeGroup(this.system.group);
    this.system = null;
    this.camera.near = 0.1;
    this.camera.updateProjectionMatrix();
  }

  inspectMoon(id, mode = "full") {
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
    if (this.reducedMotion || this.paused) this.advance();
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
    this.view = "full";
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
    clearTimeout(this.warmTimer);
    if (!this.models.has(id)) this.warmTimer = setTimeout(() => this.warm(getObject(id)), 140);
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

  warm(object) {
    let entry = this.models.get(object.id);
    if (entry) return entry;
    // в памяти остаются две последние планеты с крупными текстурами
    if (object.category === "planet" || object.category === "moon") {
      const maps = [...this.models].filter(([, item]) => item.model.userData.ready);
      for (const [id, item] of maps) {
        if (maps.length < 2) break;
        if (item.model === this.objectGroup || !item.ready) continue;
        this.models.delete(id);
        disposeGroup(item.model);
        break;
      }
    }
    const model = makeObject(object);
    const blackHole = object.model === "blackhole";
    entry = { model, ready: false };
    this.models.set(object.id, entry);
    const task = blackHole
      ? this.renderer.compileAsync(this.blackHoleScene, this.blackHoleCamera)
      : this.renderer.compileAsync(model, this.camera, this.scene);
    entry.done = Promise.all([task, model.userData.ready])
      .then(() => {
        if (this.disposed) return;
        const textures = new Set();
        model.traverse((child) => {
          const material = child.material;
          if (material?.map) textures.add(material.map);
          for (const uniform of Object.values(material?.uniforms || {})) {
            if (uniform.value?.isTexture) textures.add(uniform.value);
          }
        });
        for (const texture of textures) this.renderer.initTexture(texture);
        entry.ready = true;
      })
      .catch((error) => {
        console.error(error);
        entry.ready = true;
        this.callbacks.onError("Не удалось загрузить модель. Проверьте соединение.");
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
    );
    system.show = true;
    return system;
  }

  startPassage(flight) {
    const model = flight.entry.model;
    const stage = new THREE.Scene();
    stage.add(model);
    const system = this.makeSystem(flight.object, model);
    if (system) stage.add(system.group);
    animateModel(model, this.bodyTime, 0, "full", true);
    const direction = Math.sign(
      solarRoute.indexOf(flight.object.id) - solarRoute.indexOf(this.activeObject.id),
    );
    flight.pair = {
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
      this.callbacks.onTransit?.((exit.t * pair.lead) / (pair.lead + passageSeconds));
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
    const progress = Math.min(f.entry.ready ? 1 : 0.095, f.progress + dt / passageSeconds);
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
    );

    const k = THREE.MathUtils.smoothstep(progress, 0, 1);
    this.background.rotation.y = pair.yaw - pair.direction * 0.48 * k;
    this.background.material.uniforms.uTime.value = this.time;
    this.callbacks.onTransit?.(
      (pair.lead + progress * passageSeconds) / (pair.lead + passageSeconds),
    );
    // при переходе к полной модели Луны убираем её орбитальную копию
    if (this.activeObject.id === "earth" && f.object.id === "moon")
      this.system.setLunarScale(1 - THREE.MathUtils.smoothstep(progress, 0, 0.22));
    if (this.activeObject.id === "moon" && f.object.id === "earth")
      pair.system.setLunarScale(THREE.MathUtils.smoothstep(progress, 0.78, 1));
    this.renderObject();
    this.renderer.autoClear = false;
    this.renderer.render(pair.departure, pair.outgoing);
    if (f.entry.ready) this.renderer.render(pair.stage, pair.incoming);
    this.renderer.autoClear = true;
  }

  releasePassage(cancelled) {
    const pair = this.flight?.pair;
    if (!pair) return;
    if (!cancelled && this.activeObject.id === "moon" && this.flight.object.id === "earth")
      pair.system.setLunarScale(1);
    pair.departure.clear();
    if (cancelled && pair.system) {
      pair.system.dispose();
      disposeGroup(pair.system.group);
    }
    pair.stage.clear();
  }

  travel(elapsed) {
    const flight = this.flight;
    if (this.reducedMotion) {
      this.finishFlight();
      this.renderObject();
      return;
    }
    if (flight.pair) return this.flyBetween(elapsed);
    const p = advanceFlight(flight.progress, elapsed, flight.entry.ready);
    flight.progress = p;
    if (p >= 1) {
      this.finishFlight();
      this.renderObject();
      return;
    }
    const { aim, dive, cover, speed, remaining } = journey(p);
    flight.distance += elapsed * speed * 2.6;
    if (p < 0.46) {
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
    this.callbacks.onApproach?.(false);
    this.lastFrame = performance.now();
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
    if (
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
    this.system = this.flight?.pair?.system || this.makeSystem(object, this.objectGroup);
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
    if (!this.flight) return;
    const flight = this.flight;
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
    this.fpsStart = performance.now();
    this.frames = 0;
    this.controls.enabled = true;
    this.controls.autoRotate = this.autoRotate;
    this.resetView();
    this.callbacks.onArrive(object, preview);
  }

  showMap() {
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
    if (this.quality === "auto" && this.renderer.getPixelRatio() < 0.9) this.resize();
    this.camera.fov = 30;
    this.camera.clearViewOffset();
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
      this.blackHoleMaterial.uniforms.uTime.value = this.bodyTime;
      this.renderer.render(this.blackHoleScene, this.blackHoleCamera);
    } else this.renderer.render(this.scene, this.camera);
  }

  frame(now) {
    const idle = !this.motion && !this.dragging && now > this.holdUntil;
    if ((idle || this.flight) && this.quality !== "high") {
      if (now + 0.6 < this.nextIdleFrame) return;
      const budget = 1000 / (this.quality === "low" && !this.flight ? 30 : 60);
      this.nextIdleFrame = (now - this.nextIdleFrame >= budget ? now : this.nextIdleFrame) + budget;
    } else this.nextIdleFrame = now;
    const frameSeconds = Math.max(0, (now - this.lastFrame) / 1000);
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
      if (
        this.mode === "orbit" &&
        this.quality === "auto" &&
        fps < 27 &&
        this.renderer.getPixelRatio() > 0.9
      ) {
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
    if (this.mode === "orbit") this.background.material.uniforms.uTime.value = this.time;
    if (this.objectGroup) {
      const step = this.still ? 0 : elapsed;
      this.bodyTime += step;
      if (this.system) this.followMoon(step, elapsed);
      animateModel(this.objectGroup, this.bodyTime, step, this.view, this.still || this.paused);
    }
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
        this.galaxy.updateMatrixWorld();
      }
      for (const item of this.route?.children ?? []) {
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
    this.disposed = true;
    if (this.flight?.pair) this.scene.add(this.objectGroup);
    this.releasePassage(true);
    this.clearMoons();
    clearTimeout(this.warmTimer);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    document.removeEventListener("visibilitychange", this.visibilityHandler);
    this.motionQuery.removeEventListener("change", this.motionHandler);
    this.sky.dispose();
    disposeGroup(this.scene);
    for (const entry of this.models.values())
      if (entry.model !== this.objectGroup) disposeGroup(entry.model);
    disposeGroup(this.transit);
    disposeGroup(this.blackHoleScene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
