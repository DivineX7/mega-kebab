type Tone = "click" | "select" | "success" | "warning";

const BPM = 72;
const STEPS_PER_BAR = 16;

export class AudioDirector {
  private context: AudioContext | null = null;

  private masterGain: GainNode | null = null;

  private musicGain: GainNode | null = null;

  private loopHandle: number | null = null;

  private stepIndex = 0;

  private soundEnabled = true;

  private musicEnabled = true;

  async unlock(): Promise<void> {
    const context = this.ensureContext();
    if (context.state === "suspended") {
      await context.resume();
    }
    if (this.musicEnabled) {
      this.startMusicLoop();
    }
  }

  isSoundEnabled(): boolean {
    return this.soundEnabled;
  }

  isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  async toggleSound(): Promise<boolean> {
    const context = this.ensureContext();
    if (context.state === "suspended") {
      await context.resume();
    }

    this.soundEnabled = !this.soundEnabled;
    return this.soundEnabled;
  }

  async toggleMusic(): Promise<boolean> {
    const context = this.ensureContext();
    if (context.state === "suspended") {
      await context.resume();
    }

    this.musicEnabled = !this.musicEnabled;

    if (this.musicEnabled) {
      if (this.musicGain) {
        this.musicGain.gain.value = 0.6;
      }
      this.startMusicLoop();
    } else {
      if (this.loopHandle !== null) {
        window.clearInterval(this.loopHandle);
        this.loopHandle = null;
      }

      if (this.musicGain) {
        this.musicGain.gain.value = 0;
      }
    }

    return this.musicEnabled;
  }

  async playClick(): Promise<void> {
    await this.playTone("click");
  }

  async playSelect(): Promise<void> {
    await this.playTone("select");
  }

  async playSuccess(): Promise<void> {
    await this.playTone("success");
  }

  async playServe(): Promise<void> {
    await this.playSuccess();
    if (!this.context || !this.masterGain || !this.soundEnabled) return;
    const duration = 0.14;
    const buffer = this.context.createBuffer(1, Math.ceil(this.context.sampleRate * duration), this.context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let index = 0; index < samples.length; index += 1) {
      const fade = 1 - index / samples.length;
      samples[index] = (Math.random() * 2 - 1) * fade * fade;
    }
    const rustle = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    rustle.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.value = 2300;
    gain.gain.value = 0.08;
    rustle.connect(filter).connect(gain).connect(this.masterGain);
    rustle.start();
  }

  async playWarning(): Promise<void> {
    await this.playTone("warning");
  }

  dispose(): void {
    if (this.loopHandle !== null) {
      window.clearInterval(this.loopHandle);
      this.loopHandle = null;
    }

    if (this.context) {
      void this.context.close();
    }

    this.context = null;
    this.masterGain = null;
    this.musicGain = null;
  }

  private ensureContext(): AudioContext {
    if (this.context && this.masterGain && this.musicGain) {
      return this.context;
    }

    const context = new AudioContext();
    const masterGain = context.createGain();
    const musicGain = context.createGain();
    const filter = context.createBiquadFilter();

    filter.type = "lowpass";
    filter.frequency.value = 2100;
    filter.Q.value = 0.4;

    masterGain.gain.value = 0.18;
    musicGain.gain.value = this.musicEnabled ? 0.6 : 0;

    musicGain.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(context.destination);

    this.context = context;
    this.masterGain = masterGain;
    this.musicGain = musicGain;
    return context;
  }

  private startMusicLoop(): void {
    if (this.loopHandle !== null || !this.context || !this.musicGain) {
      return;
    }

    const stepDurationMs = (60_000 / BPM) / 4;
    this.playMusicStep();
    this.loopHandle = window.setInterval(() => {
      this.playMusicStep();
    }, stepDurationMs);
  }

  private playMusicStep(): void {
    const context = this.context;
    const musicGain = this.musicGain;
    if (!context || !musicGain || !this.musicEnabled) {
      return;
    }

    const time = context.currentTime + 0.05;
    const step = this.stepIndex % STEPS_PER_BAR;
    const bar = Math.floor(this.stepIndex / STEPS_PER_BAR) % 4;

    if (step === 0 || step === 8) {
      this.playKick(time);
    }

    if (step === 4 || step === 12) {
      this.playSnare(time);
    }

    if (step % 2 === 0) {
      this.playHat(time, step % 4 === 0 ? 0.16 : 0.1);
    }

    if (step === 0) {
      const progression = [
        [57, 60, 64],
        [53, 57, 60],
        [55, 59, 62],
        [52, 55, 59]
      ];
      const chord = progression[bar];
      this.playChord(chord, time, 1.9);
      this.playBass(chord[0] - 12, time, 0.6);
    }

    if (step === 8) {
      const progression = [
        [57, 60, 64],
        [53, 57, 60],
        [55, 59, 62],
        [52, 55, 59]
      ];
      this.playBass(progression[bar][0] - 7, time, 0.45);
    }

    this.stepIndex += 1;
  }

