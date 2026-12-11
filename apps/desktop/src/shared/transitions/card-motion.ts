import type { Box } from './card-transition';

/** Where the card that travels is at each moment: `time` goes from 0 to 1. */
export type BoxPath = (time: number) => Box;

export const lerp = (from: number, to: number, progress: number) => from + (to - from) * progress;

export function smoothstep(start: number, end: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

/** Starts fast and settles: the poster does not stop short. */
export const easeOutQuart = (t: number) => 1 - (1 - t) ** 4;

/** A spring with no bounce: it starts from rest, gathers speed and settles softly. */
const SPRING_STIFFNESS = 9;
const springValue = (t: number) => 1 - (1 + SPRING_STIFFNESS * t) * Math.exp(-SPRING_STIFFNESS * t);
const smoothSpring = (t: number) => springValue(t) / springValue(1);

/** The box of that size whose center is `progress` of the way between the two. */
function boxBetween(from: Box, to: Box, progress: number, width: number, height: number): Box {
  const centerX = lerp(from.left + from.width / 2, to.left + to.width / 2, progress);
  const centerY = lerp(from.top + from.height / 2, to.top + to.height / 2, progress);
  return { left: centerX - width / 2, top: centerY - height / 2, width, height };
}

/** From one box to another, following `ease`. */
export function grow(from: Box, to: Box, ease: (t: number) => number = smoothSpring): BoxPath {
  return (time) => {
    const progress = ease(time);
    return boxBetween(
      from,
      to,
      progress,
      lerp(from.width, to.width, progress),
      lerp(from.height, to.height, progress),
    );
  };
}

/** When, in the movement, it is at its smallest. */
const BOUNCE_PEAK = 0.62;

/**
 * From one box to a smaller one, the way a spring lands: it goes past it, until it is `depth`
 * smaller than it, and grows back. One movement, with no stop between the two.
 */
export function bounceTo(from: Box, to: Box, depth: number): BoxPath {
  // How many times the size of the target the way to it is
  const gain = Math.max(Math.abs(from.width / to.width - 1), 0.5);
  // Damped spring that goes past the end exactly what makes it `depth` smaller
  const overshoot = Math.min(depth / gain, 0.12);
  const log = Math.log(overshoot);
  const damping = -log / Math.hypot(Math.PI, log);
  const frequency = Math.PI / BOUNCE_PEAK;
  const decay = (damping * frequency) / Math.sqrt(1 - damping ** 2);
  const spring = (t: number) =>
    1 -
    Math.exp(-decay * t) *
      (Math.cos(frequency * t) + (decay / frequency) * Math.sin(frequency * t));

  return (time) => {
    // The little that is left of the spring at the end goes away: it stops exactly on its place
    const progress = lerp(spring(time), 1, smoothstep(0.85, 1, time));
    const past = Math.max(0, progress - 1) * gain;
    const reached = Math.min(1, progress);
    return boxBetween(
      from,
      to,
      progress,
      lerp(from.width, to.width, reached) - to.width * past,
      lerp(from.height, to.height, reached) - to.height * past,
    );
  };
}
