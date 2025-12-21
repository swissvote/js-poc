import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import { FontLoader } from "three/addons/loaders/FontLoader.js";

// Scene setup
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x000000, 0.015);

const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.set(0, 20, 40);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setClearColor(0x000000, 1);
document.getElementById("canvas-container")!.appendChild(renderer.domElement);

// Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.maxDistance = 100;
controls.minDistance = 15;

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
scene.add(ambientLight);

const spotLight1 = new THREE.SpotLight(0xef4444, 3, 100, Math.PI / 6);
spotLight1.position.set(20, 30, 20);
scene.add(spotLight1);

const spotLight2 = new THREE.SpotLight(0x3b82f6, 3, 100, Math.PI / 6);
spotLight2.position.set(-20, 30, -20);
scene.add(spotLight2);

// Particle field
const particlesGeometry = new THREE.BufferGeometry();
const particlesCount = 2000;
const posArray = new Float32Array(particlesCount * 3);

for (let i = 0; i < particlesCount * 3; i++) {
  posArray[i] = (Math.random() - 0.5) * 150;
}

particlesGeometry.setAttribute(
  "position",
  new THREE.BufferAttribute(posArray, 3)
);

const particlesMaterial = new THREE.PointsMaterial({
  size: 0.15,
  color: 0xffffff,
  transparent: true,
  opacity: 0.6,
});

const particlesMesh = new THREE.Points(particlesGeometry, particlesMaterial);
scene.add(particlesMesh);

// Voter (person icon)
interface Voter {
  mesh: THREE.Group;
  position: THREE.Vector3;
  glow: THREE.Mesh;
}

function createVoter(x: number, y: number, z: number): Voter {
  const group = new THREE.Group();

  // Body
  const bodyGeom = new THREE.CylinderGeometry(0.5, 0.7, 2, 8);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x3b82f6,
    emissiveIntensity: 0.3,
  });
  const body = new THREE.Mesh(bodyGeom, bodyMat);
  body.position.y = 1;
  group.add(body);

  // Head
  const headGeom = new THREE.SphereGeometry(0.6, 16, 16);
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.2,
  });
  const head = new THREE.Mesh(headGeom, headMat);
  head.position.y = 3;
  group.add(head);

  group.position.set(x, y, z);

  // Glow
  const glowGeom = new THREE.SphereGeometry(2, 16, 16);
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x3b82f6,
    transparent: true,
    opacity: 0.2,
  });
  const glow = new THREE.Mesh(glowGeom, glowMat);
  glow.position.set(x, y + 1.5, z);

  scene.add(group);
  scene.add(glow);

  return { mesh: group, position: new THREE.Vector3(x, y, z), glow };
}

// Canton nodes
interface CantonNode {
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  glow: THREE.Mesh;
  label: string;
}

const cantonNodes: CantonNode[] = [];
const cantonCount = 7;
const radius = 18;

for (let i = 0; i < cantonCount; i++) {
  const angle = (i / cantonCount) * Math.PI * 2;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  const y = 0;

  const geometry = new THREE.OctahedronGeometry(1, 0);
  const material = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.6,
    metalness: 0.8,
    roughness: 0.2,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  scene.add(mesh);

  const glowGeometry = new THREE.SphereGeometry(1.5, 16, 16);
  const glowMaterial = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.3,
  });
  const glow = new THREE.Mesh(glowGeometry, glowMaterial);
  glow.position.copy(mesh.position);
  scene.add(glow);

  cantonNodes.push({
    mesh,
    position: new THREE.Vector3(x, y, z),
    label: `Canton ${i + 1}`,
    glow,
  });
}

// Bulletin Board (Merkle Tree)
const bulletinBoard: THREE.Mesh[] = [];
const maxBallots = 16;

for (let i = 0; i < maxBallots; i++) {
  const level = Math.floor(Math.log2(i + 1));
  const posInLevel = i - (Math.pow(2, level) - 1);
  const levelWidth = Math.pow(2, level);

  const x = (posInLevel - levelWidth / 2 + 0.5) * 3;
  const y = -level * 3;

  const geom = new THREE.BoxGeometry(0.8, 0.8, 0.8);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xa855f7,
    emissive: 0xa855f7,
    emissiveIntensity: 0.4,
    metalness: 0.7,
    roughness: 0.3,
    transparent: true,
    opacity: 0,
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.set(x, y, -25);
  scene.add(mesh);
  bulletinBoard.push(mesh);
}

