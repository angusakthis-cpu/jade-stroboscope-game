"use strict";

const CANVAS_WIDTH = 1000;
const CANVAS_HEIGHT = 600;
const STATISTICS_STORAGE_KEY = "jade-stroboscope.statistics.v1";
const ACHIEVEMENTS_STORAGE_KEY = "jade-stroboscope.achievements.v1";
const ACHIEVEMENT_NOTIFICATION_DURATION_MS = 3200;
const ACHIEVEMENT_DEFINITIONS = Object.freeze([
  {
    id: "first-spark",
    title: "First Spark",
    description: "Successfully freeze your first gear.",
    badge: "✦"
  },
  {
    id: "steady-hands",
    title: "Steady Hands",
    description: "Successfully freeze two distinct gears.",
    badge: "✣"
  },
  {
    id: "level-one-guardian",
    title: "Level 1 Guardian",
    description: "Complete the Imperial Terrace trial.",
    badge: "I"
  },
  {
    id: "level-two-champion",
    title: "Level 2 Champion",
    description: "Complete the high-pressure final trial.",
    badge: "II"
  },
  {
    id: "perfect-alignment",
    title: "Perfect Alignment",
    description: "Freeze every required gear in one level.",
    badge: "◎"
  },
  {
    id: "journey-complete",
    title: "Journey Complete",
    description: "Complete both levels of Jade Stroboscope.",
    badge: "✧"
  }
]);
const VALID_ACHIEVEMENT_GEAR_KEYS = Object.freeze([
  "level-1:gear-one",
  "level-1:gear-two",
  "level-2:gear-one",
  "level-2:gear-two"
]);
const LEVEL_ONE_GEAR_TARGET = 2;
const LEVEL_TWO_GEAR_TARGET = 2;
const LEVEL_TWO_MAX_PRESSURE = 100;
const LEVEL_TWO_MAX_COUNTERWEIGHT_DAMAGE = 3;
const SAFE_GAP_APPROACH_THRESHOLD_SECONDS = 1;
const GAME_STATES = Object.freeze({
  MAIN_MENU: "main-menu",
  TUTORIAL: "tutorial",
  STATISTICS: "statistics",
  ACHIEVEMENTS: "achievements",
  LEVEL_INTRODUCTION: "level-introduction",
  READY: "ready",
  PLAYING: "playing",
  PAUSED: "paused",
  LEVEL_COMPLETED: "level-completed",
  GAME_OVER: "game-over",
  VICTORY: "victory"
});
const ALLOWED_STATE_TRANSITIONS = Object.freeze({
  "main-menu": ["tutorial", "statistics", "achievements", "level-introduction"],
  tutorial: ["main-menu", "level-introduction"],
  statistics: ["main-menu"],
  achievements: ["main-menu"],
  "level-introduction": ["main-menu", "ready"],
  ready: ["playing", "main-menu"],
  playing: ["paused", "level-completed", "game-over", "victory"],
  paused: ["playing", "ready", "level-introduction", "main-menu"],
  "level-completed": ["level-introduction", "main-menu"],
  "game-over": ["level-introduction", "main-menu"],
  victory: ["level-introduction", "main-menu"]
});
const HUD_STATUS_LABELS = Object.freeze({
  [GAME_STATES.MAIN_MENU]: "MAIN MENU",
  [GAME_STATES.TUTORIAL]: "HOW TO PLAY",
  [GAME_STATES.STATISTICS]: "STATISTICS",
  [GAME_STATES.ACHIEVEMENTS]: "ACHIEVEMENTS",
  [GAME_STATES.LEVEL_INTRODUCTION]: "INTRODUCTION",
  [GAME_STATES.READY]: "READY",
  [GAME_STATES.PLAYING]: "PLAYING",
  [GAME_STATES.PAUSED]: "PAUSED",
  [GAME_STATES.LEVEL_COMPLETED]: "LEVEL COMPLETE",
  [GAME_STATES.GAME_OVER]: "GAME OVER",
  [GAME_STATES.VICTORY]: "VICTORY"
});
const TUTORIAL_STEPS = Object.freeze([
  {
    title: "Game Objective",
    body: "A two-node stroboscope is mounted on the jade tablet. Watch the two turning gears and flash when a gear reaches its safe boarding gap. Secure both gears to complete the trial."
  },
  {
    title: "Understanding the Gears",
    body: "Each gear turns independently around its own node. Watch the gear indicators in the HUD: SAFE GAP marks a brief safe timing window, while ROTATING means keep watching. Both gears must be secured."
  },
  {
    title: "Stroboscope Flash",
    body: "Press Space to fire a brief stroboscope flash through the shutter discs. A gear freezes only when its safe gap is aligned and the assembly is correctly positioned. A successful freeze lasts 2.5 seconds; the flash recharges in 1.2 seconds."
  },
  {
    title: "Gameplay Strategy",
    body: "Watch one gear at a time and wait for its SAFE GAP indicator. Press Space once during that window, then use the HUD progress to see what remains. If you miss, wait for the next opening; keep an eye on the recharge indicator."
  },
  {
    title: "Level Differences",
    body: "Level 1 is an introduction to the imperial terrace and its two basic gear-and-stroboscope challenges. Level 2 is the high-pressure finale: moving, cracking stone counterweights raise the danger, while pressure increases fog and makes timing more demanding."
  }
]);
const LEVEL_INTRODUCTIONS = Object.freeze({
  1: {
    subtitle: "Moonlight settles over the terrace as the old jade tablet stirs back to life.",
    details: [
      "The tablet's twin shutter discs release a brief stroboscope pulse.",
      "Watch each gear's safe-gap signal and freeze both gears with a well-timed flash."
    ]
  },
  2: {
    subtitle: "The garden's final mechanism wakes beneath a low, rolling bank of fog.",
    details: [
      "Moving stone counterweights cross the terrace; their impacts crack the stone and raise pressure.",
      "Thickening fog challenges visibility. Freeze both gears before the pressure overwhelms the garden."
    ]
  }
});
const MAX_SIMULTANEOUS_SOUND_EFFECTS = 8;
const MUSIC_NOTES = [392, 523.25, 587.33, 523.25, 440, 523.25];
const SOUND_EFFECTS = Object.freeze({
  flash: [
    { frequency: 920, endFrequency: 370, duration: 0.2, volume: 0.24, waveform: "sine" }
  ],
  freeze: [
    { frequency: 523.25, duration: 0.2, volume: 0.23, waveform: "sine" },
    { frequency: 783.99, delay: 0.09, duration: 0.27, volume: 0.2, waveform: "sine" }
  ],
  unfreeze: [
    { frequency: 440, duration: 0.18, volume: 0.2, waveform: "sine" },
    { frequency: 329.63, delay: 0.08, duration: 0.24, volume: 0.18, waveform: "sine" }
  ],
  levelComplete: [
    { frequency: 523.25, duration: 0.34, volume: 0.2, waveform: "sine" },
    { frequency: 659.25, delay: 0.12, duration: 0.38, volume: 0.2, waveform: "sine" },
    { frequency: 783.99, delay: 0.24, duration: 0.48, volume: 0.22, waveform: "sine" }
  ],
  gameOver: [
    { frequency: 392, duration: 0.3, volume: 0.2, waveform: "triangle" },
    { frequency: 311.13, delay: 0.14, duration: 0.35, volume: 0.2, waveform: "triangle" },
    { frequency: 233.08, delay: 0.28, duration: 0.48, volume: 0.22, waveform: "triangle" }
  ],
  transition: [
    { frequency: 659.25, duration: 0.2, volume: 0.12, waveform: "sine" },
    { frequency: 880, delay: 0.1, duration: 0.26, volume: 0.09, waveform: "sine" }
  ]
});
const MAX_VISUAL_PARTICLES = 96;
const JADE_PARTICLE_COLORS = ["#a5ebc0", "#69bd91", "#d9c779", "#f0e5b3"];
const visualEffects = {
  particles: Array.from({ length: MAX_VISUAL_PARTICLES }, function () {
    return {
      active: false,
      x: 0,
      y: 0,
      velocityX: 0,
      velocityY: 0,
      radius: 0,
      remaining: 0,
      lifetime: 0,
      color: JADE_PARTICLE_COLORS[0]
    };
  }),
  nextParticleIndex: 0,
  nextColorIndex: 0,
  flashPulseRemaining: 0,
  flashPulseDuration: 0.34,
  celebrationRemaining: 0,
  celebrationDuration: 2.2,
  reducedMotion: false
};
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
let levelDialog;
let levelKicker;
let levelTitle;
let levelObjective;
let levelInstructions;
let levelIntroStory;
let levelIntroSubtitle;
let levelIntroDetailOne;
let levelIntroDetailTwo;
let resultDetails;
let resultDetailsTitle;
let resultStatLabels = [];
let resultStatValues = [];
let resultAchievements;
let resultAchievementList;
let levelActionButton;
let levelSecondaryActionButton;
let levelTertiaryActionButton;
let statisticsButton;
let pauseButton;
let gameAnnouncements;
let musicToggleButton;
let muteToggleButton;
let volumeSlider;
let audioStatus;
let tutorialContent;
let tutorialStepCount;
let tutorialProgress;
let tutorialSlide;
let tutorialTitle;
let tutorialBody;
let tutorialPreviousButton;
let tutorialNextButton;
let tutorialStartButton;
let tutorialSkipButton;
let tutorialMenuButton;
let statisticsContent;
let statisticsTitle;
let statisticsGamesStarted;
let statisticsCompletions;
let statisticsLevelOneCompletions;
let statisticsLevelOneBestTime;
let statisticsLevelTwoCompletions;
let statisticsLevelTwoBestTime;
let resetStatisticsButton;
let achievementsButton;
let achievementsContent;
let achievementsTitle;
let achievementsCount;
let achievementsGrid;
let achievementToast;
let achievementToastBadge;
let achievementToastTitle;
let achievementToastDescription;
let audioContext;
let masterGain;
let musicGain;
let effectsGain;
let musicOscillators = [];
let musicLoopTimer = null;
let activeSoundEffectVoices = 0;
let gameStatistics = null;
let achievementData = null;
let achievementNotificationQueue = [];
let achievementNotificationActive = false;
let recentlyUnlockedAchievementIds = [];
let statisticsRunLevel = null;
let statisticsRunCompletionRecorded = false;
let announcementTimer = null;

const audioSettings = {
  musicEnabled: false,
  musicPlaying: false,
  muted: false,
  volume: 0.4,
  unavailable: false
};

