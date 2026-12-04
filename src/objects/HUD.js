import Phaser from 'phaser';

export const HUD_DEPTH = 100000;

export default class HUD {
  constructor(scene, car, secondCar = null) {
    this.car = car;
    this.secondCar = secondCar;
    this.scaleFactor = Math.min(scene.scale.width / 1920, scene.scale.height / 1080);
    this.scene = scene;
    const margin = 30 * this.scaleFactor;
    this.statsFrame = scene.add.graphics();
    this.statsFrame2 = scene.add.graphics();
    this.activePowerupsP1 = [];
    this.activePowerupsP2 = [];
    this.extraLifePowerupP1 = null;
    this.extraLifePowerupP2 = null;

    // Player 1 (top-left)
    this.distanceText = scene.add
      .text(margin, margin, '', {
        fontFamily: 'Silkscreen',
        fontSize: `${25 * this.scaleFactor}px`,
      })
      .setOrigin(0, 0)
      .setDepth(HUD_DEPTH + 5);

    this.scoreText = scene.add
      .text(margin, margin + 40 * this.scaleFactor, '', {
        fontFamily: 'Silkscreen',
        fontSize: `${25 * this.scaleFactor}px`,
      })
      .setOrigin(0, 0)
      .setDepth(HUD_DEPTH + 5);

    this.death = scene.add
      .text(margin, margin, '', {
        fontFamily: 'Tiny5',
        fontSize: `${150 * this.scaleFactor}px`,
      })
      .setOrigin(0, 0)
      .setDepth(HUD_DEPTH + 500)
      .setText('DEAD')
      .setColor('red')
      .setStroke('black', 10)
      .setRotation(0.1)
      .setAlpha(0.6)
      .setVisible(false);

    this.speedoMeter = scene.add
      .image(this.scene.scale.width - 0 * this.scaleFactor, 0 * this.scaleFactor, 'speedometer')
      .setScale(0.8 * this.scaleFactor)
      .setOrigin(0, 1)
      .setDepth(HUD_DEPTH + 10000)
      .setFlipX(true);

    // Speedometer (bottom-left)
    const padding = 15 * this.scaleFactor;

    this.speedoMeterBackground = this.scene.add
      .image(
        140 * this.scaleFactor,
        this.scene.scale.height - 110 * this.scaleFactor,
        'speed-ui-border',
      )
      .setScale(0.25 * this.scaleFactor);

    this.speedoMeter
      .setPosition(this.speedoMeterBackground.x, this.speedoMeterBackground.y + padding)
      .setOrigin(0.5);

    this.speedoMeterPointer = scene.add
      .image(this.speedoMeter.x, this.speedoMeter.y + padding * 3, 'speedometer-pointer')
      .setScale(0.33 * this.scaleFactor)
      .setOrigin(0.5)
      .setDepth(HUD_DEPTH + 10001)
      .setTint(0xffffff)
      .setTintMode(Phaser.TintModes.FILL);
    this.speedoMeterPointer.y -= this.speedoMeterPointer.displayHeight * 0.3;

    this.speedText = scene.add
      .text(this.speedoMeter.x, this.speedoMeter.y - padding * 4, '60 km/h', {
        fontFamily: 'Silkscreen',
        fontSize: `${30 * this.scaleFactor}px`,
      })
      .setOrigin(0.5, 1)
      .setDepth(HUD_DEPTH + 10001);

    this.shownKmh = 60;
    // Player 2 (top-right)
    if (this.secondCar) {
      this.distanceText2 = scene.add
        .text(scene.scale.width - margin, margin, '', {
          fontFamily: 'Silkscreen',
          fontSize: `${25 * this.scaleFactor}px`,
        })
        .setOrigin(1, 0)
        .setDepth(HUD_DEPTH + 5);

      this.scoreText2 = scene.add
        .text(scene.scale.width - margin, margin + 40 * this.scaleFactor, '', {
          fontFamily: 'Silkscreen',
          fontSize: `${30 * this.scaleFactor}px`,
        })
        .setOrigin(1, 0)
        .setDepth(HUD_DEPTH + 5);

      this.statsBackground2 = this.scene.add
        .image(this.scene.scale.width - 0 * this.scaleFactor, 0 * this.scaleFactor, 'stats-border')
        .setDepth(HUD_DEPTH + 4)
        .setScale(0.28 * this.scaleFactor)
        .setOrigin(0);
      this.statsBackground2.setFlipX(true);
      this.statsBackground2.x -= this.statsBackground2.displayWidth;

      this.death2 = scene.add
        .text(margin, margin, '', {
          fontFamily: 'Tiny5',
          fontSize: `${150 * this.scaleFactor}px`,
        })
        .setOrigin(0, 0)
        .setDepth(HUD_DEPTH + 500)
        .setText('DEAD')
        .setColor('red')
        .setStroke('black', 10)
        .setRotation(0.1)
        .setAlpha(0.6)
        .setVisible(false);

      // P2 speedometer (bottom-right)

      this.speedoMeterBackground2 = this.scene.add
        .image(
          this.scene.scale.width - 140 * this.scaleFactor,
          this.scene.scale.height - 110 * this.scaleFactor,
          'speed-ui-border',
        )
        .setScale(this.speedoMeterBackground.scale)
        .setOrigin(0.5)
        .setDepth(HUD_DEPTH + 9999);

      this.speedoMeter2 = scene.add
        .image(
          this.scene.scale.width - this.speedoMeterBackground2.displayWidth / 2,
          this.speedoMeter.y,
          'speedometer',
        )
        .setScale(0.8 * this.scaleFactor)
        .setOrigin(0.5)
        .setDepth(HUD_DEPTH + 10000)
        .setFlipX(true);

      this.speedoMeterPointer2 = scene.add
        .image(
          this.scene.scale.width - this.speedoMeterBackground.displayWidth / 2,
          this.speedoMeter2.y + padding * 3,
          'speedometer-pointer',
        )
        .setScale(this.speedoMeterPointer.scale)
        .setOrigin(0.5)
        .setDepth(HUD_DEPTH + 10001)
        .setTint(0xffffff)
        .setTintMode(Phaser.TintModes.FILL);
      this.speedoMeterPointer2.y -= this.speedoMeterPointer2.displayHeight * 0.3;

      this.speedText2 = scene.add
        .text(
          this.scene.scale.width - this.speedoMeterBackground.displayWidth / 2,
          this.speedText.y,
          '60 km/h',
          {
            fontFamily: 'Silkscreen',
            fontSize: `${30 * this.scaleFactor}px`,
          },
        )
        .setOrigin(0.5, 1)
        .setDepth(HUD_DEPTH + 10001);

      this.shownKmh2 = 60;
    }

    this.statsBackground = this.scene.add
      .image(0 * this.scaleFactor, 0 * this.scaleFactor, 'stats-border')
      .setDepth(HUD_DEPTH + 4)
      .setScale(0.3 * this.scaleFactor)
      .setOrigin(0);

    this.death.setPosition(
      this.statsBackground.displayWidth / 2,
      this.statsBackground.displayHeight / 2,
    );

    if (this.secondCar) {
      this.death.setOrigin(0.5);
      this.death2.setOrigin(0.5);
    }
  }

