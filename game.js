"use strict";

const CANVAS_WIDTH = 1000;
const CANVAS_HEIGHT = 600;
const LEVEL_ONE_GEAR_TARGET = 2;
const LEVEL_TWO_GEAR_TARGET = 2;
const LEVEL_TWO_MAX_PRESSURE = 100;
const LEVEL_TWO_MAX_COUNTERWEIGHT_DAMAGE = 3;
const STAR_POSITIONS = [
  [74, 61, 1.4], [151, 108, 1], [224, 52, 1.2], [294, 123, 1.1],
  [365, 72, 1.5], [433, 45, 0.9], [516, 94, 1.2], [589, 54, 1],
  [655, 123, 1.3], [731, 57, 0.9], [849, 82, 1.2], [928, 48, 1.1],
  [937, 155, 0.8], [112, 177, 0.9], [278, 177, 0.8], [812, 169, 1]
];

// Canvas references are initialized when the page is ready.
let canvas;
let context;
let levelOverlay;
let levelKicker;
let levelTitle;
let levelObjective;
let levelInstructions;
let levelActionButton;
let levelSecondaryActionButton;

// Keep shared runtime values together for future gameplay systems.
const gameState = {
  isRunning: false,
  animationFrameId: null,
  elapsedTime: 0,
  frameCount: 0,
  lastFrameTime: 0,
  fogOffset: 0,
  activeLevel: 1,
  input: {
    spaceHeld: false
  },
  flash: {
    duration: 0.28,
    remaining: 0,
    cooldownDuration: 1.2,
    cooldownRemaining: 0,
    feedback: "",
    feedbackRemaining: 0
  },
  levelOne: {
    status: "introduction",
    readyRemaining: 0,
    requiredGearCount: LEVEL_ONE_GEAR_TARGET,
    completedGearIds: []
  },
  levelTwo: {
    status: "introduction",
    readyRemaining: 0,
    elapsedTime: 0,
    requiredGearCount: LEVEL_TWO_GEAR_TARGET,
    completedGearIds: [],
    pressure: 0,
    maxPressure: LEVEL_TWO_MAX_PRESSURE,
    pressureMessage: "",
    pressureMessageRemaining: 0,
    failureReason: ""
  }
};

// Scene objects are kept separate from drawing code for future gameplay work.
const gameObjects = {
  tablet: {
    x: 500,
    y: 476,
    width: 400,
    height: 155
  },
  nodes: [
    { id: "node-one", label: "NODE I", x: 424, y: 478, radius: 8, color: "#e5c779" },
    { id: "node-two", label: "NODE II", x: 576, y: 478, radius: 8, color: "#8fd5a3" }
  ],
  gears: [
    {
      id: "gear-one",
      x: 424,
      y: 478,
      radius: 36,
      toothCount: 12,
      rotationAngle: 0,
      baseRotationSpeed: 0.45,
      rotationSpeed: 0.45,
      rotationDirection: "clockwise",
      safeGapAngle: Math.PI / 2,
      baseSafeAngleTolerance: 0.22,
      safeAngleTolerance: 0.22,
      nodeId: "node-one",
      shutterDiscId: "shutter-one",
      isInSafeWindow: false,
      freezeDuration: 2.5,
      freezeRemaining: 0,
      isFrozen: false
    },
    {
      id: "gear-two",
      x: 576,
      y: 478,
      radius: 36,
      toothCount: 12,
      rotationAngle: 0,
      baseRotationSpeed: 0.32,
      rotationSpeed: 0.32,
      rotationDirection: "counterclockwise",
      safeGapAngle: Math.PI * 1.5,
      baseSafeAngleTolerance: 0.22,
      safeAngleTolerance: 0.22,
      nodeId: "node-two",
      shutterDiscId: "shutter-two",
      isInSafeWindow: false,
      freezeDuration: 2.5,
      freezeRemaining: 0,
      isFrozen: false
    }
  ],
  shutterDiscs: [
    { id: "shutter-one", x: 424, y: 478, radius: 23, rotationAngle: 0, rotationSpeed: 0, slitCount: 3, apertureAngle: Math.PI / 3 },
    { id: "shutter-two", x: 576, y: 478, radius: 23, rotationAngle: 0, rotationSpeed: 0, slitCount: 3, apertureAngle: Math.PI / 3 }
  ],
  counterweights: [
    {
      id: "counterweight-one",
      x: 255,
      y: 370,
      radius: 24,
      minX: 120,
      maxX: 880,
      baseSpeed: 88,
      direction: 1,
      damage: 0,
      maxDamage: LEVEL_TWO_MAX_COUNTERWEIGHT_DAMAGE,
      impactFlash: 0
    },
    {
      id: "counterweight-two",
      x: 745,
      y: 397,
      radius: 22,
      minX: 120,
      maxX: 880,
      baseSpeed: 102,
      direction: -1,
      damage: 0,
      maxDamage: LEVEL_TWO_MAX_COUNTERWEIGHT_DAMAGE,
      impactFlash: 0
    }
  ]
};

function initializeGame() {
  canvas = document.getElementById("game-canvas");

  if (!canvas) {
    throw new Error("The game canvas could not be found.");
  }

  context = canvas.getContext("2d");

  if (!context) {
    throw new Error("A 2D canvas rendering context is not available.");
  }

  levelOverlay = document.getElementById("level-overlay");
  levelKicker = document.getElementById("level-kicker");
  levelTitle = document.getElementById("level-title");
  levelObjective = document.getElementById("level-objective");
  levelInstructions = document.getElementById("level-instructions");
  levelActionButton = document.getElementById("level-action");
  levelSecondaryActionButton = document.getElementById("level-secondary-action");

  if (!levelOverlay || !levelKicker || !levelTitle || !levelObjective || !levelInstructions ||
      !levelActionButton || !levelSecondaryActionButton) {
    throw new Error("The level interface could not be initialized.");
  }

  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  document.addEventListener("keydown", handleKeyDown);
  document.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", handleWindowBlur);
  levelActionButton.addEventListener("click", handleLevelPrimaryAction);
  levelSecondaryActionButton.addEventListener("click", handleLevelSecondaryAction);
  initializeLevelOne();
  gameState.isRunning = true;
  gameState.lastFrameTime = performance.now();
  gameState.animationFrameId = requestAnimationFrame(gameLoop);
}

function gameLoop(timestamp) {
  if (!gameState.isRunning) {
    return;
  }

  updateGame(timestamp);
  renderGame();
  gameState.animationFrameId = requestAnimationFrame(gameLoop);
}

function updateGame(timestamp) {
  const deltaTime = timestamp - gameState.lastFrameTime;

  gameState.elapsedTime += deltaTime;
  gameState.fogOffset = (gameState.elapsedTime * 0.008) % 1200;
  gameState.frameCount += 1;
  gameState.lastFrameTime = timestamp;

  const deltaSeconds = deltaTime / 1000;
  updateFlashState(deltaSeconds);
  if (gameState.activeLevel === 1) {
    updateLevelOne(deltaSeconds);
  } else {
    updateLevelTwo(deltaSeconds);
  }
}

function renderGame() {
  context.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawNightSky();
  drawDistantMountains();
  drawImperialPavilion();
  drawGardenSilhouettes();
  drawReflectingPool();
  drawStoneTerrace();
  drawFog();
  drawGardenLanterns();
  drawForegroundPlants();
  if (gameState.activeLevel === 2) {
    drawCounterweights();
  }
  drawJadeTablet(gameObjects.tablet);
  drawStroboscopeAssembly();
  drawFlashEffect();
  drawLevelTwoTargetFog();
  drawGameHud();
  drawLevelTwoFeedback();
}

