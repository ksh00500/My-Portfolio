import { useRef, type TouchEvent } from "react";

// Vertical scroll and pinch zoom remain native. Direction is relative to reading order.
export function useSwipe(move: (step: number) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const cancel = () => { start.current = null; };
  return {
    onTouchStart(event: TouchEvent) {
      const touch = event.touches[0];
      start.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
    },
    onTouchCancel: cancel,
    onTouchEnd(event: TouchEvent) {
      const point = start.current;
      cancel();
      if (!point || event.touches.length || event.changedTouches.length !== 1) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - point.x;
      const dy = touch.clientY - point.y;
      if (Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.6)) move(dx < 0 ? 1 : -1);
    },
  };
}
