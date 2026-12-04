import Phaser from 'phaser';
import { createParallax } from '../../objects/parallax.js';
import InputManager from '../../objects/InputManager.js';
import {
  preloadMenuSounds,
  preloadTypingSounds,
  continueSceneMusic,
} from '../../../audio/sounds.js';
import TypingSoundPlayer from '../../../audio/TypingSoundPlayer.js';
import {
  addButtonPrompt,
  BUTTON_PROMPT_SIZE,
  preloadButtonPrompts,
  updateButtonPromptPressed,
} from '../../objects/buttonPrompts.js';

// Color config
const COLORS = {
  grid: 0x520078,
  border: 0xe32bff,
  selected: 0xc8ff16,
  mainText: '#ffffff',
  secondaryText: '#cdb8e4',
  keyFill: 0x180a24,
  selectedText: '#180a24',
  disabledFill: 0x55515b,
  disabledText: '#8e8993',
};

// Characters shown in the grid, each nested array is one row
const CHARACTER_GRID = [
  ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'],
  ['J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R'],
  ['S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', '0'],
  ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  ['DELETE', 'ENTER'],
];

export default class NameInputScene extends Phaser.Scene {
  // Constructor
  constructor() {
    super('NameInputScene');
  }

  // Init
  init(data) {
    this.isLeaderboardSearch = Boolean(data?.isLeaderboardSearch);
    this.isMultiplayer = this.isLeaderboardSearch ? false : data?.isMultiplayer;
    this.initialSearchQuery = data?.searchQuery ?? '';
    this.searchFilter = data?.currentFilter ?? 'all';
    this.searchSort = data?.currentSort ?? 'distance';
    // Keeps the menu music playing while typing (see continueSceneMusic)
    continueSceneMusic(this);
  }

  // Pre-load
  preload() {
    preloadMenuSounds(this);
    preloadTypingSounds(this);

    // Load background image
    this.load.image(
      'homepage-hintergrund',
      'assets/images/homepage/default-homepage/background.png',
    );

    this.load.image('return-button', 'assets/images/homepage/return-button.png');
    preloadButtonPrompts(this);
  }

  // Create
  create() {
    this.createInput();

    // Setup typing sound manager
    this.typingSound = new TypingSoundPlayer(this);

    this.resetNameState();

    // Calculates scale
    this.scaleFactor = this.scale.height / 1080;

    // Setup parallax background
    this.createParallaxBackground();

    this.characterGrid = CHARACTER_GRID;

    // Setup
    this.createPrompt();
    this.createCharacterGrid();
    this.createKeyboardInput();

    // Update display grid
    this.updateSelection();

    this.createNameField();
    this.createReturnButton();
    this.createButtonPrompts();
  }

  // Create InputManager instance and initialize it
  createInput() {
    this.InputManager = new InputManager(this);
    this.InputManager.create();
    this.previousNavigation = [0, 1].map(() => ({
      left: false,
      right: false,
      up: false,
      down: false,
    }));
  }

  // Resets values
  resetNameState() {
    this.playerNames = [this.initialSearchQuery];
    this.activePlayer = 0;
    this.selectedRow = 0;
    this.selectedColumn = 0;
    this.maxNameLength = this.isLeaderboardSearch ? 45 : 20;
  }

  // The box that shows the label (for example "USERNAME: ") and the name typed so far
  createNameField() {
    const nameY = this.scale.height / 2.8;
    const labelX = this.scale.width / 2 - 334 * this.scaleFactor;
    this.nameFieldWidth = 700 * this.scaleFactor;
    this.nameFontSize = 32 * this.scaleFactor;

    // Creates input box
    this.add
      .rectangle(
        this.scale.width / 2,
        nameY,
        this.nameFieldWidth,
        56 * this.scaleFactor,
        0x180a24,
        0.8,
      )
      .setStrokeStyle(2 * this.scaleFactor, COLORS.selected)
      .setDepth(0);

    // Style for input
    const nameStyle = {
      fontFamily: 'Silkscreen',
      fontSize: `${this.nameFontSize}px`,
      color: COLORS.mainText,
    };

    // Create empty label input
    this.labelText = this.add
      .text(labelX, nameY, '', { ...nameStyle, color: COLORS.secondaryText })
      .setOrigin(0, 0.5);

    // Creates input value display
    this.nameText = this.add.text(labelX, nameY, '', nameStyle).setOrigin(0, 0.5);

    // Update input
    this.updateNamePrompt();
  }

