import type { Drink, Meat, OrderIssues, Sauce, ShiftId, Vegetable } from "../game/types";

const drinkLabels = { ayran: "Ayran", gazoz: "Gazoz", kebabWater: "Kebab Water" } satisfies Record<Drink, string>;

const en = {
  copy: {
    settings: "Game settings", language: "Language", music: "Music", sound: "Sound", info: "Info", shifts: "Shifts",
    shift: "Shift", served: "Served", sales: "Sales", tips: "Tips", total: "Total earnings",
    counter: "Customers at the counter", worktop: "Prep station", activeOrder: "Current order",
    nextCustomer: "The next customer will be here soon.", open: "Open Shop", yourDoner: "Your Kebab",
    clear: "Clear", empty: "Empty", serve: "Serve", closed: "Shop closed", waiting: "Waiting for customers",
    noDrink: "No drink", noDrinkExpected: "No drink ordered", missing: "Missing", extra: "Extra",
    wrongOrder: "Wrong order served",
    menuIntro: "Fill fresh flatbread to order, serve drinks, and earn tips.",
    pause: "Paused", resume: "Resume", keepPlaying: "Keep Playing",
    exitTitle: "Leave this shift?", exitNote: "You’ll lose your progress in this shift.", leaveShift: "Leave Shift",
    infoTitle: "How to play Mega Kebab",
    infoOpen: "Open the shop. Customers won’t arrive until you open.",
    infoMake: "Make the kebab. Match the customer’s choice of meat, vegetables, and sauce. Add their drink, or choose None if they didn’t order one.",
    infoServe: "Serve. Send the finished order to the selected customer.",
    infoTips: "Serve the right order quickly to earn tips. Wrong orders pay half and earn no tip.",
    infoGoal: "Complete 6, 9, or 12 orders, depending on the shift.",
    chooseShift: "Choose a Shift", allComplete: "You’ve completed all three shifts.", next: "Next Shift", replay: "Replay"
  },
  groups: { meat: "Meat", vegetables: "Vegetables", sauce: "Sauce", drink: "Drink" },
  choices: {
    meat: { steak: "Steak", chicken: "Chicken" } satisfies Record<Meat, string>,
    vegetables: { lettuce: "Lettuce", tomato: "Tomato", onion: "Onion", cabbage: "Red cabbage", cucumber: "Cucumber" } satisfies Record<Vegetable, string>,
    sauce: { herbs: "Herb", garlic: "Garlic", hot: "Spicy" } satisfies Record<Sauce, string>,
    drink: { none: "None", ...drinkLabels }
  },
  rhythm: { opening: "Quiet start", warning: "Rush in", rush: "Rush hour", closing: "After the rush" },
  shifts: {
    lunch: { name: "Lunch Shift", description: "Start with steak, chicken, and ayran." },
    evening: { name: "Evening Shift", description: "Red cabbage, spicy sauce, and gazoz join the menu." },
    night: { name: "Night Shift", description: "A busy counter and the occasional Kebab Water." }
  } satisfies Record<ShiftId, { name: string; description: string }>,
  coins: (amount: number) => `${amount} ${amount === 1 ? "coin" : "coins"}`,
  orderName: (meat: string) => `${meat} Kebab`,
  waitTime: (seconds: number) => `Waiting ${seconds} s`,
  shiftDetails: (target: number, capacity: number) => `${target} orders · ${capacity} customers`,
  startShift: (shift: string) => `Start ${shift}`,
  finishTitle: (shift: string) => `${shift} Complete`,
  finishNote: (served: number) => `You served ${served} orders.`,
  serveNotice: (name: string, coins: string, tip: number) => `${name} served · +${coins}${tip ? ` (${tip}-coin tip)` : ""}`
};

