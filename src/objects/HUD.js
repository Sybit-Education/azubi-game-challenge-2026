import Phaser from 'phaser';

import { ROAD_BASE_SPEED, ROAD_MAX_SPEED } from '../settings/roadConstants.js';
import { FRAME_MS_AT_60_FPS, smoothingShare } from '../utils/smoothing.js';

// The shown speed moves 5 % closer to the real speed per frame (at 60 frames per second),
// so the needle and the number don't jump.
const SPEEDOMETER_SMOOTHING = 0.05;

// Depths: a bigger number is drawn on top.
const STATS_BACKGROUND_DEPTH = 4;
const STATS_TEXT_DEPTH = 5;
const DEATH_TEXT_DEPTH = 500;
const SPEEDOMETER_DEPTH = 10000;

export default class HUD {
  constructor(scene, car, secondCar = null) {
    this.car = car;
    this.secondCar = secondCar;
    this.scaleFactor = Math.min(scene.scale.width / 1920, scene.scale.height / 1080);
    this.scene = scene;
    const margin = 20 * this.scaleFactor;
    const rightEdge = scene.scale.width - margin;
    this.statsFrame = scene.add.graphics();
    this.statsFrame2 = scene.add.graphics();
    this.activePowerupsP1 = [];
    this.activePowerupsP2 = [];
    this.extraLifePowerupP1 = null;
    this.extraLifePowerupP2 = null;

    // Player 1 (top-left)
    this.distanceText = this.addStatsText(margin, margin, 0);
    this.scoreText = this.addStatsText(margin, margin + 40 * this.scaleFactor, 0);
    this.death = this.addDeathText(margin);

    // Speedometer (bottom-left)
    const speedometer = this.createSpeedometer('left');
    this.speedoMeter = speedometer.dial;
    this.speedoMeterPointer = speedometer.pointer;
    this.speedText = speedometer.text;
    this.speedoMeterBackground = speedometer.background;
    this.shownKmh = 60;

    // Player 2 (top-right)
    if (this.secondCar) {
      this.distanceText2 = this.addStatsText(rightEdge, margin, 1);
      this.scoreText2 = this.addStatsText(rightEdge, margin + 40 * this.scaleFactor, 1);

      this.statsBackground2 = this.addStatsBackground(scene.scale.width);
      this.statsBackground2.setFlipX(true);
      this.statsBackground2.x -= this.statsBackground2.displayWidth;

      this.death2 = this.addDeathText(margin);

      // P2 speedometer (bottom-right)
      const speedometer2 = this.createSpeedometer('right');
      this.speedoMeter2 = speedometer2.dial;
      this.speedoMeterPointer2 = speedometer2.pointer;
      this.speedText2 = speedometer2.text;
      this.speedoMeterBackground2 = speedometer2.background;
      this.shownKmh2 = 60;
    }

    this.statsBackground = this.addStatsBackground(0);

    this.drawStatsFrame(this.statsFrame, this.statsBackground);
    this.death.setPosition(
      this.statsBackground.displayWidth / 2,
      this.statsBackground.displayHeight / 2,
    );

    if (this.secondCar) {
      this.drawStatsFrame(this.statsFrame2, this.statsBackground2);
      this.death.setOrigin(0.5);
      this.death2.setOrigin(0.5);
    }
  }

  // An empty line of text in a stats box (update() fills in distance and score).
  // originX: 0 = the text starts at x (player 1), 1 = the text ends at x (player 2).
  addStatsText(x, y, originX) {
    return this.scene.add
      .text(x, y, '', {
        fontFamily: 'Silkscreen',
        fontSize: `${30 * this.scaleFactor}px`,
      })
      .setOrigin(originX, 0)
      .setDepth(STATS_TEXT_DEPTH);
  }

  // The big red "DEAD" over a stats box, hidden until the player dies (see greyOut).
  addDeathText(margin) {
    return this.scene.add
      .text(margin, margin, '', {
        fontFamily: 'Tiny5',
        fontSize: `${150 * this.scaleFactor}px`,
      })
      .setOrigin(0, 0)
      .setDepth(DEATH_TEXT_DEPTH)
      .setText('DEAD')
      .setColor('red')
      .setStroke('black', 10)
      .setRotation(0.1)
      .setAlpha(0.6)
      .setVisible(false);
  }

  addStatsBackground(x) {
    return this.scene.add
      .image(x, 0, 'stats-background')
      .setDepth(STATS_BACKGROUND_DEPTH)
      .setScale(0.5 * this.scaleFactor)
      .setOrigin(0);
  }