// Keep shared runtime values together for future gameplay systems.
const gameState = {
  isRunning: false,
  animationFrameId: null,
  elapsedTime: 0,
  frameCount: 0,
  lastFrameTime: 0,
  fogOffset: 0,
  activeLevel: 1,
  status: GAME_STATES.MAIN_MENU,
  levelTwoUnlocked: false,
  tutorialStep: 0,
  readyRemaining: 0,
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
    requiredGearCount: LEVEL_ONE_GEAR_TARGET,
    completedGearIds: [],
    elapsedTime: 0
  },
  levelTwo: {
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
      isFrozen: false,
      visualFreezeStrength: 0,
      resumeGlowRemaining: 0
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
      isFrozen: false,
      visualFreezeStrength: 0,
      resumeGlowRemaining: 0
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
  levelDialog = document.getElementById("level-dialog");
  levelKicker = document.getElementById("level-kicker");
  levelTitle = document.getElementById("level-title");
  levelObjective = document.getElementById("level-objective");
  levelInstructions = document.getElementById("level-instructions");
  levelIntroStory = document.getElementById("level-intro-story");
  levelIntroSubtitle = document.getElementById("level-intro-subtitle");
  levelIntroDetailOne = document.getElementById("level-intro-detail-one");
  levelIntroDetailTwo = document.getElementById("level-intro-detail-two");
  resultDetails = document.getElementById("result-details");
  resultDetailsTitle = document.getElementById("result-details-title");
  resultStatLabels = [
    document.getElementById("result-stat-label-one"),
    document.getElementById("result-stat-label-two"),
    document.getElementById("result-stat-label-three"),
    document.getElementById("result-stat-label-four")
  ];
  resultStatValues = [
    document.getElementById("result-stat-value-one"),
    document.getElementById("result-stat-value-two"),
    document.getElementById("result-stat-value-three"),
    document.getElementById("result-stat-value-four")
  ];
  resultAchievements = document.getElementById("result-achievements");
  resultAchievementList = document.getElementById("result-achievement-list");
  levelActionButton = document.getElementById("level-action");
  levelSecondaryActionButton = document.getElementById("level-secondary-action");
  levelTertiaryActionButton = document.getElementById("level-tertiary-action");
  statisticsButton = document.getElementById("statistics-open-button");
  pauseButton = document.getElementById("pause-button");
  gameAnnouncements = document.getElementById("game-announcements");
  musicToggleButton = document.getElementById("music-toggle");
  muteToggleButton = document.getElementById("mute-toggle");
  volumeSlider = document.getElementById("audio-volume");
  audioStatus = document.getElementById("audio-status");
  tutorialContent = document.getElementById("tutorial-content");
  tutorialStepCount = document.getElementById("tutorial-step-count");
  tutorialProgress = document.getElementById("tutorial-progress");
  tutorialSlide = document.getElementById("tutorial-slide");
  tutorialTitle = document.getElementById("tutorial-title");
  tutorialBody = document.getElementById("tutorial-body");
  tutorialPreviousButton = document.getElementById("tutorial-previous");
  tutorialNextButton = document.getElementById("tutorial-next");
  tutorialStartButton = document.getElementById("tutorial-start");
  tutorialSkipButton = document.getElementById("tutorial-skip");
  tutorialMenuButton = document.getElementById("tutorial-menu");
  statisticsContent = document.getElementById("statistics-content");
  statisticsTitle = document.getElementById("statistics-title");
  statisticsGamesStarted = document.getElementById("statistics-games-started");
  statisticsCompletions = document.getElementById("statistics-completions");
  statisticsLevelOneCompletions = document.getElementById("statistics-level-one-completions");
  statisticsLevelOneBestTime = document.getElementById("statistics-level-one-best-time");
  statisticsLevelTwoCompletions = document.getElementById("statistics-level-two-completions");
  statisticsLevelTwoBestTime = document.getElementById("statistics-level-two-best-time");
  resetStatisticsButton = document.getElementById("reset-statistics-button");
  achievementsButton = document.getElementById("achievements-open-button");
  achievementsContent = document.getElementById("achievements-content");
  achievementsTitle = document.getElementById("achievements-title");
  achievementsCount = document.getElementById("achievements-count");
  achievementsGrid = document.getElementById("achievements-grid");
  achievementToast = document.getElementById("achievement-toast");
  achievementToastBadge = document.getElementById("achievement-toast-badge");
  achievementToastTitle = document.getElementById("achievement-toast-title");
  achievementToastDescription = document.getElementById("achievement-toast-description");

  if (!levelOverlay || !levelDialog || !levelKicker || !levelTitle || !levelObjective || !levelInstructions ||
      !levelIntroStory || !levelIntroSubtitle || !levelIntroDetailOne || !levelIntroDetailTwo ||
      !resultDetails || !resultDetailsTitle || resultStatLabels.some(function (element) {
        return !element;
      }) || resultStatValues.some(function (element) {
        return !element;
      }) || !resultAchievements || !resultAchievementList ||
      !levelActionButton || !levelSecondaryActionButton || !levelTertiaryActionButton ||
      !statisticsButton || !pauseButton || !gameAnnouncements ||
      !achievementsButton || !achievementsContent || !achievementsTitle ||
      !achievementsCount || !achievementsGrid || !achievementToast ||
      !achievementToastBadge || !achievementToastTitle || !achievementToastDescription ||
      !musicToggleButton || !muteToggleButton || !volumeSlider || !audioStatus ||
      !tutorialContent || !tutorialStepCount || !tutorialProgress || !tutorialSlide ||
      !tutorialTitle || !tutorialBody || !tutorialPreviousButton || !tutorialNextButton ||
      !tutorialStartButton || !tutorialSkipButton || !tutorialMenuButton ||
      !statisticsContent || !statisticsTitle || !statisticsGamesStarted || !statisticsCompletions ||
      !statisticsLevelOneCompletions || !statisticsLevelOneBestTime ||
      !statisticsLevelTwoCompletions || !statisticsLevelTwoBestTime ||
      !resetStatisticsButton) {
    throw new Error("The level interface could not be initialized.");
  }

  gameStatistics = loadGameStatistics();
  achievementData = loadAchievementData();
  if (
    gameStatistics.levels.levelOne.completions > 0 &&
    achievementData.completedLevels.indexOf(1) === -1
  ) {
    achievementData.completedLevels.push(1);
    ["level-one-guardian", "perfect-alignment"].forEach(function (achievementId) {
      if (achievementData.unlockedIds.indexOf(achievementId) === -1) {
        achievementData.unlockedIds.push(achievementId);
      }
    });
    saveAchievementData();
  }
  gameState.levelTwoUnlocked =
    achievementData.completedLevels.indexOf(1) !== -1 ||
    gameStatistics.levels.levelOne.completions > 0;
  visualEffects.reducedMotion = Boolean(
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  document.addEventListener("keydown", handleKeyDown);
  document.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", handleWindowBlur);
  levelActionButton.addEventListener("click", handleLevelPrimaryAction);
  levelSecondaryActionButton.addEventListener("click", handleLevelSecondaryAction);
  levelTertiaryActionButton.addEventListener("click", handleLevelTertiaryAction);
  statisticsButton.addEventListener("click", openStatistics);
  resetStatisticsButton.addEventListener("click", resetGameStatistics);
  achievementsButton.addEventListener("click", openAchievements);
  pauseButton.addEventListener("click", pauseGame);
  tutorialPreviousButton.addEventListener("click", showPreviousTutorialStep);
  tutorialNextButton.addEventListener("click", showNextTutorialStep);
  tutorialStartButton.addEventListener("click", startTutorialLevel);
  tutorialSkipButton.addEventListener("click", returnToMainMenu);
  tutorialMenuButton.addEventListener("click", returnToMainMenu);
  tutorialProgress.addEventListener("click", handleTutorialProgressClick);
  musicToggleButton.addEventListener("click", handleMusicToggle);
  muteToggleButton.addEventListener("click", handleMuteToggle);
  volumeSlider.addEventListener("input", handleVolumeChange);
  renderLevelOverlay();
  renderAudioControls();
  gameState.isRunning = true;
  gameState.lastFrameTime = performance.now();
  gameState.animationFrameId = requestAnimationFrame(gameLoop);
}

function announceScreenReader(message) {
  if (!gameAnnouncements) {
    return;
  }

  window.clearTimeout(announcementTimer);
  gameAnnouncements.textContent = "";
  announcementTimer = window.setTimeout(function () {
    gameAnnouncements.textContent = message;
    announcementTimer = null;
  }, 40);
}

function announceGameState(previousStatus, nextStatus) {
  if (nextStatus === GAME_STATES.TUTORIAL) {
    announceScreenReader("How to Play tutorial opened. Use Left and Right Arrow keys to change steps.");
  } else if (nextStatus === GAME_STATES.STATISTICS) {
    announceScreenReader("Game statistics. Use Tab to review records and actions.");
  } else if (nextStatus === GAME_STATES.ACHIEVEMENTS) {
    announceScreenReader("Game achievements. Review unlocked honours and remaining milestones.");
  } else if (nextStatus === GAME_STATES.LEVEL_INTRODUCTION) {
    const introduction = LEVEL_INTRODUCTIONS[gameState.activeLevel];
    announceScreenReader(`Level ${gameState.activeLevel} introduction. ${introduction.subtitle}`);
  } else if (nextStatus === GAME_STATES.READY) {
    announceScreenReader(`Level ${gameState.activeLevel} ready.`);
  } else if (nextStatus === GAME_STATES.PLAYING) {
    announceScreenReader(
      previousStatus === GAME_STATES.PAUSED
        ? `Level ${gameState.activeLevel} resumed.`
        : `Level ${gameState.activeLevel} started.`
    );
  } else if (nextStatus === GAME_STATES.PAUSED) {
    announceScreenReader("Game paused.");
  } else if (nextStatus === GAME_STATES.LEVEL_COMPLETED) {
    const earnedHonours = getRecentlyUnlockedAchievements().map(function (achievement) {
      return achievement.title;
    });
    const honoursMessage = earnedHonours.length > 0
      ? `New honours: ${earnedHonours.join(", ")}.`
      : "No new honours were earned this trial.";
    announceScreenReader(
      `Level 1 completed in ${formatCompletionTime(gameState.levelOne.elapsedTime)}. ${honoursMessage} Continue to Level 2 is ready.`
    );
  } else if (nextStatus === GAME_STATES.GAME_OVER) {
    announceScreenReader("Level 2 failed.");
  } else if (nextStatus === GAME_STATES.VICTORY) {
    const earnedHonours = getRecentlyUnlockedAchievements().map(function (achievement) {
      return achievement.title;
    });
    const honoursMessage = earnedHonours.length > 0
      ? `New honours: ${earnedHonours.join(", ")}.`
      : "Journey Complete.";
    announceScreenReader(
      `Victory. Final trial time ${formatCompletionTime(gameState.levelTwo.elapsedTime)}. ${honoursMessage}`
    );
  } else if (nextStatus === GAME_STATES.MAIN_MENU) {
    announceScreenReader("Main menu.");
  }
}

function focusStateTarget(status) {
  if (status === GAME_STATES.PLAYING) {
    canvas.focus();
  } else if (status === GAME_STATES.LEVEL_INTRODUCTION || status === GAME_STATES.READY) {
    levelTitle.focus();
  } else if (status === GAME_STATES.TUTORIAL) {
    tutorialNextButton.focus();
  } else if (status === GAME_STATES.STATISTICS) {
    statisticsTitle.focus();
  } else if (status === GAME_STATES.ACHIEVEMENTS) {
    achievementsTitle.focus();
  } else if (!levelActionButton.hidden) {
    levelActionButton.focus();
  }
}

function createDefaultGameStatistics() {
  return {
    totalGamesStarted: 0,
    levels: {
      levelOne: {
        completions: 0,
        bestTimeSeconds: null
      },
      levelTwo: {
        completions: 0,
        bestTimeSeconds: null
      }
    }
  };
}

function normalizeStatisticsCount(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function normalizeBestTime(value) {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;
}

function normalizeLevelStatistics(value) {
  const levelStatistics = value && typeof value === "object" && !Array.isArray(value)
    ? value
    : {};

  return {
    completions: normalizeStatisticsCount(levelStatistics.completions),
    bestTimeSeconds: normalizeBestTime(levelStatistics.bestTimeSeconds)
  };
}

function loadGameStatistics() {
  let serializedStatistics;
  try {
    serializedStatistics = window.localStorage.getItem(STATISTICS_STORAGE_KEY);
  } catch (error) {
    console.warn("Game statistics could not be read from local storage.", error);
    return createDefaultGameStatistics();
  }

  if (serializedStatistics === null) {
    return createDefaultGameStatistics();
  }

  let storedStatistics;
  try {
    storedStatistics = JSON.parse(serializedStatistics);
  } catch (error) {
    console.warn("Stored game statistics were invalid and have been ignored.", error);
    return createDefaultGameStatistics();
  }

  if (!storedStatistics || typeof storedStatistics !== "object" || Array.isArray(storedStatistics)) {
    console.warn("Stored game statistics were invalid and have been ignored.");
    return createDefaultGameStatistics();
  }

  const storedLevels = storedStatistics.levels;
  return {
    totalGamesStarted: normalizeStatisticsCount(storedStatistics.totalGamesStarted),
    levels: {
      levelOne: normalizeLevelStatistics(storedLevels && storedLevels.levelOne),
      levelTwo: normalizeLevelStatistics(storedLevels && storedLevels.levelTwo)
    }
  };
}

function saveGameStatistics() {
  try {
    window.localStorage.setItem(STATISTICS_STORAGE_KEY, JSON.stringify(gameStatistics));
  } catch (error) {
    console.warn("Game statistics could not be saved to local storage.", error);
  }
}

function createDefaultAchievementData() {
  return {
    version: 1,
    unlockedIds: [],
    frozenGearKeys: [],
    completedLevels: []
  };
}

function normalizeAchievementValues(values, validValues) {
  if (!Array.isArray(values)) {
    return [];
  }

  const normalizedValues = [];
  values.forEach(function (value) {
    if (validValues.indexOf(value) !== -1 && normalizedValues.indexOf(value) === -1) {
      normalizedValues.push(value);
    }
  });
  return normalizedValues;
}

function loadAchievementData() {
  let serializedData;
  try {
    serializedData = window.localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
  } catch (error) {
    console.warn("Achievements could not be read from local storage.", error);
    return createDefaultAchievementData();
  }

  if (serializedData === null) {
    return createDefaultAchievementData();
  }

  let storedData;
  try {
    storedData = JSON.parse(serializedData);
  } catch (error) {
    console.warn("Stored achievements were invalid and have been ignored.", error);
    return createDefaultAchievementData();
  }

  if (
    !storedData ||
    typeof storedData !== "object" ||
    Array.isArray(storedData) ||
    storedData.version !== 1
  ) {
    console.warn("Stored achievements were outdated or invalid and have been ignored.");
    return createDefaultAchievementData();
  }

  return {
    version: 1,
    unlockedIds: normalizeAchievementValues(
      storedData.unlockedIds,
      ACHIEVEMENT_DEFINITIONS.map(function (achievement) {
        return achievement.id;
      })
    ),
    frozenGearKeys: normalizeAchievementValues(
      storedData.frozenGearKeys,
      VALID_ACHIEVEMENT_GEAR_KEYS
    ),
    completedLevels: normalizeAchievementValues(storedData.completedLevels, [1, 2])
  };
}

function saveAchievementData() {
  try {
    window.localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(achievementData));
  } catch (error) {
    console.warn("Achievements could not be saved to local storage.", error);
  }
}

function incrementStatisticsCount(value) {
  return Math.min(Number.MAX_SAFE_INTEGER, value + 1);
}

function beginStatisticsRun(level) {
  if (!gameStatistics) {
    throw new Error("Game statistics have not been initialized.");
  }

  gameStatistics.totalGamesStarted = incrementStatisticsCount(gameStatistics.totalGamesStarted);
  statisticsRunLevel = level;
  statisticsRunCompletionRecorded = false;
  recentlyUnlockedAchievementIds = [];
  saveGameStatistics();
}

function recordSuccessfulLevelCompletion(level) {
  if (
    !gameStatistics ||
    statisticsRunLevel !== level ||
    statisticsRunCompletionRecorded
  ) {
    return;
  }

  statisticsRunCompletionRecorded = true;
  const levelKey = level === 1 ? "levelOne" : "levelTwo";
  const levelStatistics = gameStatistics.levels[levelKey];
  levelStatistics.completions = incrementStatisticsCount(levelStatistics.completions);

  const elapsedTime = level === 1
    ? gameState.levelOne.elapsedTime
    : gameState.levelTwo.elapsedTime;
  if (Number.isFinite(elapsedTime) && elapsedTime > 0) {
    const completionTime = Math.round(elapsedTime * 1000) / 1000;
    if (
      levelStatistics.bestTimeSeconds === null ||
      completionTime < levelStatistics.bestTimeSeconds
    ) {
      levelStatistics.bestTimeSeconds = completionTime;
    }
  }

  saveGameStatistics();
  renderGameStatistics();
}

function formatCompletionTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return "Not recorded";
  }

  const totalCentiseconds = Math.floor(seconds * 100);
  const wholeSeconds = Math.floor(totalCentiseconds / 100);
  const minutes = Math.floor(wholeSeconds / 60);
  const displaySeconds = String(wholeSeconds % 60).padStart(2, "0");
  const centiseconds = String(totalCentiseconds % 100).padStart(2, "0");
  return `${minutes}:${displaySeconds}.${centiseconds}`;
}