// Encrypted ballot visualization
interface EncryptedBallot {
  mesh: THREE.Group;
  targetNode: CantonNode;
  progress: number;
  verified: boolean;
}

const encryptedBallots: EncryptedBallot[] = [];

function createEncryptedBallot(
  startPos: THREE.Vector3,
  targetNode: CantonNode
): EncryptedBallot {
  const group = new THREE.Group();

  // Lock symbol
  const lockBody = new THREE.BoxGeometry(0.8, 1, 0.4);
  const lockMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 0.8,
  });
  const lock = new THREE.Mesh(lockBody, lockMat);
  group.add(lock);

  // Shackle
  const shackleGeom = new THREE.TorusGeometry(0.4, 0.15, 8, 16, Math.PI);
  const shackle = new THREE.Mesh(shackleGeom, lockMat);
  shackle.position.y = 0.7;
  shackle.rotation.x = Math.PI;
  group.add(shackle);

  group.position.copy(startPos);
  scene.add(group);

  return {
    mesh: group,
    targetNode,
    progress: 0,
    verified: false,
  };
}

// Energy beams
interface EnergyBeam {
  start: THREE.Vector3;
  end: THREE.Vector3;
  line: THREE.Line;
  progress: number;
}

const energyBeams: EnergyBeam[] = [];

function createEnergyBeam(start: THREE.Vector3, end: THREE.Vector3, color: number): EnergyBeam {
  const points = [start.clone(), end.clone()];
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    linewidth: 3,
  });
  const line = new THREE.Line(geometry, material);
  scene.add(line);

  return { start, end, line, progress: 0 };
}

// Particle burst effect
interface ParticleBurst {
  particles: THREE.Points;
  velocity: THREE.Vector3[];
  life: number;
}

const particleBursts: ParticleBurst[] = [];

function createParticleBurst(position: THREE.Vector3, color: number, count: number = 30) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const velocity: THREE.Vector3[] = [];

  for (let i = 0; i < count; i++) {
    positions[i * 3] = position.x;
    positions[i * 3 + 1] = position.y;
    positions[i * 3 + 2] = position.z;

    const vel = new THREE.Vector3(
      (Math.random() - 0.5) * 2,
      (Math.random() - 0.5) * 2,
      (Math.random() - 0.5) * 2
    );
    velocity.push(vel);
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const material = new THREE.PointsMaterial({
    size: 0.3,
    color,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
  });

  const particles = new THREE.Points(geometry, material);
  scene.add(particles);

  particleBursts.push({ particles, velocity, life: 1 });
}

// Story sequence
let storyStep = 0;
let storyTime = 0;
let autoPlay = true;
let voter: Voter | null = null;
let ballotsAdded = 0;
let targetCameraPos = new THREE.Vector3(0, 20, 40);
let targetCameraLookAt = new THREE.Vector3(0, 0, 0);

const steps = [
  {
    title: "1. Voter Authentication",
    description: "Voter authenticates using Swiyu (Swiss e-ID) - identity verified, but vote remains private",
  },
  {
    title: "2. Vote Encryption",
    description: "Vote is encrypted using ElGamal encryption - ballot is now cryptographically sealed",
  },
  {
    title: "3. Network Distribution",
    description: "Encrypted ballot is distributed to multiple canton nodes for verification",
  },
  {
    title: "4. Zero-Knowledge Verification",
    description: "Each canton verifies the vote is valid without seeing the choice",
  },
  {
    title: "5. Merkle Tree Storage",
    description: "Verified ballot is added to the public bulletin board with cryptographic proof",
  },
  {
    title: "6. Receipt Generation",
    description: "Voter receives a receipt proving their vote was counted, without revealing their choice",
  },
];

function updateStoryUI() {
  const step = steps[storyStep % steps.length];
  const infoEl = document.getElementById("info")!;
  infoEl.innerHTML = `
    <h2 class="pulse">${step.title}</h2>
    <p>${step.description}</p>
    <div id="progress">
      <div id="progress-bar"></div>
    </div>
  `;
}