  private async playTone(tone: Tone): Promise<void> {
    const context = this.ensureContext();
    if (context.state === "suspended") {
      await context.resume();
    }
    if (this.musicEnabled) {
      this.startMusicLoop();
    }
    if (!this.soundEnabled) {
      return;
    }

    const time = context.currentTime + 0.01;
    switch (tone) {
      case "click":
        this.playUiBlip(time, 880, 0.035, "triangle", 0.16);
        break;
      case "select":
        this.playUiBlip(time, 660, 0.05, "sine", 0.18);
        this.playUiBlip(time + 0.05, 820, 0.04, "triangle", 0.12);
        break;
      case "success":
        this.playUiBlip(time, 740, 0.08, "triangle", 0.18);
        this.playUiBlip(time + 0.06, 988, 0.09, "triangle", 0.14);
        break;
      case "warning":
        this.playUiBlip(time, 240, 0.08, "sawtooth", 0.14);
        break;
    }
  }

  private playUiBlip(
    time: number,
    frequency: number,
    duration: number,
    wave: OscillatorType,
    gainAmount: number
  ): void {
    if (!this.context || !this.masterGain) {
      return;
    }

    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const filter = this.context.createBiquadFilter();

    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, time);
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(90, frequency * 0.75),
      time + duration
    );

    filter.type = "lowpass";
    filter.frequency.value = 2800;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(gainAmount, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    oscillator.start(time);
    oscillator.stop(time + duration + 0.02);
  }

  private playKick(time: number): void {
    if (!this.context || !this.musicGain) {
      return;
    }

    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(120, time);
    oscillator.frequency.exponentialRampToValueAtTime(42, time + 0.18);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.28, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.2);

    oscillator.connect(gain);
    gain.connect(this.musicGain);
    oscillator.start(time);
    oscillator.stop(time + 0.22);
  }

  private playSnare(time: number): void {
    if (!this.context || !this.musicGain) {
      return;
    }

    const buffer = this.context.createBuffer(1, this.context.sampleRate * 0.18, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) {
      data[index] = (Math.random() * 2 - 1) * (1 - index / data.length);
    }

    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();

    filter.type = "highpass";
    filter.frequency.value = 1200;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.16, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);

    source.buffer = buffer;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    source.start(time);
  }

  private playHat(time: number, duration: number): void {
    if (!this.context || !this.musicGain) {
      return;
    }

    const buffer = this.context.createBuffer(1, this.context.sampleRate * 0.08, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) {
      data[index] = (Math.random() * 2 - 1) * 0.4;
    }

    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();

    filter.type = "highpass";
    filter.frequency.value = 5200;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.035, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    source.buffer = buffer;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    source.start(time);
  }

  private playChord(notes: number[], time: number, duration: number): void {
    notes.forEach((note, index) => {
      this.playPadNote(this.midiToFrequency(note), time + index * 0.015, duration);
    });
  }

  private playPadNote(frequency: number, time: number, duration: number): void {
    if (!this.context || !this.musicGain) {
      return;
    }

    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const filter = this.context.createBiquadFilter();

    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(frequency, time);
    oscillator.detune.value = (Math.random() - 0.5) * 10;

    filter.type = "lowpass";
    filter.frequency.value = 1400;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.045, time + 0.22);
    gain.gain.linearRampToValueAtTime(0.0001, time + duration);

    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    oscillator.start(time);
    oscillator.stop(time + duration + 0.05);
  }

  private playBass(note: number, time: number, duration: number): void {
    if (!this.context || !this.musicGain) {
      return;
    }

    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const filter = this.context.createBiquadFilter();

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(this.midiToFrequency(note), time);

    filter.type = "lowpass";
    filter.frequency.value = 520;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.09, time + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    oscillator.start(time);
    oscillator.stop(time + duration + 0.03);
  }

  private midiToFrequency(note: number): number {
    return 440 * 2 ** ((note - 69) / 12);
  }
}
