import { DRINK_PRICE, GUEST_NAMES, MEAT_PRICE, SHIFTS } from "./data";
import type { Drink, GameState, Guest, Meal, Meat, Order, OrderIssues, Sauce, Shift, ShiftRhythm, Vegetable } from "./types";

type Listener = (state: Readonly<GameState>) => void;
const RUSH_WARNING_MS = 6000;

const EMPTY_MEAL: Readonly<Meal> = { meat: null, vegetables: [], sauce: null, drink: null };
const randomBetween = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

function pickVegetables(shift: Shift): Vegetable[] {
  const available = [...shift.vegetables];
  const count = Math.floor(randomBetween(shift.portions[0], shift.portions[1] + 1));
  const result = Array.from({ length: count }, () =>
    available.splice(Math.floor(Math.random() * available.length), 1)[0]
  );
  return shift.vegetables.filter((item) => result.includes(item));
}

export function orderIssues(meal: Meal, order: Order): OrderIssues {
  const mismatches: OrderIssues = {};
  if (meal.meat !== order.meat) mismatches.meat = order.meat;
  const missing = order.vegetables.filter((item) => !meal.vegetables.includes(item));
  const extra = meal.vegetables.filter((item) => !order.vegetables.includes(item));
  if (missing.length || extra.length) mismatches.vegetables = { missing, extra };
  if (meal.sauce !== order.sauce) mismatches.sauce = order.sauce;
  if (meal.drink !== order.drink) mismatches.drink = order.drink;
  return mismatches;
}

export function mealHasItems({ meat, vegetables, sauce, drink }: Meal): boolean {
  return !!(meat || vegetables.length || sauce || drink);
}

export function isShiftActive(state: Readonly<GameState>): boolean {
  return state.phase === "closed" || state.phase === "playing";
}

export function selectedGuest(state: Readonly<GameState>): Guest | undefined {
  return state.guests.find((guest) => guest.id === state.selectedGuestId);
}

function tipFor(guest: Guest, shift: Shift): number {
  const remainingMs = Math.max(0, shift.tipWindowMs - guest.waitingMs);
  return Math.ceil(shift.maxTip * remainingMs / shift.tipWindowMs);
}

function rhythmAt(shift: Shift, elapsedMs: number): ShiftRhythm {
  const untilRush = shift.rushStartMs - elapsedMs;
  if (untilRush > RUSH_WARNING_MS) return { phase: "opening", seconds: 0 };
  if (untilRush > 0) return { phase: "warning", seconds: Math.ceil(untilRush / 1000) };
  const rushRemaining = untilRush + shift.rushDurationMs;
  if (rushRemaining > 0) return { phase: "rush", seconds: Math.ceil(rushRemaining / 1000) };
  return { phase: "closing", seconds: 0 };
}

export class DonerGameSystem {
  private state: GameState;
  private listeners = new Set<Listener>();
  private spawnCountdown = 0;
  private shiftElapsedMs = 0;
  private nextGuestId = 1;
  private arrivals = 0;
  private pausedFrom: "closed" | "playing" = "playing";

  constructor() {
    this.state = this.createState("menu", 0, []);
  }

