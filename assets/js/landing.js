(() => {
  const map = document.querySelector('[data-landing-map]');
  if (!map) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const update = () => {
    map.style.animationPlayState = document.hidden || reducedMotion.matches ? 'paused' : 'running';
    if (document.hidden || reducedMotion.matches || !finePointer.matches) {
      targetX = 0;
      targetY = 0;
      currentX = 0;
      currentY = 0;
      map.style.setProperty('--landing-shift-x', '0px');
      map.style.setProperty('--landing-shift-y', '0px');
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    }
  };
  let frame = 0;
  let lastFrameTime = 0;
  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;
  const moveMap = timestamp => {
    frame = 0;
    if (document.hidden || reducedMotion.matches || !finePointer.matches) return;
    const elapsed = lastFrameTime ? Math.min(50, timestamp - lastFrameTime) : 16;
    lastFrameTime = timestamp;
    const easing = 1 - Math.exp(-elapsed / 180);
    currentX += (targetX - currentX) * easing;
    currentY += (targetY - currentY) * easing;
    if (Math.abs(targetX - currentX) < .015 && Math.abs(targetY - currentY) < .015) {
      currentX = targetX;
      currentY = targetY;
    }
    map.style.setProperty('--landing-shift-x', `${currentX.toFixed(2)}px`);
    map.style.setProperty('--landing-shift-y', `${currentY.toFixed(2)}px`);
    if (currentX !== targetX || currentY !== targetY) frame = requestAnimationFrame(moveMap);
    else lastFrameTime = 0;
  };
  addEventListener('pointermove', event => {
    if (!finePointer.matches || reducedMotion.matches) return;
    targetX = (event.clientX / innerWidth - 0.5) * -10;
    targetY = (event.clientY / innerHeight - 0.5) * -7;
    if (!frame) frame = requestAnimationFrame(moveMap);
  }, { passive: true });
  addEventListener('pointerleave', () => {
    targetX = 0;
    targetY = 0;
    if (!frame) frame = requestAnimationFrame(moveMap);
  });
  finePointer.addEventListener?.('change', update);
  reducedMotion.addEventListener?.('change', () => {
    update();
  });
  document.addEventListener('visibilitychange', update);
  update();
})();
