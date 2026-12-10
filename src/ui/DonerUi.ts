import type { AudioDirector } from "../audio/AudioDirector";
import { DonerGameSystem, isShiftActive, mealHasItems, selectedGuest } from "../game/DonerGameSystem";
import { SHIFTS } from "../game/data";
import type { Drink, GameState, Guest, Meat, Sauce, Vegetable } from "../game/types";
import { formatOrderIssues, LOCALES, type CopyKey, type Language } from "./locales";

type GuestView = { button: HTMLButtonElement; waiting: HTMLElement; order: HTMLElement; details: HTMLElement; drink: HTMLElement };
type ChoiceGroup = keyof typeof LOCALES.en.choices;

const LANGUAGE_KEY = "mega-doner-language";
const FLAGS: Record<Language, string> = {
  en: '<svg viewBox="0 0 60 36" aria-hidden="true"><rect width="60" height="36" fill="#16366b"/><path d="M0 0l60 36M60 0L0 36" stroke="#fff" stroke-width="8"/><path d="M0 0l60 36M60 0L0 36" stroke="#ce263d" stroke-width="3"/><path d="M30 0v36M0 18h60" stroke="#fff" stroke-width="12"/><path d="M30 0v36M0 18h60" stroke="#ce263d" stroke-width="7"/></svg>',
  de: '<svg viewBox="0 0 60 36" aria-hidden="true"><path fill="#171717" d="M0 0h60v12H0z"/><path fill="#d41e27" d="M0 12h60v12H0z"/><path fill="#ffc632" d="M0 24h60v12H0z"/></svg>'
};

function languageSwitch(): string {
  return `<div class="language-switch" role="group" data-copy-label="language">
    <button type="button" data-action="language" data-value="en" lang="en" aria-label="English" title="English" aria-pressed="false">${FLAGS.en}<span>EN</span></button>
    <button type="button" data-action="language" data-value="de" lang="de" aria-label="Deutsch" title="Deutsch" aria-pressed="false">${FLAGS.de}<span>DE</span></button>
  </div>`;
}

function savedLanguage(): Language {
  try {
    return window.localStorage.getItem(LANGUAGE_KEY) === "de" ? "de" : "en";
  } catch {
    return "en";
  }
}

function itemArt(id: string): string {
  return `<span class="item-art item-art--${id}" aria-hidden="true"></span>`;
}

