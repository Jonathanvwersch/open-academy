import { useEffect, useRef, useState } from 'react';
import { readBrowserStorage, writeBrowserStorage } from '../../lib/browser-storage.js';

const WIDTH_KEY = 'academy.tutor.width';
const DEFAULT_SIDEBAR_WIDTH = 448;
export const MIN_SIDEBAR_WIDTH = 320;
const MAX_SIDEBAR_WIDTH = 768;

function maxSidebarWidth(viewportWidth = window.innerWidth) {
  return Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, viewportWidth - 480));
}

function clampSidebarWidth(width: number, viewportWidth = window.innerWidth) {
  return Math.max(MIN_SIDEBAR_WIDTH, Math.min(maxSidebarWidth(viewportWidth), width));
}

function initialSidebarWidth() {
  const storedWidth = readBrowserStorage('localStorage', WIDTH_KEY);
  if (storedWidth === null || !storedWidth.trim()) {
    return clampSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
  }
  const width = Number(storedWidth);
  return clampSidebarWidth(Number.isFinite(width) ? width : DEFAULT_SIDEBAR_WIDTH);
}

export function useTutorSidebarResize(isMobile: boolean) {
  const [sidebarWidth, setSidebarWidth] = useState(initialSidebarWidth);
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);
  const resizeStart = useRef<{
    pointerId: number;
    startX: number;
    startWidth: number;
  } | null>(null);
  const sidebarWidthMax = maxSidebarWidth(viewportWidth);

  useEffect(() => {
    const handleResize = () => {
      setViewportWidth(window.innerWidth);
      setSidebarWidth((width) => clampSidebarWidth(width));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleResizePointerDown = (event: React.PointerEvent<HTMLHRElement>) => {
    if (event.button !== 0 || !event.isPrimary || isMobile || resizeStart.current) return;
    event.preventDefault();
    const handle = event.currentTarget;
    handle.focus({ preventScroll: true });
    handle.setPointerCapture(event.pointerId);
    handle.setAttribute('data-dragging', '');
    resizeStart.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: sidebarWidth,
    };
  };

  const handleResizePointerMove = (event: React.PointerEvent<HTMLHRElement>) => {
    const start = resizeStart.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const width = clampSidebarWidth(start.startWidth + start.startX - event.clientX);
    event.currentTarget.style.transform = `translateX(${start.startWidth - width}px)`;
  };

  const finishResize = (handle: HTMLHRElement, pointerId: number) => {
    resizeStart.current = null;
    handle.removeAttribute('data-dragging');
    handle.style.removeProperty('transform');
    if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
  };

  const handleResizePointerUp = (event: React.PointerEvent<HTMLHRElement>) => {
    const start = resizeStart.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const width = clampSidebarWidth(start.startWidth + start.startX - event.clientX);
    setSidebarWidth(width);
    writeBrowserStorage('localStorage', WIDTH_KEY, String(Math.round(width)));
    finishResize(event.currentTarget, event.pointerId);
  };

  const handleResizePointerCancel = (event: React.PointerEvent<HTMLHRElement>) => {
    if (resizeStart.current?.pointerId === event.pointerId) {
      finishResize(event.currentTarget, event.pointerId);
    }
  };

  const handleResizeKeyDown = (event: React.KeyboardEvent<HTMLHRElement>) => {
    const drag = resizeStart.current;
    if (drag) {
      if (event.key === 'Escape') {
        event.preventDefault();
        finishResize(event.currentTarget, drag.pointerId);
      }
      return;
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const width = clampSidebarWidth(sidebarWidth + (event.key === 'ArrowLeft' ? 16 : -16));
    setSidebarWidth(width);
    writeBrowserStorage('localStorage', WIDTH_KEY, String(Math.round(width)));
  };

  const resetSidebarWidth = () => {
    const width = clampSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
    setSidebarWidth(width);
    writeBrowserStorage('localStorage', WIDTH_KEY, String(Math.round(width)));
  };

  return {
    sidebarWidth,
    sidebarWidthMax,
    handleResizePointerDown,
    handleResizePointerMove,
    handleResizePointerUp,
    handleResizePointerCancel,
    handleResizeKeyDown,
    resetSidebarWidth,
  };
}
