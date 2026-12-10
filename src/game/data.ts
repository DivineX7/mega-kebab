import type { Drink, Meat, Shift } from "./types";

export const MEAT_PRICE: Record<Meat, number> = { steak: 8, chicken: 7 };
export const DRINK_PRICE: Record<Drink, number> = { ayran: 2, gazoz: 2, kebabWater: 3 };
export const GUEST_NAMES = ["Mika", "Aylin", "Emil", "Elif", "Toni", "Deniz", "Nora", "Juno", "Cem"];

export const SHIFTS: readonly Shift[] = [
  {
    id: "lunch",
    target: 6, capacity: 2, arrivalMs: [4300, 6200], tipWindowMs: 12000, maxTip: 4,
    rushStartMs: 18000, rushDurationMs: 14000, rushArrivalMs: [1000, 1600],
    vegetables: ["lettuce", "tomato", "onion"], portions: [2, 2],
    sauces: ["herbs", "garlic"], drinks: ["ayran"]
  },
  {
    id: "evening",
    target: 9, capacity: 3, arrivalMs: [3200, 4900], tipWindowMs: 9000, maxTip: 5,
    rushStartMs: 18000, rushDurationMs: 18000, rushArrivalMs: [800, 1400],
    vegetables: ["lettuce", "tomato", "onion", "cabbage"], portions: [2, 3],
    sauces: ["herbs", "garlic", "hot"], drinks: ["ayran", "gazoz"]
  },
  {
    id: "night",
    target: 12, capacity: 3, arrivalMs: [2400, 3600], tipWindowMs: 7000, maxTip: 6,
    rushStartMs: 16000, rushDurationMs: 22000, rushArrivalMs: [650, 1100],
    vegetables: ["lettuce", "tomato", "onion", "cabbage", "cucumber"], portions: [3, 4],
    sauces: ["herbs", "garlic", "hot"], drinks: ["ayran", "gazoz", "kebabWater"]
  }
];
