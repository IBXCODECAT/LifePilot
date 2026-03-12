import { START_HOUR, END_HOUR, ROW_HEIGHT } from './constants'

export const SNAP = 15

export function snapMinutes(m: number) { return Math.round(m / SNAP) * SNAP }

export function clampMinutes(m: number) {
  return Math.max(START_HOUR * 60, Math.min(END_HOUR * 60, m))
}

export function yToMinutes(yPx: number) {
  return clampMinutes(snapMinutes((yPx / ROW_HEIGHT) * 60 + START_HOUR * 60))
}

export function minutesToTop(minutes: number) {
  return ((minutes - START_HOUR * 60) / 60) * ROW_HEIGHT
}

export function durationToHeight(startMinute: number, endMinute: number) {
  return ((endMinute - startMinute) / 60) * ROW_HEIGHT
}
