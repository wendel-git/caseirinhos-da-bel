// Bolo 3D da Caseirinhos da Bel (Three.js): gira sozinho, segue o mouse e dá para girar arrastando.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const CORES_GRANULADO = [0xffffff, 0xf7e197, 0xda6387, 0x8fd3c7, 0xffb3c8];
const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;

function material(cor, extra = {}) {
  return new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.55, ...extra });
}

function andar(grupo, { raio, altura, base, massa, cobertura, brilho, pingos }) {
  const sombra = m => { m.castShadow = true; m.receiveShadow = true; return m; };
  const meio = base + altura / 2, topo = base + altura;
  const corpo = sombra(new THREE.Mesh(new THREE.CylinderGeometry(raio, raio, altura, 72), material(massa, { roughness: 0.85 })));
  corpo.position.y = meio; grupo.add(corpo);

  const matCob = material(cobertura, { roughness: 0.28, clearcoat: brilho, clearcoatRoughness: 0.2 });
  const tampa = sombra(new THREE.Mesh(new THREE.CylinderGeometry(raio + 0.03, raio + 0.03, 0.12, 72), matCob));
  tampa.position.y = topo; grupo.add(tampa);
  const borda = sombra(new THREE.Mesh(new THREE.TorusGeometry(raio + 0.02, 0.06, 12, 96), matCob));
  borda.rotation.x = Math.PI / 2; borda.position.y = topo + 0.02; grupo.add(borda);

  for (let k = 0; k < pingos; k++) {
    const a = (k / pingos) * Math.PI * 2 + Math.random() * 0.15;
    const L = 0.12 + Math.random() * (altura * 0.55);
    const p = sombra(new THREE.Mesh(new THREE.CapsuleGeometry(0.07, L, 6, 12), matCob));
    p.position.set(Math.cos(a) * (raio + 0.02), topo - L / 2, Math.sin(a) * (raio + 0.02));
    grupo.add(p);
  }
  return topo + 0.06;
}

function granulado(grupo, qtd, rMin, rMax, y) {
  const geo = new THREE.CapsuleGeometry(0.022, 0.085, 4, 8);
  const malha = new THREE.InstancedMesh(geo, material(0xffffff, { roughness: 0.4 }), qtd);
  const m = new THREE.Object3D(), cor = new THREE.Color();
  for (let i = 0; i < qtd; i++) {
    const a = Math.random() * Math.PI * 2, r = rMin + Math.sqrt(Math.random()) * (rMax - rMin);
    m.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    m.rotation.set(Math.PI / 2, 0, Math.random() * Math.PI);
    m.updateMatrix(); malha.setMatrixAt(i, m.matrix);
    malha.setColorAt(i, cor.setHex(CORES_GRANULADO[i % CORES_GRANULADO.length]));
  }
  malha.castShadow = true; grupo.add(malha);
}

function vela(grupo, x, y, z) {
  const tela = document.createElement("canvas"); tela.width = 16; tela.height = 64;
  const c = tela.getContext("2d");
  for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? "#ffffff" : "#da6387"; c.fillRect(0, i * 8, 16, 8); }
  const tex = new THREE.CanvasTexture(tela); tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 1); tex.rotation = 0.5;
  const corpo = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.55, 24), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }));
  corpo.position.set(x, y + 0.275, z); corpo.castShadow = true; grupo.add(corpo);
  const chama = new THREE.Group(); chama.position.set(x, y + 0.66, z);
  const fora = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffb340 }));
  fora.scale.set(1, 1.9, 1);
  const dentro = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 12), new THREE.MeshBasicMaterial({ color: 0xfff6d8 }));
  dentro.scale.set(1, 1.7, 1); dentro.position.y = -0.03;
  chama.add(fora, dentro); grupo.add(chama);
  const luz = new THREE.PointLight(0xffa040, 1.4, 3, 1.6); luz.position.set(x, y + 0.75, z); grupo.add(luz);
  return { chama, luz };
}