  // Creates one speedometer in a bottom corner: 'left' for player 1, 'right' for player 2.
  // Returns its parts: the dial, the pointer, the "60 km/h" text and the dark box behind them.
  createSpeedometer(side) {
    const { width, height } = this.scene.scale;
    const isLeft = side === 'left';
    const padding = 15 * this.scaleFactor;

    const dial = this.scene.add
      .image(isLeft ? padding : width - padding, height - padding, 'speedometer')
      .setScale(1.15 * this.scaleFactor)
      .setOrigin(isLeft ? 0 : 1, 1)
      .setDepth(SPEEDOMETER_DEPTH)
      .setFlipX(true);

    // The dial is anchored at its outer corner, so its middle lies towards the screen centre
    const centerX = isLeft ? dial.x + dial.displayWidth / 2 : dial.x - dial.displayWidth / 2;

    const pointer = this.scene.add
      .image(centerX, dial.y, 'speedometer-pointer')
      .setScale(0.55 * this.scaleFactor)
      .setOrigin(0.43, 0.5)
      .setDepth(SPEEDOMETER_DEPTH + 1)
      .setTint(0xffffff)
      .setTintMode(Phaser.TintModes.FILL);
    pointer.y -= pointer.displayHeight * 0.3;

    const text = this.scene.add
      .text(centerX, dial.y - dial.displayHeight - 10 * this.scaleFactor, '60 km/h', {
        fontFamily: 'Silkscreen',
        fontSize: `${40 * this.scaleFactor}px`,
      })
      .setOrigin(0.5, 1)
      .setDepth(SPEEDOMETER_DEPTH + 1);

    const boxX = isLeft ? dial.x - padding : dial.x - dial.displayWidth - padding;
    const boxY = text.y - text.displayHeight - 5 * this.scaleFactor;
    const boxWidth = dial.displayWidth + padding * 2;
    const boxHeight = height - boxY;

    const background = this.scene.add.graphics().setDepth(SPEEDOMETER_DEPTH - 1);
    background.fillStyle(0x000000, 0.85);
    background.fillRect(boxX, boxY, boxWidth, boxHeight);
    background.lineStyle(10, 0x000000, 1);
    background.strokeRect(boxX, boxY, boxWidth, boxHeight);

    return { dial, pointer, text, background };
  }

  // The list of power-up icons shown for a player.
  getPowerupList(player) {
    return player === 1 ? this.activePowerupsP1 : this.activePowerupsP2;
  }

  drawStatsFrame(frame, background) {
    const { x, y, displayWidth, displayHeight } = background;
    frame.clear();
    frame.fillStyle(0x000000, 0.9);
    frame.fillRect(x, y, displayWidth, displayHeight);
    frame.lineStyle(10, 0x000000, 1);
    frame.strokeRect(x, y, displayWidth, displayHeight);
    frame.setDepth(1);
  }

  // `smoothing` is the share the shown speed moves towards the real speed in this frame.
  updateSpeedometer(car, shownKmh, speedText, pointer, smoothing) {
    const speedPercent =
      (this.scene.track1.speed - ROAD_BASE_SPEED) / (ROAD_MAX_SPEED - ROAD_BASE_SPEED);
    const carVelocity = car.body ? car.body.velocity.y : 0;
    let kmh = Phaser.Math.Linear(60, 220, speedPercent);
    if (carVelocity < 0) kmh += 10;
    if (carVelocity > 0) kmh -= 10;
    if (car.dead) kmh = 0;
    shownKmh += (kmh - shownKmh) * smoothing;
    if (Math.round(shownKmh) >= 220) {
      speedText.setText('MAX! km/h');
    } else {
      speedText.setText(`${Math.round(shownKmh)} km/h`);
    }

    const pointerPercent = Math.max((shownKmh - 60) / (220 - 60), 0);
    pointer.setAngle(Phaser.Math.Linear(-115, 60, pointerPercent));

    return shownKmh;
  }

  // delta: length of the frame in milliseconds, so the needles move equally fast on every monitor
  update(delta = FRAME_MS_AT_60_FPS) {
    const smoothing = smoothingShare(SPEEDOMETER_SMOOTHING, FRAME_MS_AT_60_FPS, delta);

    this.shownKmh = this.updateSpeedometer(
      this.car,
      this.shownKmh,
      this.speedText,
      this.speedoMeterPointer,
      smoothing,
    );

    if (this.secondCar) {
      this.distanceText.setText(`P1 Distance: ${this.car.calculate_km().toFixed(2)} km`);
      this.scoreText.setText(`P1 Score: ${this.car.score}`);

      this.distanceText2.setText(`P2 Distance: ${this.secondCar.calculate_km().toFixed(2)} km`);
      this.scoreText2.setText(`P2 Score: ${this.secondCar.score}`);

      this.shownKmh2 = this.updateSpeedometer(
        this.secondCar,
        this.shownKmh2,
        this.speedText2,
        this.speedoMeterPointer2,
        smoothing,
      );
      this.death2.setPosition(
        this.scene.scale.width - this.statsBackground2.displayWidth / 2,
        this.statsBackground2.displayHeight / 2,
      );
    } else {
      this.distanceText.setText(`Distance: ${this.car.calculate_km().toFixed(2)} km`);
      this.scoreText.setText(`Score: ${this.car.score}`);
    }
  }