  createReturnButton() {
    this.returnButton = this.add
      .image(200 * this.scaleFactor, 50 * this.scaleFactor, 'return-button')
      .setInteractive({ useHandCursor: true })
      .setScale(0.1 * this.scaleFactor)
      .setOrigin(0.5)
      .on('pointerdown', this.backToHomeFunction, this);
  }

  // Joy-Con button icons: Y next to "back to menu", B next to DELETE, A next to ENTER.
  // Only visible while a Joy-Con was the last input (see update()).
  createButtonPrompts() {
    const size = BUTTON_PROMPT_SIZE * this.scaleFactor;
    const gap = 12 * this.scaleFactor;
    const addPrompt = (button, x, y) =>
      addButtonPrompt(this, button, size).setPosition(x, y).setDepth(2);

    const back = this.returnButton;
    const actionRow = this.characterCells[this.characterCells.length - 1];
    const [deleteCell, enterCell] = actionRow;

    this.buttonPrompts = [
      addPrompt('y', back.x + back.displayWidth / 2 + gap + size / 2, back.y),
      addPrompt('b', deleteCell.x - deleteCell.width / 2 - gap - size / 2, deleteCell.y),
      addPrompt('a', enterCell.x + enterCell.width / 2 + gap + size / 2, enterCell.y),
    ];
  }

  playMenuClick(scene) {
    if (!scene.cache.audio.exists('menu-click')) return;
    // Phaser's sound manager belongs to the game, so scene changes do not cut off clicks.
    scene.sound.play('menu-click', { volume: 0.3 });
  }

  backToHomeFunction = () => {
    this.playMenuClick(this);
    this.InputManager?.rumbleBack();
    if (this.isLeaderboardSearch) {
      this.returnToLeaderboard(this.initialSearchQuery);
      return;
    }
    this.scene.start(
      this.registry.get('gameMode') === 'christmas' ? 'ChristmasScene' : 'MenuScene',
    );
  };

  returnToLeaderboard(searchQuery) {
    this.scene.start('LeaderboardScene', {
      searchQuery,
      currentFilter: this.searchFilter,
      currentSort: this.searchSort,
      focusTarget: 'leaderboard-search',
    });
  }

  createParallaxBackground() {
    this.background = this.add
      .image(this.scale.width / 2, this.scale.height / 2, 'homepage-hintergrund')
      .setDisplaySize(this.scale.width * 1.01, this.scale.height * 1.01)
      .setDepth(-2);

    // Follows the mouse, and glides to the controller's selected key (see update())
    this.parallax = createParallax(this, [
      { object: this.background, base: (w, h) => [w / 2, h / 2], factor: 0.01 },
    ]);
  }

  // Creates input field
  createPrompt() {
    this.prompt = this.add
      .text(
        this.scale.width / 2,
        this.scale.height / 4.5,
        this.isLeaderboardSearch ? 'SEARCH BY NAME' : 'ENTER YOUR NAME',
        {
          fontFamily: 'Silkscreen',
          fontSize: `${66 * this.scaleFactor}px`,
          color: COLORS.mainText,
        },
      )
      .setOrigin(0.5);
  }

  // Sizes and start position of the character grid
  getGridMetrics() {
    const cellWidth = 78 * this.scaleFactor;

    return {
      cellWidth,
      cellHeight: 70 * this.scaleFactor,
      keyWidth: 64 * this.scaleFactor,
      startY: this.scale.height * 0.48,
      gridStartX: (this.scale.width - 8 * cellWidth) / 2,
    };
  }