  getState(): Readonly<GameState> {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  showMenu(): void {
    this.state = this.createState("menu", this.state.shiftIndex, []);
    this.emit();
  }

  selectShift(index: number): void {
    if (this.state.phase !== "menu" || !SHIFTS[index]) return;
    this.update({ shiftIndex: index, rhythm: rhythmAt(SHIFTS[index], 0) });
  }

  startShift(): void {
    if (this.state.phase === "menu") this.beginShift(this.state.shiftIndex, []);
  }

  openShop(): void {
    if (this.state.phase === "closed") {
      this.update({ phase: "playing" });
    }
  }

  pause(): void {
    const { phase } = this.state;
    if (phase === "closed" || phase === "playing") {
      this.pausedFrom = phase;
      this.update({ phase: "paused" });
    }
  }

  resume(): void {
    if (this.state.phase === "paused") this.update({ phase: this.pausedFrom });
  }

  replayShift(): void {
    if (this.state.phase === "complete") {
      this.beginShift(this.state.shiftIndex, this.state.completedShifts);
    }
  }

  nextShift(): void {
    if (this.state.phase !== "complete") return;
    const nextIndex = this.state.shiftIndex + 1;
    if (SHIFTS[nextIndex]) this.beginShift(nextIndex, this.state.completedShifts);
    else this.showMenu();
  }

  tick(deltaMs: number): void {
    if (this.state.phase !== "playing" || !Number.isFinite(deltaMs) || deltaMs <= 0) return;

    const shift = this.shift;
    this.shiftElapsedMs += deltaMs;
    const rhythm = rhythmAt(shift, this.shiftElapsedMs);
    const previousRhythm = this.state.rhythm;
    const rhythmChanged = rhythm.phase !== previousRhythm.phase || rhythm.seconds !== previousRhythm.seconds;
    if (rhythm.phase === "rush" && previousRhythm.phase !== "rush") this.spawnCountdown = 0;
    if (rhythm.phase === "closing" && previousRhythm.phase !== "closing") {
      this.spawnCountdown = Math.max(this.spawnCountdown, shift.arrivalMs[0]);
    }
    let guestsChanged = this.state.guests.length > 0;
    const guests = this.state.guests.map((guest) => ({ ...guest, waitingMs: guest.waitingMs + deltaMs }));

    this.spawnCountdown = Math.max(0, this.spawnCountdown - deltaMs);
    if (this.spawnCountdown === 0 && guests.length < shift.capacity && this.arrivals < shift.target) {
      guests.push(this.createGuest());
      const interval = rhythm.phase === "rush" ? shift.rushArrivalMs : shift.arrivalMs;
      this.spawnCountdown = randomBetween(...interval);
      guestsChanged = true;
    }

    if (guestsChanged || rhythmChanged) {
      this.update({
        guests: guestsChanged ? guests : this.state.guests,
        selectedGuestId: this.state.selectedGuestId ?? guests[0]?.id ?? null,
        rhythm: rhythmChanged ? rhythm : previousRhythm
      });
    }
  }

  selectGuest(id: number): void {
    if (this.state.phase !== "playing" || id === this.state.selectedGuestId || !this.state.guests.some((guest) => guest.id === id)) return;
    this.update({ selectedGuestId: id });
  }

  chooseMeat(meat: Meat): void {
    if (meat === "steak" || meat === "chicken") {
      this.changeMeal({ meat: this.state.meal.meat === meat ? null : meat });
    }
  }

  toggleVegetable(vegetable: Vegetable): void {
    if (!this.shift.vegetables.includes(vegetable)) return;
    const current = this.state.meal.vegetables;
    if (current.includes(vegetable)) {
      this.changeMeal({ vegetables: current.filter((item) => item !== vegetable) });
    } else {
      this.changeMeal({ vegetables: [...current, vegetable] });
    }
  }

  chooseSauce(sauce: Sauce): void {
    if (this.shift.sauces.includes(sauce)) this.changeMeal({ sauce: this.state.meal.sauce === sauce ? null : sauce });
  }

  chooseDrink(drink: Drink | null): void {
    if (drink === null || this.shift.drinks.includes(drink)) {
      this.changeMeal({ drink: this.state.meal.drink === drink ? null : drink });
    }
  }

  clearMeal(): void {
    if (this.state.phase !== "playing" || !mealHasItems(this.state.meal)) return;
    this.update({ meal: EMPTY_MEAL });
  }

  serve(): void {
    if (this.state.phase !== "playing" || !mealHasItems(this.state.meal)) return;
    const guest = selectedGuest(this.state);
    if (!guest) return;
    this.deliver(guest);
  }

  private deliver(guest: Guest): void {
    const { guests, sales, tips, served, completedShifts } = this.state;
    const { order } = guest;
    const issues = orderIssues(this.state.meal, order);
    const correct = Object.keys(issues).length === 0;
    const orderValue = MEAT_PRICE[order.meat] + (order.drink ? DRINK_PRICE[order.drink] : 0);
    const price = correct ? orderValue : Math.floor(orderValue / 2);
    const tip = correct ? tipFor(guest, this.shift) : 0;
    const isComplete = served + 1 === this.shift.target;
    const waiting = guests.filter((item) => item.id !== guest.id);
    const completed = isComplete ? [...new Set([...completedShifts, this.state.shiftIndex])] : completedShifts;

    this.update({
      phase: isComplete ? "complete" : "playing",
      guests: waiting,
      selectedGuestId: waiting[0]?.id ?? null,
      served: served + 1,
      sales: sales + price,
      tips: tips + tip,
      completedShifts: completed,
      meal: EMPTY_MEAL,
      lastServed: { id: guest.id, meat: order.meat, tip, total: price + tip, issues }
    });
  }

  private get shift(): Shift {
    return SHIFTS[this.state.shiftIndex];
  }

  private beginShift(shiftIndex: number, completedShifts: number[]): void {
    this.spawnCountdown = 400;
    this.shiftElapsedMs = 0;
    this.arrivals = 0;
    this.state = this.createState("closed", shiftIndex, completedShifts);
    this.emit();
  }

  private createState(phase: GameState["phase"], shiftIndex: number, completedShifts: number[]): GameState {
    return {
      phase, shiftIndex, rhythm: rhythmAt(SHIFTS[shiftIndex], 0), completedShifts,
      guests: [], selectedGuestId: null, meal: EMPTY_MEAL,
      served: 0, sales: 0, tips: 0,
      lastServed: null
    };
  }

  private createGuest(): Guest {
    const shift = this.shift;
    const id = this.nextGuestId++;
    this.arrivals++;
    let order: Order;

    if (this.state.shiftIndex === 0 && this.arrivals === 1) {
      order = { meat: "steak", vegetables: ["lettuce", "tomato"], sauce: "garlic", drink: "ayran" };
    } else {
      const meat: Meat = this.arrivals === 2 ? "chicken" : pick(["steak", "chicken"]);
      const regularDrinks = shift.drinks.filter((drink) => drink !== "kebabWater");
      let drink: Drink | null = pick([null, ...regularDrinks]);
      if (this.state.shiftIndex === 1 && this.arrivals === 1) drink = "gazoz";
      if (this.state.shiftIndex === 2 && this.arrivals % 5 === 3) drink = "kebabWater";
      order = { meat, vegetables: pickVegetables(shift), sauce: pick(shift.sauces), drink };
    }

    return { id, name: GUEST_NAMES[(id - 1) % GUEST_NAMES.length], order, waitingMs: 0 };
  }

  private changeMeal(patch: Partial<Meal>): void {
    if (this.state.phase !== "playing" || !selectedGuest(this.state)) return;
    this.update({ meal: { ...this.state.meal, ...patch } });
  }

  private update(patch: Partial<GameState>): void {
    this.state = { ...this.state, ...patch };
    this.emit();
  }

  private emit(): void {
    for (const listener of this.listeners) listener(this.state);
  }
}
