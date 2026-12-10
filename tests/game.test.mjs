import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

const vite = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, watch: null, ws: false },
  appType: "custom"
});
after(() => vite.close());

const { DonerGameSystem, mealHasItems, orderIssues } = await vite.ssrLoadModule("/src/game/DonerGameSystem.ts");
const { SHIFTS } = await vite.ssrLoadModule("/src/game/data.ts");
const { formatOrderIssues, LOCALES } = await vite.ssrLoadModule("/src/ui/locales.ts");

function makeOrder(system, order) {
  system.chooseMeat(order.meat);
  for (const vegetable of order.vegetables) system.toggleVegetable(vegetable);
  system.chooseSauce(order.sauce);
  system.chooseDrink(order.drink);
}

function playShift(system, wrongLastOrder = false) {
  system.openShop();
  const shift = SHIFTS[system.getState().shiftIndex];
  for (let served = 0; served < shift.target; served++) {
    for (let i = 0; i < 1000 && !system.getState().guests.length; i++) system.tick(100);
    const guest = system.getState().guests[0];
    assert.ok(guest, "a guest should arrive");
    system.selectGuest(guest.id);
    if (wrongLastOrder && served === shift.target - 1) system.chooseMeat(guest.order.meat);
    else makeOrder(system, guest.order);
    system.serve();
  }
  assert.equal(system.getState().phase, "complete");
  assert.equal(system.getState().served, shift.target);
}

test("switching guests keeps one shared meal, and serving it clears the counter", () => {
  const system = new DonerGameSystem();
  system.selectShift(1);
  system.startShift();
  system.openShop();
  system.tick(400);
  system.tick(SHIFTS[1].arrivalMs[1]);
  const [first, second] = system.getState().guests;
  system.chooseMeat(first.order.meat);
  system.toggleVegetable(first.order.vegetables[0]);
  const partial = system.getState().meal;
  system.selectGuest(second.id);
  assert.equal(system.getState().meal, partial);
  system.clearMeal();
  assert.equal(mealHasItems(system.getState().meal), false);
  makeOrder(system, second.order);
  system.serve();
  assert.equal(mealHasItems(system.getState().meal), false);
  assert.equal(system.getState().served, 1);
  assert.equal(system.getState().selectedGuestId, first.id);
});

test("clicking any selected ingredient again removes it, even when it matches the order", () => {
  const system = new DonerGameSystem();
  system.startShift();
  system.openShop();
  system.tick(400);
  const { order } = system.getState().guests[0];
  makeOrder(system, order);
  makeOrder(system, order);
  assert.equal(mealHasItems(system.getState().meal), false);
  system.serve();
  assert.equal(system.getState().served, 0);
});

test("a wrong sauce still serves the guest for half the order price and no tip", () => {
  const system = new DonerGameSystem();
  system.startShift();
  system.openShop();
  system.tick(400);
  const guest = system.getState().guests[0];
  makeOrder(system, guest.order);
  system.chooseSauce("herbs");
  system.serve();
  const { served, sales, tips, meal, guests, lastServed } = system.getState();
  assert.equal(served, 1);
  assert.equal(sales, 5);
  assert.equal(tips, 0);
  assert.equal(mealHasItems(meal), false);
  assert.deepEqual(guests, []);
  assert.deepEqual(lastServed, { id: guest.id, meat: "steak", tip: 0, total: 5, issues: { sauce: "garlic" } });
});

test("a wrong final order completes the shift and keeps the feedback until the next round", () => {
  const system = new DonerGameSystem();
  system.startShift();
  playShift(system, true);
  assert.ok(system.getState().lastServed.issues.sauce);
  system.nextShift();
  assert.equal(system.getState().lastServed, null);
});

test("the same order corrections can be shown in English and German", () => {
  const order = { meat: "steak", vegetables: ["lettuce", "tomato"], sauce: "garlic", drink: null };
  const meal = { meat: "chicken", vegetables: ["tomato", "onion"], sauce: "herbs", drink: "ayran" };
  const issues = orderIssues(meal, order);
  assert.equal(issues.drink, null);
  assert.equal(formatOrderIssues(issues, LOCALES.en), "Meat: Steak · Missing: Lettuce · Extra: Onion · Sauce: Garlic · No drink ordered");
  assert.equal(formatOrderIssues(issues, LOCALES.de), "Fleisch: Steak · Fehlt: Salat · Zu viel: Zwiebel · Soße: Knoblauch · Kein Getränk bestellt");
  assert.equal(formatOrderIssues(orderIssues(order, order), LOCALES.en), "");
});

