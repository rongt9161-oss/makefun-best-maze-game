// Tiny synthesized sound: footsteps on stone, a key's bright chime, the
// gate's clank, the exit's rising arpeggio. No audio files, no network —
// every note is an oscillator the browser makes on the spot.

export class LanternAudio {
  constructor() {
    this.context = null;
  }

  wake() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (AudioCtor) this.context = new AudioCtor();
  }

  tone(frequency, seconds, type, volume, delay = 0) {
    if (!this.context) return;
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain).connect(this.context.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  }

  step() {
    this.tone(135 + Math.random() * 45, 0.05, 'triangle', 0.028);
  }

  bump() {
    this.tone(82, 0.09, 'sine', 0.07);
  }

  key() {
    this.tone(1318, 0.14, 'sine', 0.09);
    this.tone(1975, 0.22, 'sine', 0.07, 0.07);
  }

  gate() {
    this.tone(196, 0.3, 'square', 0.045);
    this.tone(147, 0.42, 'square', 0.04, 0.1);
    this.tone(880, 0.18, 'sine', 0.05, 0.16);
  }

  flask() {
    this.tone(659, 0.12, 'sine', 0.06);
    this.tone(988, 0.18, 'sine', 0.05, 0.08);
  }

  clear() {
    [523, 659, 784, 1046].forEach((note, i) => this.tone(note, 0.34, 'sine', 0.08, i * 0.11));
  }

  dark() {
    this.tone(392, 0.5, 'sine', 0.07);
    this.tone(311, 0.7, 'sine', 0.07, 0.22);
    this.tone(233, 1.0, 'sine', 0.07, 0.48);
  }
}
