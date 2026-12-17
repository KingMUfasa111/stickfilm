// Preview audio: plays the mixed soundtrack (or the bare VO) in sync with the scrubber.
// Export does not use this: the mux step in tools/ builds the final mix from film.json.
export class AudioSync {
  constructor(urls) {
    this.el = new Audio(); this.urls = urls; this.i = 0; this.el.src = urls[0];
    this.el.onerror = () => { if (++this.i < this.urls.length) this.el.src = this.urls[this.i]; };
    this.playing = false;
  }
  play(t) { this.el.currentTime = t; this.el.play(); this.playing = true; }
  pause() { this.el.pause(); this.playing = false; }
  seek(t) { this.el.currentTime = t; }
  time() { return this.el.currentTime; }
}