function renderGameStatistics() {
  if (!gameStatistics || !statisticsContent) {
    return;
  }

  const levelOneStatistics = gameStatistics.levels.levelOne;
  const levelTwoStatistics = gameStatistics.levels.levelTwo;
  statisticsGamesStarted.textContent = gameStatistics.totalGamesStarted.toLocaleString();
  statisticsCompletions.textContent = (
    levelOneStatistics.completions + levelTwoStatistics.completions
  ).toLocaleString();
  statisticsLevelOneCompletions.textContent = levelOneStatistics.completions.toLocaleString();
  statisticsLevelOneBestTime.textContent = formatCompletionTime(levelOneStatistics.bestTimeSeconds);
  statisticsLevelTwoCompletions.textContent = levelTwoStatistics.completions.toLocaleString();
  statisticsLevelTwoBestTime.textContent = formatCompletionTime(levelTwoStatistics.bestTimeSeconds);
}

function getAchievementProgress(achievementId, isUnlocked) {
  if (achievementId === "first-spark") {
    return {
      value: isUnlocked ? 1 : 0,
      maximum: 1,
      label: "First successful freeze"
    };
  }
  if (achievementId === "steady-hands") {
    return {
      value: Math.min(achievementData.frozenGearKeys.length, 2),
      maximum: 2,
      label: "Distinct gears frozen"
    };
  }
  if (achievementId === "level-one-guardian") {
    return {
      value: achievementData.completedLevels.indexOf(1) !== -1 ? 1 : 0,
      maximum: 1,
      label: "Level 1 completion"
    };
  }
  if (achievementId === "level-two-champion") {
    return {
      value: achievementData.completedLevels.indexOf(2) !== -1 ? 1 : 0,
      maximum: 1,
      label: "Level 2 completion"
    };
  }
  if (achievementId === "perfect-alignment") {
    return {
      value: achievementData.completedLevels.length > 0 ? 1 : 0,
      maximum: 1,
      label: "Complete one level with every gear frozen"
    };
  }
  if (achievementId === "journey-complete") {
    return {
      value: Math.min(achievementData.completedLevels.length, 2),
      maximum: 2,
      label: "Levels completed"
    };
  }

  throw new Error(`Unknown achievement progress: ${achievementId}`);
}

function renderAchievements() {
  if (!achievementData || !achievementsGrid) {
    return;
  }

  const unlockedCount = achievementData.unlockedIds.length;
  achievementsCount.textContent =
    `${unlockedCount} of ${ACHIEVEMENT_DEFINITIONS.length} achievements unlocked`;
  while (achievementsGrid.firstChild) {
    achievementsGrid.removeChild(achievementsGrid.firstChild);
  }

  ACHIEVEMENT_DEFINITIONS.forEach(function (achievement) {
    const isUnlocked = achievementData.unlockedIds.indexOf(achievement.id) !== -1;
    const progress = getAchievementProgress(achievement.id, isUnlocked);
    const card = document.createElement("article");
    card.className = `achievement-card ${isUnlocked ? "is-unlocked" : "is-locked"}`;
    card.dataset.achievement = achievement.id;
    card.setAttribute("role", "listitem");

    const badge = document.createElement("span");
    badge.className = "achievement-badge";
    badge.setAttribute("aria-hidden", "true");
    badge.textContent = achievement.badge;

    const copy = document.createElement("div");
    copy.className = "achievement-card-copy";
    const title = document.createElement("h4");
    title.textContent = achievement.title;
    const description = document.createElement("p");
    description.textContent = achievement.description;

    const status = document.createElement("span");
    status.className = "achievement-status";
    status.textContent = isUnlocked ? "UNLOCKED" : "LOCKED";
    copy.appendChild(title);
    copy.appendChild(description);
    copy.appendChild(status);

    const progressCopy = document.createElement("div");
    progressCopy.className = "achievement-progress-copy";
    const progressLabel = document.createElement("span");
    progressLabel.textContent = progress.label;
    const progressValue = document.createElement("span");
    progressValue.textContent = `${progress.value}/${progress.maximum}`;
    progressCopy.appendChild(progressLabel);
    progressCopy.appendChild(progressValue);

    const progressBar = document.createElement("div");
    progressBar.className = "achievement-progress";
    progressBar.setAttribute("role", "progressbar");
    progressBar.setAttribute("aria-label", `${achievement.title} progress`);
    progressBar.setAttribute("aria-valuemin", "0");
    progressBar.setAttribute("aria-valuemax", String(progress.maximum));
    progressBar.setAttribute("aria-valuenow", String(progress.value));
    const progressFill = document.createElement("span");
    progressFill.style.width = `${(progress.value / progress.maximum) * 100}%`;
    progressBar.appendChild(progressFill);

    card.appendChild(badge);
    card.appendChild(copy);
    card.appendChild(progressCopy);
    card.appendChild(progressBar);
    achievementsGrid.appendChild(card);
  });
}

function unlockAchievement(achievementId) {
  const achievement = ACHIEVEMENT_DEFINITIONS.find(function (item) {
    return item.id === achievementId;
  });
  if (!achievement) {
    throw new Error(`Unknown achievement: ${achievementId}`);
  }
  if (achievementData.unlockedIds.indexOf(achievementId) !== -1) {
    return false;
  }

  achievementData.unlockedIds.push(achievementId);
  if (
    gameState.status === GAME_STATES.PLAYING &&
    recentlyUnlockedAchievementIds.indexOf(achievementId) === -1
  ) {
    recentlyUnlockedAchievementIds.push(achievementId);
  }
  saveAchievementData();
  renderAchievements();
  queueAchievementNotification(achievement);
  return true;
}

function getRecentlyUnlockedAchievements() {
  return recentlyUnlockedAchievementIds.map(function (achievementId) {
    const achievement = ACHIEVEMENT_DEFINITIONS.find(function (item) {
      return item.id === achievementId;
    });
    if (!achievement) {
      throw new Error(`Unknown achievement: ${achievementId}`);
    }

    return achievement;
  });
}

function recordAchievementGearFreeze(level, gear) {
  if (gameState.status !== GAME_STATES.PLAYING) {
    return;
  }

  const gearKey = `level-${level}:${gear.id}`;
  if (VALID_ACHIEVEMENT_GEAR_KEYS.indexOf(gearKey) === -1) {
    throw new Error(`Unknown achievement gear: ${gearKey}`);
  }

  if (achievementData.frozenGearKeys.indexOf(gearKey) === -1) {
    achievementData.frozenGearKeys.push(gearKey);
    saveAchievementData();
  }

  unlockAchievement("first-spark");
  if (achievementData.frozenGearKeys.length >= 2) {
    unlockAchievement("steady-hands");
  }
}

function recordAchievementLevelCompletion(level) {
  if (gameState.status !== GAME_STATES.PLAYING) {
    return;
  }
  if (level !== 1 && level !== 2) {
    throw new Error(`Unknown achievement level: ${level}`);
  }

  if (achievementData.completedLevels.indexOf(level) === -1) {
    achievementData.completedLevels.push(level);
    saveAchievementData();
  }

  unlockAchievement(level === 1 ? "level-one-guardian" : "level-two-champion");
  unlockAchievement("perfect-alignment");
  if (
    achievementData.completedLevels.indexOf(1) !== -1 &&
    achievementData.completedLevels.indexOf(2) !== -1
  ) {
    unlockAchievement("journey-complete");
  }
}

function queueAchievementNotification(achievement) {
  achievementNotificationQueue.push(achievement);
  showNextAchievementNotification();
}

function showNextAchievementNotification() {
  if (achievementNotificationActive || achievementNotificationQueue.length === 0) {
    return;
  }

  const achievement = achievementNotificationQueue.shift();
  achievementNotificationActive = true;
  achievementToastBadge.textContent = achievement.badge;
  achievementToastTitle.textContent = achievement.title;
  achievementToastDescription.textContent = achievement.description;
  achievementToast.hidden = false;
  if (visualEffects.reducedMotion) {
    achievementToast.classList.add("is-visible");
  } else {
    window.requestAnimationFrame(function () {
      achievementToast.classList.add("is-visible");
    });
  }

  window.setTimeout(function () {
    achievementToast.classList.remove("is-visible");
    window.setTimeout(function () {
      achievementToast.hidden = true;
      achievementNotificationActive = false;
      showNextAchievementNotification();
    }, visualEffects.reducedMotion ? 0 : 220);
  }, ACHIEVEMENT_NOTIFICATION_DURATION_MS);
}

function openStatistics() {
  if (gameState.status === GAME_STATES.MAIN_MENU) {
    transitionTo(GAME_STATES.STATISTICS);
  }
}