function drawNightSky() {
  const skyGradient = context.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  skyGradient.addColorStop(0, "#101c2a");
  skyGradient.addColorStop(0.52, "#1c3032");
  skyGradient.addColorStop(1, "#344034");
  context.fillStyle = skyGradient;
  context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const horizonGlow = context.createRadialGradient(520, 325, 10, 520, 325, 430);
  horizonGlow.addColorStop(0, "rgba(172, 157, 105, 0.18)");
  horizonGlow.addColorStop(1, "rgba(172, 157, 105, 0)");
  context.fillStyle = horizonGlow;
  context.fillRect(0, 0, CANVAS_WIDTH, 500);

  STAR_POSITIONS.forEach(function (star, index) {
    const twinkle = 0.55 + Math.sin(gameState.elapsedTime * 0.001 + index) * 0.2;
    context.globalAlpha = twinkle;
    context.fillStyle = "#e9e2c2";
    context.beginPath();
    context.arc(star[0], star[1], star[2], 0, Math.PI * 2);
    context.fill();
  });
  context.globalAlpha = 1;

  const moonGlow = context.createRadialGradient(770, 126, 4, 770, 126, 100);
  moonGlow.addColorStop(0, "rgba(221, 213, 164, 0.24)");
  moonGlow.addColorStop(1, "rgba(221, 213, 164, 0)");
  context.fillStyle = moonGlow;
  context.fillRect(660, 16, 220, 220);

  context.fillStyle = "#d9d3b1";
  context.beginPath();
  context.arc(770, 126, 20, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "rgba(129, 133, 111, 0.24)";
  context.beginPath();
  context.arc(763, 119, 4, 0, Math.PI * 2);
  context.arc(778, 133, 3, 0, Math.PI * 2);
  context.fill();
}

function drawDistantMountains() {
  drawPolygon(
    [[0, 305], [92, 250], [169, 286], [260, 224], [363, 301], [454, 259],
      [538, 304], [643, 237], [760, 298], [858, 246], [1000, 309], [1000, 402], [0, 402]],
    "#203133"
  );
  drawPolygon(
    [[0, 326], [126, 287], [226, 324], [344, 268], [468, 328], [566, 286],
      [678, 332], [813, 276], [928, 326], [1000, 301], [1000, 412], [0, 412]],
    "#263832"
  );

  context.fillStyle = "rgba(193, 184, 137, 0.14)";
  context.fillRect(0, 335, CANVAS_WIDTH, 2);
}

function drawImperialPavilion() {
  // The pavilion sits behind the garden and terrace to establish depth.
  drawPolygon([[365, 306], [635, 306], [665, 367], [335, 367]], "#27312b");
  drawPolygon([[382, 282], [618, 282], [618, 349], [382, 349]], "#182728");

  context.fillStyle = "#a18f61";
  context.globalAlpha = 0.58;
  context.fillRect(390, 285, 8, 72);
  context.fillRect(602, 285, 8, 72);
  context.fillRect(431, 290, 6, 62);
  context.fillRect(563, 290, 6, 62);
  context.globalAlpha = 1;

  const doorwayGlow = context.createRadialGradient(500, 324, 4, 500, 324, 100);
  doorwayGlow.addColorStop(0, "rgba(190, 156, 83, 0.24)");
  doorwayGlow.addColorStop(1, "rgba(190, 156, 83, 0)");
  context.fillStyle = doorwayGlow;
  context.fillRect(400, 278, 200, 105);

  context.fillStyle = "#111d1d";
  context.beginPath();
  context.moveTo(468, 352);
  context.lineTo(468, 326);
  context.quadraticCurveTo(500, 286, 532, 326);
  context.lineTo(532, 352);
  context.closePath();
  context.fill();

  drawRoof([[326, 285], [365, 259], [500, 248], [635, 259], [674, 285], [646, 281], [500, 270], [354, 281]]);
  drawRoof([[385, 253], [410, 234], [500, 225], [590, 234], [615, 253], [594, 250], [500, 240], [406, 250]]);

  context.strokeStyle = "rgba(194, 169, 105, 0.62)";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(366, 285);
  context.lineTo(634, 285);
  context.moveTo(410, 253);
  context.lineTo(590, 253);
  context.stroke();
}

function drawRoof(points) {
  drawPolygon(points, "#171f20");
  context.strokeStyle = "rgba(173, 151, 96, 0.72)";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index += 1) {
    context.lineTo(points[index][0], points[index][1]);
  }
  context.closePath();
  context.stroke();
}

function drawGardenSilhouettes() {
  drawTree(74, 374, 1.25);
  drawTree(925, 375, 1.15);
  drawTree(244, 383, 0.68);
  drawTree(754, 384, 0.72);

  context.fillStyle = "#172824";
  context.beginPath();
  context.ellipse(500, 385, 355, 45, 0, 0, Math.PI * 2);
  context.fill();

  // Small jade garden lights punctuate the distant terrace.
  drawSmallGardenLight(300, 385);
  drawSmallGardenLight(700, 385);
}

function drawTree(x, baseY, scale) {
  context.save();
  context.translate(x, baseY);
  context.scale(scale, scale);
  context.fillStyle = "#172520";
  context.beginPath();
  context.moveTo(-9, 0);
  context.lineTo(-3, -96);
  context.lineTo(4, -124);
  context.lineTo(10, -95);
  context.lineTo(14, 0);
  context.closePath();
  context.fill();

  const foliage = [
    [-28, -105, 34, 24], [5, -127, 39, 28], [31, -98, 36, 24],
    [-2, -82, 45, 22], [-39, -82, 28, 19], [40, -75, 27, 18]
  ];
  foliage.forEach(function (leaf, index) {
    context.fillStyle = index % 2 === 0 ? "#1d3028" : "#22372c";
    context.beginPath();
    context.ellipse(leaf[0], leaf[1], leaf[2], leaf[3], 0, 0, Math.PI * 2);
    context.fill();
  });
  context.restore();
}