export class DonerUi {
  readonly stage: HTMLElement;
  private readonly dialog: HTMLDialogElement;
  private readonly guestViews = new Map<number, GuestView>();
  private readonly choices: HTMLButtonElement[];
  private language = savedLanguage();
  private previous: Readonly<GameState> | undefined;
  private statusTimeout: number | undefined;
  private showingInfo = true;
  private confirmingExit = false;
  private focusBeforePause: HTMLElement | undefined;
  private readonly reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  constructor(
    private readonly root: HTMLElement,
    private readonly system: DonerGameSystem,
    private readonly audio: AudioDirector
  ) {
    root.innerHTML = `
      <div class="shop">
        <header class="masthead">
          <div class="brand">
            <span class="brand-icon item-art item-art--doner" aria-hidden="true"></span>
            <h1>Mega <span>Kebab</span></h1>
          </div>
          <div class="toolbar" role="group" data-copy-label="settings">
            <button type="button" class="quiet" data-action="music" aria-pressed="true" data-copy="music"></button>
            <button type="button" class="quiet" data-action="sound" aria-pressed="true" data-copy="sound"></button>
            <button type="button" class="quiet" data-action="info" aria-haspopup="dialog" data-copy="info"></button>
            <button type="button" class="quiet" data-action="menu" aria-haspopup="dialog" data-copy="shifts"></button>
          </div>
          ${languageSwitch()}
        </header>

        <div class="shift-bar">
          <div class="shift-name"><span data-copy="shift"></span><strong id="shift-name"></strong></div>
          <div class="stat"><span data-copy="served"></span><strong id="served-count"></strong></div>
          <div class="stat"><span data-copy="sales"></span><strong id="sales-count"></strong></div>
          <div class="stat"><span data-copy="tips"></span><strong id="tips-count"></strong></div>
        </div>

        <section class="counter-stage" data-copy-label="counter">
          <div id="doner-stage" aria-hidden="true"></div>
          <div class="rhythm-indicator" id="rhythm-indicator">
            <strong id="rhythm-label" role="status"></strong><span id="rhythm-time"></span>
          </div>
          <div class="guest-row" id="guest-row"></div>
          <p id="empty-counter" class="empty-counter" data-copy="nextCustomer"></p>
          <button type="button" class="primary shop-open" data-action="open" data-copy="open" hidden></button>
        </section>

        <section class="worktop" data-copy-label="worktop">
          <div class="meal-panel">
            <div class="panel-heading"><h2 data-copy="yourDoner"></h2><button class="quiet clear-button" type="button" data-action="clear" data-copy="clear"></button></div>
            <div class="meal-preview" aria-hidden="true">
              <div class="meal-food">
                <div id="fillings" class="fillings"></div>
              </div>
              <span id="drink-preview" class="drink-preview item-art" hidden></span>
              <span id="wrap-effect" class="wrap-effect item-art item-art--doner"></span>
            </div>
            <p class="meal-summary" id="meal-summary"></p>
          </div>

          <div class="ingredients-panel">
            ${(Object.keys(LOCALES.en.choices) as ChoiceGroup[]).map((group) => `
              <div class="choice-group choice-group--${group}" role="group" aria-labelledby="label-${group}">
                <h2 id="label-${group}"></h2>
                <div class="choices">
                  ${Object.keys(LOCALES.en.choices[group]).map((id) => `
                    <button class="choice" type="button" data-action="${group}" data-value="${id}" aria-pressed="false">
                      ${itemArt(id)}
                      <span class="choice-label"></span>
                    </button>
                  `).join("")}
                </div>
              </div>
            `).join("")}
          </div>

        </section>
        <section class="service-panel" data-copy-label="activeOrder">
          <div class="receipt">
            <p class="service-name" id="service-name"></p>
            <p class="receipt-items" id="receipt-items"></p>
          </div>
          <button type="button" class="primary serve-button" data-action="serve" data-copy="serve" disabled></button>
          <p id="serve-status" class="serve-status" role="status" aria-atomic="true"></p>
        </section>
      </div>

      <dialog class="shift-dialog" aria-labelledby="menu-title">
        <div class="dialog-frame">
          <div class="dialog-toolbar">${languageSwitch()}</div>
          <div id="menu-content">
            <h2 id="menu-title">Mega Kebab</h2>
            <p class="dialog-intro" data-copy="menuIntro"></p>
            <div class="shift-options">
              ${SHIFTS.map((_, index) => `
                <button class="shift-option" type="button" data-action="shift" data-index="${index}" aria-pressed="false">
                  <strong></strong><span></span><small></small>
                </button>
              `).join("")}
            </div>
            <button class="primary dialog-main" type="button" data-action="start" autofocus></button>
          </div>

          <div id="pause-content" hidden>
            <h2 id="pause-title" data-copy="pause"></h2>
            <div class="dialog-actions">
              <button type="button" class="primary" data-action="resume" data-copy="resume"></button>
            </div>
          </div>
          <div id="exit-content" hidden>
            <h2 id="exit-title" data-copy="exitTitle"></h2>
            <p class="dialog-intro" id="exit-note" data-copy="exitNote"></p>
            <div class="dialog-actions">
              <button type="button" class="primary" data-action="resume" data-copy="keepPlaying"></button>
              <button type="button" class="quiet" data-action="confirm-exit" data-copy="leaveShift"></button>
            </div>
          </div>
          <div id="info-content" hidden>
            <h2 id="info-title" data-copy="infoTitle"></h2>
            <ol class="info-steps">
              <li data-copy="infoOpen"></li>
              <li data-copy="infoMake"></li>
              <li data-copy="infoServe"></li>
            </ol>
            <p class="dialog-intro" data-copy="infoTips"></p>
            <p class="dialog-intro" data-copy="infoGoal"></p>
            <div class="dialog-actions">
              <button type="button" class="primary" data-action="dismiss-info"></button>
            </div>
          </div>
          <div id="finish-content" hidden>
            <h2 id="finish-title"></h2>
            <p class="dialog-intro" id="finish-note"></p>
            <dl class="shift-results" id="shift-results"></dl>
            <p id="finish-status" class="serve-status" role="status" aria-atomic="true"></p>
            <div class="dialog-actions">
              <button type="button" class="primary" data-action="next"></button>
              <button type="button" class="quiet" data-action="replay" data-copy="replay"></button>
              <button type="button" class="quiet" data-action="menu" data-copy="shifts"></button>
            </div>
          </div>
        </div>
      </dialog>
    `;

    this.stage = this.element("#doner-stage");
    this.dialog = this.element(".shift-dialog");
    this.choices = Array.from(root.querySelectorAll<HTMLButtonElement>(".choice"));
    this.applyLanguage();
    this.dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      this.handleEscape();
    });
    window.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || (!this.dialog.open && !isShiftActive(this.system.getState()))) return;
      event.preventDefault();
      if (!event.repeat) this.handleEscape();
    });
    root.addEventListener("click", (event) => this.handleClick(event));
    this.system.subscribe((state) => this.render(state));
  }

  private get locale() {
    return LOCALES[this.language];
  }

  private applyLanguage(): void {
    const { copy, choices, groups, shifts, shiftDetails } = this.locale;
    document.documentElement.lang = this.language;
    this.root.querySelectorAll<HTMLElement>("[data-copy]").forEach((item) => {
      item.textContent = copy[item.dataset.copy as CopyKey];
    });
    this.root.querySelectorAll<HTMLElement>("[data-copy-label]").forEach((item) => {
      item.setAttribute("aria-label", copy[item.dataset.copyLabel as CopyKey]);
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-action="language"]').forEach((button) => {
      this.press(button, button.dataset.value === this.language);
    });
    for (const group of Object.keys(groups) as ChoiceGroup[]) {
      this.text(`#label-${group}`, groups[group]);
    }
    for (const button of this.choices) {
      const labels: Record<string, string> = choices[button.dataset.action as ChoiceGroup];
      button.querySelector(".choice-label")!.textContent = labels[button.dataset.value!];
    }
    SHIFTS.forEach((shift, index) => {
      const option = `[data-action="shift"][data-index="${index}"]`;
      this.text(`${option} strong`, shifts[shift.id].name);
      this.text(`${option} span`, shiftDetails(shift.target, shift.capacity));
      this.text(`${option} small`, shifts[shift.id].description);
    });
  }

  private setLanguage(language: Language): void {
    if (language === this.language) return;
    this.language = language;
    try {
      window.localStorage.setItem(LANGUAGE_KEY, language);
    } catch {
      // The switch still works for this page when browser storage is unavailable.
    }
    this.applyLanguage();
    this.render(this.system.getState(), true);
  }

  private orderName(meat: Meat): string {
    return this.locale.orderName(this.locale.choices.meat[meat]);
  }

  private drinkName(drink: Drink | null): string {
    return drink ? this.locale.choices.drink[drink] : this.locale.copy.noDrink;
  }

  private handleClick(event: MouseEvent): void {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>("button[data-action]");
    if (!button || button.disabled) return;
    const value = button.dataset.value;
    switch (button.dataset.action) {
      case "language":
        if (value === "en" || value === "de") this.setLanguage(value);
        break;
      case "shift": this.system.selectShift(Number(button.dataset.index)); break;
      case "start": this.system.startShift(); break;
      case "open": this.system.openShop(); break;
      case "next": this.system.nextShift(); break;
      case "replay": this.system.replayShift(); break;
      case "menu":
        if (isShiftActive(this.system.getState())) {
          this.confirmingExit = true;
          this.system.pause();
        } else if (this.system.getState().phase === "complete") {
          this.system.showMenu();
        }
        break;
      case "confirm-exit":
        this.confirmingExit = false;
        this.focusBeforePause = undefined;
        this.system.showMenu();
        break;
      case "guest": this.system.selectGuest(Number(button.dataset.id)); break;
      case "meat": this.system.chooseMeat(value as Meat); break;
      case "vegetables": this.system.toggleVegetable(value as Vegetable); break;
      case "sauce": this.system.chooseSauce(value as Sauce); break;
      case "drink": this.system.chooseDrink(value === "none" ? null : value as Drink); break;
      case "clear": this.system.clearMeal(); break;
      case "serve": this.system.serve(); return;
      case "info":
        if (isShiftActive(this.system.getState())) {
          this.showingInfo = true;
          this.system.pause();
        }
        return;
      case "dismiss-info": {
        this.showingInfo = false;
        const state = this.system.getState();
        if (state.phase === "menu") this.renderDialog(state, true);
        else this.system.resume();
        return;
      }
      case "resume":
        this.confirmingExit = false;
        this.system.resume();
        return;
      case "music": void this.audio.toggleMusic().then((enabled) => this.press(button, enabled)); return;
      case "sound": void this.audio.toggleSound().then((enabled) => this.press(button, enabled)); return;
    }
    void this.audio.playClick();
  }

  private handleEscape(): void {
    const state = this.system.getState();
    if (isShiftActive(state)) {
      this.system.pause();
    } else if (state.phase === "paused" && this.showingInfo) {
      this.showingInfo = false;
      this.renderDialog(state, true);
    } else if (state.phase === "paused") {
      this.confirmingExit = false;
      this.system.resume();
    }
  }

  private render(state: Readonly<GameState>, languageChanged = false): void {
    const old = this.previous;
    const shift = SHIFTS[state.shiftIndex];
    const { copy, coins, shifts, rhythm } = this.locale;
    const phaseChanged = state.phase !== old?.phase;
    const shiftChanged = state.shiftIndex !== old?.shiftIndex;
    if (phaseChanged && state.phase === "paused" && document.activeElement instanceof HTMLElement) {
      this.focusBeforePause = document.activeElement;
    }

    if (shiftChanged) this.root.dataset.shift = String(state.shiftIndex);
    if (shiftChanged || languageChanged) this.text("#shift-name", shifts[shift.id].name);
    if (shiftChanged || state.served !== old?.served) this.text("#served-count", `${state.served} / ${shift.target}`);
    if (languageChanged || state.sales !== old?.sales) this.text("#sales-count", coins(state.sales));
    if (languageChanged || state.tips !== old?.tips) this.text("#tips-count", coins(state.tips));
    if (languageChanged || state.rhythm !== old?.rhythm || phaseChanged) {
      const { phase, seconds } = state.rhythm;
      if (languageChanged || phase !== old?.rhythm.phase || phaseChanged) {
        this.element("#rhythm-indicator").dataset.phase = phase;
        this.text("#rhythm-label", state.phase === "closed" ? copy.closed : rhythm[phase]);
      }
      this.text("#rhythm-time", seconds ? `${seconds} s` : "");
    }

    if (languageChanged || phaseChanged || state.guests !== old?.guests || state.selectedGuestId !== old?.selectedGuestId) {
      this.renderGuests(state, languageChanged);
    }
    if (languageChanged || shiftChanged || phaseChanged || state.selectedGuestId !== old?.selectedGuestId ||
        state.meal !== old?.meal) {
      this.renderWorkbench(state, old);
    }
    const deliveryChanged = state.lastServed !== old?.lastServed;
    if (state.lastServed && state.lastServed.id !== old?.lastServed?.id) {
      this.animate("#wrap-effect", [
        { opacity: 0, transform: "scale(.72) rotate(-8deg)" },
        { opacity: 1, transform: "scale(1) rotate(0)" },
        { opacity: 0, transform: "translateY(-8px) scale(1.05)" }
      ], 300);
      if (Object.keys(state.lastServed.issues).length) void this.audio.playWarning();
      else void this.audio.playServe();
    }
    if (languageChanged || phaseChanged || shiftChanged) this.renderDialog(state, phaseChanged);
    if (deliveryChanged || languageChanged) this.renderFeedback(state, !deliveryChanged);
    this.previous = state;
  }

  private renderGuests(state: Readonly<GameState>, languageChanged: boolean): void {
    const activeIds = new Set(state.guests.map((guest) => guest.id));
    for (const [id, view] of this.guestViews) {
      if (!activeIds.has(id)) {
        view.button.remove();
        this.guestViews.delete(id);
      }
    }

    for (const guest of state.guests) {
      const existing = this.guestViews.get(guest.id);
      const view = existing ?? this.addGuest(guest);
      if (languageChanged || !existing) {
        const { vegetables, sauce } = this.locale.choices;
        const { order } = guest;
        view.order.textContent = this.orderName(order.meat);
        view.details.textContent = `${order.vegetables.map((item) => vegetables[item]).join(", ")} · ${sauce[order.sauce]}`;
        view.drink.textContent = this.drinkName(order.drink);
      }
      this.press(view.button, state.selectedGuestId === guest.id);
      const label = this.locale.waitTime(Math.floor(guest.waitingMs / 1000));
      if (view.waiting.textContent !== label) view.waiting.textContent = label;
    }

    const emptyCounter = this.element("#empty-counter");
    const showWaiting = state.phase === "playing" && state.guests.length === 0;
    if (emptyCounter.hidden === showWaiting) emptyCounter.hidden = !showWaiting;
  }

  private addGuest(guest: Guest): GuestView {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "guest-card";
    button.dataset.action = "guest";
    button.dataset.id = String(guest.id);
    button.innerHTML = `
      <span class="guest-heading">
        <span class="portrait portrait--${(guest.id - 1) % 4}" aria-hidden="true"><i class="hair"></i><i class="face"></i><i class="shirt"></i></span>
        <span><span class="guest-name">${guest.name}</span><strong class="guest-order"></strong></span>
      </span>
      <span class="order-art" aria-hidden="true">${[guest.order.meat, ...guest.order.vegetables, guest.order.sauce, ...(guest.order.drink ? [guest.order.drink] : [])].map(itemArt).join("")}</span>
      <span class="guest-detail"></span>
      <span class="guest-footer"><span class="guest-drink"></span><span class="guest-wait"></span></span>
    `;
    this.element("#guest-row").append(button);
    const view = {
      button,
      waiting: button.querySelector<HTMLElement>(".guest-wait")!,
      order: button.querySelector<HTMLElement>(".guest-order")!,
      details: button.querySelector<HTMLElement>(".guest-detail")!,
      drink: button.querySelector<HTMLElement>(".guest-drink")!
    };
    this.guestViews.set(guest.id, view);
    return view;
  }

  private renderWorkbench(state: Readonly<GameState>, old: Readonly<GameState> | undefined): void {
    const guest = selectedGuest(state);
    const order = guest?.order;
    const { meal } = state;
    const { copy, choices } = this.locale;
    const shift = SHIFTS[state.shiftIndex];
    const canEdit = state.phase === "playing" && !!guest;
    const hasItems = mealHasItems(meal);
    this.text("#service-name", guest ? `${guest.name} · ${this.orderName(guest.order.meat)}` :
      state.phase === "closed" ? copy.closed : copy.waiting);
    const receipt = order ? {
      meat: choices.meat[order.meat], vegetables: order.vegetables.map((item) => choices.vegetables[item]).join(", "),
      sauce: choices.sauce[order.sauce], drink: this.drinkName(order.drink)
    } : null;
    this.element("#receipt-items").innerHTML = receipt ? (Object.keys(receipt) as ChoiceGroup[]).map((group) =>
      `<span>${receipt[group]}</span>`
    ).join("") : "";
    this.element<HTMLButtonElement>('[data-action="serve"]').disabled = !canEdit || !hasItems;
    this.element<HTMLButtonElement>('[data-action="open"]').hidden = state.phase !== "closed";
    this.element<HTMLButtonElement>('[data-action="clear"]').disabled = !canEdit || !hasItems;

    for (const button of this.choices) {
      const group = button.dataset.action as ChoiceGroup;
      const value = button.dataset.value;
      button.disabled = !canEdit;
      if (group === "meat") {
        this.press(button, value === meal.meat);
      } else if (group === "vegetables") {
        button.hidden = !shift.vegetables.includes(value as Vegetable);
        this.press(button, meal.vegetables.includes(value as Vegetable));
      } else if (group === "sauce") {
        button.hidden = !shift.sauces.includes(value as Sauce);
        this.press(button, value === meal.sauce);
      } else if (group === "drink") {
        button.hidden = value !== "none" && !shift.drinks.includes(value as Drink);
        this.press(button, value === (meal.drink ?? "none"));
      }
    }

    const contents = [
      ...(meal.meat ? [choices.meat[meal.meat]] : []),
      ...meal.vegetables.map((item) => choices.vegetables[item]),
      ...(meal.sauce ? [choices.sauce[meal.sauce]] : []),
      ...(meal.drink ? [choices.drink[meal.drink]] : [])
    ];
    const previousMeal = old?.meal;
    if (meal.meat !== previousMeal?.meat || meal.vegetables !== previousMeal?.vegetables || meal.sauce !== previousMeal?.sauce) {
      this.renderFillings(meal, previousMeal);
    }
    const drinkPreview = this.element("#drink-preview");
    drinkPreview.hidden = !meal.drink;
    drinkPreview.className = `drink-preview item-art${meal.drink ? ` item-art--${meal.drink}` : ""}`;
    this.text("#meal-summary", contents.join(" · ") || copy.empty);
  }

  private renderFillings(meal: GameState["meal"], previous: GameState["meal"] | undefined): void {
    const { meat, vegetables, sauce } = meal;
    this.element("#fillings").innerHTML = [
      meat ? `<span class="filling-meat" data-filling="${meat}">${itemArt(meat).repeat(3)}</span>` : "",
      vegetables.length ? `<span class="filling-vegetables">${vegetables.map((item) =>
        `<span class="filling-vegetable" data-filling="${item}">${itemArt(item)}</span>`
      ).join("")}</span>` : "",
      sauce ? `<span class="filling-sauce filling-sauce--${sauce}" data-filling="${sauce}"><i></i><i></i><i></i></span>` : ""
    ].join("");

    const previousIngredients = previous ? [previous.meat, ...previous.vegetables, previous.sauce] : [];
    const added = [meat, ...vegetables, sauce].find((item) => item !== null && !previousIngredients.includes(item));
    if (added) this.animate(`#fillings [data-filling="${added}"]`, [
      { opacity: .3, transform: "translateY(-8px)" },
      { opacity: 1, transform: "translateY(0)" }
    ], 170);
  }

  private animate(selector: string, frames: Keyframe[], duration: number): void {
    if (this.reducedMotion.matches) return;
    const element = this.element(selector);
    for (const animation of element.getAnimations()) animation.cancel();
    element.animate(frames, { duration, easing: "ease-out" });
  }

  private renderFeedback(state: Readonly<GameState>, translateOnly: boolean): void {
    const status = this.element(state.phase === "complete" ? "#finish-status" : "#serve-status");
    if (translateOnly) {
      if (!status.textContent) return;
    } else {
      window.clearTimeout(this.statusTimeout);
      this.text("#serve-status", "");
      this.text("#finish-status", "");
    }
    const served = state.lastServed;
    if (!served) return;

    const { coins, copy, serveNotice } = this.locale;
    const details = formatOrderIssues(served.issues, this.locale);
    const payment = coins(served.total);
    status.dataset.tone = details ? "warning" : "success";
    status.textContent = details
      ? `${copy.wrongOrder} · +${payment}\n${details}`
      : serveNotice(this.orderName(served.meat), payment, served.tip);
    if (!translateOnly) {
      this.statusTimeout = window.setTimeout(() => { status.textContent = ""; }, details ? 4500 : 2400);
    }
  }

  private renderDialog(state: Readonly<GameState>, phaseChanged: boolean): void {
    if (isShiftActive(state)) {
      if (this.dialog.open) this.dialog.close();
      if (phaseChanged) {
        const fallback = state.phase === "closed" ? '[data-action="open"]' : '.toolbar [data-action="menu"]';
        const target = this.focusBeforePause?.isConnected ? this.focusBeforePause : this.element(fallback);
        this.focusBeforePause = undefined;
        target.focus({ preventScroll: true });
      }
      return;
    }

    const menu = state.phase === "menu";
    const paused = state.phase === "paused";
    const exit = paused && this.confirmingExit;
    const info = (menu || paused) && this.showingInfo && !exit;
    const { copy, coins, shifts, startShift, finishTitle, finishNote } = this.locale;
    const shift = shifts[SHIFTS[state.shiftIndex].id];
    this.element("#menu-content").hidden = !menu || info;
    this.element("#pause-content").hidden = !paused || info || exit;
    this.element("#exit-content").hidden = !exit;
    this.element("#info-content").hidden = !info;
    this.element("#finish-content").hidden = state.phase !== "complete";
    this.dialog.setAttribute("aria-labelledby", exit ? "exit-title" : info ? "info-title" : paused ? "pause-title" : menu ? "menu-title" : "finish-title");
    if (exit) this.dialog.setAttribute("aria-describedby", "exit-note");
    else this.dialog.removeAttribute("aria-describedby");

    if (info) {
      this.text('[data-action="dismiss-info"]', menu ? copy.chooseShift : copy.keepPlaying);
    } else if (menu) {
      this.root.querySelectorAll<HTMLButtonElement>('[data-action="shift"]').forEach((button) => {
        this.press(button, Number(button.dataset.index) === state.shiftIndex);
      });
      this.text('[data-action="start"]', startShift(shift.name));
    } else if (state.phase === "complete") {
      this.text("#finish-title", finishTitle(shift.name));
      this.text("#finish-note", state.completedShifts.length === SHIFTS.length
        ? copy.allComplete
        : finishNote(state.served));
      this.element("#shift-results").innerHTML = `
        <div><dt>${copy.sales}</dt><dd>${coins(state.sales)}</dd></div>
        <div><dt>${copy.tips}</dt><dd>${coins(state.tips)}</dd></div>
        <div><dt>${copy.total}</dt><dd>${coins(state.sales + state.tips)}</dd></div>
      `;
      this.text('[data-action="next"]', state.shiftIndex < SHIFTS.length - 1 ? copy.next : copy.chooseShift);
    }

    if (!this.dialog.open) this.dialog.showModal();
    if (phaseChanged) {
      const target = exit ? '#exit-content [data-action="resume"]' : info ? '[data-action="dismiss-info"]' :
        paused ? '#pause-content [data-action="resume"]' : menu ? '[data-action="start"]' : '[data-action="next"]';
      this.element(target).focus({ preventScroll: true });
    }
  }

  private element<T extends HTMLElement = HTMLElement>(selector: string): T {
    const element = this.root.querySelector<T>(selector);
    if (!element) throw new Error(`Missing element ${selector}`);
    return element;
  }

  private press(button: HTMLButtonElement, pressed: boolean): void {
    const value = String(pressed);
    if (button.getAttribute("aria-pressed") !== value) button.setAttribute("aria-pressed", value);
  }

  private text(selector: string, value: string): void {
    this.element(selector).textContent = value;
  }
}
