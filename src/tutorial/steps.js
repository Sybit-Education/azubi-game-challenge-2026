// Steps with `track: true` run on the practice track (TutorialScene); the others highlight
// a menu button. `target` names the highlighted object, `practice` the optional exercise.
export const tutorialSteps = [
  {
    id: 'welcome',
    title: 'Willkommen bei Sybit Kart!',
    description:
      'Fahre so weit wie möglich, sammle Münzen und weiche Hindernissen aus. Zuerst zeigen wir dir das Menü, danach übst du alles Wichtige auf einer Übungsstrecke – ohne Zeitdruck und ohne Game Over.',
    location: 'Die Anleitung öffnest du jederzeit über HOW TO PLAY unten links im Hauptmenü.',
    target: 'tutorial',
  },
  {
    id: 'play',
    title: 'Hier startest du dein Rennen',
    description:
      'PLAY startet ein Rennen für eine Person. Zeigst du mit Maus oder Controller auf PLAY, erscheint daneben 2 PLAYER für ein Rennen zu zweit. Danach gibst du deinen Namen ein, und nach dem Countdown geht es los.',
    location: 'PLAY befindet sich links im Hauptmenü, über SETTINGS.',
    target: 'play',
  },
  {
    id: 'settings',
    title: 'Deine Einstellungen',
    description:
      'Unter SETTINGS wählst du zwischen Standard- und Weihnachtsmodus und stellst die Musiklautstärke ein. Der Accessibility Mode sagt Spuren, Autos, Münzen und Items per Sprache und Ton an. Für Joy-Cons stellst du hier die Steuerung (Joystick oder SL/SR als Pedale) und die Vibration ein.',
    location: 'SETTINGS befindet sich links im Hauptmenü, direkt unter PLAY.',
    target: 'settings',
  },
  {
    id: 'steering',
    track: true,
    practice: 'steering',
    title: 'Steuere dein Auto',
    description:
      'Die Straße hat vier Spuren. Mit A und D wechselst du eine Spur nach links oder rechts. W gibt Gas und bringt dich nach vorne, S bremst und lässt dich zurückfallen. Probiere alle vier Richtungen aus!',
    location:
      'Lenkst du auf der äußersten Spur weiter nach außen, prallst du gegen die Wand und kannst kurz nicht lenken.',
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
      'Jede Münze bringt dir 50 Punkte und eine Münze für den Shop. Fahre über die markierte Münze: Wechsle die Spur und gib Gas.',
    location:
      'Deine Punkte siehst du oben links bei SCORE, deine Shop-Münzen neben der Shop-Leiste.',
    target: 'coin',
    start: 'Fahre zur markierten Münze oder überspringe die Übung.',
  },
  {
    id: 'obstacle',
    track: true,
    practice: 'obstacle',
    title: 'Weiche Hindernissen aus',
    description:
      'Andere Autos und Absperrungen stehen dir im Weg. Ein Zusammenstoß beendet dein Rennen – außer du hast gerade ein Schild oder ein Extraleben. Wechsle jetzt die Spur, um am markierten Auto vorbeizukommen.',
    location:
      'Hindernisse kommen von oben auf dich zu. Im Rennen wird die Straße mit der Zeit immer schneller.',
    target: 'enemy',
    start: 'Wechsle die Spur oder überspringe die Übung. Hier kann dir nichts passieren.',
  },
  {
    id: 'item',
    track: true,
    practice: 'item',
    title: 'Mystery-Boxen',
    description:
      'Eine Mystery-Box gibt dir einen zufälligen Effekt: Schild (8 Sekunden unverwundbar), Magnet (zieht Münzen an), Schrumpfen, Wachsen oder Schwindel (das Bild schwankt). Fahre in die markierte Box!',
    location: 'Aktive Effekte erscheinen mit ihrer Restzeit oben links unter deinen Punkten.',
    target: 'item',
    start: 'Fahre in die Mystery-Box oder überspringe die Übung.',
  },
  {
    id: 'shop',
    track: true,
    practice: 'shop',
    title: 'Der Shop',
    description:
      'Mit deinen Münzen kaufst du jederzeit während des Rennens: 1 = Schild (35 Münzen), 2 = Schrumpfen (25 Münzen), 3 = Extraleben (40 Münzen). Für die Übung bekommst du 100 Münzen. Kauf dir etwas!',
    location:
      'Die Shop-Leiste ist oben links. Ein Extraleben kannst du nur einzeln haben. Zu zweit sind alle Items 10 Münzen günstiger.',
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
      'Das Herz ist ein Extraleben und fängt einen Zusammenstoß ab. Der Münz-Multiplikator verdoppelt 10 Sekunden lang deine Punkte und Münzen. Auf der Öl-Pfütze rutschst du eine Spur zur Seite und kannst kurz nicht lenken. Enten schleuderst du einfach von der Straße.',
    christmasDescription:
      'Das Herz ist ein Extraleben und fängt einen Zusammenstoß ab. Der Münz-Multiplikator verdoppelt 10 Sekunden lang deine Punkte und Münzen. Auf Eis rutschst du eine Spur zur Seite und kannst kurz nicht lenken. Gartenzwerge schleuderst du einfach von der Straße.',
    location: 'Fahre ruhig über alles drüber und schau, was passiert.',
    target: 'car',
  },
  {
    id: 'hud',
    track: true,
    title: 'Behalte alles im Blick',
    description:
      'Oben links stehen DISTANCE (gefahrene Kilometer) und SCORE (Punkte). Darunter siehst du die Shop-Leiste, deine Münzen und aktive Effekte. Unten links zeigt der Tacho dein Tempo. Nach einem Zusammenstoß kannst du dich in die Rangliste eintragen.',
    location: 'Im Rennen zählt die Strecke: Je weiter du kommst, desto besser.',
    target: 'hud',
  },
  {
    id: 'multiplayer',
    track: true,
    title: 'Zu zweit spielen',
    description:
      'Mit 2 PLAYER fahrt ihr gleichzeitig. Person 1 steuert mit W A S D und kauft mit 1 / 2 / 3, Person 2 mit den Pfeiltasten und dem Ziffernblock. Mit zwei Joy-Cons fährt der rechte für Person 1, der linke für Person 2. Das Rennen endet, wenn beide verunglückt sind. Es gewinnt, wer weiter gefahren ist.',
    location: 'Probiere es aus: Hier steuern die Pfeiltasten das zweite Auto.',
    target: 'car2',
  },
  {
    id: 'ready',
    track: true,
    title: 'Bereit für dein Rennen?',
    description:
      'Lenke, sammle Münzen, nutze den Shop und weiche Hindernissen aus. Mit „Rennen starten“ beginnt ein Rennen für eine Person.',
    location: 'Mit „Schließen“ kehrst du ins Hauptmenü zurück.',
    target: 'car',
  },
];
