function soundtrack() {
  let audio;
  let interval;
  let beat = 0;
  const theme = [64, 71, 76, 78, 79, 76, 71, 74, 62, 69, 74, 76, 78, 74, 69, 66,
    60, 67, 72, 76, 79, 76, 72, 67, 59, 66, 71, 74, 78, 74, 71, 66];
  const effects = { letter: [76, 83], pickup: [81, 88], bell: [83, 88, 95],
    hit: [47, 42, 35], enter: [72, 76, 79], complete: [67, 72, 76, 79, 84, 88] };
  function note(pitch, seconds, volume, offset = 0) {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const time = audio.currentTime + offset;
    oscillator.type = pitch < 60 ? 'triangle' : 'sine';
    oscillator.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
    gain.gain.setValueAtTime(.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + .024);
    gain.gain.exponentialRampToValueAtTime(.0001, time + seconds);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(time);
    oscillator.stop(time + seconds + .02);
  }
  function playBeat() {
    if (document.hidden || audio.state !== 'running') return;
    note(theme[beat], .85, .035);
    if (beat % 8 === 0) note(theme[beat] - 24, 2.5, .056);
    beat = (beat + 1) % theme.length;
  }
  return {
    enable(on) {
      clearInterval(interval);
      interval = undefined;
      if (!on) {
        audio?.suspend().catch(() => {});
        return false;
      }
      if (!window.AudioContext) return false;
      try {
        audio ??= new AudioContext();
        audio.resume().catch(() => {});
        interval = setInterval(playBeat, 285);
        return true;
      } catch { return false; }
    },
    cue(event) {
      if (interval) effects[event]?.forEach((pitch, index) => note(pitch, .45, .08, index * .1));
    }
  };
}
