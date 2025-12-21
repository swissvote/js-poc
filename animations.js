// Advanced Canvas Animations for SwissVote

// Utility functions
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
const dist = (x1, y1, x2, y2) => Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);

// Global animation state
let globalTime = 0;
let globalMouse = { x: 200, y: 200 };

// Setup intersection observer
const setupCanvasObserver = () => {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      entry.target.dataset.visible = entry.isIntersecting ? 'true' : 'false';
    });
  }, { threshold: 0.2 });
  return observer;
};

const canvasObserver = setupCanvasObserver();

// ============================================================================
// STEP 1: BIOMETRIC AUTHENTICATION
// ============================================================================
export function initStep1Animation() {
  const canvas = document.getElementById('step1-canvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  let time = 0;
  let mouseX = 200, mouseY = 200;

  canvasObserver.observe(canvas);

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = (e.clientX - rect.left) * (400 / rect.width);
    mouseY = (e.clientY - rect.top) * (400 / rect.height);
  });

  // Biometric scan particles
  const scanParticles = [];
  for (let i = 0; i < 100; i++) {
    scanParticles.push({
      angle: Math.random() * Math.PI * 2,
      radius: Math.random() * 80 + 20,
      speed: Math.random() * 0.02 + 0.01,
      size: Math.random() * 2 + 1,
      opacity: Math.random()
    });
  }

  // DNA helix data streams
  const helixStreams = [];
  for (let i = 0; i < 30; i++) {
    helixStreams.push({
      offset: i * 0.5,
      amplitude: 20,
      frequency: 0.1,
      speed: 2
    });
  }

  // Holographic layers
  const holoLayers = [
    { radius: 50, speed: 0.03, opacity: 0.2 },
    { radius: 70, speed: -0.02, opacity: 0.15 },
    { radius: 90, speed: 0.04, opacity: 0.1 }
  ];

  function drawPerson3D(x, y, rotation) {
    ctx.save();
    ctx.translate(x, y);

    // 3D rotation effect
    const scale = Math.cos(rotation) * 0.3 + 0.7;
    ctx.scale(scale, 1);

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.beginPath();
    ctx.ellipse(0, 60, 30, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body with gradient
    const bodyGradient = ctx.createLinearGradient(-20, -10, 20, 60);
    bodyGradient.addColorStop(0, '#60A5FA');
    bodyGradient.addColorStop(1, '#3B82F6');
    ctx.fillStyle = bodyGradient;
    ctx.beginPath();
    ctx.roundRect(-20, -10, 40, 60, 10);
    ctx.fill();

    // Head with glow
    ctx.shadowBlur = 25;
    ctx.shadowColor = '#3B82F6';
    ctx.beginPath();
    ctx.arc(0, -35, 22, 0, Math.PI * 2);
    const headGradient = ctx.createRadialGradient(0, -35, 0, 0, -35, 22);
    headGradient.addColorStop(0, '#60A5FA');
    headGradient.addColorStop(1, '#3B82F6');
    ctx.fillStyle = headGradient;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  function drawSwissShield(x, y, scale, pulse) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Shield glow layers
    for (let i = 3; i > 0; i--) {
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.lineTo(35, -30);
      ctx.lineTo(35, 15);
      ctx.quadraticCurveTo(35, 40, 0, 55);
      ctx.quadraticCurveTo(-35, 40, -35, 15);
      ctx.lineTo(-35, -30);
      ctx.closePath();

      const glowAlpha = (i / 3) * 0.3 * pulse;
      ctx.strokeStyle = `rgba(34, 197, 94, ${glowAlpha})`;
      ctx.lineWidth = i * 8;
      ctx.stroke();
    }

    // Main shield
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.lineTo(35, -30);
    ctx.lineTo(35, 15);
    ctx.quadraticCurveTo(35, 40, 0, 55);
    ctx.quadraticCurveTo(-35, 40, -35, 15);
    ctx.lineTo(-35, -30);
    ctx.closePath();

    const shieldGradient = ctx.createLinearGradient(0, -40, 0, 55);
    shieldGradient.addColorStop(0, `rgba(34, 197, 94, ${0.8 + pulse * 0.2})`);
    shieldGradient.addColorStop(0.5, `rgba(22, 197, 94, ${0.9 + pulse * 0.1})`);
    shieldGradient.addColorStop(1, `rgba(22, 163, 74, ${0.8 + pulse * 0.2})`);
    ctx.fillStyle = shieldGradient;
    ctx.shadowBlur = 40;
    ctx.shadowColor = '#22C55E';
    ctx.fill();
    ctx.shadowBlur = 0;

    // Swiss flag
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(-18, -18, 36, 36);
    ctx.fillStyle = 'white';
    ctx.fillRect(-4, -15, 8, 30);
    ctx.fillRect(-15, -4, 30, 8);

    // Holographic scan lines
    for (let i = 0; i < 10; i++) {
      const y = -35 + i * 9 + (time * 20) % 90;
      ctx.strokeStyle = `rgba(34, 197, 94, ${0.3 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-30, y);
      ctx.lineTo(30, y);
      ctx.stroke();
    }

    ctx.restore();
  }

  function animate() {
    if (canvas.dataset.visible !== 'true') {
      requestAnimationFrame(animate);
      return;
    }

    ctx.clearRect(0, 0, 400, 400);
    time += 0.02;
    globalTime = time;

    // Holographic background grid
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.03)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 400; i += 15) {
      const offset = (time * 5) % 15;
      ctx.beginPath();
      ctx.moveTo(i - offset, 0);
      ctx.lineTo(i - offset, 400);
      ctx.stroke();
    }

    const personX = 100;
    const personY = 220;
    const shieldX = 300;
    const shieldY = 200;

    // DNA helix data stream
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.2)';
    ctx.lineWidth = 2;
    helixStreams.forEach((stream, i) => {
      const progress = (time * stream.speed + stream.offset) % 400;
      const x = personX + 30 + progress * 0.4;
      const y = personY - 30 + Math.sin(progress * stream.frequency) * stream.amplitude;

      if (i > 0) {
        const prevStream = helixStreams[i - 1];
        const prevProgress = (time * prevStream.speed + prevStream.offset) % 400;
        const prevX = personX + 30 + prevProgress * 0.4;
        const prevY = personY - 30 + Math.sin(prevProgress * prevStream.frequency) * prevStream.amplitude;

        ctx.beginPath();
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(x, y);
        ctx.stroke();
      }

      // Data particles
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(34, 197, 94, ${0.5 + Math.sin(time * 3 + i) * 0.3})`;
      ctx.shadowBlur = 8;
      ctx.shadowColor = '#22C55E';
      ctx.fill();
      ctx.shadowBlur = 0;
    });

    // Draw person with 3D rotation
    const rotationAngle = Math.sin(time * 0.8) * 0.3;
    drawPerson3D(personX, personY, rotationAngle);

    // Biometric scan effect
    const scanAngle = time * 1.5;
    const scanRadius = 70 + Math.sin(time * 2) * 10;

    // Rotating scan particles
    scanParticles.forEach(p => {
      p.angle += p.speed;
      const x = personX + Math.cos(p.angle + scanAngle) * p.radius;
      const y = personY - 20 + Math.sin(p.angle + scanAngle) * p.radius;

      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, Math.PI * 2);
      const distFromScanLine = Math.abs(p.angle % (Math.PI * 2) - scanAngle % (Math.PI * 2));
      const scanIntensity = Math.max(0, 1 - distFromScanLine / (Math.PI / 4));
      ctx.fillStyle = `rgba(59, 130, 246, ${p.opacity * scanIntensity * 0.8})`;
      ctx.shadowBlur = 10 * scanIntensity;
      ctx.shadowColor = '#3B82F6';
      ctx.fill();
      ctx.shadowBlur = 0;
    });

    // Scan beam
    ctx.save();
    ctx.translate(personX, personY - 20);
    ctx.rotate(scanAngle);
    const beamGradient = ctx.createLinearGradient(0, 0, scanRadius, 0);
    beamGradient.addColorStop(0, 'rgba(59, 130, 246, 0.5)');
    beamGradient.addColorStop(0.5, 'rgba(59, 130, 246, 0.2)');
    beamGradient.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = beamGradient;
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(scanRadius, -1);
    ctx.lineTo(scanRadius, 1);
    ctx.lineTo(0, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Authentication progress
    const authProgress = (Math.sin(time * 1.2) + 1) / 2;

    // Holographic layers around person
    holoLayers.forEach(layer => {
      const layerAngle = time * layer.speed;
      ctx.save();
      ctx.translate(personX, personY - 20);
      ctx.rotate(layerAngle);
      ctx.strokeStyle = `rgba(59, 130, 246, ${layer.opacity * authProgress})`;
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.ellipse(0, 0, layer.radius, layer.radius * 0.6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    });

    // Swiss shield with pulse
    const shieldScale = 1 + authProgress * 0.15;
    const shieldPulse = authProgress;
    drawSwissShield(shieldX, shieldY, shieldScale, shieldPulse);

    // Quantum data transfer
    const quantumParticles = 8;
    for (let i = 0; i < quantumParticles; i++) {
      const progress = (time * 0.6 + i / quantumParticles) % 1;
      const qx = personX + 30 + (shieldX - personX - 60) * progress;
      const qy = personY - 20 + Math.sin(progress * Math.PI * 2) * 40 * Math.sin(time + i);

      // Particle trail
      for (let j = 0; j < 5; j++) {
        const trailProgress = Math.max(0, progress - j * 0.05);
        const tx = personX + 30 + (shieldX - personX - 60) * trailProgress;
        const ty = personY - 20 + Math.sin(trailProgress * Math.PI * 2) * 40 * Math.sin(time + i);
        ctx.beginPath();
        ctx.arc(tx, ty, 3 - j * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(34, 197, 94, ${(1 - j / 5) * Math.sin(progress * Math.PI) * 0.6})`;
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#22C55E';
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Main particle
      ctx.beginPath();
      ctx.arc(qx, qy, 4, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(34, 197, 94, ${Math.sin(progress * Math.PI) * 0.9})`;
      ctx.shadowBlur = 20;
      ctx.shadowColor = '#22C55E';
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Verification checkmark with animation
    if (authProgress > 0.8) {
      const checkScale = Math.min(1, (authProgress - 0.8) * 5);
      ctx.save();
      ctx.translate(shieldX, shieldY);
      ctx.scale(checkScale, checkScale);
      ctx.beginPath();
      ctx.moveTo(-12, 8);
      ctx.lineTo(-5, 18);
      ctx.lineTo(15, -12);
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowBlur = 15;
      ctx.shadowColor = 'white';
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.restore();

      // Success burst
      if (authProgress > 0.85) {
        for (let i = 0; i < 8; i++) {
          const burstAngle = (i / 8) * Math.PI * 2 + time * 2;
          const burstRadius = ((authProgress - 0.85) / 0.15) * 60;
          const bx = shieldX + Math.cos(burstAngle) * burstRadius;
          const by = shieldY + Math.sin(burstAngle) * burstRadius;
          ctx.beginPath();
          ctx.arc(bx, by, 3, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(34, 197, 94, ${1 - burstRadius / 60})`;
          ctx.shadowBlur = 15;
          ctx.shadowColor = '#22C55E';
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }
    }

    // Status text
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = authProgress > 0.5 ? '#22C55E' : '#3B82F6';
    ctx.textAlign = 'center';
    ctx.shadowBlur = 5;
    ctx.shadowColor = authProgress > 0.5 ? '#22C55E' : '#3B82F6';
    ctx.fillText(
      authProgress > 0.8 ? 'AUTHENTICATED' : 'SCANNING...',
      200,
      370
    );
    ctx.shadowBlur = 0;

    requestAnimationFrame(animate);
  }

  animate();
}

// ============================================================================
// STEP 2: QUANTUM ENCRYPTION
// ============================================================================
export function initStep2Animation() {
  const canvas = document.getElementById('step2-canvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  let time = 0;
  let mouseX = 200, mouseY = 200;

  canvasObserver.observe(canvas);

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = (e.clientX - rect.left) * (400 / rect.width);
    mouseY = (e.clientY - rect.top) * (400 / rect.height);
  });

  // Ballot fragments for shatter effect
  const ballotFragments = [];
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2;
    ballotFragments.push({
      angle,
      distance: 0,
      targetDist: 50 + Math.random() * 30,
      size: 8 + Math.random() * 4,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.1
    });
  }

  // Encryption matrix particles
  const matrixParticles = [];
  for (let i = 0; i < 50; i++) {
    matrixParticles.push({
      x: Math.random() * 400,
      y: Math.random() * 400,
      vx: (Math.random() - 0.5) * 2,
      vy: (Math.random() - 0.5) * 2,
      char: String.fromCharCode(0x30A0 + Math.floor(Math.random() * 96))
    });
  }

  function drawBallot3D(x, y, rotation, opacity) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation * 0.2);

    const perspective = Math.cos(rotation) * 0.4 + 0.6;
    ctx.scale(perspective, 1);

    // Paper with depth
    ctx.shadowBlur = 15;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    ctx.fillStyle = `rgba(248, 250, 252, ${opacity})`;
    ctx.strokeStyle = `rgba(156, 163, 175, ${opacity})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-35, -50, 70, 100, 5);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Ballot options
    if (opacity > 0.5) {
      ctx.fillStyle = `rgba(59, 130, 246, ${opacity})`;
      ctx.beginPath();
      ctx.arc(-15, -25, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-5, -28, 25, 6);

      ctx.strokeStyle = `rgba(156, 163, 175, ${opacity})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-15, -5, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(156, 163, 175, ${opacity})`;
      ctx.fillRect(-5, -8, 25, 6);
    }

    ctx.restore();
  }

  function drawQuantumLock(x, y, scale, encryptionProgress) {
    ctx.save();
    ctx.translate(x, y);

    // Multiple rotating rings
    for (let ring = 0; ring < 3; ring++) {
      ctx.save();
      ctx.rotate(time * (0.5 + ring * 0.2) * (ring % 2 ? 1 : -1));
      ctx.strokeStyle = `rgba(34, 197, 94, ${0.2 + encryptionProgress * 0.3})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 45 + ring * 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ring particles
      for (let i = 0; i < 6; i++) {
        const particleAngle = (i / 6) * Math.PI * 2 + time * 2;
        const px = Math.cos(particleAngle) * (45 + ring * 15);
        const py = Math.sin(particleAngle) * (45 + ring * 15);
        ctx.beginPath();
        ctx.arc(px, py, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(34, 197, 94, ${0.6 + Math.sin(time * 3 + i + ring) * 0.3})`;
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#22C55E';
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      ctx.restore();
    }

    // Main lock body
    ctx.scale(scale, scale);
    ctx.rotate(Math.sin(time * 1.5) * 0.15);

    // Lock shadow/depth
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.roundRect(-27, -8, 54, 44, 10);
    ctx.fill();

    // Lock body with metallic gradient
    ctx.beginPath();
    ctx.roundRect(-28, -12, 56, 44, 10);
    const lockGradient = ctx.createLinearGradient(-28, -12, 28, 32);
    lockGradient.addColorStop(0, `rgba(52, 211, 153, ${0.9 + encryptionProgress * 0.1})`);
    lockGradient.addColorStop(0.3, `rgba(34, 197, 94, ${0.95 + encryptionProgress * 0.05})`);
    lockGradient.addColorStop(0.7, `rgba(22, 163, 74, ${0.9 + encryptionProgress * 0.1})`);
    lockGradient.addColorStop(1, `rgba(21, 128, 61, ${0.85 + encryptionProgress * 0.15})`);
    ctx.fillStyle = lockGradient;
    ctx.shadowBlur = 35;
    ctx.shadowColor = '#22C55E';
    ctx.fill();
    ctx.shadowBlur = 0;

    // Lock shackle with depth
    ctx.strokeStyle = `rgba(52, 211, 153, ${0.95 + encryptionProgress * 0.05})`;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -8, 18, Math.PI, 0, true);
    ctx.stroke();

    // Inner shackle shadow
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, -8, 18, Math.PI, 0, true);
    ctx.stroke();

    // Keyhole
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.beginPath();
    ctx.arc(0, 6, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-2.5, 6, 5, 18);

    // Keyhole highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.beginPath();
    ctx.arc(-2, 4, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Massive glow
    const megaGlow = ctx.createRadialGradient(x, y, 0, x, y, 120);
    megaGlow.addColorStop(0, `rgba(34, 197, 94, ${0.3 * encryptionProgress})`);
    megaGlow.addColorStop(0.5, `rgba(34, 197, 94, ${0.15 * encryptionProgress})`);
    megaGlow.addColorStop(1, 'rgba(34, 197, 94, 0)');
    ctx.fillStyle = megaGlow;
    ctx.beginPath();
    ctx.arc(x, y, 120, 0, Math.PI * 2);
    ctx.fill();
  }

  function animate() {
    if (canvas.dataset.visible !== 'true') {
      requestAnimationFrame(animate);
      return;
    }

    ctx.clearRect(0, 0, 400, 400);
    time += 0.02;

    // Encryption matrix background
    ctx.font = '14px monospace';
    matrixParticles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > 400) p.vx *= -1;
      if (p.y < 0 || p.y > 400) p.vy *= -1;

      ctx.fillStyle = `rgba(34, 197, 94, 0.08)`;
      ctx.fillText(p.char, p.x, p.y);
    });

    const ballotX = 110;
    const ballotY = 200;
    const lockX = 290;
    const lockY = 200;

    const encryptionPhase = (Math.sin(time * 0.8) + 1) / 2;

    // Phase 1: Intact ballot
    if (encryptionPhase < 0.4) {
      drawBallot3D(ballotX, ballotY, time, 1);

      // Preparation glow
      const prepGlow = ctx.createRadialGradient(ballotX, ballotY, 0, ballotX, ballotY, 60);
      prepGlow.addColorStop(0, 'rgba(59, 130, 246, 0.2)');
      prepGlow.addColorStop(1, 'rgba(59, 130, 246, 0)');
      ctx.fillStyle = prepGlow;
      ctx.beginPath();
      ctx.arc(ballotX, ballotY, 60, 0, Math.PI * 2);
      ctx.fill();
    }
    // Phase 2: Shatter and encrypt
    else if (encryptionPhase < 0.7) {
      const shatterProgress = (encryptionPhase - 0.4) / 0.3;

      ballotFragments.forEach((frag, i) => {
        frag.distance = lerp(0, frag.targetDist, shatterProgress);
        frag.rotation += frag.rotSpeed;

        const fx = ballotX + Math.cos(frag.angle) * frag.distance;
        const fy = ballotY + Math.sin(frag.angle) * frag.distance;

        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(frag.rotation);

        const fragGradient = ctx.createLinearGradient(-frag.size, -frag.size, frag.size, frag.size);
        fragGradient.addColorStop(0, `rgba(59, 130, 246, ${1 - shatterProgress})`);
        fragGradient.addColorStop(1, `rgba(34, 197, 94, ${shatterProgress})`);
        ctx.fillStyle = fragGradient;
        ctx.shadowBlur = 10;
        ctx.shadowColor = shatterProgress > 0.5 ? '#22C55E' : '#3B82F6';
        ctx.fillRect(-frag.size, -frag.size, frag.size * 2, frag.size * 2);
        ctx.shadowBlur = 0;

        // Fragment trail
        ctx.strokeStyle = `rgba(34, 197, 94, ${shatterProgress * 0.3})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-Math.cos(frag.angle) * frag.distance * 0.3, -Math.sin(frag.angle) * frag.distance * 0.3);
        ctx.stroke();

        ctx.restore();
      });

      // Encryption energy sphere
      const sphereRadius = 80 * shatterProgress;
      const sphereGradient = ctx.createRadialGradient(ballotX, ballotY, 0, ballotX, ballotY, sphereRadius);
      sphereGradient.addColorStop(0, `rgba(34, 197, 94, ${0.4 * shatterProgress})`);
      sphereGradient.addColorStop(0.7, `rgba(34, 197, 94, ${0.2 * shatterProgress})`);
      sphereGradient.addColorStop(1, 'rgba(34, 197, 94, 0)');
      ctx.fillStyle = sphereGradient;
      ctx.beginPath();
      ctx.arc(ballotX, ballotY, sphereRadius, 0, Math.PI * 2);
      ctx.fill();
    }
    // Phase 3: Form lock
    else {
      const formProgress = (encryptionPhase - 0.7) / 0.3;

      // Fragments converge to lock
      ballotFragments.forEach((frag, i) => {
        const targetAngle = (i / ballotFragments.length) * Math.PI * 2;
        const convergeDist = lerp(frag.targetDist, 35, formProgress);
        const fx = lerp(ballotX, lockX, formProgress) + Math.cos(targetAngle) * convergeDist;
        const fy = lerp(ballotY, lockY, formProgress) + Math.sin(targetAngle) * convergeDist;

        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(frag.rotation);
        ctx.fillStyle = `rgba(34, 197, 94, ${1 - formProgress * 0.3})`;
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#22C55E';
        ctx.fillRect(-frag.size, -frag.size, frag.size * 2, frag.size * 2);
        ctx.shadowBlur = 0;
        ctx.restore();
      });
    }

    // Always draw the lock (increasing opacity)
    const lockOpacity = Math.max(0, encryptionPhase - 0.5) * 2;
    if (lockOpacity > 0) {
      ctx.globalAlpha = lockOpacity;
      drawQuantumLock(lockX, lockY, 1 + Math.sin(time * 2) * 0.08, lockOpacity);
      ctx.globalAlpha = 1;
    }

    // Encryption algorithm label
    ctx.font = 'bold 16px monospace';
    ctx.fillStyle = '#22C55E';
    ctx.textAlign = 'center';
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#22C55E';
    ctx.fillText('ElGamal Encryption', 200, 365);
    ctx.shadowBlur = 0;

    // Bit visualization
    ctx.font = '9px monospace';
    for (let i = 0; i < 15; i++) {
      const bits = Math.floor(Math.random() * 2).toString() + Math.floor(Math.random() * 2).toString();
      const bx = 80 + i * 18 + Math.sin(time * 2 + i) * 3;
      ctx.fillStyle = `rgba(34, 197, 94, ${0.3 + Math.sin(time * 3 + i) * 0.2})`;
      ctx.fillText(bits, bx, 385);
    }

    requestAnimationFrame(animate);
  }

  animate();
}

// ============================================================================
// STEP 3: NETWORK DISTRIBUTION
// ============================================================================
export function initStep3Animation() {
  const canvas = document.getElementById('step3-canvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  let time = 0;
  let mouseX = 200, mouseY = 200;

  canvasObserver.observe(canvas);

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = (e.clientX - rect.left) * (400 / rect.width);
    mouseY = (e.clientY - rect.top) * (400 / rect.height);
  });

  // Canton nodes with 3D effect
  const cantons = [];
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2 - Math.PI / 2;
    cantons.push({
      angle,
      baseAngle: angle,
      index: i,
      radius: 130,
      size: 18,
      rotationY: 0,
      circuits: []
    });

    // Internal circuit patterns
    for (let j = 0; j < 5; j++) {
      cantons[i].circuits.push({
        angle: Math.random() * Math.PI * 2,
        radius: Math.random() * 8 + 5,
        speed: (Math.random() - 0.5) * 0.05
      });
    }
  }

  // Data packets
  const dataPackets = [];
  const maxPackets = 15;

  class DataPacket {
    constructor(targetCanton) {
      this.target = targetCanton;
      this.progress = Math.random();
      this.trail = [];
      this.trailLength = 8;
      for (let i = 0; i < this.trailLength; i++) {
        this.trail.push({ x: 200, y: 200 });
      }
    }

    update() {
      this.progress += 0.012;
      if (this.progress > 1) this.progress = 0;

      const targetX = 200 + Math.cos(this.target.angle + Math.sin(time + this.target.index) * 0.1) * this.target.radius;
      const targetY = 200 + Math.sin(this.target.angle + Math.sin(time + this.target.index) * 0.1) * this.target.radius;

      const currentX = 200 + (targetX - 200) * this.progress;
      const currentY = 200 + (targetY - 200) * this.progress;

      // Update trail
      this.trail.unshift({ x: currentX, y: currentY });
      if (this.trail.length > this.trailLength) this.trail.pop();
    }

    draw() {
      // Draw trail
      for (let i = 1; i < this.trail.length; i++) {
        const alpha = 1 - i / this.trail.length;
        ctx.beginPath();
        ctx.moveTo(this.trail[i - 1].x, this.trail[i - 1].y);
        ctx.lineTo(this.trail[i].x, this.trail[i].y);
        ctx.strokeStyle = `rgba(168, 85, 247, ${alpha * 0.6})`;
        ctx.lineWidth = 4 * alpha;
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#A855F7';
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Draw packet
      if (this.trail.length > 0) {
        const head = this.trail[0];
        ctx.save();
        ctx.translate(head.x, head.y);
        ctx.rotate(time * 3);

        // Packet glow
        const packetGlow = ctx.createRadialGradient(0, 0, 0, 0, 0, 12);
        packetGlow.addColorStop(0, 'rgba(168, 85, 247, 0.8)');
        packetGlow.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.fillStyle = packetGlow;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();

        // Packet diamond
        ctx.fillStyle = '#A855F7';
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#A855F7';
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(6, 0);
        ctx.lineTo(0, 6);
        ctx.lineTo(-6, 0);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.restore();
      }
    }
  }

  cantons.forEach(canton => {
    dataPackets.push(new DataPacket(canton));
  });

  function drawCanton3D(canton) {
    const x = 200 + Math.cos(canton.angle) * canton.radius;
    const y = 200 + Math.sin(canton.angle) * canton.radius;

    const distToMouse = dist(mouseX, mouseY, x, y);
    const hover = distToMouse < 40;
    const hoverEffect = hover ? (1 - distToMouse / 40) * 0.5 : 0;

    // Massive node glow
    const glowSize = 50 + Math.sin(time * 2 + canton.index) * 10 + hoverEffect * 20;
    const nodeGlow = ctx.createRadialGradient(x, y, 0, x, y, glowSize);
    nodeGlow.addColorStop(0, `rgba(239, 68, 68, ${0.5 + hoverEffect})`);
    nodeGlow.addColorStop(0.4, `rgba(239, 68, 68, ${0.3 + hoverEffect * 0.5})`);
    nodeGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = nodeGlow;
    ctx.beginPath();
    ctx.arc(x, y, glowSize, 0, Math.PI * 2);
    ctx.fill();

    // Canton node with 3D perspective
    ctx.save();
    ctx.translate(x, y);

    canton.rotationY += 0.01;
    const perspective = Math.cos(canton.rotationY) * 0.4 + 0.6;

    // Node shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.moveTo(0, -canton.size + 2);
    ctx.lineTo(canton.size + 2, 0);
    ctx.lineTo(0, canton.size + 2);
    ctx.lineTo(-canton.size + 2, 0);
    ctx.closePath();
    ctx.fill();

    // Main node
    ctx.scale(perspective, 1);
    ctx.rotate(time * 0.5 + canton.index);

    ctx.beginPath();
    ctx.moveTo(0, -canton.size);
    ctx.lineTo(canton.size, 0);
    ctx.lineTo(0, canton.size);
    ctx.lineTo(-canton.size, 0);
    ctx.closePath();

    const nodeGradient = ctx.createLinearGradient(-canton.size, -canton.size, canton.size, canton.size);
    nodeGradient.addColorStop(0, '#FCA5A5');
    nodeGradient.addColorStop(0.3, '#EF4444');
    nodeGradient.addColorStop(0.7, '#DC2626');
    nodeGradient.addColorStop(1, '#991B1B');
    ctx.fillStyle = nodeGradient;
    ctx.shadowBlur = 25 + hoverEffect * 15;
    ctx.shadowColor = '#EF4444';
    ctx.fill();
    ctx.shadowBlur = 0;

    // Internal circuits
    canton.circuits.forEach(circuit => {
      circuit.angle += circuit.speed;
      const cx = Math.cos(circuit.angle) * circuit.radius * perspective;
      const cy = Math.sin(circuit.angle) * circuit.radius;
      ctx.beginPath();
      ctx.arc(cx, cy, 1.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.fill();
    });

    ctx.restore();

    // Canton label on hover
    if (hover) {
      ctx.font = 'bold 10px sans-serif';
      ctx.fillStyle = '#EF4444';
      ctx.textAlign = 'center';
      ctx.shadowBlur = 5;
      ctx.shadowColor = '#EF4444';
      ctx.fillText(`Canton ${canton.index + 1}`, x, y + 30);
      ctx.shadowBlur = 0;
    }
  }

  function animate() {
    if (canvas.dataset.visible !== 'true') {
      requestAnimationFrame(animate);
      return;
    }

    ctx.clearRect(0, 0, 400, 400);
    time += 0.02;

    // Switzerland holographic map outline (simplified)
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.1)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.ellipse(200, 200, 140, 100, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Network connections between cantons
    for (let i = 0; i < cantons.length; i++) {
      const c1 = cantons[i];
      const c2 = cantons[(i + 1) % cantons.length];
      const x1 = 200 + Math.cos(c1.angle) * c1.radius;
      const y1 = 200 + Math.sin(c1.angle) * c1.radius;
      const x2 = 200 + Math.cos(c2.angle) * c2.radius;
      const y2 = 200 + Math.sin(c2.angle) * c2.radius;

      // Connection line with pulse
      const pulseIntensity = Math.sin(time * 2 + i) * 0.5 + 0.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = `rgba(168, 85, 247, ${0.15 + pulseIntensity * 0.15})`;
      ctx.lineWidth = 1 + pulseIntensity * 2;
      ctx.shadowBlur = 5;
      ctx.shadowColor = '#A855F7';
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // Update and draw data packets
    dataPackets.forEach(packet => {
      packet.update();
      packet.draw();
    });

    // Central ballot source
    const pulseSize = 25 + Math.sin(time * 3) * 5;
    const centerGlow = ctx.createRadialGradient(200, 200, 0, 200, 200, pulseSize + 40);
    centerGlow.addColorStop(0, 'rgba(59, 130, 246, 0.6)');
    centerGlow.addColorStop(0.5, 'rgba(59, 130, 246, 0.3)');
    centerGlow.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = centerGlow;
    ctx.beginPath();
    ctx.arc(200, 200, pulseSize + 40, 0, Math.PI * 2);
    ctx.fill();

    // Central ballot
    ctx.save();
    ctx.translate(200, 200);
    ctx.rotate(time * 0.5);
    ctx.scale(1 + Math.sin(time * 3) * 0.1, 1 + Math.sin(time * 3) * 0.1);

    const ballotGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, pulseSize);
    ballotGradient.addColorStop(0, '#60A5FA');
    ballotGradient.addColorStop(0.6, '#3B82F6');
    ballotGradient.addColorStop(1, '#2563EB');
    ctx.fillStyle = ballotGradient;
    ctx.shadowBlur = 35;
    ctx.shadowColor = '#3B82F6';
    ctx.beginPath();
    ctx.arc(0, 0, pulseSize, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Ballot icon
    ctx.fillStyle = 'white';
    ctx.fillRect(-10, -10, 4, 20);
    ctx.fillRect(6, -10, 4, 20);

    ctx.restore();

    // Draw all cantons
    cantons.forEach(canton => drawCanton3D(canton));

    // Network statistics
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = '#A855F7';
    ctx.textAlign = 'center';
    ctx.shadowBlur = 5;
    ctx.shadowColor = '#A855F7';
    ctx.fillText(`Network: ${cantons.length} Nodes | ${dataPackets.length} Active Streams`, 200, 25);
    ctx.shadowBlur = 0;

    requestAnimationFrame(animate);
  }

  animate();
}

// ============================================================================
// STEP 4: MERKLE TREE BLOCKCHAIN
// ============================================================================
export function initStep4Animation() {
  const canvas = document.getElementById('step4-canvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  let time = 0;
  let mouseX = 200, mouseY = 200;

  canvasObserver.observe(canvas);

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = (e.clientX - rect.left) * (400 / rect.width);
    mouseY = (e.clientY - rect.top) * (400 / rect.height);
  });

  // Merkle tree nodes with blockchain aesthetics
  const nodes = [];
  const centerX = 200;
  const startY = 70;
  const levelGap = 90;

  // Level 0 (root)
  nodes.push({ x: centerX, y: startY, level: 0, size: 20, hash: 'ROOT', children: [1, 2] });

  // Level 1
  nodes.push({ x: centerX - 70, y: startY + levelGap, level: 1, size: 18, hash: 'a7f3', children: [3, 4] });
  nodes.push({ x: centerX + 70, y: startY + levelGap, level: 1, size: 18, hash: 'b2e9', children: [5, 6] });

  // Level 2 (leaves)
  nodes.push({ x: centerX - 100, y: startY + levelGap * 2, level: 2, size: 16, hash: '9c4d', children: [] });
  nodes.push({ x: centerX - 40, y: startY + levelGap * 2, level: 2, size: 16, hash: '3f8a', children: [] });
  nodes.push({ x: centerX + 40, y: startY + levelGap * 2, level: 2, size: 16, hash: '7b1e', children: [] });
  nodes.push({ x: centerX + 100, y: startY + levelGap * 2, level: 2, size: 16, hash: '5d2c', children: [] });

  nodes.forEach(node => {
    node.opacity = 0;
    node.targetOpacity = 0;
    node.scale = 0;
    node.rotationY = 0;
    node.pulsePhase = Math.random() * Math.PI * 2;
  });

  // Hash calculation particles
  const hashParticles = [];

  function drawBlockchainNode(node) {
    if (node.opacity < 0.05) return;

    const distToMouse = dist(mouseX, mouseY, node.x, node.y);
    const isHovered = distToMouse < 35;

    // Node glow
    const glowSize = node.size + 25 + Math.sin(time * 2 + node.pulsePhase) * 8;
    const glow = ctx.createRadialGradient(node.x, node.y, 0, node.x, node.y, glowSize);
    glow.addColorStop(0, `rgba(168, 85, 247, ${node.opacity * 0.5})`);
    glow.addColorStop(0.6, `rgba(168, 85, 247, ${node.opacity * 0.2})`);
    glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(node.x, node.y, glowSize, 0, Math.PI * 2);
    ctx.fill();

    // 3D block effect
    ctx.save();
    ctx.translate(node.x, node.y);

    node.rotationY += 0.01;
    const perspective = Math.cos(node.rotationY) * 0.3 + 0.7;
    ctx.scale(perspective * node.scale, node.scale);
    ctx.rotate(time * 0.3 + node.level);

    // Block shadow/depth
    ctx.fillStyle = `rgba(0, 0, 0, ${node.opacity * 0.4})`;
    ctx.fillRect(-node.size + 2, -node.size + 2, node.size * 2, node.size * 2);

    // Main block
    const blockGradient = ctx.createLinearGradient(-node.size, -node.size, node.size, node.size);
    blockGradient.addColorStop(0, `rgba(192, 132, 252, ${node.opacity})`);
    blockGradient.addColorStop(0.3, `rgba(168, 85, 247, ${node.opacity})`);
    blockGradient.addColorStop(0.7, `rgba(147, 51, 234, ${node.opacity})`);
    blockGradient.addColorStop(1, `rgba(126, 34, 206, ${node.opacity})`);
    ctx.fillStyle = blockGradient;
    ctx.shadowBlur = 30;
    ctx.shadowColor = '#A855F7';
    ctx.beginPath();
    ctx.roundRect(-node.size, -node.size, node.size * 2, node.size * 2, 4);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Block layers (blockchain aesthetic)
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${node.opacity * 0.2})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(-node.size + i * 3, -node.size + i * 3, (node.size - i * 3) * 2, 2);
    }

    // Hash symbol
    ctx.font = `bold ${node.size * 0.8}px monospace`;
    ctx.fillStyle = `rgba(255, 255, 255, ${node.opacity})`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('#', 0, 0);

    ctx.restore();

    // Hash label on hover
    if (isHovered && node.opacity > 0.7) {
      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = '#A855F7';
      ctx.textAlign = 'center';
      ctx.shadowBlur = 8;
      ctx.shadowColor = '#A855F7';
      ctx.fillText(`0x${node.hash}...`, node.x, node.y - node.size - 20);
      ctx.fillText(`Block #${node.level}`, node.x, node.y + node.size + 20);
      ctx.shadowBlur = 0;

      // Hover glow ring
      ctx.strokeStyle = `rgba(168, 85, 247, ${0.5 + Math.sin(time * 5) * 0.3})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.size + 10, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function animate() {
    if (canvas.dataset.visible !== 'true') {
      requestAnimationFrame(animate);
      return;
    }

    ctx.clearRect(0, 0, 400, 400);
    time += 0.02;

    // Blockchain grid background
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.04)';
    ctx.lineWidth = 1;
    const gridSize = 25;
    const gridOffset = (time * 10) % gridSize;
    for (let i = -gridSize; i < 400 + gridSize; i += gridSize) {
      ctx.beginPath();
      ctx.moveTo(i - gridOffset, 0);
      ctx.lineTo(i - gridOffset, 400);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i - gridOffset);
      ctx.lineTo(400, i - gridOffset);
      ctx.stroke();
    }

    // Progressive reveal wave
    const revealProgress = (Math.sin(time * 0.6) + 1) / 2;
    nodes.forEach((node, i) => {
      const nodeProgress = i / nodes.length;
      const revealed = nodeProgress < revealProgress;
      node.targetOpacity = revealed ? 1 : 0.15;
      node.opacity += (node.targetOpacity - node.opacity) * 0.08;
      node.scale += (node.targetOpacity - node.scale) * 0.1;

      // Mouse proximity effect
      const distToMouse = dist(mouseX, mouseY, node.x, node.y);
      if (distToMouse < 80) {
        node.targetOpacity = Math.min(1, node.targetOpacity + (1 - distToMouse / 80) * 0.5);
      }
    });

    // Draw connections with hash computation visualization
    const connections = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]];
    connections.forEach(([fromIdx, toIdx], connIdx) => {
      const from = nodes[fromIdx];
      const to = nodes[toIdx];

      if (from.opacity < 0.1 || to.opacity < 0.1) return;

      // Connection line
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      const lineOpacity = Math.min(from.opacity, to.opacity);
      ctx.strokeStyle = `rgba(147, 51, 234, ${lineOpacity * 0.4})`;
      ctx.lineWidth = 3;
      ctx.shadowBlur = 8;
      ctx.shadowColor = '#9333EA';
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Hash computation particles flowing up
      const flowProgress = (time * 0.5 + connIdx * 0.15) % 1;
      const fx = to.x + (from.x - to.x) * flowProgress;
      const fy = to.y + (from.y - to.y) * flowProgress;

      ctx.beginPath();
      ctx.arc(fx, fy, 5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(168, 85, 247, ${Math.sin(flowProgress * Math.PI) * lineOpacity})`;
      ctx.shadowBlur = 20;
      ctx.shadowColor = '#A855F7';
      ctx.fill();
      ctx.shadowBlur = 0;

      // Hash calculation effect
      if (flowProgress > 0.9) {
        for (let i = 0; i < 3; i++) {
          const burstAngle = (i / 3) * Math.PI * 2 + time * 3;
          const burstDist = (1 - flowProgress) * 20;
          ctx.beginPath();
          ctx.arc(from.x + Math.cos(burstAngle) * burstDist, from.y + Math.sin(burstAngle) * burstDist, 2, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(168, 85, 247, ${flowProgress})`;
          ctx.fill();
        }
      }
    });

    // Draw nodes
    nodes.forEach(node => drawBlockchainNode(node));

    // Public audit visualization
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = '#EAB308';
    ctx.textAlign = 'center';
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#EAB308';
    ctx.fillText('⚡ PUBLIC BLOCKCHAIN ⚡', 200, 355);
    ctx.shadowBlur = 0;

    // Animated public eyes with tracking
    const eyeY = 375;
    [130, 270].forEach((eyeX, i) => {
      const eyeTargetAngle = Math.atan2(mouseY - eyeY, mouseX - eyeX);
      const pupilX = eyeX + Math.cos(eyeTargetAngle) * 4;
      const pupilY = eyeY + Math.sin(eyeTargetAngle) * 3;

      const blinkPhase = (Math.sin(time * 3 + i * Math.PI) + 1) / 2;
      const eyeOpen = blinkPhase > 0.95 ? (1 - (blinkPhase - 0.95) * 20) : 1;

      ctx.beginPath();
      ctx.ellipse(eyeX, eyeY, 14, 10 * eyeOpen, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fill();
      ctx.strokeStyle = '#6B7280';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (eyeOpen > 0.3) {
        ctx.beginPath();
        ctx.arc(pupilX, pupilY, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#374151';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(pupilX - 2, pupilY - 2, 2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.fill();
      }
    });

    requestAnimationFrame(animate);
  }

  animate();
}

// ============================================================================
// STEP 5: CRYPTOGRAPHIC RECEIPT
// ============================================================================
export function initStep5Animation() {
  const canvas = document.getElementById('step5-canvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  let time = 0;
  let mouseX = 200, mouseY = 200;

  canvasObserver.observe(canvas);

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = (e.clientX - rect.left) * (400 / rect.width);
    mouseY = (e.clientY - rect.top) * (400 / rect.height);
  });

  // Fireworks particles
  const fireworks = [];

  class Firework {
    constructor() {
      this.reset();
    }

    reset() {
      this.x = 150 + Math.random() * 100;
      this.y = 400;
      this.targetY = 100 + Math.random() * 100;
      this.vx = (Math.random() - 0.5) * 2;
      this.vy = -8 - Math.random() * 4;
      this.exploded = false;
      this.particles = [];
      this.color = ['#22C55E', '#3B82F6', '#A855F7', '#EAB308', '#EF4444'][Math.floor(Math.random() * 5)];
    }

    explode() {
      this.exploded = true;
      for (let i = 0; i < 40; i++) {
        const angle = (i / 40) * Math.PI * 2;
        const speed = 2 + Math.random() * 3;
        this.particles.push({
          x: this.x,
          y: this.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          size: 2 + Math.random() * 3
        });
      }
    }

    update() {
      if (!this.exploded) {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.15;

        if (this.y <= this.targetY) {
          this.explode();
        }
      } else {
        let allDead = true;
        this.particles.forEach(p => {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.15; // Gravity
          p.life -= 0.02;
          if (p.life > 0) allDead = false;
        });

        if (allDead) this.reset();
      }
    }

    draw() {
      if (!this.exploded) {
        // Rocket
        ctx.beginPath();
        ctx.arc(this.x, this.y, 3, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;
        ctx.fill();
        ctx.shadowBlur = 0;

        // Trail
        for (let i = 1; i < 8; i++) {
          ctx.beginPath();
          ctx.arc(this.x - this.vx * i * 0.5, this.y - this.vy * i * 0.5, 2, 0, Math.PI * 2);
          ctx.fillStyle = this.color.replace(')', `, ${0.3 * (1 - i / 8)})`).replace('rgb', 'rgba');
          ctx.fill();
        }
      } else {
        // Explosion particles
        this.particles.forEach(p => {
          if (p.life <= 0) return;

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(time * 3);
          ctx.fillStyle = this.color.replace(')', `, ${p.life})`).replace('rgb', 'rgba');
          ctx.shadowBlur = 12;
          ctx.shadowColor = this.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
          ctx.shadowBlur = 0;
          ctx.restore();
        });
      }
    }
  }

  for (let i = 0; i < 5; i++) {
    const fw = new Firework();
    fw.reset();
    fireworks.push(fw);
  }

  // QR code-like validation pattern
  const qrSize = 7;
  const qrPattern = [];
  for (let i = 0; i < qrSize * qrSize; i++) {
    qrPattern.push(Math.random() > 0.5);
  }

  canvas.addEventListener('click', () => {
    const fw = new Firework();
    fw.x = mouseX;
    fw.y = mouseY;
    fw.targetY = mouseY - 50;
    fireworks.push(fw);
  });

  function drawReceipt3D(x, y, rotation, hover) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation * 0.1);

    const perspective = Math.cos(rotation) * 0.2 + 0.8;
    ctx.scale(perspective, 1);

    // Receipt shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.fillRect(-48, -68, 96, 136);

    // Receipt paper
    ctx.fillStyle = 'white';
    ctx.strokeStyle = hover ? '#22C55E' : '#D1D5DB';
    ctx.lineWidth = hover ? 3 : 2;
    ctx.shadowBlur = hover ? 35 : 20;
    ctx.shadowColor = hover ? 'rgba(34, 197, 94, 0.6)' : 'rgba(0, 0, 0, 0.15)';
    ctx.beginPath();
    ctx.roundRect(-50, -70, 100, 140, 8);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Holographic overlay
    for (let i = 0; i < 5; i++) {
      const yPos = -60 + i * 30 + (time * 50) % 140;
      ctx.fillStyle = `rgba(34, 197, 94, ${0.03 + Math.sin(time * 2 + i) * 0.02})`;
      ctx.fillRect(-50, yPos, 100, 8);
    }

    // Header
    ctx.fillStyle = 'rgba(34, 197, 94, 0.15)';
    ctx.fillRect(-40, -60, 80, 25);

    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = '#22C55E';
    ctx.textAlign = 'center';
    ctx.fillText('✓ RECEIPT', 0, -43);

    // QR code validation pattern
    const qrCellSize = 4;
    const qrStartX = -14;
    const qrStartY = -25;
    qrPattern.forEach((filled, i) => {
      const qx = (i % qrSize) * qrCellSize + qrStartX;
      const qy = Math.floor(i / qrSize) * qrCellSize + qrStartY;
      if (filled) {
        ctx.fillStyle = `rgba(168, 85, 247, ${0.7 + Math.sin(time * 4 + i) * 0.3})`;
        ctx.fillRect(qx, qy, qrCellSize - 1, qrCellSize - 1);
      }
    });

    // Hash lines with animation
    const hashLines = [
      { w: 70, y: 10 },
      { w: 55, y: 19 },
      { w: 65, y: 28 },
      { w: 60, y: 37 }
    ];
    ctx.fillStyle = '#9CA3AF';
    hashLines.forEach((line, i) => {
      const lineOpacity = 0.6 + Math.sin(time * 2 + i) * 0.2;
      ctx.globalAlpha = lineOpacity;
      ctx.fillRect(-line.w / 2, line.y, line.w, 3);
    });
    ctx.globalAlpha = 1;

    // Animated verification checkmark
    const checkProgress = (Math.sin(time * 2.5) + 1) / 2;
    const checkSize = 18 + checkProgress * 4;

    ctx.beginPath();
    ctx.arc(0, 52, checkSize, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(34, 197, 94, ${0.15 + checkProgress * 0.1})`;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-10, 52);
    ctx.lineTo(-3, 60);
    ctx.lineTo(12, 43);
    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = 5 * (0.8 + checkProgress * 0.3);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowBlur = 20;
    ctx.shadowColor = '#22C55E';
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Security seal hologram
    ctx.save();
    ctx.translate(30, -55);
    ctx.rotate(time);

    const sealGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 12);
    sealGradient.addColorStop(0, '#DC2626');
    sealGradient.addColorStop(0.7, '#DC2626');
    sealGradient.addColorStop(1, '#991B1B');
    ctx.fillStyle = sealGradient;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#DC2626';
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = 'white';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✓', 0, 0);

    ctx.restore();

    ctx.restore();
  }

  function drawPerson3D(x, y, rotation, happy) {
    ctx.save();
    ctx.translate(x, y);

    const bobAmount = Math.sin(time * 3) * 4;
    ctx.translate(0, bobAmount);

    const perspective = Math.cos(rotation) * 0.3 + 0.7;
    ctx.scale(perspective, 1);

    // Happiness aura
    if (happy) {
      const auraSize = 70 + Math.sin(time * 2) * 15;
      const auraGradient = ctx.createRadialGradient(0, -20, 0, 0, -20, auraSize);
      auraGradient.addColorStop(0, 'rgba(34, 197, 94, 0.4)');
      auraGradient.addColorStop(0.5, 'rgba(34, 197, 94, 0.2)');
      auraGradient.addColorStop(1, 'rgba(34, 197, 94, 0)');
      ctx.fillStyle = auraGradient;
      ctx.beginPath();
      ctx.arc(0, -20, auraSize, 0, Math.PI * 2);
      ctx.fill();
    }

    // Body
    const bodyGradient = ctx.createLinearGradient(-18, 0, 18, 50);
    bodyGradient.addColorStop(0, '#60A5FA');
    bodyGradient.addColorStop(1, '#3B82F6');
    ctx.fillStyle = bodyGradient;
    ctx.shadowBlur = 20;
    ctx.shadowColor = '#3B82F6';
    ctx.beginPath();
    ctx.roundRect(-18, 0, 36, 50, 8);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Head
    ctx.beginPath();
    ctx.arc(0, -25, 20, 0, Math.PI * 2);
    const headGradient = ctx.createRadialGradient(0, -25, 0, 0, -25, 20);
    headGradient.addColorStop(0, '#60A5FA');
    headGradient.addColorStop(1, '#3B82F6');
    ctx.fillStyle = headGradient;
    ctx.shadowBlur = 25;
    ctx.shadowColor = '#3B82F6';
    ctx.fill();
    ctx.shadowBlur = 0;

    // Happy face
    if (happy) {
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';

      // Eyes
      ctx.beginPath();
      ctx.arc(-6, -28, 2, 0, Math.PI * 2);
      ctx.arc(6, -28, 2, 0, Math.PI * 2);
      ctx.fillStyle = 'white';
      ctx.fill();

      // Smile
      ctx.beginPath();
      ctx.arc(0, -23, 8, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function animate() {
    if (canvas.dataset.visible !== 'true') {
      requestAnimationFrame(animate);
      return;
    }

    ctx.clearRect(0, 0, 400, 400);
    time += 0.02;

    // Victory rays
    ctx.save();
    ctx.translate(200, 180);
    ctx.rotate(time * 0.3);
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      ctx.fillStyle = `rgba(255, 215, 0, ${0.05 + Math.sin(time * 3 + i) * 0.03})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(angle) * 300, Math.sin(angle) * 300);
      ctx.lineTo(Math.cos(angle + 0.2) * 300, Math.sin(angle + 0.2) * 300);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const receiptX = 130;
    const receiptY = 170;
    const personX = 320;
    const personY = 230;

    const distToReceipt = dist(mouseX, mouseY, receiptX, receiptY);
    const receiptHover = distToReceipt < 60;

    // Draw receipt
    drawReceipt3D(receiptX, receiptY, time, receiptHover);

    // Data transfer beam
    const beamProgress = (time * 0.7) % 1;
    const beamX = receiptX + (personX - receiptX) * beamProgress;
    const beamY = receiptY + Math.sin(beamProgress * Math.PI) * -25;

    // Beam particles
    for (let i = 0; i < 8; i++) {
      const particleProgress = Math.max(0, beamProgress - i * 0.08);
      if (particleProgress <= 0) continue;
      const px = receiptX + (personX - receiptX) * particleProgress;
      const py = receiptY + Math.sin(particleProgress * Math.PI) * -25;
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(34, 197, 94, ${Math.sin(particleProgress * Math.PI) * 0.8})`;
      ctx.shadowBlur = 15;
      ctx.shadowColor = '#22C55E';
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Draw person
    drawPerson3D(personX, personY, time * 0.4, true);

    // Update and draw fireworks
    fireworks.forEach(fw => {
      fw.update();
      fw.draw();
    });

    // Success message with pulse
    const successPulse = Math.sin(time * 3) * 0.5 + 0.5;
    ctx.font = 'bold 18px sans-serif';
    ctx.fillStyle = '#22C55E';
    ctx.textAlign = 'center';
    ctx.shadowBlur = 15 + successPulse * 10;
    ctx.shadowColor = '#22C55E';
    ctx.fillText('🎉 VOTE VERIFIED & COUNTED 🎉', 200, 375);
    ctx.shadowBlur = 0;

    requestAnimationFrame(animate);
  }

  animate();
}

// Initialize all animations
export function initAllAnimations() {
  initStep1Animation();
  initStep2Animation();
  initStep3Animation();
  initStep4Animation();
  initStep5Animation();
}