function drawSmallGardenLight(x, y) {
  context.fillStyle = "rgba(170, 155, 94, 0.18)";
  context.beginPath();
  context.arc(x, y - 16, 18, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#a99a6a";
  context.fillRect(x - 6, y - 22, 12, 14);
  context.fillStyle = "#29342b";
  context.fillRect(x - 9, y - 24, 18, 3);
  context.fillRect(x - 8, y - 8, 16, 3);
}

function drawReflectingPool() {
  const waterGradient = context.createLinearGradient(0, 365, 0, 445);
  waterGradient.addColorStop(0, "#1b3433");
  waterGradient.addColorStop(1, "#101f22");
  context.fillStyle = waterGradient;
  context.beginPath();
  context.moveTo(300, 366);
  context.lineTo(700, 366);
  context.lineTo(800, 438);
  context.lineTo(200, 438);
  context.closePath();
  context.fill();
  context.strokeStyle = "rgba(160, 174, 137, 0.38)";
  context.lineWidth = 2;
  context.stroke();

  context.strokeStyle = "rgba(176, 190, 153, 0.2)";
  context.lineWidth = 1;
  for (let index = 0; index < 6; index += 1) {
    const y = 382 + index * 9;
    const halfWidth = 40 + index * 22;
    context.beginPath();
    context.moveTo(500 - halfWidth, y);
    context.lineTo(500 + halfWidth, y);
    context.stroke();
  }
}

function drawStoneTerrace() {
  const floorGradient = context.createLinearGradient(0, 410, 0, CANVAS_HEIGHT);
  floorGradient.addColorStop(0, "#59604d");
  floorGradient.addColorStop(0.18, "#424b3d");
  floorGradient.addColorStop(1, "#252f2b");
  context.fillStyle = floorGradient;
  context.fillRect(0, 410, CANVAS_WIDTH, 190);

  drawPolygon([[112, 405], [888, 405], [973, 600], [27, 600]], "#59604d");
  drawPolygon([[112, 405], [888, 405], [915, 430], [85, 430]], "#7b785b");
  drawPolygon([[85, 430], [915, 430], [940, 461], [60, 461]], "#424b3d");
  drawPolygon([[60, 461], [940, 461], [955, 483], [45, 483]], "#756f52");
  drawPolygon([[45, 483], [955, 483], [955, 600], [45, 600]], "#374239");

  context.strokeStyle = "rgba(191, 176, 126, 0.27)";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(85, 430);
  context.lineTo(915, 430);
  context.moveTo(60, 461);
  context.lineTo(940, 461);
  context.moveTo(45, 483);
  context.lineTo(955, 483);
  context.stroke();

  // Perspective seams make the paving stones read as a broad terrace.
  context.strokeStyle = "rgba(12, 23, 21, 0.48)";
  context.lineWidth = 2;
  [115, 245, 375, 500, 625, 755, 885].forEach(function (x) {
    context.beginPath();
    context.moveTo(500 + (x - 500) * 0.77, 430);
    context.lineTo(x, 600);
    context.stroke();
  });
  [512, 548, 583].forEach(function (y) {
    context.beginPath();
    context.moveTo(45, y);
    context.lineTo(955, y);
    context.stroke();
  });

  context.strokeStyle = "rgba(193, 177, 126, 0.26)";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(0, 598);
  context.lineTo(1000, 598);
  context.stroke();
}

function drawJadeLantern(x, y, scale) {
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);

  const lanternGlow = context.createRadialGradient(0, -55, 2, 0, -55, 72);
  lanternGlow.addColorStop(0, "rgba(104, 196, 146, 0.28)");
  lanternGlow.addColorStop(1, "rgba(104, 196, 146, 0)");
  context.fillStyle = lanternGlow;
  context.fillRect(-75, -130, 150, 150);

  drawPolygon([[-22, 0], [-17, -15], [17, -15], [22, 0]], "#817758");
  drawPolygon([[-15, -15], [-11, -31], [11, -31], [15, -15]], "#50624e");
  drawPolygon([[-12, -32], [-10, -73], [10, -73], [12, -32]], "#314e43");

  const jadeLight = context.createLinearGradient(-10, -68, 10, -34);
  jadeLight.addColorStop(0, "#b2cb8e");
  jadeLight.addColorStop(0.45, "#69a879");
  jadeLight.addColorStop(1, "#315d4c");
  context.fillStyle = jadeLight;
  context.fillRect(-7, -66, 14, 30);
  context.strokeStyle = "rgba(219, 219, 166, 0.7)";
  context.lineWidth = 1.5;
  context.strokeRect(-7, -66, 14, 30);

  drawPolygon([[-24, -72], [-17, -83], [17, -83], [24, -72], [18, -68], [-18, -68]], "#657052");
  drawPolygon([[-18, -83], [-11, -91], [11, -91], [18, -83]], "#9a895a");
  drawPolygon([[-4, -91], [0, -102], [4, -91]], "#b2a06c");
  context.restore();
}

function drawGardenLanterns() {
  drawJadeLantern(164, 481, 1.05);
  drawJadeLantern(836, 481, 1.05);
}

function drawPlanter(x, y, scale) {
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  drawPolygon([[-28, 0], [-22, -24], [22, -24], [28, 0]], "#494b39");
  drawPolygon([[-31, -24], [-27, -31], [27, -31], [31, -24]], "#87805a");

  context.strokeStyle = "#617858";
  context.lineWidth = 4;
  [-18, -7, 7, 18].forEach(function (leafOffset) {
    context.beginPath();
    context.moveTo(leafOffset / 2, -30);
    context.quadraticCurveTo(leafOffset * 1.4, -53, leafOffset, -64 - Math.abs(leafOffset) / 2);
    context.stroke();
  });
  context.restore();
}

function drawForegroundPlants() {
  drawPlanter(282, 504, 0.9);
  drawPlanter(718, 504, 0.9);
  drawPlanter(50, 555, 1.15);
  drawPlanter(950, 555, 1.15);

  context.fillStyle = "rgba(166, 146, 87, 0.26)";
  context.fillRect(483, 435, 34, 3);
  context.fillRect(475, 479, 50, 3);
}

function drawCounterweights() {
  gameObjects.counterweights.forEach(drawCounterweight);
}

function drawCounterweight(weight, index) {
  context.save();
  context.translate(weight.x, weight.y);
  context.translate(0, Math.sin(gameState.levelTwo.elapsedTime * 2.4 + index) * 1.5);

  context.fillStyle = "rgba(4, 10, 10, 0.55)";
  context.beginPath();
  context.ellipse(0, weight.radius * 0.9, weight.radius * 1.35, 7, 0, 0, Math.PI * 2);
  context.fill();

  if (weight.impactFlash > 0) {
    const impactGlow = context.createRadialGradient(0, 0, 2, 0, 0, weight.radius * 2.2);
    impactGlow.addColorStop(0, `rgba(255, 207, 135, ${weight.impactFlash * 0.5})`);
    impactGlow.addColorStop(1, "rgba(255, 207, 135, 0)");
    context.fillStyle = impactGlow;
    context.beginPath();
    context.arc(0, 0, weight.radius * 2.2, 0, Math.PI * 2);
    context.fill();
  }

  const stoneGradient = context.createLinearGradient(-weight.radius, -weight.radius, weight.radius, weight.radius);
  stoneGradient.addColorStop(0, "#8d8a70");
  stoneGradient.addColorStop(0.48, "#5b6254");
  stoneGradient.addColorStop(1, "#333d38");
  drawPolygon(
    [[-weight.radius * 0.72, -weight.radius * 0.63],
      [-weight.radius * 0.2, -weight.radius],
      [weight.radius * 0.58, -weight.radius * 0.82],
      [weight.radius, -weight.radius * 0.12],
      [weight.radius * 0.67, weight.radius * 0.76],
      [-weight.radius * 0.32, weight.radius],
      [-weight.radius, weight.radius * 0.34]],
    stoneGradient
  );

  context.strokeStyle = "rgba(205, 194, 151, 0.58)";
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(-weight.radius * 0.72, -weight.radius * 0.63);
  context.lineTo(-weight.radius * 0.2, -weight.radius);
  context.lineTo(weight.radius * 0.58, -weight.radius * 0.82);
  context.lineTo(weight.radius, -weight.radius * 0.12);
  context.lineTo(weight.radius * 0.67, weight.radius * 0.76);
  context.lineTo(-weight.radius * 0.32, weight.radius);
  context.lineTo(-weight.radius, weight.radius * 0.34);
  context.closePath();
  context.stroke();

  if (weight.damage > 0) {
    drawCounterweightCrack([[-3, -weight.radius * 0.72], [2, -5], [-6, 2], [1, 8], [-2, weight.radius * 0.72]]);
  }
  if (weight.damage > 1) {
    drawCounterweightCrack([[1, -5], [weight.radius * 0.48, -weight.radius * 0.4]]);
    drawCounterweightCrack([[-6, 2], [-weight.radius * 0.55, weight.radius * 0.2]]);
  }
  if (weight.damage > 2) {
    drawCounterweightCrack([[2, 8], [weight.radius * 0.58, weight.radius * 0.45]]);
  }

  for (let mark = 0; mark < weight.maxDamage; mark += 1) {
    context.fillStyle = mark < weight.damage ? "#cf8061" : "rgba(217, 213, 184, 0.35)";
    context.fillRect(
      -((weight.maxDamage * 10) / 2) + mark * 10,
      -weight.radius - 9,
      7,
      3
    );
  }

  context.restore();
}

