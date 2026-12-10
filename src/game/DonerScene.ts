import Phaser from "phaser";
import { DonerGameSystem } from "./DonerGameSystem";
import type { GameState } from "./types";

export class DonerScene extends Phaser.Scene {
  private servedId = 0;
  private readonly reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  constructor(private readonly system: DonerGameSystem) {
    super("doner-counter");
  }

  create(): void {
    const unsubscribe = this.system.subscribe((state) => this.showServe(state));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, unsubscribe);
  }

  update(_time: number, delta: number): void {
    this.system.tick(delta);
  }

  private showServe(state: Readonly<GameState>): void {
    if (!state.lastServed || this.servedId === state.lastServed.id) return;
    this.servedId = state.lastServed.id;
    if (this.reducedMotion.matches) return;
    const { width, height } = this.scale.gameSize;
    for (let index = 0; index < 5; index++) {
      const x = width * 0.5 + (index - 2) * 22;
      const spark = this.add.circle(x, height - 33, 3, 0xffe083, 0.95);
      this.tweens.add({
        targets: spark, y: height - 95 - index * 4, alpha: 0,
        duration: 440, ease: "Sine.Out", onComplete: () => spark.destroy()
      });
    }
  }
}