  // Creates char grid
  createCharacterGrid() {
    const { cellWidth, cellHeight, startY } = this.getGridMetrics();

    this.characterTexts = [];
    this.characterCells = [];

    // Creates container for the characters
    this.add
      .rectangle(
        this.scale.width / 2,
        startY + 1.5 * cellHeight,
        9 * cellWidth,
        4 * cellHeight,
        0x180a24,
        0.45,
      )
      .setStrokeStyle(2 * this.scaleFactor, COLORS.grid)
      .setDepth(-1);

    // For each character
    this.characterGrid.forEach((row, rowIndex) => {
      const rowCells = [];
      const rowTexts = [];

      row.forEach((character, columnIndex) => {
        const box = this.getKeyBox(rowIndex, columnIndex);
        rowCells.push(this.createKeyCell(box, rowIndex, columnIndex));
        rowTexts.push(this.createKeyText(box, character));
      });

      // Adds to list
      this.characterCells.push(rowCells);
      this.characterTexts.push(rowTexts);
    });
  }

  // Position, size and font size of one key.
  // The last row is the action row: it holds the two wide buttons DELETE and ENTER.
  getKeyBox(rowIndex, columnIndex) {
    const { cellWidth, cellHeight, keyWidth, startY, gridStartX } = this.getGridMetrics();
    const isActionRow = rowIndex === this.characterGrid.length - 1;

    if (!isActionRow) {
      return {
        x: gridStartX + columnIndex * cellWidth,
        y: startY + rowIndex * cellHeight,
        width: keyWidth,
        height: 60 * this.scaleFactor,
        fontSize: 40 * this.scaleFactor,
      };
    }

    const actionButtonWidth = 144 * this.scaleFactor;
    const gridLeft = gridStartX - keyWidth / 2;
    const gridRight = gridStartX + 8 * cellWidth + keyWidth / 2;

    return {
      // DELETE sits at the left edge of the grid, ENTER at the right edge
      x: columnIndex === 0 ? gridLeft + actionButtonWidth / 2 : gridRight - actionButtonWidth / 2,
      y: startY + 4 * cellHeight + 10 * this.scaleFactor,
      width: actionButtonWidth,
      height: 56 * this.scaleFactor,
      fontSize: 32 * this.scaleFactor,
    };
  }

  // The clickable rectangle of one key
  createKeyCell(box, rowIndex, columnIndex) {
    const cell = this.add
      .rectangle(box.x, box.y, box.width, box.height, COLORS.keyFill)
      .setStrokeStyle(2 * this.scaleFactor, COLORS.border)
      .setDepth(0)
      .setInteractive({ useHandCursor: true });

    // On hover
    cell.on('pointerover', () => {
      this.setSelection(rowIndex, columnIndex, true);
    });

    // On click
    cell.on('pointerdown', (pointer) => {
      if (!pointer.leftButtonDown()) return;

      this.selectedRow = rowIndex;
      this.selectedColumn = columnIndex;
      this.updateSelection();
      this.selectCharacter();
    });

    return cell;
  }

  // The letter (or word) on one key
  createKeyText(box, character) {
    return this.add
      .text(box.x, box.y, character, {
        fontFamily: 'Silkscreen',
        fontSize: `${box.fontSize}px`,
        color: COLORS.mainText,
      })
      .setOrigin(0.5)
      .setDepth(1);
  }