// Animation state
let time = 0;
let animationSpeed = 1.0;

// Help button handler
const helpBtn = document.getElementById("help-btn")!;
const helpPanel = document.getElementById("help-panel")!;
let helpVisible = false;

helpBtn.addEventListener("click", () => {
  helpVisible = !helpVisible;
  if (helpVisible) {
    helpPanel.classList.add("visible");
  } else {
    helpPanel.classList.remove("visible");
  }
});

// Speed control
const speedSlider = document.getElementById("speed-slider") as HTMLInputElement;
const speedValue = document.getElementById("speed-value")!;

speedSlider.addEventListener("input", () => {
  animationSpeed = parseFloat(speedSlider.value);
  speedValue.textContent = animationSpeed.toFixed(1) + "x";
});

// Keyboard shortcuts
const keyboardHints = document.getElementById("keyboard-hints")!;
let hintsTimeout: number;

function showKeyboardHints() {
  keyboardHints.classList.add("show");
  clearTimeout(hintsTimeout);
  hintsTimeout = setTimeout(() => {
    keyboardHints.classList.remove("show");
  }, 3000) as unknown as number;
}

// Show hints on load
setTimeout(() => showKeyboardHints(), 1000);

document.addEventListener("keydown", (e) => {
  switch (e.key) {
    case " ": // Space - Pause/Resume
      e.preventDefault();
      autoPlay = !autoPlay;
      showKeyboardHints();
      break;
    case "ArrowLeft": // Previous step
      e.preventDefault();
      storyStep = (storyStep - 1 + steps.length) % steps.length;
      storyTime = 0;
      resetScene();
      updateStoryUI();
      showKeyboardHints();
      break;
    case "ArrowRight": // Next step
      e.preventDefault();
      storyStep = (storyStep + 1) % steps.length;
      storyTime = 0;
      resetScene();
      updateStoryUI();
      showKeyboardHints();
      break;
    case "r":
    case "R": // Reset
      e.preventDefault();
      camera.position.set(0, 20, 40);
      controls.target.set(0, 0, 0);
      controls.update();
      autoPlay = true;
      storyStep = 0;
      storyTime = 0;
      resetScene();
      updateStoryUI();
      showKeyboardHints();
      break;
    case "1": // Network view
      e.preventDefault();
      document.getElementById("btn-network")!.click();
      showKeyboardHints();
      break;
    case "2": // Encryption view
      e.preventDefault();
      document.getElementById("btn-encryption")!.click();
      showKeyboardHints();
      break;
    case "3": // Merkle view
      e.preventDefault();
      document.getElementById("btn-merkle")!.click();
      showKeyboardHints();
      break;
    case "4": // Play story
      e.preventDefault();
      document.getElementById("btn-voting")!.click();
      showKeyboardHints();
      break;
    case "?": // Help
      e.preventDefault();
      helpVisible = !helpVisible;
      if (helpVisible) {
        helpPanel.classList.add("visible");
      } else {
        helpPanel.classList.remove("visible");
      }
      break;
  }
});

// Button handlers
document.getElementById("btn-network")!.addEventListener("click", () => {
  autoPlay = false;
  storyStep = 0;
  resetScene();
  cantonNodes.forEach((node) => {
    node.mesh.visible = true;
    node.glow.visible = true;
  });
  updateStoryUI();
});

document.getElementById("btn-voting")!.addEventListener("click", () => {
  autoPlay = true;
  storyStep = 0;
  storyTime = 0;
  resetScene();
  updateStoryUI();
});

document.getElementById("btn-encryption")!.addEventListener("click", () => {
  autoPlay = false;
  storyStep = 1;
  resetScene();
  if (!voter) {
    voter = createVoter(-30, 0, 0);
  }
  const ballot = createEncryptedBallot(
    voter.position.clone().add(new THREE.Vector3(0, 2, 0)),
    cantonNodes[0]
  );
  ballot.mesh.position.y = 5;
  ballot.mesh.rotation.y = time;
  encryptedBallots.push(ballot);
  updateStoryUI();
});