  greyOut(player) {
    const parts =
      player === 1
        ? [this.statsBackground, this.distanceText, this.scoreText]
        : [this.statsBackground2, this.distanceText2, this.scoreText2];

    if (player === 1) {
      parts.push(this.scene.hotbar, this.scene.hotbarCoin, this.scene.coinText1);
      parts.push(...(this.scene.shopPromptsP1 ?? []));
      parts.push(
        this.speedoMeter,
        this.speedoMeterPointer,
        this.speedText,
        this.speedoMeterBackground,
      );
      this.showDeathOverlay(1);
    } else {
      parts.push(this.scene.hotbar2, this.scene.hotbarCoin2, this.scene.coinText2);
      parts.push(...(this.scene.shopPromptsP2 ?? []));
      parts.push(
        this.speedoMeter2,
        this.speedoMeterPointer2,
        this.speedText2,
        this.speedoMeterBackground2,
      );
      this.showDeathOverlay(2);
    }

    this.scene.tweens.add({
      targets: parts.filter(Boolean),
      alpha: 0.4,
      duration: 300,
      ease: 'Sine.easeOut',
    });
  }

  showDeathOverlay(player) {
    const death = player === 1 ? this.death : this.death2;

    death.setVisible(true).setScale(0).setAlpha(0);

    this.scene.tweens.add({
      targets: death,
      scale: 1,
      alpha: 0.6,
      duration: 300,
      ease: 'Back.easeOut',
    });
  }

  showPowerupTimer(texture, duration = 10000, scale = 0.05, player = 1) {
    const icon = this.scene.add
      .image(0, 180 * this.scaleFactor, texture)
      .setScale(scale * this.scaleFactor)
      .setDepth(10);

    const overlay = this.scene.add.graphics();
    overlay.setDepth(11);

    const powerup = {
      icon,
      overlay,
      permanent: true,
      type: texture,
      player,
    };

    this.getPowerupList(player).push(powerup);

    this.layoutPowerups();

    const progress = { value: 0 };

    powerup.tween = this.scene.tweens.add({
      targets: progress,
      value: 1,
      duration,

      onUpdate: () => {
        overlay.clear();
        overlay.fillStyle(0x000000, 0.7);

        overlay.fillRect(
          icon.x - icon.displayWidth / 2,
          icon.y - icon.displayHeight / 2,
          icon.displayWidth,
          icon.displayHeight * progress.value,
        );
      },

      onComplete: () => {
        overlay.destroy();
        icon.destroy();

        const list = this.getPowerupList(player);

        const index = list.indexOf(powerup);

        if (index !== -1) {
          list.splice(index, 1);
        }

        this.layoutPowerups();
      },
    });
  }

  layoutPowerups() {
    const y = 140 * this.scaleFactor;
    const spacing = 50 * this.scaleFactor;

    // P1 icons
    const startX1 = 60 * this.scaleFactor;

    this.activePowerupsP1.forEach((powerup, index) => {
      this.scene.tweens.add({
        targets: powerup.icon,
        x: startX1 + spacing * index,
        y: y,
        duration: 200,
        ease: 'Power2',
      });
    });

    // P2 icons
    const startX2 = this.scene.scale.width - 60 * this.scaleFactor;

    this.activePowerupsP2.forEach((powerup, index) => {
      powerup.icon.setPosition(startX2 - spacing * index, y);
    });
  }

  displayExtraLife(player = 1) {
    if (player === 1 && this.extraLifePowerupP1) {
      return;
    }

    if (player === 2 && this.extraLifePowerupP2) {
      return;
    }

    const icon = this.scene.add
      .image(0, 0, 'extraLife')
      .setScale(0.02 * this.scaleFactor)
      .setDepth(10);

    const powerup = {
      icon,
      permanent: true,
      type: 'extraLife',
    };

    if (player === 1) {
      this.extraLifePowerupP1 = powerup;
    } else {
      this.extraLifePowerupP2 = powerup;
    }
    this.getPowerupList(player).unshift(powerup);

    this.layoutPowerups();
  }

  deactivateExtraLife(player = 1) {
    const powerup = player === 1 ? this.extraLifePowerupP1 : this.extraLifePowerupP2;

    if (!powerup) {
      return;
    }

    powerup.icon.destroy();

    const list = this.getPowerupList(player);

    const index = list.indexOf(powerup);

    if (index !== -1) {
      list.splice(index, 1);
    }

    if (player === 1) {
      this.extraLifePowerupP1 = null;
    } else {
      this.extraLifePowerupP2 = null;
    }

    this.layoutPowerups();
  }
}