function drawCounterweightCrack(points) {
  context.strokeStyle = "#252c28";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index += 1) {
    context.lineTo(points[index][0], points[index][1]);
  }
  context.stroke();
}

function updateGears(deltaTime) {
  gameObjects.gears.forEach(function (gear) {
    let rotationTime = deltaTime;

    if (gear.isFrozen) {
      const frozenTime = Math.min(gear.freezeRemaining, deltaTime);
      gear.freezeRemaining -= frozenTime;
      rotationTime -= frozenTime;

      if (gear.freezeRemaining <= 0) {
        gear.freezeRemaining = 0;
        gear.isFrozen = false;
      }
    }

    if (rotationTime <= 0) {
      gear.isInSafeWindow = isGearInSafeWindow(gear);
      return;
    }

    const direction = gear.rotationDirection === "clockwise" ? 1 : -1;
    const fullRotation = Math.PI * 2;
    const nextAngle = gear.rotationAngle + direction * gear.rotationSpeed * rotationTime;

    // Keep angles bounded while preserving smooth, frame-rate-independent motion.
    gear.rotationAngle = ((nextAngle % fullRotation) + fullRotation) % fullRotation;
    gear.isInSafeWindow = isGearInSafeWindow(gear);
  });
}

function initializeLevelOne() {
  gameState.activeLevel = 1;
  gameState.levelOne.status = "introduction";
  gameState.levelOne.readyRemaining = 0;
  gameState.levelOne.completedGearIds = [];
  resetGearAssembly();
  resetCounterweights();
  renderLevelOverlay();
}

function initializeLevelTwo() {
  gameState.activeLevel = 2;
  gameState.levelTwo.status = "introduction";
  gameState.levelTwo.readyRemaining = 0;
  gameState.levelTwo.elapsedTime = 0;
  gameState.levelTwo.completedGearIds = [];
  gameState.levelTwo.pressure = 0;
  gameState.levelTwo.pressureMessage = "";
  gameState.levelTwo.pressureMessageRemaining = 0;
  gameState.levelTwo.failureReason = "";
  resetGearAssembly();
  resetCounterweights();
  renderLevelOverlay();
}

function resetGearAssembly() {
  gameState.flash.remaining = 0;
  gameState.flash.cooldownRemaining = 0;
  gameState.flash.feedback = "";
  gameState.flash.feedbackRemaining = 0;
  gameState.input.spaceHeld = false;

  gameObjects.gears.forEach(function (gear) {
    gear.rotationAngle = 0;
    gear.rotationSpeed = gear.baseRotationSpeed;
    gear.safeAngleTolerance = gear.baseSafeAngleTolerance;
    gear.isInSafeWindow = isGearInSafeWindow(gear);
    gear.freezeRemaining = 0;
    gear.isFrozen = false;
  });

  gameObjects.shutterDiscs.forEach(function (disc) {
    disc.rotationAngle = 0;
  });
}

function resetCounterweights() {
  gameObjects.counterweights.forEach(function (weight, index) {
    weight.x = index === 0 ? 255 : 745;
    weight.direction = index === 0 ? 1 : -1;
    weight.damage = 0;
    weight.impactFlash = 0;
  });
}

function startLevelOne() {
  const status = gameState.levelOne.status;
  if (status === "completed") {
    initializeLevelOne();
  } else if (status !== "introduction") {
    return;
  }

  gameState.levelOne.status = "ready";
  gameState.levelOne.readyRemaining = 1;
  renderLevelOverlay();
}

function startLevelTwo() {
  if (gameState.levelTwo.status !== "introduction") {
    return;
  }

  gameState.levelTwo.status = "ready";
  gameState.levelTwo.readyRemaining = 1;
  renderLevelOverlay();
}

function replayLevelTwo() {
  if (gameState.levelTwo.status !== "success" && gameState.levelTwo.status !== "failure") {
    return;
  }

  initializeLevelTwo();
  gameState.levelTwo.status = "replay";
  gameState.levelTwo.readyRemaining = 0.35;
  renderLevelOverlay();
}

function updateLevelOne(deltaTime) {
  if (gameState.levelOne.status === "ready") {
    updateGears(deltaTime);
    gameState.levelOne.readyRemaining -= deltaTime;

    if (gameState.levelOne.readyRemaining <= 0) {
      gameState.levelOne.status = "playing";
      renderLevelOverlay();
    }
    return;
  }

  if (gameState.levelOne.status === "playing") {
    updateGears(deltaTime);
  }
}

function updateLevelTwo(deltaTime) {
  if (gameState.levelTwo.status === "replay") {
    gameState.levelTwo.readyRemaining -= deltaTime;
    if (gameState.levelTwo.readyRemaining <= 0) {
      gameState.levelTwo.status = "ready";
      gameState.levelTwo.readyRemaining = 1;
      renderLevelOverlay();
    }
    return;
  }

  if (gameState.levelTwo.status === "ready") {
    gameState.levelTwo.readyRemaining -= deltaTime;
    if (gameState.levelTwo.readyRemaining <= 0) {
      gameState.levelTwo.status = "playing";
      renderLevelOverlay();
    }
    return;
  }

  if (gameState.levelTwo.status !== "playing") {
    return;
  }

  gameState.levelTwo.elapsedTime += deltaTime;
  const pressureRate = 4.5 + gameState.levelTwo.elapsedTime * 0.18;
  gameState.levelTwo.pressure = Math.min(
    gameState.levelTwo.maxPressure,
    gameState.levelTwo.pressure + pressureRate * deltaTime
  );

  if (gameState.levelTwo.pressure >= gameState.levelTwo.maxPressure) {
    failLevelTwo("The counterweight pressure overwhelmed the terrace.");
    return;
  }

  updateCounterweights(deltaTime);
  if (gameState.levelTwo.status !== "playing") {
    return;
  }

  updateLevelTwoDifficulty();
  updateGears(deltaTime);
}

function updateLevelTwoDifficulty() {
  const pressureRatio = gameState.levelTwo.pressure / gameState.levelTwo.maxPressure;
  gameObjects.gears.forEach(function (gear) {
    gear.rotationSpeed = gear.baseRotationSpeed * (1 + pressureRatio * 0.65);
    gear.safeAngleTolerance = gear.baseSafeAngleTolerance * (1 - pressureRatio * 0.35);
  });
}

function updateCounterweights(deltaTime) {
  const pressureRatio = gameState.levelTwo.pressure / gameState.levelTwo.maxPressure;

  gameObjects.counterweights.forEach(function (weight, index) {
    if (gameState.levelTwo.status !== "playing") {
      return;
    }

    weight.impactFlash = Math.max(0, weight.impactFlash - deltaTime);
    let remainingDistance = weight.baseSpeed * (1 + pressureRatio * 0.65) * deltaTime;

    while (remainingDistance > 0 && gameState.levelTwo.status === "playing") {
      const boundary = weight.direction > 0 ? weight.maxX : weight.minX;
      const distanceToBoundary = Math.abs(boundary - weight.x);

      if (remainingDistance < distanceToBoundary) {
        weight.x += weight.direction * remainingDistance;
        remainingDistance = 0;
      } else {
        weight.x = boundary;
        remainingDistance -= distanceToBoundary;
        weight.direction *= -1;
        damageCounterweight(weight, index);
      }
    }
  });
}