const de = {
  copy: {
    settings: "Spieleinstellungen", language: "Sprache", music: "Musik", sound: "Ton", info: "Info", shifts: "Schichten",
    shift: "Schicht", served: "Serviert", sales: "Umsatz", tips: "Trinkgeld", total: "Schichtkasse",
    counter: "Gäste an der Theke", worktop: "Zubereitung", activeOrder: "Aktive Bestellung",
    nextCustomer: "Gleich kommt der nächste Gast.", open: "Laden öffnen", yourDoner: "Dein Döner",
    clear: "Leeren", empty: "Noch leer", serve: "Servieren", closed: "Laden geschlossen", waiting: "Auf Gäste warten",
    noDrink: "Ohne Getränk", noDrinkExpected: "Kein Getränk bestellt", missing: "Fehlt", extra: "Zu viel",
    wrongOrder: "Fehlbestellung serviert",
    menuIntro: "Beleg frisches Fladenbrot, stell das bestellte Getränk dazu und verdiene Trinkgeld.",
    pause: "Pause", resume: "Fortsetzen", keepPlaying: "Weiterspielen",
    exitTitle: "Schicht verlassen?", exitNote: "Der Fortschritt dieser Schicht geht verloren.", leaveShift: "Schicht verlassen",
    infoTitle: "So spielst du Mega Kebab",
    infoOpen: "Laden öffnen. Erst danach kommen Gäste an die Theke.",
    infoMake: "Döner belegen. Wähle Fleisch, Gemüse und Soße wie bestellt. Stell das bestellte Getränk dazu oder wähle Ohne.",
    infoServe: "Servieren. Gib die fertige Bestellung dem ausgewählten Gast.",
    infoTips: "Für schnelle, richtige Bestellungen gibt es Trinkgeld. Fehlbestellungen bringen den halben Preis und kein Trinkgeld.",
    infoGoal: "Je nach Schicht brauchst du 6, 9 oder 12 richtige Bestellungen.",
    chooseShift: "Zur Schichtauswahl", allComplete: "Du hast alle drei Schichten geschafft.", next: "Nächste Schicht", replay: "Wiederholen"
  },
  groups: { meat: "Fleisch", vegetables: "Gemüse", sauce: "Soße", drink: "Getränk" },
  choices: {
    meat: { steak: "Steak", chicken: "Hähnchen" },
    vegetables: { lettuce: "Salat", tomato: "Tomate", onion: "Zwiebel", cabbage: "Rotkohl", cucumber: "Gurke" },
    sauce: { herbs: "Kräuter", garlic: "Knoblauch", hot: "Scharf" },
    drink: { none: "Ohne", ...drinkLabels }
  },
  rhythm: { opening: "Ruhiger Start", warning: "Ansturm in", rush: "Stoßzeit", closing: "Nach dem Ansturm" },
  shifts: {
    lunch: { name: "Mittagsöffnung", description: "Steak, Hähnchen und der erste Ayran." },
    evening: { name: "Feierabend", description: "Rotkohl, scharfe Soße und Gazoz kommen dazu." },
    night: { name: "Nachtschicht", description: "Volle Theke und gelegentlich Kebab Water." }
  },
  coins: (amount: number) => `${amount} ${amount === 1 ? "Münze" : "Münzen"}`,
  orderName: (meat: string) => `${meat}-Döner`,
  waitTime: (seconds: number) => `Seit ${seconds} s`,
  shiftDetails: (target: number, capacity: number) => `${target} Bestellungen · ${capacity} Gäste`,
  startShift: (shift: string) => `${shift} starten`,
  finishTitle: (shift: string) => `${shift} geschafft`,
  finishNote: (served: number) => `Du hast ${served} Bestellungen serviert.`,
  serveNotice: (name: string, coins: string, tip: number) => `${name} serviert · +${coins}${tip ? ` (${tip} Trinkgeld)` : ""}`
} satisfies typeof en;

export const LOCALES = { en, de };
export type Language = keyof typeof LOCALES;
export type Locale = typeof en;
export type CopyKey = keyof Locale["copy"];

export function formatOrderIssues({ meat, vegetables, sauce, drink }: OrderIssues, locale: Locale): string {
  const { choices, copy, groups } = locale;
  const names = (items: Vegetable[]) => items.map((item) => choices.vegetables[item]).join(", ");
  const lines = [
    meat && `${groups.meat}: ${choices.meat[meat]}`,
    vegetables?.missing.length && `${copy.missing}: ${names(vegetables.missing)}`,
    vegetables?.extra.length && `${copy.extra}: ${names(vegetables.extra)}`,
    sauce && `${groups.sauce}: ${choices.sauce[sauce]}`,
    drink === null ? copy.noDrinkExpected : drink && `${groups.drink}: ${choices.drink[drink]}`
  ];
  return lines.filter(Boolean).join(" · ");
}