test("the rush warning and countdown pause, and guests stay after the rush", () => {
  const system = new DonerGameSystem();
  const shift = SHIFTS[0];
  system.startShift();
  system.openShop();
  assert.equal(system.getState().rhythm.phase, "opening");
  system.tick(shift.rushStartMs - 6000);
  assert.deepEqual(system.getState().rhythm, { phase: "warning", seconds: 6 });
  system.pause();
  system.tick(12000);
  assert.deepEqual(system.getState().rhythm, { phase: "warning", seconds: 6 });
  system.resume();
  system.tick(6000);
  assert.deepEqual(system.getState().rhythm, { phase: "rush", seconds: shift.rushDurationMs / 1000 });
  const guests = system.getState().guests.map((guest) => guest.id);
  system.tick(shift.rushDurationMs);
  assert.equal(system.getState().rhythm.phase, "closing");
  assert.deepEqual(system.getState().guests.map((guest) => guest.id), guests);
  assert.ok(system.getState().guests.every((guest) => guest.waitingMs >= shift.tipWindowMs));
});

test("each guest's wait starts at zero, pauses with the shift, and continues after the tip expires", () => {
  const system = new DonerGameSystem();
  const shift = SHIFTS[0];
  system.startShift();
  system.openShop();
  system.tick(400);
  assert.equal(system.getState().guests[0].waitingMs, 0);
  system.tick(1000);
  system.pause();
  system.tick(1000);
  assert.equal(system.getState().guests[0].waitingMs, 1000);
  system.resume();
  system.tick(shift.tipWindowMs);
  const [first, second] = system.getState().guests;
  assert.equal(first.waitingMs, shift.tipWindowMs + 1000);
  assert.equal(second.waitingMs, 0);
  makeOrder(system, first.order);
  system.serve();
  assert.equal(system.getState().tips, 0);
  assert.equal(system.getState().sales, 10);
  makeOrder(system, second.order);
  system.serve();
  assert.equal(system.getState().tips, shift.maxTip);
});

test("open counter slots fill faster in the rush", () => {
  const system = new DonerGameSystem();
  const shift = SHIFTS[0];
  system.startShift();
  system.openShop();
  system.tick(400);
  makeOrder(system, system.getState().guests[0].order);
  system.serve();
  system.tick(shift.rushArrivalMs[1]);
  assert.equal(system.getState().guests.length, 0);
  system.tick(shift.rushStartMs - 400 - shift.rushArrivalMs[1]);
  assert.equal(system.getState().rhythm.phase, "rush");
  assert.equal(system.getState().guests.length, 1);
  system.tick(shift.rushArrivalMs[1]);
  assert.equal(system.getState().guests.length, 2);
});

test("all shifts can be completed in order and the first shift can be replayed", () => {
  const system = new DonerGameSystem();
  system.startShift();
  playShift(system);
  system.replayShift();
  assert.equal(system.getState().phase, "closed");
  assert.equal(system.getState().served, 0);
  assert.equal(mealHasItems(system.getState().meal), false);
  for (const index of SHIFTS.keys()) {
    assert.equal(system.getState().shiftIndex, index);
    assert.equal(system.getState().phase, "closed");
    playShift(system);
    assert.deepEqual(system.getState().completedShifts, Array.from({ length: index + 1 }, (_, shift) => shift));
    system.nextShift();
  }
  assert.equal(system.getState().phase, "menu");
});

test("the closed shop has no guests or meal and only starts ticking when opened", () => {
  const system = new DonerGameSystem();
  system.startShift();
  system.chooseMeat("steak");
  system.toggleVegetable("lettuce");
  system.chooseSauce("herbs");
  system.chooseDrink("ayran");
  system.pause();
  system.openShop();
  assert.equal(system.getState().phase, "paused");
  system.resume();
  system.tick(60000);
  assert.equal(system.getState().phase, "closed");
  assert.equal(system.getState().rhythm.phase, "opening");
  assert.deepEqual(system.getState().guests, []);
  assert.equal(mealHasItems(system.getState().meal), false);
  system.openShop();
  system.tick(399);
  assert.deepEqual(system.getState().guests, []);
  system.tick(1);
  assert.equal(system.getState().guests[0].name, "Mika");
  assert.equal(system.getState().guests[0].waitingMs, 0);
  assert.equal(system.getState().rhythm.phase, "opening");
});

test("resuming a shift preserves the selected guest, unfinished meal and counters", () => {
  const system = new DonerGameSystem();
  const shift = SHIFTS[1];
  system.selectShift(1);
  system.startShift();
  system.openShop();
  system.tick(400);
  makeOrder(system, system.getState().guests[0].order);
  system.serve();
  system.tick(shift.arrivalMs[1]);
  system.chooseMeat("chicken");
  const before = system.getState();
  assert.equal(before.served, 1);
  assert.ok(before.selectedGuestId);
  system.pause();
  system.tick(60000);
  system.clearMeal();
  system.resume();
  assert.deepEqual(system.getState(), before);
});

test("regular guests continue arriving before the rush", () => {
  const system = new DonerGameSystem();
  const shift = SHIFTS[1];
  system.selectShift(1);
  system.startShift();
  system.openShop();
  system.tick(400);
  system.tick(shift.arrivalMs[1]);
  system.tick(shift.arrivalMs[1]);
  assert.equal(system.getState().rhythm.phase, "opening");
  assert.equal(system.getState().guests.length, 3);
});