  drawStatsFrame(frame, background) {
    const { x, y, displayWidth, displayHeight } = background;
    frame.clear();
    frame.fillStyle(0x000000, 0.9);
    frame.fillRect(x, y, displayWidth, displayHeight);
    frame.lineStyle(10, 0x000000, 1);
    frame.strokeRect(x, y, displayWidth, displayHeight);
    frame.setDepth(HUD_DEPTH + 1);
  }

  updateSpeedometer(car, shownKmh, speedText, pointer, smoothing) {
    const speedPercent = (this.scene.track1.speed - 700) / (1600 - 700);
    const carVelocity = car.body ? car.body.velocity.y : 0;
    let kmh = Phaser.Math.Linear(60, 220, speedPercent);
    if (carVelocity < 0) kmh += 10;
    if (carVelocity > 0) kmh -= 10;
    if (car.dead) kmh = 0;
    shownKmh += (kmh - shownKmh) * smoothing;
    if (Math.round(this.shownKmh) >= 220) {
      speedText.setText('MAX! km/h');
    } else {
      speedText.setText(`${Math.round(shownKmh)} km/h`);
    }

    const pointerPercent = Math.max((shownKmh - 60) / (220 - 60), 0);
    pointer.setAngle(Phaser.Math.Linear(-115, 60, pointerPercent));

    return shownKmh;
  }

  update() {
    this.shownKmh = this.updateSpeedometer(
      this.car,
      this.shownKmh,
      this.speedText,
      this.speedoMeterPointer,
      0.05,
      true,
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
        0.1,
        false,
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
      parts.push(this.scene.hotbar, this.scene.coinText1);
      parts.push(...(this.scene.shopPromptsP1 ?? []));
      parts.push(
        this.speedoMeter,
        this.speedoMeterPointer,
        this.speedText,
        this.speedoMeterBackground,
      );
      this.showDeathOverlay(1);
    } else {
      parts.push(this.scene.hotbar2, this.scene.coinText2);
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
      .setDepth(HUD_DEPTH + 10);

    const overlay = this.scene.add.graphics();
    overlay.setDepth(HUD_DEPTH + 11);

    const powerup = {
      icon,
      overlay,
      permanent: true,
      type: texture,
      player,
    };

    if (player === 1) {
      this.activePowerupsP1.push(powerup);
    } else {
      this.activePowerupsP2.push(powerup);
    }

    this.layoutPowerups();

    const progress = { value: 0 };

    powerup.timerTween = this.scene.tweens.add({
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

        const list = player === 1 ? this.activePowerupsP1 : this.activePowerupsP2;

        const index = list.indexOf(powerup);

        if (index !== -1) {
          list.splice(index, 1);
        }

        this.layoutPowerups();
      },
    });
  }

  clearPowerups(player) {
    const list = player === 1 ? this.activePowerupsP1 : this.activePowerupsP2;
    for (const powerup of list) {
      powerup.timerTween?.stop();
      this.scene.tweens.killTweensOf(powerup.icon);
      powerup.icon.destroy();
      powerup.overlay?.destroy();
    }
    list.length = 0;
    this[`extraLifePowerupP${player}`] = null;
    this.layoutPowerups();
  }

  layoutPowerups() {
    const y = 130 * this.scaleFactor;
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
      .setDepth(HUD_DEPTH + 10);

    const powerup = {
      icon,
      permanent: true,
      type: 'extraLife',
    };

    if (player === 1) {
      this.extraLifePowerupP1 = powerup;
      this.activePowerupsP1.unshift(powerup);
    } else {
      this.extraLifePowerupP2 = powerup;
      this.activePowerupsP2.unshift(powerup);
    }

    this.layoutPowerups();
  }

  deactivateExtraLife(player = 1) {
    const powerup = player === 1 ? this.extraLifePowerupP1 : this.extraLifePowerupP2;

    if (!powerup) {
      return;
    }

    powerup.icon.destroy();

    const list = player === 1 ? this.activePowerupsP1 : this.activePowerupsP2;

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
