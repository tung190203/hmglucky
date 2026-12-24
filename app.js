(() => {
  const PLAYERS = [
    "Anh Thắng",
    "Chị Thảo",
    "Anh Minh",
    "Chị Ánh",
    "Anh Việt Anh",
    "Anh Phong",
    "Chị Yên",
    "Anh Khải",
    "Chị Huyền",
    "Tùng",
    "Giang",
    "Nghĩa",
    "Trang",
    "Linh"
  ];

  const TOTAL_NUMBERS = 14;
  const SLICE_ANGLE = (Math.PI * 2) / TOTAL_NUMBERS;
  const STORAGE_KEY = "lucky_draw_1_14_state_v1";

  const defaultState = {
    assignments: [
      { id: "preset-1", name: "Anh Thắng", number: 1 },
      { id: "preset-2", name: "Chị Thảo", number: 5 },
      { id: "preset-3", name: "Anh Minh", number: 6 },
      { id: "preset-4", name: "Chị Ánh", number: 13 }
    ],
    history: [],
    settings: {
      uniqueNumbers: true,
      reserveAssigned: true,
      soundEnabled: true,
      snowEnabled: true,
      adminPin: "1234"
    }
  };

  let state = loadState();
  let selectedPlayer = null;
  let isSpinning = false;
  let currentRotation = 0;
  let adminUnlocked = false;
  let audioCtx = null;

  // DOM Elements
  const wheelCanvas = document.getElementById("wheelCanvas");
  const ctx = wheelCanvas.getContext("2d");
  const wheelPointer = document.getElementById("wheelPointer");
  const wheelWinBurst = document.getElementById("wheelWinBurst");
  const centerSpinBtn = document.getElementById("centerSpinBtn");
  const spinForm = document.getElementById("spinForm");
  const playerGrid = document.getElementById("playerGrid");
  const spinBtn = document.getElementById("spinBtn");
  const spinBtnLabel = document.getElementById("spinBtnLabel");
  const formMessage = document.getElementById("formMessage");
  const remainingBadge = document.getElementById("remainingBadge");
  const soundToggleBtn = document.getElementById("soundToggleBtn");
  const iconSoundOn = soundToggleBtn.querySelector(".icon-sound-on");
  const iconSoundOff = soundToggleBtn.querySelector(".icon-sound-off");

  const latestResultBox = document.getElementById("latestResultBox");
  const latestWinnerName = document.getElementById("latestWinnerName");
  const latestWinnerNumber = document.getElementById("latestWinnerNumber");
  const publicHistoryList = document.getElementById("publicHistoryList");
  const historyCount = document.getElementById("historyCount");
  const clearPublicHistoryBtn = document.getElementById("clearPublicHistoryBtn");

  const santaDeliveryOverlay = document.getElementById("santaDeliveryOverlay");
  const resultModal = document.getElementById("resultModal");
  const resultModalTitle = document.getElementById("resultModalTitle");
  const resultModalNumber = document.getElementById("resultModalNumber");
  const closeResultModalBtn = document.getElementById("closeResultModalBtn");
  let deliveryRevealTimer = null;
  let deliveryEndTimer = null;

  const pinModal = document.getElementById("pinModal");
  const pinForm = document.getElementById("pinForm");
  const pinInput = document.getElementById("pinInput");
  const pinError = document.getElementById("pinError");
  const closePinModalBtn = document.getElementById("closePinModalBtn");
  const cancelPinBtn = document.getElementById("cancelPinBtn");

  const adminModal = document.getElementById("adminModal");
  const closeAdminModalBtn = document.getElementById("closeAdminModalBtn");
  const secretAdminTrigger = document.getElementById("secretAdminTrigger");

  const assignForm = document.getElementById("assignForm");
  const assignPlayerSelect = document.getElementById("assignPlayerSelect");
  const assignNumberSelect = document.getElementById("assignNumberSelect");
  const assignError = document.getElementById("assignError");
  const assignmentList = document.getElementById("assignmentList");
  const assignedCount = document.getElementById("assignedCount");
  const clearAssignmentsBtn = document.getElementById("clearAssignmentsBtn");
  const numberBoardGrid = document.getElementById("numberBoardGrid");

  const settingUniqueNumbers = document.getElementById("settingUniqueNumbers");
  const settingReserveAssigned = document.getElementById("settingReserveAssigned");
  const settingPinInput = document.getElementById("settingPinInput");
  const savePinBtn = document.getElementById("savePinBtn");
  const adminHistoryList = document.getElementById("adminHistoryList");
  const resetHistoryBtn = document.getElementById("resetHistoryBtn");

  const snowCanvas = document.getElementById("snowCanvas");
  const snowCtx = snowCanvas ? snowCanvas.getContext("2d") : null;
  const confettiCanvas = document.getElementById("confettiCanvas");
  const confettiCtx = confettiCanvas.getContext("2d");

  // ---------- Storage ----------
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultState);
      const parsed = JSON.parse(raw);
      return {
        assignments: Array.isArray(parsed.assignments) ? parsed.assignments : [],
        history: Array.isArray(parsed.history) ? parsed.history : [],
        settings: {
          ...defaultState.settings,
          ...(parsed.settings || {})
        }
      };
    } catch {
      return structuredClone(defaultState);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
  }

  // ---------- Name Matching ----------
  function normalizeName(name) {
    return name
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d");
  }

  function findAssignmentForPlayer(playerName) {
    const key = normalizeName(playerName);
    return state.assignments.find((item) => normalizeName(item.name) === key) || null;
  }

  // ---------- Audio (Web Audio API) ----------
  function ensureAudio() {
    if (!state.settings.soundEnabled) return null;
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) audioCtx = new AudioContextClass();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTickSound() {
    const ctxAudio = ensureAudio();
    if (!ctxAudio) return;
    const now = ctxAudio.currentTime;
    const osc = ctxAudio.createOscillator();
    const gain = ctxAudio.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(200, now + 0.03);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(gain);
    gain.connect(ctxAudio.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  function playSleighBellsSound() {
    const ctxAudio = ensureAudio();
    if (!ctxAudio) return;

    // Crisp festive sleigh-bell jingle as Santa flies in
    const freqs = [1760, 2093, 2349, 2637, 2093, 2637];
    freqs.forEach((freq, idx) => {
      const start = ctxAudio.currentTime + idx * 0.085;
      const osc = ctxAudio.createOscillator();
      const gain = ctxAudio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.055, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      osc.connect(gain);
      gain.connect(ctxAudio.destination);
      osc.start(start);
      osc.stop(start + 0.18);
    });
  }

  function playWinSound() {
    const ctxAudio = ensureAudio();
    if (!ctxAudio) return;

    // Bright Christmas sleigh-bell / glockenspiel arpeggio + festive chime
    const melody = [
      { freq: 659.25, t: 0.0, dur: 0.28 },   // E5
      { freq: 659.25, t: 0.11, dur: 0.28 },  // E5
      { freq: 659.25, t: 0.22, dur: 0.36 },  // E5
      { freq: 783.99, t: 0.36, dur: 0.32 },  // G5
      { freq: 1046.5, t: 0.48, dur: 0.65 }   // C6 sparkle bell
    ];

    melody.forEach(({ freq, t, dur }) => {
      const start = ctxAudio.currentTime + t;
      // Primary bell tone
      const osc = ctxAudio.createOscillator();
      const gain = ctxAudio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.11, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctxAudio.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);

      // High metallic bell overtone (2.76x harmonic)
      const overtone = ctxAudio.createOscillator();
      const oGain = ctxAudio.createGain();
      overtone.type = "triangle";
      overtone.frequency.setValueAtTime(freq * 2, start);
      oGain.gain.setValueAtTime(0.035, start);
      oGain.gain.exponentialRampToValueAtTime(0.001, start + dur * 0.6);
      overtone.connect(oGain);
      oGain.connect(ctxAudio.destination);
      overtone.start(start);
      overtone.stop(start + dur * 0.65);
    });
  }

  // ---------- Wheel Rendering (Christmas Special — HM Group) ----------
  function drawWheel(rotation = currentRotation) {
    const size = wheelCanvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const goldOuterRadius = size / 2 - 8;
    const outerRadius = size / 2 - 14;
    const wheelRadius = outerRadius - 14;
    const drawnSet = new Set(state.history.map((h) => h.number));

    ctx.clearRect(0, 0, size, size);

    // Thin metallic Gold outer Christmas rim
    const goldGrad = ctx.createLinearGradient(0, 0, size, size);
    goldGrad.addColorStop(0, "#fde68a");
    goldGrad.addColorStop(0.35, "#d4a017");
    goldGrad.addColorStop(0.68, "#fef08a");
    goldGrad.addColorStop(1, "#b8860b");
    ctx.beginPath();
    ctx.arc(cx, cy, goldOuterRadius, 0, Math.PI * 2);
    ctx.fillStyle = goldGrad;
    ctx.fill();

    // Outer HM Navy/Cobalt bezel
    ctx.beginPath();
    ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
    ctx.fillStyle = "#001c63";
    ctx.fill();

    // Crisp inner gold-tinted separator ring
    ctx.beginPath();
    ctx.arc(cx, cy, wheelRadius + 2.5, 0, Math.PI * 2);
    ctx.fillStyle = "#f5d061";
    ctx.fill();

    // 14 Slices: Crisp White alternating with HM Blue (#0032AA) & HM Red (#D72128)
    for (let i = 0; i < TOTAL_NUMBERS; i++) {
      const num = i + 1;
      const startAngle = rotation + i * SLICE_ANGLE;
      const endAngle = startAngle + SLICE_ANGLE;
      const isWhite = i % 2 === 1;
      const isRed = !isWhite && (i / 2) % 2 === 1;
      const isDrawn = state.settings.uniqueNumbers && drawnSet.has(num);

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, wheelRadius, startAngle, endAngle);
      ctx.closePath();

      if (isDrawn) {
        ctx.fillStyle = isWhite ? "#f2f3f9" : isRed ? "#efc1c3" : "#bac8eb";
      } else {
        ctx.fillStyle = isWhite ? "#ffffff" : isRed ? "#d72128" : "#0032aa";
      }
      ctx.fill();

      ctx.strokeStyle = "#e2e6f3";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Crisp radial number
      const midAngle = startAngle + SLICE_ANGLE / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(midAngle);
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.font = "700 28px 'Montserrat', sans-serif";
      if (isDrawn) {
        ctx.fillStyle = isWhite ? "#a0a8bd" : "rgba(255,255,255,0.8)";
      } else {
        ctx.fillStyle = isWhite ? "#0032aa" : "#ffffff";
      }
      ctx.fillText(String(num), wheelRadius - 26, 1);
      ctx.restore();
    }

    // Subtle 3D glossy studio lighting & inner bezel shadow on wheel face
    const glossGrad = ctx.createRadialGradient(
      cx - wheelRadius * 0.25,
      cy - wheelRadius * 0.28,
      wheelRadius * 0.05,
      cx,
      cy,
      wheelRadius
    );
    glossGrad.addColorStop(0, "rgba(255, 255, 255, 0.16)");
    glossGrad.addColorStop(0.58, "rgba(255, 255, 255, 0)");
    glossGrad.addColorStop(0.92, "rgba(0, 18, 66, 0.06)");
    glossGrad.addColorStop(1, "rgba(0, 18, 66, 0.22)");
    ctx.beginPath();
    ctx.arc(cx, cy, wheelRadius, 0, Math.PI * 2);
    ctx.fillStyle = glossGrad;
    ctx.fill();

    // Festive glowing gold division lights on the bezel
    for (let i = 0; i < TOTAL_NUMBERS; i++) {
      const pegAngle = rotation + i * SLICE_ANGLE;
      const px = cx + Math.cos(pegAngle) * (outerRadius - 7);
      const py = cy + Math.sin(pegAngle) * (outerRadius - 7);

      const halo = ctx.createRadialGradient(px, py, 0.5, px, py, 6.5);
      halo.addColorStop(0, "rgba(254, 240, 138, 0.95)");
      halo.addColorStop(0.5, "rgba(245, 197, 66, 0.45)");
      halo.addColorStop(1, "rgba(245, 197, 66, 0)");
      ctx.beginPath();
      ctx.arc(px, py, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = halo;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px, py, 2.8, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? "#fef08a" : "#ffffff";
      ctx.fill();
    }
  }

  function getNumberAtPointer(rotation) {
    const pointerAngle = -Math.PI / 2;
    let relative = (pointerAngle - rotation) % (Math.PI * 2);
    if (relative < 0) relative += Math.PI * 2;
    const index = Math.floor(relative / SLICE_ANGLE) % TOTAL_NUMBERS;
    return index + 1;
  }

  // ---------- Target Selection ----------
  function pickTargetNumber(playerName) {
    const drawnSet = new Set(state.history.map((h) => h.number));
    const assignment = findAssignmentForPlayer(playerName);

    if (assignment) {
      return { number: assignment.number, rigged: true, error: null };
    }

    const reservedByOthers = new Set(state.assignments.map((a) => a.number));
    let candidates = [];
    for (let n = 1; n <= TOTAL_NUMBERS; n++) {
      if (state.settings.uniqueNumbers && drawnSet.has(n)) continue;
      if (state.settings.reserveAssigned && reservedByOthers.has(n)) continue;
      candidates.push(n);
    }

    if (candidates.length === 0 && state.settings.reserveAssigned) {
      for (let n = 1; n <= TOTAL_NUMBERS; n++) {
        if (state.settings.uniqueNumbers && drawnSet.has(n)) continue;
        candidates.push(n);
      }
    }

    if (candidates.length === 0) {
      return {
        number: null,
        rigged: false,
        error: "Tất cả 14 số đã được quay hết. Vui lòng đặt lại lịch sử trong phần quản trị."
      };
    }

    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    return { number: picked, rigged: false, error: null };
  }

  // ---------- Spin Animation ----------
  function startSpin() {
    if (isSpinning) return;

    const rawName = selectedPlayer;
    if (!rawName) {
      formMessage.textContent = "Vui lòng chọn một người chơi trước khi quay.";
      return;
    }

    const pick = pickTargetNumber(rawName);
    if (pick.error) {
      formMessage.textContent = pick.error;
      return;
    }

    formMessage.textContent = "";
    isSpinning = true;
    spinBtn.disabled = true;
    spinBtnLabel.textContent = `Đang quay cho ${rawName}...`;
    centerSpinBtn.disabled = true;
    renderPlayerGrid();
    ensureAudio();

    const targetIndex = pick.number - 1;
    const jitter = (Math.random() - 0.5) * SLICE_ANGLE * 0.64;
    const desiredMod = ((-Math.PI / 2 - (targetIndex + 0.5) * SLICE_ANGLE + jitter) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const currentMod = ((currentRotation % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

    let delta = desiredMod - currentMod;
    if (delta <= 0) delta += Math.PI * 2;

    const extraTurns = 6 + Math.floor(Math.random() * 3);
    const totalDelta = extraTurns * Math.PI * 2 + delta;

    const startRot = currentRotation;
    const duration = 4600;
    const startTime = performance.now();
    let lastSegment = getNumberAtPointer(startRot);

    function frame(now) {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - t, 5);
      currentRotation = startRot + totalDelta * eased;

      drawWheel(currentRotation);

      const currentSeg = getNumberAtPointer(currentRotation);
      if (currentSeg !== lastSegment) {
        lastSegment = currentSeg;
        playTickSound();
        wheelPointer.classList.add("tick");
        setTimeout(() => wheelPointer.classList.remove("tick"), 60);
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        finishSpin(rawName, pick.number, pick.rigged);
      }
    }

    requestAnimationFrame(frame);
  }

  function finishSpin(playerName, winningNumber, rigged) {
    isSpinning = false;
    selectedPlayer = null;
    spinBtn.disabled = false;
    spinBtnLabel.textContent = "Quay số";
    centerSpinBtn.disabled = false;

    const record = {
      id: Date.now() + Math.random(),
      name: playerName,
      number: winningNumber,
      time: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      rigged
    };

    state.history.unshift(record);
    saveState();
    renderAll();

    latestWinnerName.textContent = playerName;
    latestWinnerNumber.textContent = String(winningNumber);
    latestResultBox.classList.remove("hidden");

    // Radiant light burst from the wheel
    if (wheelWinBurst) {
      wheelWinBurst.classList.remove("active");
      void wheelWinBurst.offsetWidth;
      wheelWinBurst.classList.add("active");
    }

    resultModalTitle.textContent = playerName;
    resultModalNumber.textContent = String(winningNumber);

    playSantaDelivery(() => {
      const dialogCard = resultModal.querySelector(".result-dialog");
      if (dialogCard) {
        dialogCard.classList.remove("animate-win");
        void dialogCard.offsetWidth;
        dialogCard.classList.add("animate-win");
      }
      resultModal.classList.remove("hidden");
      playWinSound();
      launchConfetti();
    });
  }

  function clearSantaDelivery() {
    if (deliveryRevealTimer) {
      clearTimeout(deliveryRevealTimer);
      deliveryRevealTimer = null;
    }
    if (deliveryEndTimer) {
      clearTimeout(deliveryEndTimer);
      deliveryEndTimer = null;
    }
    if (santaDeliveryOverlay) {
      santaDeliveryOverlay.classList.remove("is-playing");
      santaDeliveryOverlay.classList.add("hidden");
    }
  }

  function playSantaDelivery(onReveal) {
    clearSantaDelivery();

    if (!santaDeliveryOverlay || prefersReducedMotion) {
      onReveal();
      return;
    }

    playSleighBellsSound();
    santaDeliveryOverlay.classList.remove("hidden");
    void santaDeliveryOverlay.offsetWidth;
    santaDeliveryOverlay.classList.add("is-playing");

    deliveryRevealTimer = setTimeout(() => {
      deliveryRevealTimer = null;
      onReveal();
    }, 2280);

    deliveryEndTimer = setTimeout(() => {
      deliveryEndTimer = null;
      if (santaDeliveryOverlay) {
        santaDeliveryOverlay.classList.remove("is-playing");
        santaDeliveryOverlay.classList.add("hidden");
      }
    }, 3500);
  }

  // ---------- Festive Christmas Confetti (Red, Gold, Navy) ----------
  let confettiPieces = [];
  let confettiAnimating = false;

  function resizeConfetti() {
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }

  function spawnConfettiWave(count, yOffset = 0) {
    const colors = ["#d72128", "#f5c542", "#d4a017", "#0032aa", "#ffffff"];
    for (let i = 0; i < count; i++) {
      confettiPieces.push({
        x: Math.random() * confettiCanvas.width,
        y: -20 - yOffset - Math.random() * 180,
        w: 6 + Math.random() * 6,
        h: 10 + Math.random() * 7,
        color: colors[Math.floor(Math.random() * colors.length)],
        vx: (Math.random() - 0.5) * 5.2,
        vy: 3.2 + Math.random() * 4.8,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.22,
        isStar: Math.random() < 0.24,
        life: 1
      });
    }
  }

  function launchConfetti() {
    resizeConfetti();
    confettiPieces = [];
    spawnConfettiWave(110, 0);
    setTimeout(() => spawnConfettiWave(55, 40), 260);

    if (!confettiAnimating) {
      confettiAnimating = true;
      requestAnimationFrame(tickConfetti);
    }
  }

  function tickConfetti() {
    confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    let alive = 0;

    for (const p of confettiPieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.085;
      p.rot += p.vRot;
      if (p.y > confettiCanvas.height - 60) p.life -= 0.035;

      if (p.life > 0 && p.y < confettiCanvas.height + 40) {
        alive++;
        confettiCtx.save();
        confettiCtx.globalAlpha = Math.max(0, p.life);
        confettiCtx.translate(p.x, p.y);
        confettiCtx.rotate(p.rot);
        confettiCtx.fillStyle = p.color;
        if (p.isStar) {
          const r = p.w * 0.7;
          confettiCtx.beginPath();
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2;
            confettiCtx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            confettiCtx.lineTo(Math.cos(a + Math.PI / 4) * (r * 0.38), Math.sin(a + Math.PI / 4) * (r * 0.38));
          }
          confettiCtx.closePath();
          confettiCtx.fill();
        } else {
          confettiCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        confettiCtx.restore();
      }
    }

    if (alive > 0) {
      requestAnimationFrame(tickConfetti);
    } else {
      confettiAnimating = false;
      confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    }
  }

  // ---------- Layered Christmas Snowfall (Detailed Crystals + Twinkling Stars) ----------
  let snowflakes = [];
  let snowStars = [];
  let snowSprites = [];
  let snowRafId = null;
  let snowWindPhase = 0;
  const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function createSnowflakeSprite(variant) {
    const s = 48;
    const c = document.createElement("canvas");
    c.width = s;
    c.height = s;
    const g = c.getContext("2d");
    const cx = s / 2;
    const cy = s / 2;

    if (variant === 0) {
      // Soft bokeh snow orb
      const grad = g.createRadialGradient(cx, cy, 1, cx, cy, 16);
      grad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
      grad.addColorStop(0.45, "rgba(186, 212, 255, 0.72)");
      grad.addColorStop(1, "rgba(147, 184, 248, 0)");
      g.fillStyle = grad;
      g.beginPath();
      g.arc(cx, cy, 16, 0, Math.PI * 2);
      g.fill();
      return c;
    }

    // Detailed 6-arm crystalline snowflake
    g.translate(cx, cy);
    g.strokeStyle = variant === 1 ? "#6f9be8" : "#89b0f2";
    g.fillStyle = "#ffffff";
    g.lineCap = "round";
    g.lineJoin = "round";
    g.shadowColor = "rgba(0, 50, 170, 0.14)";
    g.shadowBlur = 4;

    const armLen = variant === 1 ? 18 : 16;
    g.lineWidth = variant === 1 ? 1.8 : 1.5;

    for (let i = 0; i < 6; i++) {
      g.save();
      g.rotate((Math.PI / 3) * i);

      // Main branch
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -armLen);
      g.stroke();

      // Upper V-branch
      const b1 = armLen * 0.66;
      const len1 = armLen * 0.34;
      g.beginPath();
      g.moveTo(-len1 * 0.75, -(b1 + len1 * 0.65));
      g.lineTo(0, -b1);
      g.lineTo(len1 * 0.75, -(b1 + len1 * 0.65));
      g.stroke();

      // Lower V-branch
      const b2 = armLen * 0.38;
      const len2 = armLen * 0.28;
      g.beginPath();
      g.moveTo(-len2 * 0.8, -(b2 + len2 * 0.6));
      g.lineTo(0, -b2);
      g.lineTo(len2 * 0.8, -(b2 + len2 * 0.6));
      g.stroke();

      // Diamond tip for variant 2
      if (variant === 2) {
        g.beginPath();
        g.arc(0, -armLen, 1.8, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }

      g.restore();
    }

    // Center crystal hex
    g.beginPath();
    g.arc(0, 0, 2.4, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    return c;
  }

  function ensureSnowSprites() {
    if (snowSprites.length > 0) return;
    snowSprites = [
      createSnowflakeSprite(0),
      createSnowflakeSprite(1),
      createSnowflakeSprite(2)
    ];
  }

  function resizeSnow() {
    if (!snowCanvas) return;
    snowCanvas.width = window.innerWidth;
    snowCanvas.height = window.innerHeight;
  }

  function makeSnowflake(randomY = false) {
    // 3 depth layers: 0 = far, 1 = mid, 2 = near
    const depth = Math.random() < 0.45 ? 0 : Math.random() < 0.78 ? 1 : 2;
    const sizeByDepth = [10 + Math.random() * 6, 15 + Math.random() * 9, 22 + Math.random() * 10];
    const speedByDepth = [0.45 + Math.random() * 0.45, 0.85 + Math.random() * 0.6, 1.35 + Math.random() * 0.75];
    const opacityByDepth = [0.35 + Math.random() * 0.22, 0.55 + Math.random() * 0.25, 0.68 + Math.random() * 0.24];

    return {
      x: Math.random() * (snowCanvas.width + 80) - 40,
      y: randomY ? Math.random() * snowCanvas.height : -30 - Math.random() * 40,
      size: sizeByDepth[depth],
      speedY: speedByDepth[depth],
      driftAmp: 0.25 + depth * 0.22 + Math.random() * 0.25,
      phase: Math.random() * Math.PI * 2,
      phaseSpeed: 0.008 + Math.random() * 0.012,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * (0.012 + depth * 0.006),
      opacity: opacityByDepth[depth],
      spriteIdx: depth === 0 && Math.random() < 0.65 ? 0 : Math.random() < 0.5 ? 1 : 2
    };
  }

  function initSnowflakes() {
    if (!snowCanvas) return;
    ensureSnowSprites();
    resizeSnow();
    const count = Math.min(58, Math.max(30, Math.floor(window.innerWidth / 26)));
    snowflakes = Array.from({ length: count }, () => makeSnowflake(true));
    snowStars = Array.from({ length: 14 }, () => ({
      x: Math.random() * snowCanvas.width,
      y: Math.random() * snowCanvas.height,
      size: 5 + Math.random() * 6,
      phase: Math.random() * Math.PI * 2,
      speed: 0.02 + Math.random() * 0.025
    }));
  }

  function tickSnow() {
    if (!snowCtx || prefersReducedMotion) {
      snowRafId = null;
      return;
    }
    snowCtx.clearRect(0, 0, snowCanvas.width, snowCanvas.height);

    // Random twinkling snow stars in background
    for (const st of snowStars) {
      st.phase += st.speed;
      const alpha = Math.max(0, Math.sin(st.phase)) * 0.65;
      if (alpha > 0.04) {
        snowCtx.save();
        snowCtx.globalAlpha = alpha;
        snowCtx.translate(st.x, st.y);
        snowCtx.fillStyle = "#e8be42";
        const r = st.size;
        snowCtx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          snowCtx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          snowCtx.lineTo(Math.cos(a + Math.PI / 4) * (r * 0.28), Math.sin(a + Math.PI / 4) * (r * 0.28));
        }
        snowCtx.closePath();
        snowCtx.fill();
        snowCtx.restore();
      } else if (st.phase > Math.PI * 2) {
        st.phase = 0;
        st.x = Math.random() * snowCanvas.width;
        st.y = Math.random() * snowCanvas.height;
      }
    }

    snowWindPhase += 0.004;
    const wind = Math.sin(snowWindPhase) * 0.45;

    for (let i = 0; i < snowflakes.length; i++) {
      const f = snowflakes[i];
      f.phase += f.phaseSpeed;
      f.rot += f.vRot;
      f.x += wind + Math.sin(f.phase) * f.driftAmp;
      f.y += f.speedY;

      if (f.y > snowCanvas.height + 36) {
        snowflakes[i] = makeSnowflake(false);
        continue;
      }
      if (f.x > snowCanvas.width + 36) f.x = -36;
      if (f.x < -36) f.x = snowCanvas.width + 36;

      snowCtx.save();
      snowCtx.globalAlpha = f.opacity;
      snowCtx.translate(f.x, f.y);
      snowCtx.rotate(f.rot);
      const half = f.size / 2;
      snowCtx.drawImage(snowSprites[f.spriteIdx], -half, -half, f.size, f.size);
      snowCtx.restore();
    }

    snowRafId = requestAnimationFrame(tickSnow);
  }

  function startSnow() {
    if (!snowCtx) return;
    if (snowflakes.length === 0) initSnowflakes();
    if (!snowRafId) snowRafId = requestAnimationFrame(tickSnow);
  }

  // ---------- UI Rendering ----------
  function renderPlayerGrid() {
    const spunMap = new Map();
    for (let i = state.history.length - 1; i >= 0; i--) {
      spunMap.set(normalizeName(state.history[i].name), state.history[i].number);
    }

    if (selectedPlayer && state.settings.uniqueNumbers && spunMap.has(normalizeName(selectedPlayer))) {
      selectedPlayer = null;
    }

    playerGrid.innerHTML = PLAYERS.map((name) => {
      const spunNum = spunMap.get(normalizeName(name));
      const isDone = state.settings.uniqueNumbers && spunNum !== undefined;
      const isSelected = selectedPlayer === name && !isDone;
      const cls = isDone ? "done" : isSelected ? "selected" : "";
      return `
        <button
          type="button"
          class="player-chip ${cls}"
          data-player="${escapeHtml(name)}"
          ${isDone || isSpinning ? "disabled" : ""}
          aria-pressed="${isSelected}"
        >
          <span class="player-chip-name">${escapeHtml(name)}</span>
          ${isDone ? `<span class="player-chip-num">${spunNum}</span>` : ""}
        </button>
      `;
    }).join("");

    if (!isSpinning) {
      spinBtnLabel.textContent = selectedPlayer ? `Quay số cho ${selectedPlayer}` : "Quay số";
    }
  }

  function renderPublicHistory() {
    historyCount.textContent = `${state.history.length} lượt`;
    clearPublicHistoryBtn.classList.toggle("hidden", state.history.length === 0);

    const drawnSet = new Set(state.history.map((h) => h.number));
    const remaining = state.settings.uniqueNumbers ? TOTAL_NUMBERS - drawnSet.size : TOTAL_NUMBERS;
    if (remainingBadge) {
      remainingBadge.textContent = state.settings.uniqueNumbers
        ? `Còn ${Math.max(0, remaining)} / ${TOTAL_NUMBERS} số`
        : `Quay lặp 1–${TOTAL_NUMBERS}`;
    }

    if (state.history.length === 0) {
      latestResultBox.classList.add("hidden");
      publicHistoryList.innerHTML = `
        <li class="empty-gift-state">
          <img src="assets/gift-box.png" alt="Hộp quà Giáng sinh" class="empty-gift-img" />
          <span class="empty-gift-title">Chưa có lượt quay nào</span>
          <span class="empty-gift-sub">Chọn người chơi và quay để nhận số may mắn nhé!</span>
        </li>
      `;
      return;
    }

    const latest = state.history[0];
    latestWinnerName.textContent = latest.name;
    latestWinnerNumber.textContent = String(latest.number);
    latestResultBox.classList.remove("hidden");

    publicHistoryList.innerHTML = state.history
      .map(
        (item) => `
        <li class="history-item">
          <div class="history-item-left">
            <img src="assets/gift-box.png" alt="" class="history-item-gift" aria-hidden="true" />
            <div class="history-item-info">
              <div class="history-item-name">${escapeHtml(item.name)}</div>
              <div class="history-item-time">${escapeHtml(item.time)}</div>
            </div>
          </div>
          <div class="history-item-right">
            <span class="num-pill">${item.number}</span>
            <button class="row-remove-btn" type="button" data-remove-history-id="${item.id}" title="Xóa lượt này để quay lại" aria-label="Xóa lượt quay">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </div>
        </li>
      `
      )
      .join("");
  }

  function renderAdminPanel() {
    const prevPlayerVal = assignPlayerSelect.value;
    assignPlayerSelect.innerHTML = PLAYERS.map((name) => {
      const assigned = findAssignmentForPlayer(name);
      const label = assigned ? `${name} (đang gán số ${assigned.number})` : name;
      return `<option value="${escapeHtml(name)}">${escapeHtml(label)}</option>`;
    }).join("");
    if (prevPlayerVal && PLAYERS.includes(prevPlayerVal)) {
      assignPlayerSelect.value = prevPlayerVal;
    }

    if (assignNumberSelect.options.length === 0) {
      for (let i = 1; i <= TOTAL_NUMBERS; i++) {
        const opt = document.createElement("option");
        opt.value = String(i);
        opt.textContent = `Số ${i}`;
        assignNumberSelect.appendChild(opt);
      }
    }

    assignedCount.textContent = String(state.assignments.length);
    if (state.assignments.length === 0) {
      assignmentList.innerHTML = `<li class="empty-note">Chưa gán số cho người chơi nào.</li>`;
    } else {
      assignmentList.innerHTML = state.assignments
        .map((a) => {
          const hasSpun = state.history.some(
            (h) => normalizeName(h.name) === normalizeName(a.name) && h.number === a.number
          );
          return `
            <li class="admin-row">
              <div class="admin-row-left">
                <span class="num-pill">${a.number}</span>
                <span class="admin-row-name">${escapeHtml(a.name)}</span>
                <span class="tag ${hasSpun ? "tag-green" : "tag-amber"}">${hasSpun ? "Đã quay" : "Chờ quay"}</span>
              </div>
              <button class="delete-btn" type="button" data-delete-id="${a.id}">Xóa</button>
            </li>
          `;
        })
        .join("");
    }

    const drawnMap = new Map();
    for (let i = state.history.length - 1; i >= 0; i--) {
      drawnMap.set(state.history[i].number, state.history[i].name);
    }
    const assignedMap = new Map();
    for (const a of state.assignments) {
      assignedMap.set(a.number, a.name);
    }

    let boardHtml = "";
    for (let n = 1; n <= TOTAL_NUMBERS; n++) {
      const winner = drawnMap.get(n);
      const assignee = assignedMap.get(n);
      let cls = "";
      let ownerText = "Trống";
      if (winner) {
        cls = "drawn";
        ownerText = winner;
      } else if (assignee) {
        cls = "reserved";
        ownerText = `Gán: ${assignee}`;
      }
      boardHtml += `
        <div class="board-cell ${cls}">
          <span class="board-num">${n}</span>
          <span class="board-owner" title="${escapeHtml(ownerText)}">${escapeHtml(ownerText)}</span>
        </div>
      `;
    }
    numberBoardGrid.innerHTML = boardHtml;

    settingUniqueNumbers.checked = state.settings.uniqueNumbers;
    settingReserveAssigned.checked = state.settings.reserveAssigned;
    settingPinInput.value = state.settings.adminPin || "";

    if (state.history.length === 0) {
      adminHistoryList.innerHTML = `<li class="empty-note">Chưa có lịch sử quay.</li>`;
    } else {
      adminHistoryList.innerHTML = state.history
        .map(
          (item) => `
          <li class="admin-row">
            <div class="admin-row-left">
              <span class="num-pill">${item.number}</span>
              <div class="history-item-info">
                <div class="admin-row-name">${escapeHtml(item.name)}</div>
                <div class="history-item-time">${escapeHtml(item.time)}</div>
              </div>
            </div>
            <span class="tag ${item.rigged ? "tag-amber" : "tag-neutral"}">
              ${item.rigged ? "Gán sẵn" : "Ngẫu nhiên"}
            </span>
          </li>
        `
        )
        .join("");
    }
  }

  function renderSoundButton() {
    iconSoundOn.classList.toggle("hidden", !state.settings.soundEnabled);
    iconSoundOff.classList.toggle("hidden", state.settings.soundEnabled);
  }

  function renderAll() {
    drawWheel(currentRotation);
    renderPlayerGrid();
    renderPublicHistory();
    renderAdminPanel();
    renderSoundButton();
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // ---------- Admin Access ----------
  function requestOpenAdmin() {
    if (!state.settings.adminPin || adminUnlocked) {
      openAdminModal();
      return;
    }
    pinInput.value = "";
    pinError.textContent = "";
    pinModal.classList.remove("hidden");
    setTimeout(() => pinInput.focus(), 50);
  }

  function openAdminModal() {
    renderAdminPanel();
    adminModal.classList.remove("hidden");
  }

  let secretClicks = 0;
  let secretTimer = null;
  secretAdminTrigger.addEventListener("click", () => {
    secretClicks++;
    clearTimeout(secretTimer);
    if (secretClicks >= 3) {
      secretClicks = 0;
      requestOpenAdmin();
    } else {
      secretTimer = setTimeout(() => {
        secretClicks = 0;
      }, 1500);
    }
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "a") {
      e.preventDefault();
      requestOpenAdmin();
    } else if (e.key === "Escape") {
      clearSantaDelivery();
      resultModal.classList.add("hidden");
      pinModal.classList.add("hidden");
      adminModal.classList.add("hidden");
    }
  });

  // ---------- Event Listeners ----------
  playerGrid.addEventListener("click", (e) => {
    if (isSpinning) return;
    const chip = e.target.closest("[data-player]");
    if (!chip || chip.disabled) return;
    const name = chip.dataset.player;
    selectedPlayer = selectedPlayer === name ? null : name;
    formMessage.textContent = "";
    renderPlayerGrid();
  });

  spinForm.addEventListener("submit", (e) => {
    e.preventDefault();
    startSpin();
  });

  centerSpinBtn.addEventListener("click", () => {
    startSpin();
  });

  soundToggleBtn.addEventListener("click", () => {
    state.settings.soundEnabled = !state.settings.soundEnabled;
    saveState();
    renderSoundButton();
  });

  function closeResultAndResetInput() {
    resultModal.classList.add("hidden");
  }

  closeResultModalBtn.addEventListener("click", closeResultAndResetInput);
  resultModal.addEventListener("click", (e) => {
    if (e.target === resultModal) closeResultAndResetInput();
  });

  pinForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (pinInput.value.trim() === state.settings.adminPin) {
      adminUnlocked = true;
      pinModal.classList.add("hidden");
      openAdminModal();
    } else {
      pinError.textContent = "Mã PIN không đúng.";
      pinInput.select();
    }
  });

  closePinModalBtn.addEventListener("click", () => pinModal.classList.add("hidden"));
  cancelPinBtn.addEventListener("click", () => pinModal.classList.add("hidden"));

  closeAdminModalBtn.addEventListener("click", () => adminModal.classList.add("hidden"));
  adminModal.addEventListener("click", (e) => {
    if (e.target === adminModal) adminModal.classList.add("hidden");
  });

  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      document.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".tab-panel").forEach((panel) => {
        panel.classList.toggle("active", panel.id === `tab-${target}`);
      });
    });
  });

  assignForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = assignPlayerSelect.value;
    const number = Number(assignNumberSelect.value);

    if (!name) {
      assignError.textContent = "Vui lòng chọn người chơi.";
      return;
    }

    const norm = normalizeName(name);
    const existingIdx = state.assignments.findIndex((a) => normalizeName(a.name) === norm);

    const numberTakenBy = state.assignments.find(
      (a, idx) => a.number === number && idx !== existingIdx
    );
    if (state.settings.uniqueNumbers && numberTakenBy) {
      assignError.textContent = `Số ${number} đang được gán cho "${numberTakenBy.name}".`;
      return;
    }

    assignError.textContent = "";
    if (existingIdx >= 0) {
      state.assignments[existingIdx] = { ...state.assignments[existingIdx], name, number };
    } else {
      state.assignments.push({ id: String(Date.now() + Math.random()), name, number });
    }

    saveState();
    renderAll();
  });

  assignmentList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-delete-id]");
    if (!btn) return;
    const id = btn.dataset.deleteId;
    state.assignments = state.assignments.filter((a) => a.id !== id);
    saveState();
    renderAll();
  });

  clearAssignmentsBtn.addEventListener("click", () => {
    if (state.assignments.length === 0) return;
    if (!confirm("Xóa toàn bộ danh sách gán số?")) return;
    state.assignments = [];
    saveState();
    renderAll();
  });

  settingUniqueNumbers.addEventListener("change", () => {
    state.settings.uniqueNumbers = settingUniqueNumbers.checked;
    saveState();
    renderAll();
  });

  settingReserveAssigned.addEventListener("change", () => {
    state.settings.reserveAssigned = settingReserveAssigned.checked;
    saveState();
    renderAll();
  });

  savePinBtn.addEventListener("click", () => {
    state.settings.adminPin = settingPinInput.value.trim();
    saveState();
    savePinBtn.textContent = "Đã lưu";
    setTimeout(() => {
      savePinBtn.textContent = "Lưu";
    }, 1200);
  });

  function resetAllHistory() {
    if (isSpinning || state.history.length === 0) return;
    if (!confirm("Xóa toàn bộ lịch sử quay để quay lại từ đầu?")) return;
    state.history = [];
    formMessage.textContent = "";
    saveState();
    renderAll();
  }

  clearPublicHistoryBtn.addEventListener("click", resetAllHistory);

  publicHistoryList.addEventListener("click", (e) => {
    if (isSpinning) return;
    const btn = e.target.closest("[data-remove-history-id]");
    if (!btn) return;
    const id = btn.dataset.removeHistoryId;
    state.history = state.history.filter((h) => String(h.id) !== id);
    formMessage.textContent = "";
    saveState();
    renderAll();
  });

  resetHistoryBtn.addEventListener("click", resetAllHistory);

  window.addEventListener("resize", () => {
    resizeConfetti();
    resizeSnow();
  });

  // ---------- Init ----------
  renderAll();
  startSnow();

  // Hide brand splash loader cleanly
  const splashLoader = document.getElementById("splashLoader");
  if (splashLoader) {
    setTimeout(() => {
      splashLoader.classList.add("is-done");
      setTimeout(() => splashLoader.remove(), 450);
    }, 1050);
  }

  if (new URLSearchParams(window.location.search).get("admin") === "1") {
    requestOpenAdmin();
  }
})();