  // Creates keyboard listener
  createKeyboardInput() {
    let selectedAll = false;

    // On key press
    const handleKeyDown = (event) => {
      const currentName = this.playerNames[this.activePlayer] || '';

      // Ctrl+A
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
        // Prevent default
        event.preventDefault();

        // Only select all when the input is not empty
        selectedAll = currentName.length > 0;

        // Update input value display
        this.updateNamePrompt();
        return;
      }

      // Enter
      if (event.key === 'Enter') {
        this.submitName();
        return;
      }

      // Backspace
      if (event.key === 'Backspace') {
        if (selectedAll) {
          this.playerNames[this.activePlayer] = '';
          selectedAll = false;
        } else {
          this.moveSelectionToCharacter('DELETE');
          this.deleteCharacter();
        }

        // Update input value display
        this.updateNamePrompt();
        return;
      }

      // Usual char
      if (/^[a-zA-Z0-9]$/.test(event.key)) {
        const character = event.key.toUpperCase();

        // Replace all
        if (selectedAll) {
          this.playerNames[this.activePlayer] = character;

          // Reset selected all
          selectedAll = false;
        } else if (currentName.length < this.maxNameLength) {
          this.playerNames[this.activePlayer] = currentName + character;
        }

        this.moveSelectionToCharacter(character);
        this.typingSound.play();
      }

      // Update input value
      this.updateNamePrompt();
    };

    // Starts listener
    this.input.keyboard.on('keydown', handleKeyDown);