document.getElementById("btn-merkle")!.addEventListener("click", () => {
  autoPlay = false;
  storyStep = 4;
  resetScene();
  for (let i = 0; i < 8; i++) {
    const mat = bulletinBoard[i].material as THREE.MeshStandardMaterial;
    mat.opacity = 1;
  }
  updateStoryUI();
});

document.getElementById("btn-reset")!.addEventListener("click", () => {
  camera.position.set(0, 20, 40);
  controls.target.set(0, 0, 0);
  controls.update();
  autoPlay = true;
  storyStep = 0;
  storyTime = 0;
  resetScene();
  updateStoryUI();
});

function resetScene() {
  if (voter) {
    scene.remove(voter.mesh);
    scene.remove(voter.glow);
    voter = null;
  }
  encryptedBallots.forEach((b) => scene.remove(b.mesh));
  encryptedBallots.length = 0;
  energyBeams.forEach((b) => scene.remove(b.line));
  energyBeams.length = 0;
  particleBursts.forEach((b) => scene.remove(b.particles));
  particleBursts.length = 0;
  bulletinBoard.forEach((b) => {
    const mat = b.material as THREE.MeshStandardMaterial;
    mat.opacity = 0;
  });
  ballotsAdded = 0;
  cantonNodes.forEach((node) => {
    node.mesh.visible = false;
    node.glow.visible = false;
    const mat = node.mesh.material as THREE.MeshStandardMaterial;
    mat.emissiveIntensity = 0.6;
  });
}

