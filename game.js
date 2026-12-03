"use strict";

const CANVAS_WIDTH = 1000;
const CANVAS_HEIGHT = 600;

// Canvas references are initialized when the page is ready.
let canvas;
let context;

// Keep shared runtime values together for future gameplay systems.
const gameState = {
  isRunning: false,
  animationFrameId: null,
  elapsedTime: 0,
  frameCount: 0,
  lastFrameTime: 0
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

  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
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
  gameState.frameCount += 1;
  gameState.lastFrameTime = timestamp;
}

function renderGame() {
  // Clearing reveals the CSS-drawn garden backdrop behind the canvas.
  context.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
}

initializeGame();
