import { describe, expect, it } from 'vitest';

import { keepaliveDue } from '../src/bridge/callManager.js';

/** Runs the 20 ms pacer against bot packets sent at the given times (ms) and returns when it sent silence. */
function silenceSent(voiceAt: number[], until: number, offset = 0): number[] {
  const silence: number[] = [];
  let lastVoice = 0;
  let lastTx = 0;
  let next = 0;
  for (let now = 1000 + offset; now <= until; now += 20) {
    while (next < voiceAt.length && voiceAt[next] <= now) {
      lastVoice = lastTx = voiceAt[next];
      next += 1;
    }
    if (keepaliveDue(now, lastVoice, lastTx)) {
      silence.push(now);
      lastTx = now;
    }
  }
  return silence;
}

describe('keepalive pacer', () => {
  it('does not insert silence between bot packets that are a few ms late', () => {
    const voiceAt = Array.from({ length: 200 }, (_, i) => 1000 + i * 20 + (i * 7) % 5); // up to 4 ms of jitter
    for (let offset = 0; offset < 20; offset += 1) {
      expect(silenceSent(voiceAt, voiceAt[199], offset)).toEqual([]);
    }
  });

  it('fills a real pause with silence every 20 ms, so the NAT pinhole stays open', () => {
    const silence = silenceSent([1000], 2000);
    expect(silence[0]).toBe(1060);
    expect(silence).toHaveLength(48);
  });

  it('sends silence from the start if the bot has not said anything yet', () => {
    expect(silenceSent([], 1100)).toEqual([1000, 1020, 1040, 1060, 1080, 1100]);
  });
});
