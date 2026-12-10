export type Meat = "steak" | "chicken";
export type Vegetable = "lettuce" | "tomato" | "onion" | "cabbage" | "cucumber";
export type Sauce = "herbs" | "garlic" | "hot";
export type Drink = "ayran" | "gazoz" | "kebabWater";

export interface Order {
  meat: Meat;
  vegetables: Vegetable[];
  sauce: Sauce;
  drink: Drink | null;
}

export interface Meal {
  meat: Meat | null;
  vegetables: Vegetable[];
  sauce: Sauce | null;
  drink: Drink | null;
}

export interface OrderIssues {
  meat?: Meat;
  vegetables?: { missing: Vegetable[]; extra: Vegetable[] };
  sauce?: Sauce;
  drink?: Drink | null;
}

export type ShiftId = "lunch" | "evening" | "night";

export interface Shift {
  id: ShiftId;
  target: number;
  capacity: number;
  arrivalMs: readonly [number, number];
  rushStartMs: number;
  rushDurationMs: number;
  rushArrivalMs: readonly [number, number];
  tipWindowMs: number;
  maxTip: number;
  vegetables: readonly Vegetable[];
  portions: readonly [number, number];
  sauces: readonly Sauce[];
  drinks: readonly Drink[];
}

export interface Guest {
  id: number;
  name: string;
  order: Order;
  waitingMs: number;
}

export interface ShiftRhythm {
  phase: "opening" | "warning" | "rush" | "closing";
  seconds: number;
}

export interface GameState {
  phase: "menu" | "closed" | "playing" | "paused" | "complete";
  shiftIndex: number;
  rhythm: ShiftRhythm;
  guests: Guest[];
  selectedGuestId: number | null;
  meal: Meal;
  served: number;
  sales: number;
  tips: number;
  completedShifts: number[];
  lastServed: { id: number; meat: Meat; tip: number; total: number; issues: OrderIssues } | null;
}