function openAchievements() {
  if (gameState.status === GAME_STATES.MAIN_MENU) {
    transitionTo(GAME_STATES.ACHIEVEMENTS);
  }
}

function resetGameStatistics() {
  if (gameState.status !== GAME_STATES.STATISTICS) {
    return;
  }

  if (!window.confirm("Reset all Jade Stroboscope statistics? This cannot be undone.")) {
    return;
  }

  gameStatistics = createDefaultGameStatistics();
  saveGameStatistics();
  renderGameStatistics();
  announceScreenReader("Statistics reset.");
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
  const deltaTime = Math.min(Math.max(timestamp - gameState.lastFrameTime, 0), 100);
  gameState.lastFrameTime = timestamp;

  if (gameState.status === GAME_STATES.PAUSED) {
    return;
  }

  gameState.elapsedTime += deltaTime;
  gameState.fogOffset = (gameState.elapsedTime * 0.008) % 1200;
  gameState.frameCount += 1;

  const deltaSeconds = deltaTime / 1000;
  updateVisualEffects(deltaSeconds);
  if (gameState.status === GAME_STATES.PLAYING) {
    updateFlashState(deltaSeconds);
  }

  if (gameState.activeLevel === 1) {
    updateLevelOne(deltaSeconds);
  } else {
    updateLevelTwo(deltaSeconds);
  }
}