export function montarBolo(el, { particulas = true } = {}) {
  const cena = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  cam.position.set(0, 3.4, 7.6); cam.lookAt(0, 1.05, 0);

  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.domElement.setAttribute("aria-hidden", "true");
  el.appendChild(r.domElement);

  cena.add(new THREE.HemisphereLight(0xfff1f4, 0x7a4a3a, 1.2));
  const sol = new THREE.DirectionalLight(0xffffff, 2.3); sol.position.set(4, 7, 4); sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024); Object.assign(sol.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 });
  sol.shadow.radius = 6; cena.add(sol);
  const contra = new THREE.DirectionalLight(0xffb3c8, 1.1); contra.position.set(-5, 3, -3); cena.add(contra);

  const chao = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.14 }));
  chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; cena.add(chao);

  const bolo = new THREE.Group(); cena.add(bolo);
  const prato = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 1.8, 0.12, 72), material(0xfffaf5, { roughness: 0.25, clearcoat: 0.8 }));
  prato.position.y = 0.06; prato.receiveShadow = true; prato.castShadow = true; bolo.add(prato);

  const topo1 = andar(bolo, { raio: 1.35, altura: 0.9, base: 0.12, massa: 0x6b2d1c, cobertura: 0xf3a6bd, brilho: 0.5, pingos: 24 });
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    const bola = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 16), material(0xfff4e6, { roughness: 0.45 }));
    bola.scale.y = 0.8; bola.position.set(Math.cos(a) * 1.18, topo1 + 0.04, Math.sin(a) * 1.18); bola.castShadow = true; bolo.add(bola);
  }
  granulado(bolo, 70, 0.95, 1.05, topo1 + 0.01);
  const topo2 = andar(bolo, { raio: 0.9, altura: 0.7, base: topo1 - 0.06, massa: 0xfbe2b8, cobertura: 0x4a1d12, brilho: 1, pingos: 18 });
  granulado(bolo, 90, 0.05, 0.82, topo2 + 0.01);

  const cereja = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 24), material(0xd21f3c, { roughness: 0.15, clearcoat: 1 }));
  cereja.position.set(0.28, topo2 + 0.16, 0.12); cereja.castShadow = true; bolo.add(cereja);
  const cabo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.28, topo2 + 0.3, 0.12), new THREE.Vector3(0.33, topo2 + 0.45, 0.1), new THREE.Vector3(0.45, topo2 + 0.55, 0.05)]), 12, 0.014, 6),
    material(0x5b7a2e));
  bolo.add(cabo);
  const fogo = vela(bolo, -0.25, topo2, -0.15);

  let caindo = null;
  const dados = [];
  if (particulas && !calmo) {
    const qtd = 70;
    caindo = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.03, 0.11, 4, 8), material(0xffffff, { roughness: 0.4 }), qtd);
    const cor = new THREE.Color();
    for (let i = 0; i < qtd; i++) {
      dados.push({ x: (Math.random() - 0.5) * 9, y: Math.random() * 6, z: -2 - Math.random() * 3, v: 0.25 + Math.random() * 0.4,
                   rx: Math.random() * 6, ry: Math.random() * 6, g: (Math.random() - 0.5) * 3 });
      caindo.setColorAt(i, cor.setHex(CORES_GRANULADO[i % CORES_GRANULADO.length]));
    }
    cena.add(caindo);
  }

  // interação: segue o ponteiro e gira arrastando
  let alvoX = 0, alvoY = 0, giro = 0, vel = calmo ? 0 : 0.35, arrastando = false, ultX = 0;
  const mover = e => {
    const b = el.getBoundingClientRect();
    alvoX = ((e.clientY - b.top) / b.height - 0.5) * 0.25;
    alvoY = ((e.clientX - b.left) / b.width - 0.5) * 0.5;
    if (arrastando) { giro += (e.clientX - ultX) * 0.012; ultX = e.clientX; }
  };
  el.addEventListener("pointermove", mover);
  el.addEventListener("pointerdown", e => { arrastando = true; ultX = e.clientX; el.setPointerCapture(e.pointerId); });
  el.addEventListener("pointerup", () => arrastando = false);
  el.addEventListener("pointerleave", () => { alvoX = alvoY = 0; });

  const ajustar = () => {
    const w = el.clientWidth || 300, h = el.clientHeight || 300;
    r.setSize(w, h, false); cam.aspect = w / h;
    cam.position.z = w / h < 0.9 ? 9.2 : 7.6; cam.updateProjectionMatrix();
  };
  new ResizeObserver(ajustar).observe(el); ajustar();

  let visivel = true;
  new IntersectionObserver(([e]) => visivel = e.isIntersecting).observe(el);

  const relogio = new THREE.Clock(), m = new THREE.Object3D();
  function quadro() {
    if (!el.isConnected) { r.dispose(); return; }
    requestAnimationFrame(quadro);
    const dt = Math.min(relogio.getDelta(), 0.05), t = relogio.elapsedTime;
    if (!visivel || document.hidden) return;
    giro += dt * vel;
    bolo.rotation.y += (giro + alvoY - bolo.rotation.y) * 0.08;
    bolo.rotation.x += (alvoX - bolo.rotation.x) * 0.06;
    if (!calmo) bolo.position.y = Math.sin(t * 1.3) * 0.05;
    const f = 1 + Math.sin(t * 18) * 0.06 + Math.sin(t * 7.3) * 0.05;
    fogo.chama.scale.set(1, f, 1); fogo.luz.intensity = 1.2 * f;
    if (caindo) {
      dados.forEach((d, i) => {
        d.y -= d.v * dt; d.rx += dt * 1.2; d.ry += dt * 0.8;
        if (d.y < -0.5) d.y = 6;
        m.position.set(d.x + Math.sin(t * 0.6 + d.g) * 0.2, d.y, d.z);
        m.rotation.set(d.rx, d.ry, 0); m.updateMatrix(); caindo.setMatrixAt(i, m.matrix);
      });
      caindo.instanceMatrix.needsUpdate = true;
    }
    r.render(cena, cam);
  }
  quadro();
}

window.montarBolo = montarBolo;
window.dispatchEvent(new Event("bolo3d-pronto"));
