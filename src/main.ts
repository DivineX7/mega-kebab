import Phaser from "phaser";
import { AudioDirector } from "./audio/AudioDirector";
import { DonerGameSystem } from "./game/DonerGameSystem";
import { DonerScene } from "./game/DonerScene";
import { DonerUi } from "./ui/DonerUi";
import "./styles.css";

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("Der Spielcontainer fehlt.");

const audio = new AudioDirector();
const system = new DonerGameSystem();
const ui = new DonerUi(root, system, audio);

new Phaser.Game({
  type: Phaser.AUTO,
  parent: ui.stage,
  scale: { mode: Phaser.Scale.RESIZE },
  transparent: true,
  audio: { noAudio: true },
  scene: [new DonerScene(system)]
});