function damageCounterweight(weight, index) {
  weight.damage = Math.min(weight.maxDamage, weight.damage + 1);
  weight.impactFlash = 0.45;
  gameState.levelTwo.pressure = Math.min(
    gameState.levelTwo.maxPressure,
    gameState.levelTwo.pressure + 10
  );
  gameState.levelTwo.pressureMessage = `COUNTERWEIGHT ${index + 1} IMPACT`;
  gameState.levelTwo.pressureMessageRemaining = 1.5;

  if (weight.damage >= weight.maxDamage) {
    failLevelTwo(`Counterweight ${index + 1} reached critical damage.`);
  }
}

function failLevelTwo(reason) {
  if (gameState.levelTwo.status !== "playing") {
    return;
  }

  gameState.levelTwo.status = "failure";
  gameState.levelTwo.failureReason = reason;
  renderLevelOverlay();
}

function renderLevelOverlay() {
  const status = gameState.activeLevel === 1
    ? gameState.levelOne.status
    : gameState.levelTwo.status;
  levelOverlay.hidden = status === "playing";

  levelActionButton.hidden = true;
  levelSecondaryActionButton.hidden = true;

  if (gameState.activeLevel === 2) {
    renderLevelTwoOverlay(status);
    return;
  }

  if (status === "introduction") {
    levelKicker.textContent = "LEVEL 1 · IMPERIAL TERRACE";
    levelTitle.textContent = "Level 1 – Imperial Terrace";
    levelObjective.textContent =
      `Objective: Freeze both gears at their safe gaps (${gameState.levelOne.completedGearIds.length}/${gameState.levelOne.requiredGearCount}).`;
    levelInstructions.textContent =
      "Press Space when a gear shows SAFE GAP. Each successful freeze lasts 2.5 seconds, and the flash recharges in 1.2 seconds. Press Enter or use the button to begin.";
    levelActionButton.textContent = "Begin Level";
    levelActionButton.hidden = false;
    levelSecondaryActionButton.textContent = "Play Level 2";
    levelSecondaryActionButton.hidden = false;
    return;
  }

  if (status === "ready") {
    levelKicker.textContent = "LEVEL 1 · IMPERIAL TERRACE";
    levelTitle.textContent = "Ready?";
    levelObjective.textContent = "Watch the gear indicators for a SAFE GAP.";
    levelInstructions.textContent = "The garden is waking...";
    levelActionButton.hidden = true;
    levelSecondaryActionButton.hidden = true;
    return;
  }

  if (status === "completed") {
    levelKicker.textContent = "LEVEL COMPLETE";
    levelTitle.textContent = "Level 1 Complete";
    levelObjective.textContent =
      `Both gears secured. Progress: ${gameState.levelOne.completedGearIds.length}/${gameState.levelOne.requiredGearCount}.`;
    levelInstructions.textContent = "The imperial terrace is safe. You can play this level again.";
    levelActionButton.textContent = "Replay Level 1";
    levelActionButton.hidden = false;
    levelSecondaryActionButton.textContent = "Begin Level 2";
    levelSecondaryActionButton.hidden = false;
  }
}

function renderLevelTwoOverlay(status) {
  if (status === "introduction") {
    levelKicker.textContent = "LEVEL 2 · HIGH-PRESSURE FINALE";
    levelTitle.textContent = "Level 2 – The Final Trial";
    levelObjective.textContent =
      `Freeze both gears at their safe gaps before pressure reaches ${gameState.levelTwo.maxPressure}%.`;
    levelInstructions.textContent =
      "Press Space when a gear shows SAFE GAP. Counterweights crack each time they strike a track end; rising pressure makes the gears faster and safe windows narrower. Press Enter or begin below.";
    levelActionButton.textContent = "Begin Level 2";
    levelActionButton.hidden = false;
    levelSecondaryActionButton.textContent = "Return to Level 1";
    levelSecondaryActionButton.hidden = false;
    return;
  }

  if (status === "replay") {
    levelKicker.textContent = "LEVEL 2 · REPLAY";
    levelTitle.textContent = "Replay – The Final Trial";
    levelObjective.textContent = "Counterweights and pressure have been reset.";
    levelInstructions.textContent = "Preparing the terrace...";
    return;
  }

  if (status === "ready") {
    levelKicker.textContent = "LEVEL 2 · THE FINAL TRIAL";
    levelTitle.textContent = "Ready?";
    levelObjective.textContent = "Freeze both gears before the counterweight pressure peaks.";
    levelInstructions.textContent = "Watch the safe-gap indicators and pressure gauge.";
    return;
  }

  if (status === "success") {
    levelKicker.textContent = "TRIAL COMPLETE";
    levelTitle.textContent = "Level 2 Success";
    levelObjective.textContent =
      `Both gears secured: ${gameState.levelTwo.completedGearIds.length}/${gameState.levelTwo.requiredGearCount}.`;
    levelInstructions.textContent = "The terrace held. You can replay the final trial or return to Level 1.";
    levelActionButton.textContent = "Replay Level 2";
    levelActionButton.hidden = false;
    levelSecondaryActionButton.textContent = "Return to Level 1";
    levelSecondaryActionButton.hidden = false;
    return;
  }

  if (status === "failure") {
    levelKicker.textContent = "TRIAL FAILED";
    levelTitle.textContent = "The Counterweights Prevail";
    levelObjective.textContent = gameState.levelTwo.failureReason;
    levelInstructions.textContent = "Try again and freeze both gears before pressure or stone damage reaches its limit.";
    levelActionButton.textContent = "Replay Level 2";
    levelActionButton.hidden = false;
    levelSecondaryActionButton.textContent = "Return to Level 1";
    levelSecondaryActionButton.hidden = false;
  }
}

function handleLevelPrimaryAction() {
  if (gameState.activeLevel === 1) {
    if (gameState.levelOne.status === "introduction" || gameState.levelOne.status === "completed") {
      startLevelOne();
    }
    return;
  }

  if (gameState.levelTwo.status === "introduction") {
    startLevelTwo();
  } else if (gameState.levelTwo.status === "success" || gameState.levelTwo.status === "failure") {
    replayLevelTwo();
  }
}

function handleLevelSecondaryAction() {
  if (gameState.activeLevel === 1) {
    initializeLevelTwo();
  } else {
    initializeLevelOne();
  }
}

function handleKeyDown(event) {
  const canStartFromKeyboard = gameState.activeLevel === 1
    ? gameState.levelOne.status === "introduction" || gameState.levelOne.status === "completed"
    : gameState.levelTwo.status === "introduction" ||
      gameState.levelTwo.status === "success" ||
      gameState.levelTwo.status === "failure";

  if (event.code === "Enter" && canStartFromKeyboard) {
    event.preventDefault();
    handleLevelPrimaryAction();
    return;
  }

  if (event.code !== "Space") {
    return;
  }

  event.preventDefault();
  const isPlaying = gameState.activeLevel === 1
    ? gameState.levelOne.status === "playing"
    : gameState.levelTwo.status === "playing";
  if (!isPlaying || event.repeat || gameState.input.spaceHeld) {
    return;
  }

  gameState.input.spaceHeld = true;
  activateFlash();
}

function handleKeyUp(event) {
  if (event.code === "Space") {
    event.preventDefault();
    gameState.input.spaceHeld = false;
  }
}

function handleWindowBlur() {
  gameState.input.spaceHeld = false;
}