function updateVisualEffects(deltaTime) {
  visualEffects.flashPulseRemaining = Math.max(
    0,
    visualEffects.flashPulseRemaining - deltaTime
  );
  visualEffects.celebrationRemaining = Math.max(
    0,
    visualEffects.celebrationRemaining - deltaTime
  );

  const damping = Math.max(0, 1 - deltaTime * 1.8);
  for (let index = 0; index < visualEffects.particles.length; index += 1) {
    const particle = visualEffects.particles[index];
    if (!particle.active) {
      continue;
    }

    particle.remaining -= deltaTime;
    if (particle.remaining <= 0) {
      particle.active = false;
      continue;
    }

    particle.velocityX *= damping;
    particle.velocityY = particle.velocityY * damping + 12 * deltaTime;
    particle.x += particle.velocityX * deltaTime;
    particle.y += particle.velocityY * deltaTime;
  }

  const transitionSpeed = visualEffects.reducedMotion ? 1 : Math.min(1, deltaTime * 8);
  for (let index = 0; index < gameObjects.gears.length; index += 1) {
    const gear = gameObjects.gears[index];
    const freezeTarget = gear.isFrozen ? 1 : 0;
    gear.visualFreezeStrength +=
      (freezeTarget - gear.visualFreezeStrength) * transitionSpeed;
    gear.resumeGlowRemaining = Math.max(0, gear.resumeGlowRemaining - deltaTime);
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
  drawCelebrationGlow();
  drawVisualParticles();
  drawGameHud();
  drawGameplayNotifications();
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
  let gearUnfrozen = false;

  gameObjects.gears.forEach(function (gear) {
    let rotationTime = deltaTime;

    if (gear.isFrozen) {
      const frozenTime = Math.min(gear.freezeRemaining, deltaTime);
      gear.freezeRemaining -= frozenTime;
      rotationTime -= frozenTime;

      if (gear.freezeRemaining <= 0) {
        gear.freezeRemaining = 0;
        gear.isFrozen = false;
        gear.resumeGlowRemaining = 0.48;
        spawnParticleBurst(gear.x, gear.y, 9, 2, 18, 54, 0.38, 0.66);
        gearUnfrozen = true;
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

  if (gearUnfrozen) {
    playSoundEffect("unfreeze");
  }
}

function initializeLevelOne() {
  gameState.activeLevel = 1;
  gameState.readyRemaining = 0;
  gameState.levelOne.elapsedTime = 0;
  gameState.levelOne.completedGearIds = [];
  resetGearAssembly();
  resetCounterweights();
  resetVisualEffects();
  transitionTo(GAME_STATES.LEVEL_INTRODUCTION);
}

function initializeLevelTwo() {
  if (!gameState.levelTwoUnlocked) {
    return;
  }

  gameState.activeLevel = 2;
  gameState.readyRemaining = 0;
  gameState.levelTwo.elapsedTime = 0;
  gameState.levelTwo.completedGearIds = [];
  gameState.levelTwo.pressure = 0;
  gameState.levelTwo.pressureMessage = "";
  gameState.levelTwo.pressureMessageRemaining = 0;
  gameState.levelTwo.failureReason = "";
  resetGearAssembly();
  resetCounterweights();
  resetVisualEffects();
  transitionTo(GAME_STATES.LEVEL_INTRODUCTION);
}

function transitionTo(nextStatus) {
  const allowedTransitions = ALLOWED_STATE_TRANSITIONS[gameState.status];
  if (!allowedTransitions || allowedTransitions.indexOf(nextStatus) === -1) {
    throw new Error(`Invalid game-state transition: ${gameState.status} -> ${nextStatus}`);
  }

  const previousStatus = gameState.status;
  gameState.status = nextStatus;
  if (
    nextStatus === GAME_STATES.PAUSED ||
    nextStatus === GAME_STATES.MAIN_MENU ||
    nextStatus === GAME_STATES.TUTORIAL ||
    nextStatus === GAME_STATES.STATISTICS ||
    nextStatus === GAME_STATES.ACHIEVEMENTS ||
    nextStatus === GAME_STATES.LEVEL_COMPLETED ||
    nextStatus === GAME_STATES.GAME_OVER ||
    nextStatus === GAME_STATES.VICTORY
  ) {
    pauseBackgroundMusic();
  }

  if (nextStatus === GAME_STATES.LEVEL_COMPLETED) {
    recordSuccessfulLevelCompletion(1);
  } else if (nextStatus === GAME_STATES.VICTORY) {
    recordSuccessfulLevelCompletion(2);
  }

  if (nextStatus === GAME_STATES.LEVEL_COMPLETED || nextStatus === GAME_STATES.VICTORY) {
    playSoundEffect("levelComplete");
    triggerLevelCelebration();
  } else if (nextStatus === GAME_STATES.GAME_OVER) {
    playSoundEffect("gameOver");
  }
  if (
    nextStatus === GAME_STATES.LEVEL_INTRODUCTION ||
    nextStatus === GAME_STATES.PAUSED ||
    (previousStatus === GAME_STATES.PAUSED && nextStatus === GAME_STATES.PLAYING)
  ) {
    playSoundEffect("transition");
  }

  if (nextStatus !== GAME_STATES.PLAYING) {
    gameState.input.spaceHeld = false;
  }
  renderLevelOverlay();
  renderAudioControls();
  announceGameState(previousStatus, nextStatus);
  focusStateTarget(nextStatus);
}

function initializeMainMenu() {
  gameState.activeLevel = 1;
  gameState.readyRemaining = 0;
  resetGearAssembly();
  resetCounterweights();
  resetVisualEffects();
  transitionTo(GAME_STATES.MAIN_MENU);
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
    gear.visualFreezeStrength = 0;
    gear.resumeGlowRemaining = 0;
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
  if (gameState.activeLevel !== 1 || gameState.status !== GAME_STATES.LEVEL_INTRODUCTION) {
    return;
  }

  beginStatisticsRun(1);
  gameState.readyRemaining = 1;
  transitionTo(GAME_STATES.READY);
  if (audioSettings.musicEnabled) {
    startBackgroundMusic();
  }
}

function startLevelTwo() {
  if (
    gameState.activeLevel !== 2 ||
    !gameState.levelTwoUnlocked ||
    gameState.status !== GAME_STATES.LEVEL_INTRODUCTION
  ) {
    return;
  }

  beginStatisticsRun(2);
  gameState.readyRemaining = 1;
  transitionTo(GAME_STATES.READY);
  if (audioSettings.musicEnabled) {
    startBackgroundMusic();
  }
}

function restartCurrentLevel() {
  if (gameState.status !== GAME_STATES.PAUSED) {
    return;
  }

  if (gameState.activeLevel === 1) {
    initializeLevelOne();
  } else {
    initializeLevelTwo();
  }

  beginStatisticsRun(gameState.activeLevel);
  gameState.readyRemaining = 1;
  transitionTo(GAME_STATES.READY);
  if (audioSettings.musicEnabled) {
    startBackgroundMusic();
  }
}

function pauseGame() {
  if (gameState.status === GAME_STATES.PLAYING) {
    transitionTo(GAME_STATES.PAUSED);
  }
}

function resumeGame() {
  if (gameState.status !== GAME_STATES.PAUSED) {
    return;
  }

  gameState.lastFrameTime = performance.now();
  transitionTo(GAME_STATES.PLAYING);
  if (audioSettings.musicEnabled) {
    startBackgroundMusic();
  }
}

function updateLevelOne(deltaTime) {
  if (gameState.status === GAME_STATES.READY) {
    gameState.readyRemaining -= deltaTime;

    if (gameState.readyRemaining <= 0) {
      transitionTo(GAME_STATES.PLAYING);
    }
    return;
  }

  if (gameState.status === GAME_STATES.PLAYING) {
    gameState.levelOne.elapsedTime += deltaTime;
    updateGears(deltaTime);
  }
}

function updateLevelTwo(deltaTime) {
  if (gameState.status === GAME_STATES.READY) {
    gameState.readyRemaining -= deltaTime;
    if (gameState.readyRemaining <= 0) {
      transitionTo(GAME_STATES.PLAYING);
    }
    return;
  }

  if (gameState.status !== GAME_STATES.PLAYING) {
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
  if (gameState.status !== GAME_STATES.PLAYING) {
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
    if (gameState.status !== GAME_STATES.PLAYING) {
      return;
    }

    weight.impactFlash = Math.max(0, weight.impactFlash - deltaTime);
    let remainingDistance = weight.baseSpeed * (1 + pressureRatio * 0.65) * deltaTime;

    while (remainingDistance > 0 && gameState.status === GAME_STATES.PLAYING) {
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
  if (gameState.status !== GAME_STATES.PLAYING || gameState.activeLevel !== 2) {
    return;
  }

  gameState.levelTwo.failureReason = reason;
  transitionTo(GAME_STATES.GAME_OVER);
}

function renderLevelOverlay() {
  const status = gameState.status;
  levelOverlay.dataset.state = status;
  levelOverlay.classList.remove("is-transitioning");
  if (status !== GAME_STATES.PLAYING) {
    void levelOverlay.offsetWidth;
    levelOverlay.classList.add("is-transitioning");
  }
  levelDialog.setAttribute(
    "aria-labelledby",
    status === GAME_STATES.TUTORIAL
      ? "tutorial-title"
      : status === GAME_STATES.STATISTICS
        ? "statistics-title"
        : status === GAME_STATES.ACHIEVEMENTS
          ? "achievements-title"
          : "level-title"
  );
  levelOverlay.hidden = status === "playing";
  canvas.tabIndex = status === GAME_STATES.PLAYING ? 0 : -1;
  tutorialContent.hidden = status !== GAME_STATES.TUTORIAL;
  statisticsContent.hidden = status !== GAME_STATES.STATISTICS;
  achievementsContent.hidden = status !== GAME_STATES.ACHIEVEMENTS;
  levelIntroStory.hidden = status !== GAME_STATES.LEVEL_INTRODUCTION;
  resultDetails.hidden =
    status !== GAME_STATES.LEVEL_COMPLETED && status !== GAME_STATES.VICTORY;
  resultAchievements.hidden =
    status !== GAME_STATES.LEVEL_COMPLETED &&
    status !== GAME_STATES.VICTORY;
  statisticsButton.hidden = status !== GAME_STATES.MAIN_MENU;
  achievementsButton.hidden = status !== GAME_STATES.MAIN_MENU;
  levelActionButton.hidden = true;
  levelSecondaryActionButton.hidden = true;
  levelTertiaryActionButton.hidden = true;
  levelSecondaryActionButton.disabled = false;
  pauseButton.hidden = status !== GAME_STATES.PLAYING;

  if (status === GAME_STATES.TUTORIAL) {
    renderTutorialStep();
    return;
  }

  if (status === GAME_STATES.STATISTICS) {
    levelKicker.textContent = "RECORDS OF THE GARDEN";
    levelTitle.textContent = "Game Statistics";
    renderGameStatistics();
    setOverlayActions(null, null, "Back to Menu");
    return;
  }

  if (status === GAME_STATES.ACHIEVEMENTS) {
    levelKicker.textContent = "HONOURS OF THE JADE GARDEN";
    levelTitle.textContent = "Achievements";
    renderAchievements();
    setOverlayActions(null, null, "Back to Menu");
    return;
  }

  if (status === GAME_STATES.MAIN_MENU) {
    levelKicker.textContent = "IMPERIAL TERRACE · NIGHTFALL";
    levelTitle.textContent = "Choose Your Trial";
    levelObjective.textContent = "Freeze each gear at its safe boarding gap with a stroboscope flash.";
    levelInstructions.textContent = "Start with Level 1. Complete it to unlock the final trial.";
    setOverlayActions(
      "Start Level 1",
      gameState.levelTwoUnlocked ? "Start Level 2" : "Level 2 · Locked",
      "How to Play"
    );
    levelSecondaryActionButton.disabled = !gameState.levelTwoUnlocked;
    return;
  }

  if (status === GAME_STATES.LEVEL_INTRODUCTION) {
    renderLevelIntroduction();
    return;
  }

  if (status === GAME_STATES.READY) {
    levelKicker.textContent = gameState.activeLevel === 1
      ? "LEVEL 1 · IMPERIAL TERRACE"
      : "LEVEL 2 · THE FINAL TRIAL";
    levelTitle.textContent = "Ready?";
    levelObjective.textContent = gameState.activeLevel === 1
      ? "Freeze both gears when their safe gaps align."
      : "Freeze both gears before counterweight pressure peaks.";
    levelInstructions.textContent = "Gameplay begins in a moment. Space flashes; P or Escape pauses.";
    return;
  }

  if (status === GAME_STATES.PAUSED) {
    levelKicker.textContent = "GAME PAUSED";
    levelTitle.textContent = "Take a Breath";
    levelObjective.textContent = "The garden, gears, pressure, and timers are paused.";
    levelInstructions.textContent = "Resume with P or Escape, or choose an option below.";
    setOverlayActions("Resume", "Restart Level", "Main Menu");
    return;
  }

  if (status === GAME_STATES.LEVEL_COMPLETED) {
    levelKicker.textContent = "LEVEL COMPLETE";
    levelTitle.textContent = "Level 1 Complete";
    levelObjective.textContent =
      `Both gears secured: ${gameState.levelOne.completedGearIds.length}/${gameState.levelOne.requiredGearCount}.`;
    levelInstructions.textContent = recentlyUnlockedAchievementIds.length > 0
      ? "The imperial terrace is safe. Your completion record and newly earned honours are below."
      : "The imperial terrace is safe. Review your completion record below.";
    renderCompletionExperience(status);
    setOverlayActions("Continue to Level 2", "Replay Level 1", "Main Menu");
    return;
  }

  if (status === GAME_STATES.GAME_OVER) {
    levelKicker.textContent = "TRIAL FAILED";
    levelTitle.textContent = "The Counterweights Prevail";
    levelObjective.textContent = gameState.levelTwo.failureReason;
    levelInstructions.textContent = "Try again and freeze both gears before pressure or stone damage reaches its limit.";
    setOverlayActions("Retry Level 2", "Main Menu", null);
    return;
  }

  if (status === GAME_STATES.VICTORY) {
    levelKicker.textContent = "TRIAL COMPLETE";
    levelTitle.textContent = "Jade Stroboscope Complete";
    levelObjective.textContent =
      `Both gears secured: ${gameState.levelTwo.completedGearIds.length}/${gameState.levelTwo.requiredGearCount}.`;
    levelInstructions.textContent = "The terrace has endured. Journey Complete is yours; review your final records below.";
    renderCompletionExperience(status);
    setOverlayActions("Replay Level 2", "Main Menu", null);
  }
}

function renderLevelIntroduction() {
  const introduction = LEVEL_INTRODUCTIONS[gameState.activeLevel];
  if (!introduction) {
    throw new Error(`Unknown level introduction: ${gameState.activeLevel}`);
  }

  levelIntroSubtitle.textContent = introduction.subtitle;
  levelIntroDetailOne.textContent = introduction.details[0];
  levelIntroDetailTwo.textContent = introduction.details[1];

  if (gameState.activeLevel === 1) {
    levelKicker.textContent = "LEVEL 1 · IMPERIAL TERRACE";
    levelTitle.textContent = "Level 1 – Imperial Terrace";
    levelObjective.textContent =
      `Freeze both gears at their safe gaps (${gameState.levelOne.completedGearIds.length}/${gameState.levelOne.requiredGearCount}).`;
    levelInstructions.textContent =
      "Press Space when a gear shows SAFE GAP. Each freeze lasts 2.5 seconds; the flash recharges in 1.2 seconds. Press Enter or begin below.";
    setOverlayActions("Begin Level 1", "Main Menu", null);
    return;
  }

  levelKicker.textContent = "LEVEL 2 · HIGH-PRESSURE FINALE";
  levelTitle.textContent = "Level 2 – The Final Trial";
  levelObjective.textContent =
    `Freeze both gears at their safe gaps before pressure reaches ${gameState.levelTwo.maxPressure}%.`;
  levelInstructions.textContent =
    "Press Space at a SAFE GAP. Counterweight impacts add damage; rising pressure speeds gears and narrows safe windows. Press Enter or begin below.";
  setOverlayActions("Begin Level 2", "Main Menu", null);
}

function renderCompletionExperience(status) {
  const isFinalVictory = status === GAME_STATES.VICTORY;
  const levelOneStatistics = gameStatistics.levels.levelOne;
  const levelTwoStatistics = gameStatistics.levels.levelTwo;
  const resultRows = isFinalVictory
    ? [
      ["Final trial time", formatCompletionTime(gameState.levelTwo.elapsedTime)],
      ["Level 1 best", formatCompletionTime(levelOneStatistics.bestTimeSeconds)],
      ["Level 2 best", formatCompletionTime(levelTwoStatistics.bestTimeSeconds)],
      ["Journey progress", "2 / 2 levels"]
    ]
    : [
      ["Completion time", formatCompletionTime(gameState.levelOne.elapsedTime)],
      ["Level 1 personal best", formatCompletionTime(levelOneStatistics.bestTimeSeconds)],
      ["Level 1 completions", levelOneStatistics.completions.toLocaleString()],
      ["Journey progress", "1 / 2 levels"]
    ];

  resultDetailsTitle.textContent = isFinalVictory
    ? "Final Journey Record"
    : "Imperial Terrace Record";
  resultStatLabels.forEach(function (label, index) {
    const row = resultRows[index];
    label.textContent = row ? row[0] : "";
    resultStatValues[index].textContent = row ? row[1] : "";
    label.parentElement.hidden = !row;
  });

  while (resultAchievementList.firstChild) {
    resultAchievementList.removeChild(resultAchievementList.firstChild);
  }

  const earnedAchievements = getRecentlyUnlockedAchievements().map(function (achievement) {
    const item = document.createElement("li");
    item.className = "result-achievement";
    const badge = document.createElement("span");
    badge.className = "result-achievement-badge";
    badge.setAttribute("aria-hidden", "true");
    badge.textContent = achievement.badge;
    const copy = document.createElement("span");
    copy.className = "result-achievement-copy";
    const title = document.createElement("strong");
    title.textContent = achievement.title;
    const description = document.createElement("span");
    description.textContent = achievement.description;
    copy.appendChild(title);
    copy.appendChild(description);
    item.appendChild(badge);
    item.appendChild(copy);
    return item;
  });

  earnedAchievements.forEach(function (item) {
    resultAchievementList.appendChild(item);
  });
  resultAchievements.hidden = earnedAchievements.length === 0;
}

function openTutorial() {
  if (gameState.status !== GAME_STATES.MAIN_MENU) {
    return;
  }

  gameState.tutorialStep = 0;
  transitionTo(GAME_STATES.TUTORIAL);
}

function renderTutorialStep() {
  const stepIndex = gameState.tutorialStep;
  const step = TUTORIAL_STEPS[stepIndex];
  if (!step) {
    throw new Error(`Unknown tutorial step: ${stepIndex}`);
  }

  const focusedTutorialButton = document.activeElement;
  const isFinalStep = stepIndex === TUTORIAL_STEPS.length - 1;
  tutorialStepCount.textContent = `${stepIndex + 1} / ${TUTORIAL_STEPS.length}`;
  tutorialTitle.textContent = step.title;
  tutorialBody.textContent = step.body;
  tutorialPreviousButton.disabled = stepIndex === 0;
  tutorialNextButton.hidden = isFinalStep;
  tutorialStartButton.hidden = !isFinalStep;
  if (focusedTutorialButton === tutorialNextButton && isFinalStep) {
    tutorialStartButton.focus();
  } else if (focusedTutorialButton === tutorialStartButton && !isFinalStep) {
    tutorialNextButton.focus();
  } else if (
    focusedTutorialButton === tutorialPreviousButton &&
    stepIndex === 0
  ) {
    tutorialNextButton.focus();
  }

  tutorialProgress.querySelectorAll("[data-step]").forEach(function (button) {
    const isCurrentStep = Number(button.dataset.step) === stepIndex;
    button.classList.toggle("is-current", isCurrentStep);
    if (isCurrentStep) {
      button.setAttribute("aria-current", "step");
    } else {
      button.removeAttribute("aria-current");
    }
  });

  tutorialSlide.classList.remove("tutorial-slide-entering");
  void tutorialSlide.offsetWidth;
  tutorialSlide.classList.add("tutorial-slide-entering");
}

function showPreviousTutorialStep() {
  if (
    gameState.status !== GAME_STATES.TUTORIAL ||
    gameState.tutorialStep <= 0
  ) {
    return;
  }

  gameState.tutorialStep -= 1;
  renderTutorialStep();
}

function showNextTutorialStep() {
  if (
    gameState.status !== GAME_STATES.TUTORIAL ||
    gameState.tutorialStep >= TUTORIAL_STEPS.length - 1
  ) {
    return;
  }

  gameState.tutorialStep += 1;
  renderTutorialStep();
}

function handleTutorialProgressClick(event) {
  const stepButton = event.target.closest("[data-step]");
  if (
    gameState.status !== GAME_STATES.TUTORIAL ||
    !stepButton ||
    !tutorialProgress.contains(stepButton)
  ) {
    return;
  }

  gameState.tutorialStep = Number(stepButton.dataset.step);
  renderTutorialStep();
}

function returnToMainMenu() {
  if (
    gameState.status === GAME_STATES.TUTORIAL ||
    gameState.status === GAME_STATES.STATISTICS ||
    gameState.status === GAME_STATES.ACHIEVEMENTS ||
    gameState.status === GAME_STATES.LEVEL_INTRODUCTION ||
    gameState.status === GAME_STATES.LEVEL_COMPLETED ||
    gameState.status === GAME_STATES.GAME_OVER ||
    gameState.status === GAME_STATES.VICTORY
  ) {
    initializeMainMenu();
  }
}

function startTutorialLevel() {
  if (
    gameState.status !== GAME_STATES.TUTORIAL ||
    gameState.tutorialStep !== TUTORIAL_STEPS.length - 1
  ) {
    return;
  }

  initializeLevelOne();
}

function setOverlayActions(primaryLabel, secondaryLabel, tertiaryLabel) {
  levelActionButton.textContent = primaryLabel;
  levelActionButton.hidden = !primaryLabel;
  levelSecondaryActionButton.textContent = secondaryLabel || "";
  levelSecondaryActionButton.hidden = !secondaryLabel;
  levelTertiaryActionButton.textContent = tertiaryLabel || "";
  levelTertiaryActionButton.hidden = !tertiaryLabel;
}

function handleLevelPrimaryAction() {
  resumeAudioContext();

  if (gameState.status === GAME_STATES.MAIN_MENU) {
    initializeLevelOne();
  } else if (gameState.status === GAME_STATES.LEVEL_INTRODUCTION) {
    if (gameState.activeLevel === 1) {
      startLevelOne();
    } else {
      startLevelTwo();
    }
  } else if (gameState.status === GAME_STATES.PAUSED) {
    resumeGame();
  } else if (gameState.status === GAME_STATES.LEVEL_COMPLETED) {
    initializeLevelTwo();
  } else if (gameState.status === GAME_STATES.GAME_OVER || gameState.status === GAME_STATES.VICTORY) {
    initializeLevelTwo();
  }
}

function handleLevelSecondaryAction() {
  if (gameState.status === GAME_STATES.MAIN_MENU && gameState.levelTwoUnlocked) {
    initializeLevelTwo();
  } else if (gameState.status === GAME_STATES.LEVEL_INTRODUCTION) {
    initializeMainMenu();
  } else if (gameState.status === GAME_STATES.PAUSED) {
    restartCurrentLevel();
  } else if (gameState.status === GAME_STATES.LEVEL_COMPLETED && gameState.activeLevel === 1) {
    initializeLevelOne();
  } else if (gameState.status === GAME_STATES.GAME_OVER || gameState.status === GAME_STATES.VICTORY) {
    initializeMainMenu();
  }
}

function handleLevelTertiaryAction() {
  if (gameState.status === GAME_STATES.MAIN_MENU) {
    openTutorial();
  } else if (
    gameState.status === GAME_STATES.STATISTICS ||
    gameState.status === GAME_STATES.ACHIEVEMENTS ||
    gameState.status === GAME_STATES.PAUSED ||
    gameState.status === GAME_STATES.LEVEL_COMPLETED
  ) {
    initializeMainMenu();
  }
}

function handleMusicToggle() {
  if (audioSettings.musicPlaying) {
    audioSettings.musicEnabled = false;
    pauseBackgroundMusic();
  } else {
    audioSettings.musicEnabled = true;
    startBackgroundMusic();
  }
  renderAudioControls();
}

function handleMuteToggle() {
  audioSettings.muted = !audioSettings.muted;
  applyAudioSettings();
  renderAudioControls();
}

function handleVolumeChange() {
  audioSettings.volume = Number(volumeSlider.value);
  applyAudioSettings();
  renderAudioControls();
}

function renderAudioControls() {
  if (!musicToggleButton || !muteToggleButton || !volumeSlider) {
    return;
  }

  const musicBlockedByState = musicIsBlockedByGameState();

  musicToggleButton.disabled = audioSettings.unavailable || musicBlockedByState;
  musicToggleButton.textContent = musicBlockedByState
    ? "Music Paused"
    : audioSettings.musicPlaying
      ? "Pause Music"
      : audioSettings.musicEnabled
        ? "Resume Music"
        : "Play Music";
  musicToggleButton.setAttribute("aria-pressed", String(audioSettings.musicPlaying));
  muteToggleButton.disabled = audioSettings.unavailable;
  muteToggleButton.textContent = audioSettings.muted ? "Unmute" : "Mute";
  muteToggleButton.setAttribute("aria-pressed", String(audioSettings.muted));
  volumeSlider.disabled = audioSettings.unavailable;
}

function setAudioStatus(message) {
  if (audioStatus) {
    audioStatus.textContent = message;
  }
}

function getAudioContext() {
  if (audioContext) {
    return audioContext;
  }

  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) {
    audioSettings.unavailable = true;
    setAudioStatus("Audio is not supported by this browser.");
    renderAudioControls();
    return null;
  }

  try {
    audioContext = new AudioContextConstructor();
  } catch (error) {
    audioSettings.unavailable = true;
    setAudioStatus(`Audio could not be initialized: ${error.message}`);
    renderAudioControls();
    return null;
  }

  masterGain = audioContext.createGain();
  musicGain = audioContext.createGain();
  effectsGain = audioContext.createGain();
  musicGain.connect(masterGain);
  effectsGain.connect(masterGain);
  masterGain.connect(audioContext.destination);
  applyAudioSettings();
  return audioContext;
}

function resumeAudioContext() {
  const audio = getAudioContext();
  if (!audio) {
    return Promise.resolve(false);
  }
  if (audio.state === "running") {
    setAudioStatus("");
    return Promise.resolve(true);
  }

  return audio.resume().then(
    function () {
      setAudioStatus("");
      return true;
    },
    function (error) {
      setAudioStatus(`Audio could not start: ${error.message}`);
      return false;
    }
  );
}

function applyAudioSettings() {
  if (!audioContext || !masterGain) {
    return;
  }

  const targetVolume = audioSettings.muted ? 0 : audioSettings.volume;
  masterGain.gain.setTargetAtTime(targetVolume, audioContext.currentTime, 0.025);
}

function startBackgroundMusic() {
  if (audioSettings.musicPlaying || !audioSettings.musicEnabled) {
    return;
  }

  resumeAudioContext().then(function (isReady) {
    if (!isReady || !audioSettings.musicEnabled || musicIsBlockedByGameState()) {
      renderAudioControls();
      return;
    }

    if (audioSettings.musicPlaying) {
      return;
    }

    audioSettings.musicPlaying = true;
    musicGain.gain.cancelScheduledValues(audioContext.currentTime);
    musicGain.gain.setTargetAtTime(0.62, audioContext.currentTime, 0.18);
    startMusicDrone(110, 0.2);
    startMusicDrone(164.81, 0.1);
    scheduleMusicPhrase();
    renderAudioControls();
  });
}

function musicIsBlockedByGameState() {
  return [
    GAME_STATES.PAUSED,
    GAME_STATES.LEVEL_COMPLETED,
    GAME_STATES.GAME_OVER,
    GAME_STATES.VICTORY
  ].indexOf(gameState.status) !== -1;
}

function startMusicDrone(frequency, volume) {
  const oscillator = audioContext.createOscillator();
  const voiceGain = audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = frequency;
  voiceGain.gain.value = volume;
  oscillator.connect(voiceGain);
  voiceGain.connect(musicGain);
  oscillator.onended = removeMusicOscillator;
  oscillator.start();
  musicOscillators.push(oscillator);
}

function scheduleMusicPhrase() {
  if (!audioSettings.musicPlaying) {
    return;
  }

  const phraseStart = audioContext.currentTime + 0.08;
  MUSIC_NOTES.forEach(function (frequency, index) {
    const startTime = phraseStart + index * 0.62;
    const oscillator = audioContext.createOscillator();
    const voiceGain = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    voiceGain.gain.setValueAtTime(0.0001, startTime);
    voiceGain.gain.linearRampToValueAtTime(0.2, startTime + 0.08);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.78);
    oscillator.connect(voiceGain);
    voiceGain.connect(musicGain);
    oscillator.onended = removeMusicOscillator;
    oscillator.start(startTime);
    oscillator.stop(startTime + 0.8);
    musicOscillators.push(oscillator);
  });

  musicLoopTimer = window.setTimeout(scheduleMusicPhrase, MUSIC_NOTES.length * 620);
}

function removeMusicOscillator(event) {
  const index = musicOscillators.indexOf(event.target);
  if (index !== -1) {
    musicOscillators.splice(index, 1);
  }
}

function pauseBackgroundMusic() {
  audioSettings.musicPlaying = false;
  if (!audioContext || !musicGain) {
    return;
  }

  if (musicLoopTimer !== null) {
    window.clearTimeout(musicLoopTimer);
    musicLoopTimer = null;
  }

  const stopTime = audioContext.currentTime + 0.16;
  musicGain.gain.cancelScheduledValues(audioContext.currentTime);
  musicGain.gain.setTargetAtTime(0, audioContext.currentTime, 0.04);
  musicOscillators.slice().forEach(function (oscillator) {
    oscillator.stop(stopTime);
  });
  musicOscillators = [];
}

function playSoundEffect(name) {
  const pattern = SOUND_EFFECTS[name];
  if (!pattern) {
    throw new Error(`Unknown sound effect: ${name}`);
  }
  if (audioSettings.muted || audioSettings.volume === 0) {
    return;
  }

  resumeAudioContext().then(function (isReady) {
    if (isReady) {
      playSoundPattern(pattern);
    }
  });
}

function playSoundPattern(pattern) {
  pattern.forEach(function (note) {
    if (activeSoundEffectVoices >= MAX_SIMULTANEOUS_SOUND_EFFECTS) {
      return;
    }

    activeSoundEffectVoices += 1;
    const startTime = audioContext.currentTime + (note.delay || 0);
    const oscillator = audioContext.createOscillator();
    const voiceGain = audioContext.createGain();
    oscillator.type = note.waveform;
    oscillator.frequency.setValueAtTime(note.frequency, startTime);
    if (note.endFrequency) {
      oscillator.frequency.linearRampToValueAtTime(
        note.endFrequency,
        startTime + note.duration
      );
    }
    voiceGain.gain.setValueAtTime(0.0001, startTime);
    voiceGain.gain.linearRampToValueAtTime(note.volume, startTime + 0.015);
    voiceGain.gain.exponentialRampToValueAtTime(
      0.0001,
      startTime + note.duration
    );
    oscillator.connect(voiceGain);
    voiceGain.connect(effectsGain);
    oscillator.onended = function () {
      activeSoundEffectVoices = Math.max(0, activeSoundEffectVoices - 1);
    };
    oscillator.start(startTime);
    oscillator.stop(startTime + note.duration + 0.02);
  });
}

function handleKeyDown(event) {
  if (event.code === "KeyP") {
    event.preventDefault();
    if (!event.repeat) {
      if (gameState.status === GAME_STATES.PLAYING) {
        pauseGame();
      } else if (gameState.status === GAME_STATES.PAUSED) {
        resumeGame();
      }
    }
    return;
  }

  if (event.code === "Escape") {
    if (event.repeat) {
      return;
    }

    if (gameState.status === GAME_STATES.PLAYING) {
      event.preventDefault();
      pauseGame();
    } else if (gameState.status === GAME_STATES.PAUSED) {
      event.preventDefault();
      resumeGame();
    } else if (
      gameState.status === GAME_STATES.TUTORIAL ||
      gameState.status === GAME_STATES.STATISTICS ||
      gameState.status === GAME_STATES.ACHIEVEMENTS ||
      gameState.status === GAME_STATES.LEVEL_INTRODUCTION ||
      gameState.status === GAME_STATES.LEVEL_COMPLETED ||
      gameState.status === GAME_STATES.GAME_OVER ||
      gameState.status === GAME_STATES.VICTORY
    ) {
      event.preventDefault();
      returnToMainMenu();
    }
    return;
  }

  if (
    gameState.status === GAME_STATES.TUTORIAL &&
    (event.code === "ArrowLeft" || event.code === "ArrowRight")
  ) {
    event.preventDefault();
    if (!event.repeat) {
      if (event.code === "ArrowLeft") {
        showPreviousTutorialStep();
      } else {
        showNextTutorialStep();
      }
    }
    return;
  }

  const canStartFromKeyboard = [
    GAME_STATES.MAIN_MENU,
    GAME_STATES.LEVEL_INTRODUCTION,
    GAME_STATES.LEVEL_COMPLETED,
    GAME_STATES.GAME_OVER,
    GAME_STATES.VICTORY
  ].indexOf(gameState.status) !== -1;
  if (event.code === "Enter" && canStartFromKeyboard && !event.repeat) {
    if (event.target instanceof HTMLButtonElement || event.target instanceof HTMLInputElement) {
      return;
    }
    event.preventDefault();
    handleLevelPrimaryAction();
    return;
  }

  if (event.code !== "Space") {
    return;
  }

  if (event.target instanceof HTMLButtonElement || event.target instanceof HTMLInputElement) {
    return;
  }

  event.preventDefault();
  if (
    gameState.status !== GAME_STATES.PLAYING ||
    event.repeat ||
    gameState.input.spaceHeld
  ) {
    return;
  }

  gameState.input.spaceHeld = true;
  activateFlash();
}

function handleKeyUp(event) {
  if (event.code === "Space") {
    if (
      !(event.target instanceof HTMLButtonElement) &&
      !(event.target instanceof HTMLInputElement)
    ) {
      event.preventDefault();
    }
    gameState.input.spaceHeld = false;
  }
}

function handleWindowBlur() {
  gameState.input.spaceHeld = false;
}

function activateFlash() {
  if (gameState.status !== GAME_STATES.PLAYING || gameState.flash.cooldownRemaining > 0) {
    return;
  }

  gameState.flash.remaining = gameState.flash.duration;
  gameState.flash.cooldownRemaining = gameState.flash.cooldownDuration;
  visualEffects.flashPulseRemaining = visualEffects.reducedMotion
    ? 0
    : visualEffects.flashPulseDuration;
  for (let index = 0; index < gameObjects.nodes.length; index += 1) {
    const node = gameObjects.nodes[index];
    spawnParticleBurst(node.x, node.y, 12, 8, 24, 76, 0.3, 0.62);
  }
  playSoundEffect("flash");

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
      spawnParticleBurst(gear.x, gear.y, 12, 6, 24, 68, 0.45, 0.8);
      recordGearProgress(gear);
    } else if (!gear.isFrozen && gear.isInSafeWindow) {
      assemblyMisaligned = true;
    }
  });

  const levelProgress = gameState.activeLevel === 1
    ? gameState.levelOne
    : gameState.levelTwo;
  gameState.flash.feedback = frozenGears.length > 0
    ? `FLASH ACTIVATED · ${frozenGears.join(" + ")} FROZEN · PROGRESS ${levelProgress.completedGearIds.length}/${levelProgress.requiredGearCount}`
    : safeGapDetected && assemblyMisaligned
      ? "FLASH ACTIVATED · ASSEMBLY MISALIGNED"
      : "FLASH ACTIVATED · TIMING MISSED";
  gameState.flash.feedbackRemaining = 1.4;
  if (frozenGears.length > 0) {
    playSoundEffect("freeze");
    if (gameState.status === GAME_STATES.PLAYING) {
      announceScreenReader(
        `${frozenGears.join(" and ")} successfully frozen. Objective progress ${levelProgress.completedGearIds.length} of ${levelProgress.requiredGearCount}.`
      );
    }
  } else if (safeGapDetected && assemblyMisaligned) {
    announceScreenReader("Flash activated, but the assembly did not align.");
  } else {
    announceScreenReader("Flash activated. Timing missed; wait for the next safe gap.");
  }
}

function getTimeUntilSafeWindow(gear) {
  if (gear.isFrozen || gear.rotationSpeed <= 0) {
    return Infinity;
  }

  const fullRotation = Math.PI * 2;
  const direction = gear.rotationDirection === "clockwise" ? 1 : -1;
  const angularDistance = direction > 0
    ? ((gear.safeGapAngle - gear.rotationAngle) % fullRotation + fullRotation) % fullRotation
    : ((gear.rotationAngle - gear.safeGapAngle) % fullRotation + fullRotation) % fullRotation;
  const distanceToWindow = Math.max(0, angularDistance - gear.safeAngleTolerance);
  return distanceToWindow / gear.rotationSpeed;
}

function getGearApproachStrength(gear) {
  if (
    gameState.status !== GAME_STATES.PLAYING ||
    gear.isFrozen ||
    gear.isInSafeWindow
  ) {
    return 0;
  }

  const timeUntilSafe = getTimeUntilSafeWindow(gear);
  if (timeUntilSafe >= SAFE_GAP_APPROACH_THRESHOLD_SECONDS) {
    return 0;
  }

  return 1 - timeUntilSafe / SAFE_GAP_APPROACH_THRESHOLD_SECONDS;
}

function getGearHudStatus(gear) {
  if (gear.isFrozen) {
    return "FROZEN";
  }
  if (gear.isInSafeWindow) {
    return "SAFE GAP";
  }
  if (getGearApproachStrength(gear) > 0) {
    return "APPROACHING";
  }

  return "ROTATING";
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
  recordAchievementGearFreeze(1, gear);
  if (
    completedGearIds.length >= gameState.levelOne.requiredGearCount &&
    gameState.status === GAME_STATES.PLAYING
  ) {
    gameState.levelTwoUnlocked = true;
    recordAchievementLevelCompletion(1);
    transitionTo(GAME_STATES.LEVEL_COMPLETED);
  }
}

function recordLevelTwoProgress(gear) {
  const completedGearIds = gameState.levelTwo.completedGearIds;
  if (completedGearIds.indexOf(gear.id) !== -1) {
    return;
  }

  completedGearIds.push(gear.id);
  recordAchievementGearFreeze(2, gear);
  if (
    completedGearIds.length >= gameState.levelTwo.requiredGearCount &&
    gameState.status === GAME_STATES.PLAYING
  ) {
    recordAchievementLevelCompletion(2);
    transitionTo(GAME_STATES.VICTORY);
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
  const freezeStrength = gear.visualFreezeStrength;

  if (freezeStrength > 0.01) {
    const glow = context.createRadialGradient(
      0,
      0,
      gear.radius * 0.55,
      0,
      0,
      gear.radius + 15
    );
    glow.addColorStop(0, "rgba(165, 235, 192, 0)");
    glow.addColorStop(0.78, `rgba(165, 235, 192, ${freezeStrength * 0.25})`);
    glow.addColorStop(1, "rgba(165, 235, 192, 0)");
    context.globalAlpha = freezeStrength;
    context.fillStyle = glow;
    context.beginPath();
    context.arc(0, 0, gear.radius + 15, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
  }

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

  const approachStrength = getGearApproachStrength(gear);
  if (approachStrength > 0) {
    context.strokeStyle = `rgba(217, 199, 121, ${approachStrength * 0.5})`;
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(0, 0, gear.radius + 9, 0, Math.PI * 2);
    context.stroke();
  }

  if (gear.resumeGlowRemaining > 0 && !visualEffects.reducedMotion) {
    const resumeStrength = gear.resumeGlowRemaining / 0.48;
    const radius = gear.radius + 5 + (1 - resumeStrength) * 7;
    context.strokeStyle = `rgba(217, 199, 121, ${resumeStrength * 0.7})`;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, radius, 0, Math.PI * 2);
    context.stroke();
  }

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

function getReusableParticle() {
  const particles = visualEffects.particles;
  for (let checked = 0; checked < particles.length; checked += 1) {
    const index = (visualEffects.nextParticleIndex + checked) % particles.length;
    if (!particles[index].active) {
      visualEffects.nextParticleIndex = (index + 1) % particles.length;
      return particles[index];
    }
  }

  const particle = particles[visualEffects.nextParticleIndex];
  visualEffects.nextParticleIndex =
    (visualEffects.nextParticleIndex + 1) % particles.length;
  return particle;
}

function spawnParticleBurst(
  x,
  y,
  count,
  spread,
  minimumSpeed,
  maximumSpeed,
  minimumLifetime,
  maximumLifetime
) {
  const reducedMotion = visualEffects.reducedMotion;
  const particleCount = reducedMotion ? Math.max(1, Math.ceil(count * 0.25)) : count;
  const speedScale = reducedMotion ? 0.12 : 1;
  const lifetimeScale = reducedMotion ? 0.45 : 1;

  for (let index = 0; index < particleCount; index += 1) {
    const angle = (Math.PI * 2 * index) / particleCount + (Math.random() - 0.5) * 0.35;
    const speed = (minimumSpeed + Math.random() * (maximumSpeed - minimumSpeed)) * speedScale;
    const lifetime =
      (minimumLifetime + Math.random() * (maximumLifetime - minimumLifetime)) *
      lifetimeScale;
    const particle = getReusableParticle();
    particle.active = true;
    particle.x = x + (Math.random() - 0.5) * spread;
    particle.y = y + (Math.random() - 0.5) * spread;
    particle.velocityX = Math.cos(angle) * speed;
    particle.velocityY = Math.sin(angle) * speed;
    particle.radius = 1.2 + Math.random() * (reducedMotion ? 1.3 : 2);
    particle.remaining = lifetime;
    particle.lifetime = lifetime;
    particle.color =
      JADE_PARTICLE_COLORS[visualEffects.nextColorIndex % JADE_PARTICLE_COLORS.length];
    visualEffects.nextColorIndex += 1;
  }
}

function triggerLevelCelebration() {
  visualEffects.celebrationRemaining = visualEffects.celebrationDuration;
  spawnParticleBurst(500, 449, 26, 18, 35, 92, 0.8, 1.4);
  spawnParticleBurst(424, 478, 12, 8, 24, 72, 0.65, 1.15);
  spawnParticleBurst(576, 478, 12, 8, 24, 72, 0.65, 1.15);
}

function resetVisualEffects() {
  for (let index = 0; index < visualEffects.particles.length; index += 1) {
    visualEffects.particles[index].active = false;
  }

  visualEffects.nextParticleIndex = 0;
  visualEffects.flashPulseRemaining = 0;
  visualEffects.celebrationRemaining = 0;
}

function drawVisualParticles() {
  const particles = visualEffects.particles;
  context.save();
  context.globalCompositeOperation = "screen";

  for (let index = 0; index < particles.length; index += 1) {
    const particle = particles[index];
    if (!particle.active) {
      continue;
    }

    context.globalAlpha = Math.min(1, particle.remaining / particle.lifetime);
    context.fillStyle = particle.color;
    context.beginPath();
    context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
    context.fill();
  }

  context.restore();
}

function drawCelebrationGlow() {
  if (visualEffects.celebrationRemaining <= 0) {
    return;
  }

  const progress =
    1 - visualEffects.celebrationRemaining / visualEffects.celebrationDuration;
  const alpha = (1 - progress) * 0.14;
  const glow = context.createRadialGradient(500, 465, 12, 500, 465, 230);
  glow.addColorStop(0, `rgba(165, 235, 192, ${alpha})`);
  glow.addColorStop(0.55, `rgba(217, 199, 121, ${alpha * 0.35})`);
  glow.addColorStop(1, "rgba(165, 235, 192, 0)");
  context.fillStyle = glow;
  context.fillRect(260, 225, 480, 480);
}

function drawFlashEffect() {
  const flashStrength = getFlashStrength();
  const pulseRemaining = visualEffects.flashPulseRemaining;
  if (flashStrength <= 0 && pulseRemaining <= 0) {
    return;
  }

  context.save();
  context.globalCompositeOperation = "screen";
  const tablet = gameObjects.tablet;
  if (flashStrength > 0) {
    const tabletGlow = context.createRadialGradient(tablet.x, tablet.y, 8, tablet.x, tablet.y, 280);
    tabletGlow.addColorStop(0, `rgba(239, 255, 214, ${0.5 * flashStrength})`);
    tabletGlow.addColorStop(0.42, `rgba(151, 226, 178, ${0.25 * flashStrength})`);
    tabletGlow.addColorStop(1, "rgba(151, 226, 178, 0)");
    context.fillStyle = tabletGlow;
    context.fillRect(tablet.x - 300, tablet.y - 300, 600, 600);
  }

  if (pulseRemaining > 0 && !visualEffects.reducedMotion) {
    const progress = 1 - pulseRemaining / visualEffects.flashPulseDuration;
    const radius = 24 + progress * 60;
    const alpha = (1 - progress) * 0.18;
    for (let index = 0; index < gameObjects.nodes.length; index += 1) {
      const node = gameObjects.nodes[index];
      const sourceGlow = context.createRadialGradient(
        node.x,
        node.y,
        3,
        node.x,
        node.y,
        radius
      );
      sourceGlow.addColorStop(0, `rgba(223, 255, 224, ${alpha})`);
      sourceGlow.addColorStop(1, "rgba(165, 235, 192, 0)");
      context.fillStyle = sourceGlow;
      context.fillRect(node.x - radius, node.y - radius, radius * 2, radius * 2);

      context.strokeStyle = `rgba(223, 255, 224, ${alpha * 0.85})`;
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(node.x, node.y, radius, 0, Math.PI * 2);
      context.stroke();
    }
  }
  context.restore();
}

function drawGameHud() {
  const flashReady = gameState.flash.cooldownRemaining <= 0;
  const cooldownProgress = flashReady
    ? 1
    : 1 - gameState.flash.cooldownRemaining / gameState.flash.cooldownDuration;
  const levelProgress = gameState.activeLevel === 1 ? gameState.levelOne : gameState.levelTwo;
  const pressureRatio = gameState.activeLevel === 2
    ? gameState.levelTwo.pressure / gameState.levelTwo.maxPressure
    : 0;
  const displayWidth = canvas.getBoundingClientRect().width;

  if (displayWidth <= 0) {
    return;
  }

  context.save();
  context.scale(CANVAS_WIDTH / displayWidth, CANVAS_WIDTH / displayWidth);
  const hudWidth = Math.max(0, Math.min(490, displayWidth - 24));
  const hudX = (displayWidth - hudWidth) / 2;
  const hudRight = hudX + hudWidth - 12;
  const secondColumnX = hudX + hudWidth / 2;
  const barWidth = Math.max(0, hudWidth - 24);
  const compactHud = displayWidth <= 520;
  const hudHeight = compactHud ? 100 : 134;
  const hudPositions = compactHud
    ? {
      title: 19,
      objective: 31,
      gear: 45,
      progress: 58,
      progressBar: 65,
      status: 76,
      pressureBar: 82,
      cooldownBar: 89,
      instruction: 99
    }
    : {
      title: 27,
      objective: 44,
      gear: 62,
      progress: 80,
      progressBar: 88,
      status: 100,
      pressureBar: 106,
      cooldownBar: 116,
      instruction: 134
    };

  context.fillStyle = "rgba(7, 17, 18, 0.82)";
  context.strokeStyle = "rgba(190, 169, 111, 0.72)";
  context.lineWidth = 1;
  context.fillRect(hudX, 12, hudWidth, hudHeight);
  context.strokeRect(hudX, 12, hudWidth, hudHeight);

  context.fillStyle = "#d8cc9e";
  context.font = compactHud ? "600 9px Arial, sans-serif" : "600 10px Arial, sans-serif";
  context.textAlign = "left";
  context.textBaseline = "middle";
  context.fillText(
    gameState.activeLevel === 2
      ? "LEVEL 2 · THE FINAL TRIAL"
      : "LEVEL 1 · IMPERIAL TERRACE",
    hudX + 12,
    hudPositions.title
  );

  context.fillStyle = getGameStatusColor();
  context.textAlign = "right";
  context.fillText(getHudStatusLabel(), hudRight, hudPositions.title);

  context.fillStyle = "#e7dfc5";
  context.font = "8px Arial, sans-serif";
  context.textAlign = "left";
  context.fillText(
    gameState.activeLevel === 2
      ? "OBJECTIVE · Freeze both gears before pressure peaks"
      : "OBJECTIVE · Freeze both gears at safe gaps",
    hudX + 12,
    hudPositions.objective
  );

  gameObjects.gears.forEach(function (gear, index) {
    const status = getGearHudStatus(gear);
    context.fillStyle = status === "FROZEN" || status === "SAFE GAP"
      ? "#a5ebc0"
      : status === "APPROACHING"
        ? "#d9bd79"
        : "#b4b8a8";
    context.font = compactHud ? "8px Arial, sans-serif" : "9px Arial, sans-serif";
    context.textAlign = "left";
    context.fillText(
      `GEAR ${index + 1} · ${status}`,
      index === 0 ? hudX + 12 : secondColumnX,
      hudPositions.gear
    );
  });

  context.fillStyle = "#d8cc9e";
  context.font = compactHud ? "600 8px Arial, sans-serif" : "600 9px Arial, sans-serif";
  context.textAlign = "left";
  context.fillText(
    `GEARS FROZEN  ${levelProgress.completedGearIds.length}/${levelProgress.requiredGearCount}`,
    hudX + 12,
    hudPositions.progress
  );
  context.textAlign = "right";
  context.fillText(
    `ELAPSED ${formatHudElapsedTime(levelProgress.elapsedTime)}`,
    hudRight,
    hudPositions.progress
  );

  const progressSegmentGap = 3;
  const progressSegmentWidth = levelProgress.requiredGearCount > 0
    ? Math.max(
      0,
      (barWidth - progressSegmentGap * (levelProgress.requiredGearCount - 1)) /
        levelProgress.requiredGearCount
    )
    : 0;
  for (let index = 0; index < levelProgress.requiredGearCount; index += 1) {
    const segmentX = hudX + 12 + index * (progressSegmentWidth + progressSegmentGap);
    context.fillStyle = index < levelProgress.completedGearIds.length
      ? "#8fdda8"
      : "rgba(212, 210, 178, 0.22)";
    context.fillRect(segmentX, hudPositions.progressBar, progressSegmentWidth, 4);
  }

  if (gameState.activeLevel === 2) {
    context.fillStyle = pressureRatio >= 0.7 ? "#e2a076" : "#c6c99f";
    context.textAlign = "left";
    context.fillText(
      `PRESSURE ${Math.round(gameState.levelTwo.pressure)}%`,
      hudX + 12,
      hudPositions.status
    );
    context.fillStyle = flashReady ? "#8fdda8" : "#d9bd79";
    context.textAlign = "right";
    context.fillText(
      flashReady ? "FLASH READY · SPACE" : `RECHARGING · ${gameState.flash.cooldownRemaining.toFixed(1)}s`,
      hudRight,
      hudPositions.status
    );
    context.fillStyle = "rgba(212, 210, 178, 0.2)";
    context.fillRect(hudX + 12, hudPositions.pressureBar, barWidth, 4);
    context.fillStyle = pressureRatio >= 0.7 ? "#d27d59" : "#91b27d";
    context.fillRect(hudX + 12, hudPositions.pressureBar, barWidth * pressureRatio, 4);
  } else {
    context.fillStyle = flashReady ? "#8fdda8" : "#d9bd79";
    context.textAlign = "left";
    context.fillText(
      flashReady ? "FLASH READY · SPACE" : `RECHARGING · ${gameState.flash.cooldownRemaining.toFixed(1)}s`,
      hudX + 12,
      hudPositions.status
    );
  }

  context.fillStyle = "rgba(212, 210, 178, 0.2)";
  context.fillRect(hudX + 12, hudPositions.cooldownBar, barWidth, 4);
  context.fillStyle = flashReady ? "#8fdda8" : "#d9bd79";
  context.fillRect(hudX + 12, hudPositions.cooldownBar, barWidth * cooldownProgress, 4);

  context.fillStyle = "#b9b8a4";
  context.font = "8px Arial, sans-serif";
  context.textAlign = "left";
  context.fillText(getHudInstruction(), hudX + 12, hudPositions.instruction);

  context.restore();
}

function formatHudElapsedTime(elapsedSeconds) {
  const totalSeconds = Math.max(0, Math.floor(elapsedSeconds));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${String(minutes).padStart(2, "0")}:${seconds}`;
}

function getHudStatusLabel() {
  return HUD_STATUS_LABELS[gameState.status];
}

function getGameStatusColor() {
  if (gameState.status === GAME_STATES.PLAYING || gameState.status === GAME_STATES.VICTORY) {
    return "#a5ebc0";
  }
  if (gameState.status === GAME_STATES.PAUSED || gameState.status === GAME_STATES.READY) {
    return "#d9bd79";
  }
  if (gameState.status === GAME_STATES.GAME_OVER) {
    return "#e2a076";
  }
  return "#d8cc9e";
}

function getHudInstruction() {
  if (gameState.status === GAME_STATES.PAUSED) {
    return "P / ESC TO RESUME";
  }
  if (gameState.status === GAME_STATES.TUTORIAL) {
    return "FOLLOW THE FIELD GUIDE";
  }
  if (gameState.status === GAME_STATES.MAIN_MENU) {
    return "CHOOSE A LEVEL TO BEGIN";
  }
  if (gameState.status === GAME_STATES.LEVEL_INTRODUCTION) {
    return "ENTER OR SELECT BEGIN TO START";
  }
  if (gameState.status === GAME_STATES.READY) {
    return "GET READY · SPACE FLASHES · P / ESC PAUSES";
  }
  if (gameState.status === GAME_STATES.LEVEL_COMPLETED ||
      gameState.status === GAME_STATES.GAME_OVER ||
      gameState.status === GAME_STATES.VICTORY) {
    return "CHOOSE AN OPTION TO CONTINUE";
  }
  return "SPACE: FLASH · P / ESC: PAUSE";
}

function drawLevelTwoTargetFog() {
  if (gameState.activeLevel !== 2) {
    return;
  }

  const pressureRatio = gameState.levelTwo.pressure / gameState.levelTwo.maxPressure;
  const motionScale = visualEffects.reducedMotion ? 0.5 : 1;
  const fogTime = gameState.levelTwo.elapsedTime * motionScale;
  const fogOffset = (fogTime * 22) % 1200;
  const opacity = 0.38 + pressureRatio * 0.32;
  const bobAmount = visualEffects.reducedMotion ? 2 : 5;
  drawFogBank(
    fogOffset - 260,
    468 + Math.sin(fogTime * 0.45) * bobAmount,
    230,
    46,
    opacity
  );
  drawFogBank(
    fogOffset + 320,
    493 + Math.cos(fogTime * 0.34) * bobAmount,
    300,
    38,
    opacity * 0.8
  );
}

function drawGameplayNotifications() {
  const flashActive = gameState.flash.feedbackRemaining > 0;
  const pressureActive =
    gameState.activeLevel === 2 &&
    gameState.levelTwo.pressureMessageRemaining > 0;
  const message = flashActive
    ? gameState.flash.feedback
    : pressureActive
      ? gameState.levelTwo.pressureMessage
      : "";
  const remaining = flashActive
    ? gameState.flash.feedbackRemaining
    : gameState.levelTwo.pressureMessageRemaining;
  const displayWidth = canvas.getBoundingClientRect().width;

  if (!message || displayWidth <= 0) {
    return;
  }

  context.save();
  context.scale(CANVAS_WIDTH / displayWidth, CANVAS_WIDTH / displayWidth);
  const toastWidth = Math.min(380, displayWidth - 32);
  const toastX = (displayWidth - toastWidth) / 2;
  const compactToast = displayWidth <= 520;
  const toastY = compactToast ? 94 : 154;
  const toastHeight = compactToast ? 15 : 28;
  const motionOffset = visualEffects.reducedMotion || compactToast
    ? 0
    : Math.min(3, remaining * 2);
  const opacity = visualEffects.reducedMotion ? 1 : Math.min(1, remaining / 0.25);
  context.globalAlpha = opacity;
  context.fillStyle = "rgba(7, 17, 18, 0.84)";
  context.strokeStyle = "rgba(190, 169, 111, 0.64)";
  context.fillRect(toastX, toastY + motionOffset, toastWidth, toastHeight);
  context.strokeRect(toastX, toastY + motionOffset, toastWidth, toastHeight);
  context.fillStyle = message.indexOf("FROZEN") >= 0
    ? "#a5ebc0"
    : message.indexOf("IMPACT") >= 0
      ? "#e2a076"
      : "#e2cf96";
  context.font = compactToast ? "600 8px Arial, sans-serif" : "600 9px Arial, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(
    message,
    displayWidth / 2,
    toastY + toastHeight / 2 + motionOffset,
    toastWidth - (compactToast ? 12 : 20)
  );
  context.restore();
}

function drawFog() {
  const motionScale = visualEffects.reducedMotion ? 0.5 : 1;
  const elapsedSeconds = gameState.elapsedTime * 0.001 * motionScale;
  const slowOffset = (gameState.elapsedTime * 0.005 * motionScale) % 1200;
  const offset = gameState.fogOffset * motionScale;
  const fastOffset = (gameState.elapsedTime * 0.011 * motionScale) % 1200;
  const bobAmount = visualEffects.reducedMotion ? 2 : 6;
  const pressureRatio = gameState.activeLevel === 2
    ? gameState.levelTwo.pressure / gameState.levelTwo.maxPressure
    : 0;
  const density = 1 + pressureRatio * 0.55;
  drawFogBank(
    (slowOffset - 220) % 1200,
    431 + Math.sin(elapsedSeconds * 0.38) * bobAmount,
    260,
    44,
    0.52 * density
  );
  drawFogBank(
    (offset + 300) % 1200,
    478 + Math.cos(elapsedSeconds * 0.3) * bobAmount,
    330,
    54,
    0.36 * density
  );
  drawFogBank(
    (fastOffset - 740) % 1200,
    450 + Math.sin(elapsedSeconds * 0.52 + 1.4) * bobAmount,
    220,
    36,
    0.42 * density
  );
}

function drawFogBank(x, y, radiusX, radiusY, opacity) {
  const wrappedX = ((x % 1200) + 1200) % 1200;

  for (let offset = -1200; offset <= 1200; offset += 1200) {
    drawFogCloud(wrappedX + offset, y, radiusX, radiusY, opacity);
  }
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