    // On shutdown
    this.events.once('shutdown', () => {
      this.input.keyboard.off('keydown', handleKeyDown);
    });
  }

  // Moves selection to char
  moveSelectionToCharacter(character) {
    const rowIndex = this.characterGrid.findIndex((row) => row.includes(character));

    // Not found
    if (rowIndex === -1) {
      return;
    }

    // Sets row
    this.selectedRow = rowIndex;

    // Sets column
    this.selectedColumn = this.characterGrid[rowIndex].indexOf(character);

    // Updates display grid
    this.updateSelection();
  }

  // Selects cell
  setSelection(row, column, playFocusSound = false) {
    const selectionChanged = row !== this.selectedRow || column !== this.selectedColumn;
    this.selectedRow = row;
    this.selectedColumn = column;
    this.updateSelection();

    if (
      playFocusSound &&
      selectionChanged &&
      !this.sound.locked &&
      this.cache.audio.exists('menu-focus')
    ) {
      this.sound.play('menu-focus', { volume: 0.12 });
    }
  }

  // Vibrates the typing player's controller (or `playerIndex`'s, 0 = Player 1) for a
  // virtual keyboard action; see InputManager.rumbleKeyboard
  keyboardRumble(effect, playerIndex = this.activePlayer) {
    this.InputManager?.rumbleKeyboard(playerIndex + 1, effect);
  }

  // Submits name
  submitName() {
    const currentName = (this.playerNames[this.activePlayer] || '').trim();

    if (this.isLeaderboardSearch) {
      this.keyboardRumble('enter');
      this.returnToLeaderboard(currentName);
      return;
    }

    // Name is empty
    if (currentName.length === 0) {
      this.keyboardRumble('denied');
      return;
    }

    // Sets name
    this.playerNames[this.activePlayer] = currentName;
    this.keyboardRumble('enter');

    // Prompt player 2
    if (this.isMultiplayer && this.activePlayer === 0) {
      this.activePlayer = 1;
      this.keyboardRumble('yourTurn');
      this.updateNamePrompt();
      return;
    }

    // Save and start
    this.saveNamesAndStart();
  }

  // Saves name and starts
  saveNamesAndStart() {
    // Player 1
    localStorage.setItem('Playername', this.playerNames[0]);

    // Player 2
    if (this.isMultiplayer) {
      localStorage.setItem('Playername2', this.playerNames[1]);
    } else {
      localStorage.removeItem('Playername2');
    }

    // Starts game
    this.scene.start('LoadingScene', {
      isMultiplayer: this.isMultiplayer,
    });
  }

  // Saves char press
  selectCharacter() {
    const character = this.characterGrid[this.selectedRow][this.selectedColumn];

    if (character === 'ENTER') {
      this.submitName();
    } else if (character === 'DELETE') {
      this.deleteCharacter();
    } else {
      this.appendCharacter(character);
    }
  }

  // Removes char
  deleteCharacter() {
    const currentName = this.playerNames[this.activePlayer] || '';

    // Input empty
    if (currentName.length === 0) {
      this.keyboardRumble('denied');
      return;
    }

    // Removes last char
    this.playerNames[this.activePlayer] = currentName.slice(0, -1);
    this.keyboardRumble('delete');

    // Play sound
    this.typingSound.play();

    // Update display
    this.updateNamePrompt();
  }

  // Appends char
  appendCharacter(character) {
    const currentName = this.playerNames[this.activePlayer] || '';

    // Name too long
    if (currentName.length >= this.maxNameLength) {
      this.keyboardRumble('denied');
      return;
    }

    // Adds char
    this.playerNames[this.activePlayer] = currentName + character;
    this.keyboardRumble('type');

    // Play sound
    this.typingSound.play();

    // Update display
    this.updateNamePrompt();
  }

  // Updates input display
  updateNamePrompt() {
    const currentName = this.playerNames[this.activePlayer] || '';
    let label;

    // Input label
    if (this.isLeaderboardSearch) {
      label = 'SEARCH: ';
    } else if (this.isMultiplayer) {
      label = this.activePlayer === 0 ? 'PLAYER 1: ' : 'PLAYER 2: ';
    } else {
      label = 'USERNAME: ';
    }

    // Sets label
    this.labelText.setText(label);

    // Set name value
    this.nameText
      .setText(currentName)
      .setFontSize(this.nameFontSize)
      .setPosition(
        this.labelText.x + this.labelText.width + 8 * this.scaleFactor,
        this.labelText.y,
      );

    // Calculates available space
    const availableNameWidth = this.nameFieldWidth - this.labelText.width - 40 * this.scaleFactor;

    // Shrinks font when size is not enough
    if (this.nameText.width > availableNameWidth) {
      this.nameText.setFontSize(this.nameFontSize * (availableNameWidth / this.nameText.width));
    }

    // Updates char grid
    this.updateSelection();
  }

  // Updates character cells display
  updateSelection() {
    const hasName = (this.playerNames[this.activePlayer] || '').trim().length > 0;
    this.characterTexts.forEach((row, rowIndex) => {
      row.forEach((textObject, columnIndex) => {
        const isSelected = rowIndex === this.selectedRow && columnIndex === this.selectedColumn;

        // Checks if this is enter button and is disabled
        const isDisabledEnter =
          textObject.text === 'ENTER' && !hasName && !this.isLeaderboardSearch;
        const isHighlighted = isSelected && !isDisabledEnter;
        const colors = this.getKeyColors(isSelected, isDisabledEnter);

        textObject.setColor(colors.text);
        textObject.setScale(isHighlighted ? 1.2 : 1);

        const cell = this.characterCells[rowIndex][columnIndex];

        // Changes cursor
        cell.input.cursor = isDisabledEnter ? 'default' : 'pointer';

        // Applies styles
        cell
          .setFillStyle(colors.fill)
          .setStrokeStyle(2 * this.scaleFactor, colors.border)
          .setScale(isHighlighted ? 1.08 : 1);
      });
    });
  }

  getKeyColors(isSelected, isDisabledEnter) {
    if (isDisabledEnter) {
      return {
        text: COLORS.disabledText,
        fill: COLORS.disabledFill,
        border: COLORS.disabledFill,
      };
    }

    if (isSelected) {
      return { text: COLORS.selectedText, fill: COLORS.selected, border: COLORS.selected };
    }

    return { text: COLORS.mainText, fill: COLORS.keyFill, border: COLORS.border };
  }

  // Moves input
  moveSelection(dx, dy) {
    const row = Phaser.Math.Wrap(this.selectedRow + dy, 0, this.characterGrid.length);
    const rowLength = this.characterGrid[row].length;
    const column =
      dx === 0
        ? Math.min(this.selectedColumn, rowLength - 1)
        : Phaser.Math.Wrap(this.selectedColumn + dx, 0, rowLength);

    // A heavier thunk when the cursor wraps around an edge, a light notch otherwise
    const moved = row !== this.selectedRow || column !== this.selectedColumn;
    const wrapped =
      (dx !== 0 && column !== this.selectedColumn + dx) ||
      (dy !== 0 && row !== this.selectedRow + dy);
    if (moved) this.keyboardRumble(wrapped ? 'wrap' : 'move');

    this.setSelection(row, column, true);
  }

  // Frame update
  update() {
    this.InputManager.update();

    // Game grid not setup
    if (!this.characterGrid) {
      return;
    }

    // Only Player 1 can go back; the player whose name is being
    // entered is the only one whose controller can type
    const menuControls = this.InputManager.getControlsP1;
    const playerControls = [this.InputManager.getControlsP1, this.InputManager.getControlsP2];
    const controls = playerControls[this.activePlayer] ?? menuControls;

    this.updateButtonPrompts(menuControls, controls);

    // Back
    if (menuControls.button4) {
      this.backToHomeFunction();
      return;
    }

    const justPressed = this.readNewDirections(playerControls);

    // Parallax follows the selected key like it follows the mouse
    if (this.InputManager.usingGamepad) {
      this.parallax?.focusOn(this.characterTexts[this.selectedRow]?.[this.selectedColumn]);
    }

    this.moveWithController(justPressed);
    this.handleControllerButtons(controls);
  }

  // Show Joy-Con button icons only while a Joy-Con was used last; they press in
  // while held (Y = Player 1's back, B / A = the typing player's delete / enter)
  updateButtonPrompts(menuControls, controls) {
    if (!this.buttonPrompts) return;

    const showPrompts = Boolean(this.InputManager.showJoyConPrompts);
    const [backPrompt, deletePrompt, enterPrompt] = this.buttonPrompts;
    updateButtonPromptPressed(backPrompt, menuControls);
    updateButtonPromptPressed(deletePrompt, controls);
    updateButtonPromptPressed(enterPrompt, controls);
    this.buttonPrompts.forEach((prompt) => prompt.setVisible(showPrompts));
  }

  // The directions the typing player pushed just now (not held since the last frame).
  // Gamepad directions are remembered for both players (the keyboard is handled separately),
  // so a stick held while the other player was typing does not fire on the turn change
  readNewDirections(playerControls) {
    const navigation = playerControls.map((playerControl) => ({
      left: playerControl.padLeft,
      right: playerControl.padRight,
      up: playerControl.padUp,
      down: playerControl.padDown,
    }));
    const directions = navigation[this.activePlayer];
    const previous = this.previousNavigation[this.activePlayer];

    // Gets directions that weren't pressed last frame
    const justPressed = {
      left: directions.left && !previous.left,
      right: directions.right && !previous.right,
      up: directions.up && !previous.up,
      down: directions.down && !previous.down,
    };

    // Sets last navigation with current
    this.previousNavigation = navigation;

    return justPressed;
  }

  // Moves cursor
  moveWithController(justPressed) {
    if (justPressed.left) {
      this.moveSelection(-1, 0);
    } else if (justPressed.right) {
      this.moveSelection(1, 0);
    } else if (justPressed.up) {
      this.moveSelection(0, -1);
    } else if (justPressed.down) {
      this.moveSelection(0, 1);
    }
  }

  handleControllerButtons(controls) {
    if (controls.button3 && !this.InputManager.keys.select.isDown) {
      // X selects the character under the cursor
      this.selectCharacter();
    } else if (controls.button2) {
      // B deletes the last character (only the typing player's controller)
      this.deleteCharacter();
    } else if (controls.button1) {
      // A submits the name, like ENTER (only the typing player's controller)
      this.submitName();
    }
  }
}