function activateFlash() {
  const isPlaying = gameState.activeLevel === 1
    ? gameState.levelOne.status === "playing"
    : gameState.levelTwo.status === "playing";
  if (!isPlaying || gameState.flash.cooldownRemaining > 0) {
    return;
  }

  gameState.flash.remaining = gameState.flash.duration;
  gameState.flash.cooldownRemaining = gameState.flash.cooldownDuration;

  const tabletBounds = getTabletCollisionBounds();
  const assemblyBounds = getAssemblyCollisionBounds();
  const frozenGears = [];
  let safeGapDetected = false;
  let assemblyMisaligned = false;

  gameObjects.gears.forEach(function (gear, index) {
    gear.isInSafeWindow = isGearInSafeWindow(gear);
    if (!gear.isFrozen && gear.isInSafeWindow) {
      safeGapDetected = true;
    }

    if (isGearEligibleForFlash(gear, tabletBounds, assemblyBounds)) {
      gear.isFrozen = true;
      gear.freezeRemaining = gear.freezeDuration;
      frozenGears.push(`GEAR ${index + 1}`);
      recordGearProgress(gear);
    } else if (!gear.isFrozen && gear.isInSafeWindow) {
      assemblyMisaligned = true;
    }
  });

  gameState.flash.feedback = frozenGears.length > 0
    ? `${frozenGears.join(" + ")} FROZEN`
    : safeGapDetected && assemblyMisaligned
      ? "ASSEMBLY MISALIGNED"
      : "MISSED THE SAFE GAP";
  gameState.flash.feedbackRemaining = 1.4;
}

function recordGearProgress(gear) {
  if (gameState.activeLevel === 1) {
    recordLevelOneProgress(gear);
  } else {
    recordLevelTwoProgress(gear);
  }
}

function recordLevelOneProgress(gear) {
  const completedGearIds = gameState.levelOne.completedGearIds;
  if (completedGearIds.indexOf(gear.id) !== -1) {
    return;
  }

  completedGearIds.push(gear.id);
  if (
    completedGearIds.length >= gameState.levelOne.requiredGearCount &&
    gameState.levelOne.status === "playing"
  ) {
    gameState.levelOne.status = "completed";
    renderLevelOverlay();
  }
}

function recordLevelTwoProgress(gear) {
  const completedGearIds = gameState.levelTwo.completedGearIds;
  if (completedGearIds.indexOf(gear.id) !== -1) {
    return;
  }

  completedGearIds.push(gear.id);
  if (
    completedGearIds.length >= gameState.levelTwo.requiredGearCount &&
    gameState.levelTwo.status === "playing"
  ) {
    gameState.levelTwo.status = "success";
    renderLevelOverlay();
  }
}

function isGearEligibleForFlash(gear, tabletBounds, assemblyBounds) {
  if (gear.isFrozen || !gear.isInSafeWindow) {
    return false;
  }

  const node = gameObjects.nodes.find(function (item) {
    return item.id === gear.nodeId;
  });
  const shutterDisc = gameObjects.shutterDiscs.find(function (item) {
    return item.id === gear.shutterDiscId;
  });

  if (!node || !shutterDisc || !doRectanglesOverlap(tabletBounds, assemblyBounds)) {
    return false;
  }

  return (
    doCirclesOverlap(gear, node) &&
    doCirclesOverlap(gear, shutterDisc) &&
    doCircleOverlapRectangle(gear, tabletBounds) &&
    doCircleOverlapRectangle(node, tabletBounds) &&
    doCircleOverlapRectangle(shutterDisc, tabletBounds)
  );
}

function getTabletCollisionBounds() {
  const tablet = gameObjects.tablet;
  return {
    x: tablet.x - tablet.width / 2,
    y: tablet.y - tablet.height / 2,
    width: tablet.width,
    height: tablet.height
  };
}

function getCircleCollisionBounds(circle) {
  return {
    x: circle.x - circle.radius,
    y: circle.y - circle.radius,
    width: circle.radius * 2,
    height: circle.radius * 2
  };
}

function getAssemblyCollisionBounds() {
  const objects = gameObjects.gears.concat(gameObjects.nodes, gameObjects.shutterDiscs);
  const bounds = objects.map(getCircleCollisionBounds);
  const left = Math.min.apply(null, bounds.map(function (item) { return item.x; }));
  const top = Math.min.apply(null, bounds.map(function (item) { return item.y; }));
  const right = Math.max.apply(null, bounds.map(function (item) { return item.x + item.width; }));
  const bottom = Math.max.apply(null, bounds.map(function (item) { return item.y + item.height; }));

  return { x: left, y: top, width: right - left, height: bottom - top };
}

function doRectanglesOverlap(first, second) {
  return (
    first.x < second.x + second.width &&
    first.x + first.width > second.x &&
    first.y < second.y + second.height &&
    first.y + first.height > second.y
  );
}

function doCirclesOverlap(first, second) {
  const xDistance = first.x - second.x;
  const yDistance = first.y - second.y;
  const combinedRadius = first.radius + second.radius;
  return xDistance * xDistance + yDistance * yDistance <= combinedRadius * combinedRadius;
}

function doCircleOverlapRectangle(circle, rectangle) {
  // Compare the circle to the rectangle's nearest point, including its corners.
  const nearestX = Math.max(rectangle.x, Math.min(circle.x, rectangle.x + rectangle.width));
  const nearestY = Math.max(rectangle.y, Math.min(circle.y, rectangle.y + rectangle.height));
  const xDistance = circle.x - nearestX;
  const yDistance = circle.y - nearestY;
  return xDistance * xDistance + yDistance * yDistance <= circle.radius * circle.radius;
}

function isGearInSafeWindow(gear) {
  const fullRotation = Math.PI * 2;
  // Normalize the angle difference so a safe gap crossing 0 radians still matches.
  const angleDifference = Math.abs(
    ((gear.rotationAngle - gear.safeGapAngle + Math.PI) % fullRotation + fullRotation) % fullRotation - Math.PI
  );
  return angleDifference <= gear.safeAngleTolerance;
}

function updateFlashState(deltaTime) {
  gameState.flash.remaining = Math.max(0, gameState.flash.remaining - deltaTime);
  gameState.flash.cooldownRemaining = Math.max(0, gameState.flash.cooldownRemaining - deltaTime);
  gameState.flash.feedbackRemaining = Math.max(0, gameState.flash.feedbackRemaining - deltaTime);
  gameState.levelTwo.pressureMessageRemaining = Math.max(
    0,
    gameState.levelTwo.pressureMessageRemaining - deltaTime
  );

  if (gameState.flash.feedbackRemaining === 0) {
    gameState.flash.feedback = "";
  }
}

function drawJadeTablet(tablet) {
  context.save();

  context.fillStyle = "rgba(4, 12, 11, 0.54)";
  context.beginPath();
  context.ellipse(tablet.x, tablet.y + 75, tablet.width * 0.53, 26, 0, 0, Math.PI * 2);
  context.fill();

  drawPolygon([[300, 536], [700, 536], [684, 561], [316, 561]], "#1b2824");
  drawPolygon([[300, 536], [700, 536], [670, 408], [330, 408]], "#123b35");
  drawPolygon([[310, 529], [690, 529], [665, 416], [335, 416]], "#39735c");
  drawPolygon([[321, 522], [679, 522], [657, 423], [343, 423]], "#19483d");

  context.strokeStyle = "rgba(206, 186, 120, 0.92)";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(330, 410);
  context.lineTo(670, 410);
  context.lineTo(700, 536);
  context.lineTo(300, 536);
  context.closePath();
  context.stroke();

  context.strokeStyle = "rgba(132, 190, 143, 0.7)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(343, 423);
  context.lineTo(657, 423);
  context.lineTo(679, 522);
  context.lineTo(321, 522);
  context.closePath();
  context.stroke();

  context.fillStyle = "#d2c48e";
  context.font = "600 12px Georgia, serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("JADE STROBOSCOPE", tablet.x, 440);

  context.strokeStyle = "rgba(194, 177, 115, 0.42)";
  context.beginPath();
  context.moveTo(455, 440);
  context.lineTo(545, 440);
  context.moveTo(478, 447);
  context.lineTo(522, 447);
  context.stroke();
  context.restore();
}