// Animation loop
function animate() {
  requestAnimationFrame(animate);
  time += 0.01 * animationSpeed;
  storyTime += 0.016 * animationSpeed;

  // Rotate particle field
  particlesMesh.rotation.y = time * 0.03;

  // Update progress bar
  if (autoPlay) {
    const progressBar = document.getElementById("progress-bar");
    if (progressBar) {
      const progress = (storyTime / 5) * 100;
      progressBar.style.width = `${progress}%`;
    }
  }

  // Auto-play story mode
  if (autoPlay) {
    const stepDuration = 5; // seconds per step

    if (storyTime > stepDuration) {
      storyTime = 0;
      storyStep = (storyStep + 1) % steps.length;
      resetScene();
      updateStoryUI();
    }

    // Cinematic camera movements
    if (storyStep === 0) {
      targetCameraPos.set(-15, 15, 25);
      targetCameraLookAt.set(-30, 2, 10);
    } else if (storyStep === 1) {
      targetCameraPos.set(-10, 12, 20);
      targetCameraLookAt.set(-30, 3, 10);
    } else if (storyStep === 2) {
      targetCameraPos.set(0, 25, 35);
      targetCameraLookAt.set(0, 0, 0);
    } else if (storyStep === 3) {
      targetCameraPos.set(10, 20, 30);
      targetCameraLookAt.set(0, 0, 0);
    } else if (storyStep === 4) {
      targetCameraPos.set(0, 10, 15);
      targetCameraLookAt.set(0, -5, -25);
    } else if (storyStep === 5) {
      targetCameraPos.set(-20, 18, 28);
      targetCameraLookAt.set(-30, 2, 10);
    }

    // Smooth camera lerp
    camera.position.lerp(targetCameraPos, 0.02);
    const currentLookAt = new THREE.Vector3();
    controls.target.lerp(targetCameraLookAt, 0.02);

    // Step 0: Voter appears and authenticates
    if (storyStep === 0) {
      if (!voter) {
        voter = createVoter(-30, 0, 10);
        createParticleBurst(voter.position.clone().add(new THREE.Vector3(0, 2, 0)), 0x3b82f6);
      }
      // Animate voter
      voter.mesh.position.y = Math.sin(time * 2) * 0.3;
      voter.glow.scale.setScalar(1 + Math.sin(time * 3) * 0.3);
      voter.mesh.rotation.y = Math.sin(time * 0.5) * 0.2;

      // Authentication effect
      if (storyTime > 1.5 && storyTime < 4) {
        voter.glow.material.color.setHex(0x22c55e);
        if (storyTime > 2 && storyTime < 2.2) {
          createParticleBurst(voter.position.clone().add(new THREE.Vector3(0, 3, 0)), 0x22c55e, 20);
        }
      } else {
        voter.glow.material.color.setHex(0x3b82f6);
      }
    }

    // Step 1: Create encrypted ballot
    if (storyStep === 1) {
      if (!voter) {
        voter = createVoter(-30, 0, 10);
      }
      voter.mesh.position.y = Math.sin(time * 2) * 0.3;

      if (encryptedBallots.length === 0 && storyTime > 1) {
        const ballotPos = voter.position.clone().add(new THREE.Vector3(0, 5, 0));
        const ballot = createEncryptedBallot(ballotPos, cantonNodes[0]);
        encryptedBallots.push(ballot);
        createParticleBurst(ballotPos, 0x22c55e, 40);
      }

      // Animate encryption process
      if (encryptedBallots.length > 0 && storyTime < 4) {
        const ballot = encryptedBallots[0];
        ballot.mesh.position.y = 5 + Math.sin(time * 3) * 0.5;
        ballot.mesh.rotation.y = time * 2;
        ballot.mesh.rotation.x = time * 1.5;
        const scale = 1 + Math.sin(time * 4) * 0.2;
        ballot.mesh.scale.setScalar(scale);
      }
    }

    // Step 2: Distribute to cantons
    if (storyStep === 2) {
      cantonNodes.forEach((node) => {
        node.mesh.visible = true;
        node.glow.visible = true;
      });

      if (encryptedBallots.length === 0 && storyTime < 0.5) {
        const startPos = new THREE.Vector3(-30, 3, 10);
        cantonNodes.forEach((node, i) => {
          setTimeout(() => {
            if (storyStep === 2) {
              const ballot = createEncryptedBallot(startPos.clone(), node);
              encryptedBallots.push(ballot);
              const beam = createEnergyBeam(startPos, node.position, 0x22c55e);
              energyBeams.push(beam);
            }
          }, i * 300);
        });
      }
    }

    // Step 3: Verification
    if (storyStep === 3) {
      cantonNodes.forEach((node, i) => {
        node.mesh.visible = true;
        node.glow.visible = true;
        const mat = node.mesh.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = 0.6 + Math.sin(time * 5 + i) * 0.5;

        // Create verification bursts
        if (Math.random() > 0.97) {
          createParticleBurst(node.position.clone(), 0xef4444, 10);
        }
      });

      // Connect cantons during verification
      if (energyBeams.length === 0 && storyTime > 1) {
        for (let i = 0; i < cantonNodes.length; i++) {
          const next = (i + 1) % cantonNodes.length;
          const beam = createEnergyBeam(
            cantonNodes[i].position,
            cantonNodes[next].position,
            0x3b82f6
          );
          energyBeams.push(beam);
        }
      }
    }

    // Step 4: Add to Merkle tree
    if (storyStep === 4) {
      const targetBallots = Math.min(
        Math.floor(storyTime * 3) + 1,
        bulletinBoard.length
      );
      for (let i = ballotsAdded; i < targetBallots; i++) {
        const mat = bulletinBoard[i].material as THREE.MeshStandardMaterial;
        mat.opacity = 1;
        createParticleBurst(bulletinBoard[i].position, 0xa855f7, 15);
        ballotsAdded = targetBallots;
      }

      // Show tree connections
      if (energyBeams.length === 0 && bulletinBoard.length > 4) {
        for (let i = 1; i < Math.min(ballotsAdded, 8); i++) {
          const parent = Math.floor((i - 1) / 2);
          const beam = createEnergyBeam(
            bulletinBoard[i].position,
            bulletinBoard[parent].position,
            0xa855f7
          );
          energyBeams.push(beam);
        }
      }
    }

    // Step 5: Receipt
    if (storyStep === 5) {
      if (!voter) {
        voter = createVoter(-30, 0, 10);
      }
      voter.mesh.position.y = Math.sin(time * 2) * 0.3;
      voter.glow.material.color.setHex(0x22c55e);
      voter.glow.scale.setScalar(1.8 + Math.sin(time * 3) * 0.4);

      // Receipt sparkles
      if (Math.random() > 0.9) {
        createParticleBurst(
          voter.position.clone().add(new THREE.Vector3(
            (Math.random() - 0.5) * 4,
            Math.random() * 4,
            (Math.random() - 0.5) * 4
          )),
          0x22c55e,
          5
        );
      }
    }
  }

  // Animate canton nodes
  cantonNodes.forEach((node, i) => {
    if (node.mesh.visible) {
      const angle = (i / cantonNodes.length) * Math.PI * 2 + time * 0.15;
      const r = radius + Math.sin(time + i) * 1;
      node.mesh.position.x = Math.cos(angle) * r;
      node.mesh.position.z = Math.sin(angle) * r;
      node.mesh.position.y = Math.sin(time * 2 + i) * 0.5;
      node.mesh.rotation.y = time + i;
      node.glow.position.copy(node.mesh.position);
      node.glow.scale.setScalar(1 + Math.sin(time * 2 + i) * 0.2);
    }
  });

  // Animate encrypted ballots
  for (let i = encryptedBallots.length - 1; i >= 0; i--) {
    const ballot = encryptedBallots[i];
    ballot.progress += 0.01;

    if (ballot.progress < 1) {
      // Move towards target
      const start = new THREE.Vector3(-30, 3, 10);
      const target = ballot.targetNode.position.clone();
      target.y = 2;
      ballot.mesh.position.lerpVectors(start, target, ballot.progress);
      ballot.mesh.rotation.y += 0.1;
      ballot.mesh.rotation.x += 0.05;
    } else if (!ballot.verified) {
      // Verification flash
      ballot.verified = true;
      const mat = ballot.targetNode.mesh.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 1.5;
      setTimeout(() => {
        mat.emissiveIntensity = 0.6;
      }, 200);
    } else if (ballot.progress > 2) {
      // Remove after verification
      scene.remove(ballot.mesh);
      encryptedBallots.splice(i, 1);
    }
  }

  // Animate bulletin board
  bulletinBoard.forEach((box, i) => {
    const mat = box.material as THREE.MeshStandardMaterial;
    if (mat.opacity > 0) {
      box.rotation.y = time + i * 0.1;
      box.rotation.x = Math.sin(time + i * 0.2) * 0.2;
      const scale = 1 + Math.sin(time * 3 + i) * 0.1;
      box.scale.setScalar(scale);
      mat.emissiveIntensity = 0.4 + Math.sin(time * 2 + i) * 0.2;
    }
  });

  // Animate energy beams
  for (let i = energyBeams.length - 1; i >= 0; i--) {
    const beam = energyBeams[i];
    beam.progress += 0.05;

    const mat = beam.line.material as THREE.LineBasicMaterial;
    mat.opacity = Math.sin(beam.progress * Math.PI) * 0.8;

    if (beam.progress > 1) {
      scene.remove(beam.line);
      energyBeams.splice(i, 1);
    }
  }

  // Animate particle bursts
  for (let i = particleBursts.length - 1; i >= 0; i--) {
    const burst = particleBursts[i];
    burst.life -= 0.02;

    const positions = burst.particles.geometry.attributes.position.array as Float32Array;
    for (let j = 0; j < burst.velocity.length; j++) {
      positions[j * 3] += burst.velocity[j].x * 0.2;
      positions[j * 3 + 1] += burst.velocity[j].y * 0.2;
      positions[j * 3 + 2] += burst.velocity[j].z * 0.2;
      burst.velocity[j].y -= 0.02; // Gravity
    }
    burst.particles.geometry.attributes.position.needsUpdate = true;

    const mat = burst.particles.material as THREE.PointsMaterial;
    mat.opacity = burst.life;

    if (burst.life <= 0) {
      scene.remove(burst.particles);
      particleBursts.splice(i, 1);
    }
  }

  // Dynamic lighting
  spotLight1.position.x = Math.sin(time * 0.5) * 30;
  spotLight1.position.z = Math.cos(time * 0.5) * 30;
  spotLight1.intensity = 3 + Math.sin(time * 2) * 1;

  spotLight2.position.x = Math.sin(time * 0.5 + Math.PI) * 30;
  spotLight2.position.z = Math.cos(time * 0.5 + Math.PI) * 30;
  spotLight2.intensity = 3 + Math.cos(time * 2) * 1;

  controls.update();
  renderer.render(scene, camera);
}

// Handle resize
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Start
updateStoryUI();
animate();
