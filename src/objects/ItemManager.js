import Phaser from 'phaser';
import InputManager from './InputManager.js';
import { smoothingShare } from '../utils/smoothing.js';

const MAGNET_DURATION_MS = 10000;
const MAGNET_RANGE = 600;
// A coin in range comes 10 % closer to the car every 16 milliseconds.
const MAGNET_PULL = 0.1;
const MAGNET_PULL_STEP_MS = 16;
const SIZE_CHANGE_DURATION_MS = 10000; // how long a car stays shrunk or grown
const SLIDE_DURATION_MS = 1250; // how long a car slides to the next lane on ice or oil
const SLIDE_LOCK_MS = 1500; // how long ice or oil lock the steering

export default class ItemManager {
  constructor(scene) {
    this.scene = scene;
    this.inputManager = new InputManager(scene);
    this.inputManager.create();
    scene.InputManager = this.inputManager;

    this.key1 = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ONE);
    this.key2 = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.TWO);
    this.key3 = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.THREE);
    this.numpad1 = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.NUMPAD_ONE);
    this.numpad2 = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.NUMPAD_TWO);
    this.numpad3 = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.NUMPAD_THREE);

    this.coinBudgetPlayer1 = 0;
    this.coinBudgetPlayer2 = 0;

    this.coinMultiplierOnP1 = false;
    this.coinMultiplierOnP2 = false;

    this.itemShieldPrize = 35;
    this.itemShrinkPrize = 25;
    this.itemHeartPrize = 40;

    if (this.scene.isMultiplayer) {
      this.itemShieldPrize = 25;
      this.itemShrinkPrize = 15;
      this.itemHeartPrize = 30;
    }

    this.nauseaTweenActive = false;
    this.nauseaCount = 0;
    this.schildAktivCar1 = false;
    this.schildAktivCar2 = false;

    this.extraLifeActiveCar1 = false;
    this.extraLifeActiveCar2 = false;
    this.invulnerableCar1 = false;
    this.invulnerableCar2 = false;

    this.carshrinkP1 = false;
    this.carshrinkP2 = false;
    this.cargrowP1 = false;
    this.cargrowP2 = false;
    this.originScale = this.scene.car.scale;
    this.carScaleTweens = new WeakMap();
  }

  animateCarScale(car, scale) {
    this.carScaleTweens.get(car)?.stop();

    const tween = this.scene.tweens.add({
      targets: car,
      scaleX: scale,
      scaleY: scale,
      duration: 300,
      ease: 'Back.easeOut',
    });

    this.carScaleTweens.set(car, tween);
  }

  removeOldPowerupTimer(texture, player) {
    const list = this.scene.hud.getPowerupList(player);

    const index = list.findIndex((powerup) => powerup.type === texture);

    if (index !== -1) {
      const oldPowerup = list[index];

      // Otherwise the timer tween keeps drawing on the destroyed overlay.
      oldPowerup.tween?.stop();
      oldPowerup.icon.destroy();
      oldPowerup.overlay.destroy();

      list.splice(index, 1);
      this.scene.hud.layoutPowerups();
    }
  }

  getPlayerCar(player) {
    return player === 1 ? this.scene.car : this.scene.secondCar;
  }

  getPlayerNumber(car) {
    return car === this.scene.secondCar ? 2 : 1;
  }

  itemShrink(player) {
    const texture = 'shrink';
    const playerNumber = player === 1 ? 1 : 2;
    const car = this.getPlayerCar(player);
    this[`carshrinkP${playerNumber}`] = true;

    this.removeOldPowerupTimer(texture, player);

    this.scene.hud.showPowerupTimer(texture, SIZE_CHANGE_DURATION_MS, 0.1, player);

    if (car.growTimer) {
      car.growTimer.remove();
      car.growTimer = null;
      this[`cargrowP${playerNumber}`] = false;
    }

    if (car.shrinkTimer) {
      car.shrinkTimer.remove();
    }

    this.animateCarScale(car, this.originScale * 0.5);
    this.scene.sound.play('change-size', { volume: 0.3 });

    car.shrinkTimer = this.scene.time.delayedCall(SIZE_CHANGE_DURATION_MS, () => {
      this.animateCarScale(car, this.originScale);
      this.scene.sound.play('restore-size', { volume: 0.3 });
      car.shrinkTimer = null;
      this[`carshrinkP${playerNumber}`] = false;
    });
  }

  itemGrow(player) {
    const texture = 'grow';
    const playerNumber = player === 1 ? 1 : 2;
    const car = this.getPlayerCar(player);
    this[`cargrowP${playerNumber}`] = true;

    this.removeOldPowerupTimer(texture, player);

    this.scene.hud.showPowerupTimer(texture, SIZE_CHANGE_DURATION_MS, 0.04, player);

    if (car.shrinkTimer) {
      car.shrinkTimer.remove();
      car.shrinkTimer = null;
      this[`carshrinkP${playerNumber}`] = false;
    }

    if (car.growTimer) {
      car.growTimer.remove();
    }

    this.animateCarScale(car, this.originScale * 1.5);
    this.scene.sound.play('change-size', { volume: 0.3 });

    car.growTimer = this.scene.time.delayedCall(SIZE_CHANGE_DURATION_MS, () => {
      this.animateCarScale(car, this.originScale);
      this.scene.sound.play('restore-size', { volume: 0.3 });
      car.growTimer = null;
      this[`cargrowP${playerNumber}`] = false;
    });
  }

  itemExtraLife(player) {
    this.scene.hud.displayExtraLife(player);
    this.scene.sound.play('collect-extra-life', { volume: 0.3 });

    this[`extraLifeActiveCar${player === 1 ? 1 : 2}`] = true;
  }

  useExtraLife(car, player) {
    const playerNumber = player === 1 ? 1 : 2;
    this[`extraLifeActiveCar${playerNumber}`] = false;
    this[`invulnerableCar${playerNumber}`] = true;
    this.inputManager.rumbleCrash(player, false);

    car.setTint(0xff0000);
    this.scene.hud.deactivateExtraLife(player);

    this.scene.tweens.add({
      targets: car,
      alpha: 0.3,
      duration: 200,
      yoyo: true,
      repeat: 4,
      onComplete: () => {
        car.setAlpha(1);
        car.clearTint();
      },
    });

    this.scene.time.delayedCall(1000, () => {
      this[`invulnerableCar${playerNumber}`] = false;
      car.clearTint();
    });
  }

  itemShield(player) {
    const texture = 'shield';
    const christmas = this.scene.registry.get('gameMode') === 'christmas';
    const car = player === 2 ? this.scene.secondCar : this.scene.car;
    let carTexture = christmas ? 'winter-car' : 'car';
    let shieldTexture = christmas ? 'carShieldChristmas' : 'carShield';

    if (player === 2) {
      carTexture = christmas ? 'winter-car2' : 'car2';
      shieldTexture = christmas ? 'carShieldChristmas2' : 'carShield2';
    }

    this.removeOldPowerupTimer(texture, player);
    this.scene.hud.showPowerupTimer(texture, 8000, 0.04, player);

    if (car.shieldTimer) {
      car.shieldTimer.remove();
    }

    if (car.shieldBlinkTimer) {
      car.shieldBlinkTween?.stop();
      car.shieldBlinkTween = null;
      car.shieldBlinkTimer.remove();
    }

    car.alpha = 1;
    const playerNumber = player === 1 ? 1 : 2;
    this[`schildAktivCar${playerNumber}`] = true;

    // shield texture has a different size, so keep the car as big as it was
    const oldWidth = car.displayWidth;
    const oldHeight = car.displayHeight;
    car.setTexture(shieldTexture);
    car.setDisplaySize(oldWidth, oldHeight);
    this.scene.sound.play('shield-collected', { volume: 0.3 });

    car.shieldBlinkTimer = this.scene.time.delayedCall(4500, () => {
      car.shieldBlinkTween?.stop();
      car.shieldBlinkTween = null;
      car.shieldBlinkTween = this.scene.tweens.add({
        targets: car,
        alpha: 0.2,
        duration: 700,
        yoyo: true,
        repeat: -1,
      });
    });

    car.shieldTimer = this.scene.time.delayedCall(8000, () => {
      car.shieldBlinkTween?.stop();
      car.shieldBlinkTween = null;
      this[`schildAktivCar${playerNumber}`] = false;
      car.alpha = 1;

      // size is checked again here in case the car shrank or grew during the shield
      const width = car.displayWidth;
      const height = car.displayHeight;
      car.setTexture(carTexture);
      car.setDisplaySize(width, height);

      this.scene.sound.play('shield-over', { volume: 0.3 });

      car.shieldTimer = null;
      car.shieldBlinkTimer = null;
    });
  }

  activateMagnet(car, player) {
    if (!car || !car.active || car.dead) {
      return false;
    }

    const texture = 'magnet';
    this.removeOldPowerupTimer(texture, player);
    this.scene.hud.showPowerupTimer(texture, MAGNET_DURATION_MS, 0.2, player);
    this.scene.sound.play('collect-magnet', { volume: 0.3 });

    const timerKey = player === 1 ? 'magnetTimerP1' : 'magnetTimerP2';

    this[timerKey]?.remove();

    // While this is true, updateMagnets pulls the coins towards the car every frame.
    car.magnetActive = true;

    this[timerKey] = this.scene.time.delayedCall(MAGNET_DURATION_MS, () => {
      car.magnetActive = false;
      this[timerKey] = null;
    });

    return true;
  }

  // Called every frame (see GameSceneFrame.js).
  updateMagnets(delta) {
    for (const car of [this.scene.car, this.scene.secondCar]) {
      if (!car || !car.magnetActive || !car.active || car.dead) continue;

      this.updateMagnet(car, delta);
    }
  }

  updateMagnet(car, delta) {
    // The pull depends on the length of the frame, so it looks the same on every monitor.
    const pull = smoothingShare(MAGNET_PULL, MAGNET_PULL_STEP_MS, delta);

    for (const object of this.scene.roadObjects) {
      if (!object.active || object.texture?.key !== 'coin') {
        continue;
      }

      const distance = Phaser.Math.Distance.Between(car.x, car.y, object.x, object.y);

      if (distance < MAGNET_RANGE) {
        object.x += (car.x - object.x) * pull;
        object.y += (car.y - object.y) * pull;
      }
    }
  }

  lebenCheck(car, object) {
    // Duck check
    if (object.texture.key === 'random-object2') {
      this.yeet(object, 'duck-fly-up', 'duck-fly-down');
      return;
    }

    if (object.texture.key === 'random-object6') {
      this.yeet(object);
      return;
    }

    const player = this.getPlayerNumber(car);
    const playerNumber = player === 1 ? 1 : 2;

    if (this[`invulnerableCar${playerNumber}`]) {
      return;
    }

    if (this[`schildAktivCar${playerNumber}`]) {
      return;
    }

    if (this[`extraLifeActiveCar${playerNumber}`]) {
      this.useExtraLife(car, player);
      return;
    }
    this.scene.gameOver(car);
  }

  itemNausea() {
    if (this.nauseaTweenActive) {
      this.nauseaCount++;
      return;
    }

    this.startNauseaTween();
  }

  startNauseaTween() {
    this.nauseaTweenActive = true;

    this.scene.tweens.add({
      targets: this.scene.cameras.main,
      rotation: 0.05,
      zoom: 1.2,
      duration: 500,
      yoyo: true,
      repeat: 2.5,
      onComplete: () => {
        this.scene.cameras.main.rotation = 0;
        this.scene.cameras.main.zoom = 1;

        if (this.nauseaCount > 0) {
          this.nauseaCount--;
          this.startNauseaTween();
        } else {
          this.nauseaTweenActive = false;
        }
      },
    });
  }

  yeet(target, texture1 = undefined, texture2 = undefined) {
    target.body.enable = false;

    const startX = target.x;
    const startY = target.y;
    const frameDuration = 100;
    let currentFrame = -1;

    const windowWidth = this.scene.scale.width;

    const tweens = this.scene.tweens;
    tweens.add({
      targets: target,
      x: startX > windowWidth / 2 ? startX + 800 : startX - 800,
      duration: 1000,
    });

    tweens.addCounter({
      from: 0,
      to: 1,
      duration: 1000,
      onUpdate: (tween) => {
        if (!target.active) {
          return;
        }

        const t = tween.getValue();
        target.y = startY + t * 25 - Math.sin(t * Math.PI) * 350;

        if (texture1 && texture2) {
          const frame = Math.floor((t * 1000) / frameDuration);
          if (frame !== currentFrame) {
            currentFrame = frame;
            target.setTexture(frame % 2 === 0 ? texture1 : texture2);
          }
        }
      },
    });
  }

  itemRandom(player) {
    const random = Phaser.Math.Between(1, 5);
    const car = this.getPlayerCar(player);
    const items = ['shrink', 'grow', 'shield', 'nausea', 'magnet'];
    this.inputManager.rumbleItem(player, items[random - 1]);

    if (random === 1) {
      return this.itemShrink(player);
    } else if (random === 2) {
      return this.itemGrow(player);
    } else if (random === 3) {
      return this.itemShield(player);
    } else if (random === 4) {
      return this.itemNausea();
    } else if (random === 5) {
      return this.activateMagnet(car, player);
    }
  }

  // Ice and oil push the car one lane to the left or right (random).
  slideToRandomSide(car) {
    const direction = Phaser.Math.Between(0, 1) ? 1 : -1;
    const targetLane = Phaser.Math.Clamp(car.currentLane + direction, -1, car.lanes.length);

    // lane -1 or 4 doesn't exist, so the car slides into the wall instead
    // bumpWall blocks lane changes on its own until the car is back, so no input lock needed
    if (targetLane === -1) {
      car.inputLocked = false;
      car.bumpWall('left');
    } else if (targetLane === car.lanes.length) {
      car.inputLocked = false;
      car.bumpWall('right');
    } else {
      car.currentLane = targetLane;

      this.scene.tweens.add({
        targets: car,
        x: car.lanes[targetLane],
        duration: SLIDE_DURATION_MS,
      });
    }
  }

  iceEffect(car) {
    if (car.iceTriggered) {
      return;
    }

    car.inputLocked = true;
    car.iceTriggered = true;

    this.slideToRandomSide(car);

    this.scene.time.delayedCall(SLIDE_LOCK_MS, () => {
      car.iceTriggered = false;
      car.inputLocked = false;
    });
  }

  oilEffect(car) {
    if (car.oilTriggered) {
      return;
    }

    car.oilTriggered = true;
    car.inputLocked = true;
    this.inputManager.rumbleEffect(this.getPlayerNumber(car), 'oil');

    this.slideToRandomSide(car);

    this.scene.time.delayedCall(SLIDE_LOCK_MS, () => {
      car.oilTriggered = false;
      car.inputLocked = false;
    });
  }

  coinBudgetPlus(player, multiplier = 1) {
    const playerNumber = player === 1 ? 1 : 2;
    const budgetKey = `coinBudgetPlayer${playerNumber}`;
    this[budgetKey] += multiplier;
  }

  multiplyCoins(car, item) {
    const texture = 'coinMultiplier';
    const player = this.getPlayerNumber(car);

    this.removeOldPowerupTimer(texture, player);
    this.inputManager.rumbleEffect(player, 'coinMultiplier');

    this.scene.sound.play('coin-multiplier-picked-up', {
      volume: player === 1 ? 0.6 : 0.3,
    });

    this.scene.hud.showPowerupTimer(texture, 10000, 0.03, player);

    car.multiplierTimer?.remove();

    car.coinMultiplier = 2;

    car.multiplierTimer = this.scene.time.delayedCall(10000, () => {
      car.coinMultiplier = 1;
      car.multiplierTimer = null;
    });

    item.destroy();
  }

  itemShop() {
    const controlsP1 = this.inputManager.getControlsP1;
    const controlsP2 = this.inputManager.getControlsP2;
    const players = [
      {
        number: 1,
        controls: controlsP1,
        keys: [this.key1, this.key2, this.key3],
        budgetKey: 'coinBudgetPlayer1',
        extraLifeKey: 'extraLifeActiveCar1',
      },
      {
        number: 2,
        controls: controlsP2,
        keys: [this.numpad1, this.numpad2, this.numpad3],
        budgetKey: 'coinBudgetPlayer2',
        extraLifeKey: 'extraLifeActiveCar2',
      },
    ];

    for (const { number, controls, keys, budgetKey, extraLifeKey } of players) {
      const getBudget = () => this[budgetKey];
      const spend = (price) => {
        this[budgetKey] -= price;
      };

      if (
        // Gamepad: A buys the shield, B shrinks, Y buys the extra life
        (Phaser.Input.Keyboard.JustDown(keys[0]) || controls.button1) &&
        getBudget() >= this.itemShieldPrize
      ) {
        this.itemShield(number);
        this.inputManager.rumbleItem(number, 'shield', { fromBox: false });
        spend(this.itemShieldPrize);
      }

      if (
        (Phaser.Input.Keyboard.JustDown(keys[1]) || controls.button2) &&
        getBudget() >= this.itemShrinkPrize
      ) {
        this.itemShrink(number);
        this.inputManager.rumbleItem(number, 'shrink', { fromBox: false });
        spend(this.itemShrinkPrize);
      }

      if (
        // button4 also fires on Escape for Player 1; only the gamepad's Y should buy here
        (Phaser.Input.Keyboard.JustDown(keys[2]) ||
          (controls.button4 && !this.inputManager.keys.escape.isDown)) &&
        getBudget() >= this.itemHeartPrize &&
        !this[extraLifeKey]
      ) {
        this.itemExtraLife(number);
        this.inputManager.rumbleEffect(number, 'heart');
        spend(this.itemHeartPrize);
      }
    }
  }
}