function drawStroboscopeAssembly() {
  drawAssemblyLinkage();

  gameObjects.gears.forEach(drawGear);
  gameObjects.shutterDiscs.forEach(drawShutterDisc);
  gameObjects.nodes.forEach(drawStroboscopeNode);
}

function drawAssemblyLinkage() {
  const firstNode = gameObjects.nodes[0];
  const secondNode = gameObjects.nodes[1];
  const connectorGradient = context.createLinearGradient(firstNode.x, firstNode.y, secondNode.x, secondNode.y);
  connectorGradient.addColorStop(0, "#8f7547");
  connectorGradient.addColorStop(0.5, "#d0bd7d");
  connectorGradient.addColorStop(1, "#8f7547");

  context.strokeStyle = "#102a25";
  context.lineWidth = 11;
  context.beginPath();
  context.moveTo(firstNode.x, firstNode.y);
  context.lineTo(secondNode.x, secondNode.y);
  context.stroke();

  context.strokeStyle = connectorGradient;
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(firstNode.x, firstNode.y);
  context.lineTo(secondNode.x, secondNode.y);
  context.stroke();

  context.fillStyle = "#d0bd7d";
  [firstNode, secondNode].forEach(function (node) {
    context.beginPath();
    context.arc(node.x, node.y, 5, 0, Math.PI * 2);
    context.fill();
  });
}

