// Steps with `track: true` run on the practice track (TutorialScene); the others highlight
// a menu button. `target` names the highlighted object, `practice` the optional exercise.
export const tutorialSteps = [
  {
    id: 'welcome',
    title: 'Willkommen bei Sybit Kart!',
    description:
      'Fahre möglichst weit, sammle Münzen und weiche Hindernissen aus. Danach übst du alles auf einer sicheren Strecke – ohne Zeitdruck und Game Over.',
    location: 'Du findest HOW TO PLAY unten links im Hauptmenü.',
    target: 'tutorial',
  },
  {
    id: 'play',
    title: 'Hier startest du dein Rennen',
    description:
      'Mit PLAY startest du allein. Zeigst du auf PLAY, kannst du mit 2 PLAYER zu zweit starten. Danach gibst du deinen Namen ein; nach dem Countdown beginnt das Rennen.',
    location: 'PLAY befindet sich links im Hauptmenü, über SETTINGS.',
    target: 'play',
  },
  {
    id: 'settings',
    title: 'Deine Einstellungen',
    description:
      'Wähle Standard- oder Weihnachtsmodus und stelle die Musik ein. Accessibility Mode sagt Spuren, Autos, Münzen und Items per Sprache und Ton an. Für Joy-Cons stellst du Steuerung (Joystick oder SL/SR-Pedale) und Vibration ein.',
    location: 'SETTINGS befindet sich links im Hauptmenü, direkt unter PLAY.',
    target: 'settings',
  },
  {
    id: 'steering',
    track: true,
    practice: 'steering',
    title: 'Steuere dein Auto',
    description:
      'Die Straße hat vier Spuren: A/D wechseln die Spur, W gibt Gas, S bremst. Probiere alle vier Richtungen!',
    location: 'Auf der äußersten Spur stößt du an die Wand und kannst kurz nicht lenken.',
    keys: [
      ['Tastatur', 'A / D lenken, W Gas, S Bremse'],
      ['Controller', 'Stick oder Steuerkreuz lenken, Stick hoch / runter: Gas / Bremse'],
      ['Joy-Con mit Pedalen', 'SR Gas, SL Bremse'],
    ],
    target: 'car',
    start: 'Schon ausprobiert: 0 von 4 Richtungen. Du kannst die Übung auch überspringen.',
  },
  {
    id: 'coin',
    track: true,
    practice: 'coin',
    title: 'Sammle Münzen',
    description:
      'Jede Münze gibt dir 50 Punkte und eine Shop-Münze. Fahre über die markierte Münze: Spur wechseln, Gas geben.',
    location: 'SCORE oben links zeigt deine Punkte; Shop-Münzen stehen neben der Leiste.',
    target: 'coin',
    start: 'Fahre zur markierten Münze oder überspringe die Übung.',
  },
  {
    id: 'obstacle',
    track: true,
    practice: 'obstacle',
    title: 'Weiche Hindernissen aus',
    description:
      'Autos und Absperrungen beenden bei einem Zusammenstoß das Rennen – außer Schild oder Extraleben schützen dich. Wechsle jetzt die Spur, um am markierten Auto vorbeizufahren.',
    location: 'Hindernisse kommen von oben; das Rennen wird mit der Zeit schneller.',
    target: 'enemy',
    start: 'Wechsle die Spur oder überspringe die Übung. Hier kann dir nichts passieren.',
  },
  {
    id: 'item',
    track: true,
    practice: 'item',
    title: 'Mystery-Boxen',
    description:
      'Mystery-Boxen geben zufällig Schild (8 Sek.), Magnet, Schrumpfen, Wachsen oder Schwindel. Fahre in die markierte Box!',
    location: 'Aktive Effekte und Restzeit stehen oben links unter den Punkten.',
    target: 'item',
    start: 'Fahre in die Mystery-Box oder überspringe die Übung.',
  },
  {
    id: 'shop',
    track: true,
    practice: 'shop',
    title: 'Der Shop',
    description:
      'Kaufe im Rennen Items mit Münzen: Schild 35, Schrumpfen 25, Extraleben 40. Für die Übung hast du 100 Münzen.',
    location:
      'Die Shop-Leiste ist oben links. Nur ein Extraleben gleichzeitig – im 2-Spieler-Modus kosten Items 10 Münzen weniger.',
    keys: [
      ['Tastatur', '1 / 2 / 3 (Person 2: Ziffernblock 1 / 2 / 3)'],
      ['Controller', 'A / B / Y'],
    ],
    target: 'hotbar',
    start: 'Kaufe ein Item oder überspringe die Übung.',
  },
  {
    id: 'extras',
    track: true,
    title: 'Extras und Gefahren',
    description:
      'Das Herz ist ein Extraleben und fängt einen Zusammenstoß ab. Der Münz-Multiplikator verdoppelt Punkte und Münzen für 10 Sekunden. Öl lässt dich eine Spur rutschen und kurz nicht lenken. Enten schleuderst du weg.',
    christmasDescription:
      'Das Herz ist ein Extraleben und fängt einen Zusammenstoß ab. Der Münz-Multiplikator verdoppelt Punkte und Münzen für 10 Sekunden. Eis lässt dich eine Spur rutschen und kurz nicht lenken. Gartenzwerge schleuderst du weg.',
    location: 'Fahre ruhig über alles drüber und schau, was passiert.',
    target: 'car',
  },
  {
    id: 'hud',
    track: true,
    title: 'Behalte alles im Blick',
    description:
      'DISTANCE (Kilometer) und SCORE (Punkte) stehen oben links. Darunter: Shop, Münzen und aktive Effekte. Unten links zeigt der Tacho dein Tempo. Nach einem Zusammenstoß kannst du dich in die Rangliste eintragen.',
    location: 'Je weiter du fährst, desto besser dein Ergebnis.',
    target: 'hud',
  },
  {
    id: 'multiplayer',
    track: true,
    title: 'Zu zweit spielen',
    description:
      'Mit 2 PLAYER fahrt ihr gleichzeitig. Person 1: W/A/S/D und 1/2/3. Person 2: Pfeiltasten und Ziffernblock. Mit zwei Joy-Cons fährt rechts für Person 1, links für Person 2. Wer weiter kommt, gewinnt; das Rennen endet, wenn beide verunglücken.',
    location: 'Probiere es aus: Hier steuern die Pfeiltasten das zweite Auto.',
    target: 'car2',
  },
  {
    id: 'ready',
    track: true,
    title: 'Bereit für dein Rennen?',
    description:
      'Lenke, sammle Münzen, nutze den Shop und weiche Hindernissen aus. „Rennen starten“ beginnt ein Einzelrennen.',
    location: 'Mit „Schließen“ kehrst du ins Hauptmenü zurück.',
    target: 'car',
  },
];