function drawGear(gear) {
  context.save();
  context.translate(gear.x, gear.y);
  context.rotate(gear.rotationAngle);
  const isHighlighted = gear.isFrozen || gear.isInSafeWindow;

  const rootRadius = gear.radius - 6;
  const gearGradient = context.createLinearGradient(-gear.radius, -gear.radius, gear.radius, gear.radius);
  gearGradient.addColorStop(0, "#d2bd7c");
  gearGradient.addColorStop(0.5, "#8e8155");
  gearGradient.addColorStop(1, "#5a6246");
  context.fillStyle = gearGradient;
  context.strokeStyle = isHighlighted ? "#a5ebc0" : "#d0bd83";
  context.lineWidth = 1.5;
  context.beginPath();

  for (let tooth = 0; tooth < gear.toothCount; tooth += 1) {
    const toothAngle = (Math.PI * 2 * tooth) / gear.toothCount;
    const toothPoints = [
      [rootRadius, toothAngle],
      [gear.radius, toothAngle + 0.08],
      [gear.radius, toothAngle + 0.25],
      [rootRadius, toothAngle + 0.34]
    ];

    toothPoints.forEach(function (point, index) {
      const x = Math.cos(point[1]) * point[0];
      const y = Math.sin(point[1]) * point[0];
      if (tooth === 0 && index === 0) {
        context.moveTo(x, y);
      } else {
        context.lineTo(x, y);
      }
    });
  }
  context.closePath();
  context.fill();
  context.stroke();

  context.fillStyle = "#174238";
  context.beginPath();
  context.arc(0, 0, rootRadius - 2, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = isHighlighted ? "#a5ebc0" : "rgba(207, 190, 132, 0.76)";
  context.lineWidth = gear.isFrozen ? 3 : gear.isInSafeWindow ? 2.5 : 2;
  context.beginPath();
  context.arc(0, 0, isHighlighted ? gear.radius + 3 : rootRadius - 3, 0, Math.PI * 2);
  context.stroke();
  context.restore();
}

function drawShutterDisc(disc) {
  context.save();
  context.translate(disc.x, disc.y);
  context.rotate(disc.rotationAngle);
  const flashStrength = getFlashStrength();

  const discGradient = context.createRadialGradient(-7, -9, 2, 0, 0, disc.radius);
  discGradient.addColorStop(0, "#b6c798");
  discGradient.addColorStop(0.55, "#527d61");
  discGradient.addColorStop(1, "#254c40");
  context.fillStyle = discGradient;
  context.beginPath();
  context.arc(0, 0, disc.radius, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = "#d2bf84";
  context.lineWidth = 2;
  context.beginPath();
  context.arc(0, 0, disc.radius - 1, 0, Math.PI * 2);
  context.stroke();

  context.fillStyle = "rgba(9, 31, 26, 0.82)";
  for (let slit = 0; slit < disc.slitCount; slit += 1) {
    const startAngle = (Math.PI * 2 * slit) / disc.slitCount;
    context.beginPath();
    context.moveTo(0, 0);
    context.arc(0, 0, disc.radius - 5, startAngle, startAngle + disc.apertureAngle);
    context.closePath();
    context.fill();
  }

  context.strokeStyle = "rgba(222, 220, 174, 0.76)";
  context.lineWidth = 1;
  context.beginPath();
  context.arc(0, 0, 8, 0, Math.PI * 2);
  context.stroke();

  if (flashStrength > 0) {
    context.shadowColor = "#e4f5c2";
    context.shadowBlur = 18 * flashStrength;
    context.strokeStyle = `rgba(237, 255, 213, ${flashStrength})`;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, 0, disc.radius + 4, 0, Math.PI * 2);
    context.stroke();
  }
  context.restore();
}

function drawStroboscopeNode(node) {
  const flashStrength = getFlashStrength();
  const nodeGlow = context.createRadialGradient(node.x, node.y, 1, node.x, node.y, 18);
  nodeGlow.addColorStop(0, `${node.color}99`);
  nodeGlow.addColorStop(1, `${node.color}00`);
  context.fillStyle = nodeGlow;
  context.beginPath();
  context.arc(node.x, node.y, 18, 0, Math.PI * 2);
  context.fill();

  if (flashStrength > 0) {
    const flashGlow = context.createRadialGradient(node.x, node.y, 2, node.x, node.y, 54);
    flashGlow.addColorStop(0, `rgba(232, 255, 215, ${0.88 * flashStrength})`);
    flashGlow.addColorStop(0.35, `rgba(165, 235, 192, ${0.42 * flashStrength})`);
    flashGlow.addColorStop(1, "rgba(165, 235, 192, 0)");
    context.fillStyle = flashGlow;
    context.beginPath();
    context.arc(node.x, node.y, 54, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = node.color;
  context.strokeStyle = "#efe3b9";
  context.lineWidth = 1.5;
  context.beginPath();
  context.arc(node.x, node.y, 6, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  context.fillStyle = "#e0d5aa";
  context.font = "10px Arial, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(node.label, node.x, node.y + 39);
}

function getFlashStrength() {
  if (gameState.flash.remaining <= 0) {
    return 0;
  }

  const progress = gameState.flash.remaining / gameState.flash.duration;
  return progress * progress;
}

function drawFlashEffect() {
  const flashStrength = getFlashStrength();
  if (flashStrength <= 0) {
    return;
  }

  context.save();
  context.globalCompositeOperation = "screen";
  const tablet = gameObjects.tablet;
  const tabletGlow = context.createRadialGradient(tablet.x, tablet.y, 8, tablet.x, tablet.y, 280);
  tabletGlow.addColorStop(0, `rgba(239, 255, 214, ${0.5 * flashStrength})`);
  tabletGlow.addColorStop(0.42, `rgba(151, 226, 178, ${0.25 * flashStrength})`);
  tabletGlow.addColorStop(1, "rgba(151, 226, 178, 0)");
  context.fillStyle = tabletGlow;
  context.fillRect(tablet.x - 300, tablet.y - 300, 600, 600);
  context.restore();
}

function drawGameHud() {
  const flashReady = gameState.flash.cooldownRemaining <= 0;
  const cooldownProgress = flashReady
    ? 1
    : 1 - gameState.flash.cooldownRemaining / gameState.flash.cooldownDuration;
  const displayWidth = canvas.getBoundingClientRect().width;

  if (displayWidth <= 0) {
    return;
  }

  context.save();
  // Keep HUD text and controls readable while the game canvas scales down.
  context.scale(CANVAS_WIDTH / displayWidth, CANVAS_WIDTH / displayWidth);
  const hudWidth = Math.min(490, displayWidth - 32);
  const hudX = (displayWidth - hudWidth) / 2;
  const secondColumnX = hudX + hudWidth / 2;

  context.fillStyle = "rgba(7, 17, 18, 0.82)";
  context.strokeStyle = "rgba(190, 169, 111, 0.72)";
  context.lineWidth = 1;
  context.fillRect(hudX, 12, hudWidth, 88);
  context.strokeRect(hudX, 12, hudWidth, 88);

  context.fillStyle = "#d8cc9e";
  context.font = "600 11px Arial, sans-serif";
  context.textAlign = "left";
  context.textBaseline = "middle";
  context.fillText(
    gameState.activeLevel === 2 ? "STROBOSCOPE · LEVEL 2" : "STROBOSCOPE · LEVEL 1",
    hudX + 12,
    27
  );

  context.fillStyle = flashReady ? "#8fdda8" : "#d9bd79";
  context.beginPath();
  context.arc(hudX + 145, 27, 4, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#e7e2ca";
  context.font = "10px Arial, sans-serif";
  context.fillText(flashReady ? "FLASH READY · SPACE" : "RECHARGING", hudX + 155, 27);

  gameObjects.gears.forEach(function (gear, index) {
    const status = gear.isFrozen
      ? `FROZEN · ${gear.freezeRemaining.toFixed(1)}s`
      : gear.isInSafeWindow
        ? "SAFE GAP"
        : "ROTATING";
    context.fillStyle = gear.isFrozen || gear.isInSafeWindow ? "#a5ebc0" : "#b4b8a8";
    context.font = "10px Arial, sans-serif";
    context.fillText(
      `GEAR ${index + 1}  ${status}`,
      index === 0 ? hudX + 12 : secondColumnX,
      47
    );
  });

  const levelProgress = gameState.activeLevel === 1 ? gameState.levelOne : gameState.levelTwo;
  const completedGears = levelProgress.completedGearIds.length;
  const pressureRatio = gameState.levelTwo.pressure / gameState.levelTwo.maxPressure;
  context.fillStyle = "#d8cc9e";
  context.font = "600 10px Arial, sans-serif";
  context.textAlign = "left";
  context.fillText(
    `GEARS FROZEN  ${completedGears}/${levelProgress.requiredGearCount}`,
    hudX + 12,
    64
  );

  if (gameState.activeLevel === 2) {
    context.fillStyle = pressureRatio >= 0.7 ? "#e2a076" : "#c6c99f";
    context.textAlign = "right";
    context.fillText(
      `PRESSURE ${Math.round(gameState.levelTwo.pressure)}%`,
      hudX + hudWidth - 12,
      64
    );
    context.fillStyle = "rgba(212, 210, 178, 0.2)";
    context.fillRect(hudX + 12, 77, hudWidth - 24, 4);
    context.fillStyle = pressureRatio >= 0.7 ? "#d27d59" : "#91b27d";
    context.fillRect(hudX + 12, 77, (hudWidth - 24) * pressureRatio, 4);
  } else if (gameState.flash.feedback && gameState.flash.feedbackRemaining > 0) {
    context.fillStyle = gameState.flash.feedback.indexOf("FROZEN") >= 0 ? "#a5ebc0" : "#e2cf96";
    context.font = "600 10px Arial, sans-serif";
    context.textAlign = "right";
    context.fillText(gameState.flash.feedback, hudX + hudWidth - 12, 64);
  }

  context.fillStyle = "rgba(212, 210, 178, 0.2)";
  context.fillRect(hudX + 12, 88, hudWidth - 24, 4);
  context.fillStyle = flashReady ? "#8fdda8" : "#d9bd79";
  context.fillRect(hudX + 12, 88, (hudWidth - 24) * cooldownProgress, 4);
  context.restore();
}

function drawLevelTwoTargetFog() {
  if (gameState.activeLevel !== 2) {
    return;
  }

  const pressureRatio = gameState.levelTwo.pressure / gameState.levelTwo.maxPressure;
  const fogOffset = (gameState.levelTwo.elapsedTime * 22) % 1200;
  const opacity = 0.38 + pressureRatio * 0.32;
  drawFogBank(fogOffset - 260, 468, 230, 46, opacity);
  drawFogBank(fogOffset + 320, 493, 300, 38, opacity * 0.8);
}

function drawLevelTwoFeedback() {
  if (gameState.activeLevel !== 2) {
    return;
  }

  const flashMessage = gameState.flash.feedbackRemaining > 0 ? gameState.flash.feedback : "";
  const message = flashMessage || (
    gameState.levelTwo.pressureMessageRemaining > 0 ? gameState.levelTwo.pressureMessage : ""
  );
  const displayWidth = canvas.getBoundingClientRect().width;

  if (!message || displayWidth <= 0) {
    return;
  }

  context.save();
  context.scale(CANVAS_WIDTH / displayWidth, CANVAS_WIDTH / displayWidth);
  const toastWidth = Math.min(300, displayWidth - 32);
  const toastX = (displayWidth - toastWidth) / 2;
  context.fillStyle = "rgba(7, 17, 18, 0.84)";
  context.strokeStyle = "rgba(190, 169, 111, 0.64)";
  context.fillRect(toastX, 108, toastWidth, 25);
  context.strokeRect(toastX, 108, toastWidth, 25);
  context.fillStyle = flashMessage.indexOf("FROZEN") >= 0 ? "#a5ebc0" : "#e2cf96";
  context.font = "600 10px Arial, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(message, displayWidth / 2, 120);
  context.restore();
}

function drawFog() {
  const offset = gameState.fogOffset;
  const pressureRatio = gameState.activeLevel === 2
    ? gameState.levelTwo.pressure / gameState.levelTwo.maxPressure
    : 0;
  const density = 1 + pressureRatio * 0.55;
  drawFogBank((offset - 220) % 1200, 431, 260, 44, 0.52 * density);
  drawFogBank((offset + 300) % 1200, 478, 330, 54, 0.36 * density);
  drawFogBank((offset - 740) % 1200, 450, 220, 36, 0.42 * density);
}

function drawFogBank(x, y, radiusX, radiusY, opacity) {
  const wrappedX = ((x % 1200) + 1200) % 1200;

  [-1200, 0, 1200].forEach(function (offset) {
    drawFogCloud(wrappedX + offset, y, radiusX, radiusY, opacity);
  });
}

function drawFogCloud(x, y, radiusX, radiusY, opacity) {
  context.save();
  context.translate(x, y);
  context.scale(radiusX, radiusY);
  const fogGradient = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  fogGradient.addColorStop(0, `rgba(174, 192, 172, ${opacity * 0.2})`);
  fogGradient.addColorStop(0.55, `rgba(174, 192, 172, ${opacity * 0.11})`);
  fogGradient.addColorStop(1, "rgba(174, 192, 172, 0)");
  context.fillStyle = fogGradient;
  context.beginPath();
  context.arc(0, 0, 1, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawPolygon(points, fillStyle) {
  context.fillStyle = fillStyle;
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index += 1) {
    context.lineTo(points[index][0], points[index][1]);
  }
  context.closePath();
  context.fill();
}

initializeGame();
