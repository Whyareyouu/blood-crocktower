// One procedural effect; the private card supplies its color through --aura.
export const mountAura = (stage, dialog) => {
  const layer = stage.querySelector('.aura');
  const card = stage.querySelector('.role-card');
  const canvas = document.createElement('canvas');
  layer.replaceChildren(canvas);
  const context = canvas.getContext('2d');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let width = 0;
  let height = 0;
  let bounds;
  const resize = () => {
    width = stage.clientWidth;
    height = stage.clientHeight;
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    bounds = { x: card.offsetLeft, y: card.offsetTop, w: card.offsetWidth, h: card.offsetHeight };
  };
  const paint = (time) => {
    frame = 0;
    if (!dialog.open || !bounds) return;
    const still = preference.matches || document.body.classList.contains('reduce-motion');
    const t = still ? 2 : time / 1000;
    const color = getComputedStyle(stage).getPropertyValue('--aura').trim();
    context.clearRect(0, 0, width, height);
    context.globalCompositeOperation = 'screen';
    const { x, y, w, h } = bounds;
    // Broken filaments climb the sides. There is deliberately no enclosing shape.
    for (let side = 0; side < 2; side++) {
      const direction = side ? 1 : -1;
      const edge = side ? x + w : x;
      for (let strand = 0; strand < 18; strand++) {
        const seed = strand * 1.73 + side * 3.1;
        const phase = (t * (0.07 + strand * 0.001) + strand / 18) % 1;
        const tipY = y + h * (1 - phase);
        const length = 60 + (strand % 5) * 29;
        const reach = 12 + (strand % 6) * 9;
        context.beginPath();
        for (let step = 0; step <= 36; step++) {
          const u = step / 36;
          const flutter = Math.sin(u * 10 + t * 1.4 + seed) * 7 + Math.sin(u * 22 - t + seed) * 3;
          const px = edge + direction * (5 + Math.sin(u * Math.PI) * reach + flutter);
          const py = tipY + u * length;
          if (!step) context.moveTo(px, py);
          else context.lineTo(px, py);
        }
        const gradient = context.createLinearGradient(0, tipY, 0, tipY + length);
        gradient.addColorStop(0, 'transparent');
        gradient.addColorStop(0.3, color);
        gradient.addColorStop(0.7, 'color-mix(in srgb, ' + color + ' 55%, white)');
        gradient.addColorStop(1, 'transparent');
        context.strokeStyle = gradient;
        context.globalAlpha = 0.65 + Math.sin(seed + t) * 0.2;
        context.shadowColor = color;
        context.shadowBlur = 22;
        context.lineWidth = 4;
        context.stroke();
        context.globalAlpha = 0.7;
        context.shadowBlur = 5;
        context.lineWidth = 0.7;
        context.stroke();
      }
    }
    // Fine sparks and short comet tails escape from the card, never its text.
    for (let index = 0; index < 85; index++) {
      const seed = index * 2.39996;
      const progress = (t * (0.09 + (index % 7) * 0.009) + index * 0.618) % 1;
      const side = index % 2 ? 1 : -1;
      const px = (side > 0 ? x + w : x) + side * (8 + (index % 53)) + Math.sin(t + seed) * 9;
      const py = y + h + 25 - progress * (h + 85);
      context.globalAlpha = Math.sin(progress * Math.PI) * 0.9;
      context.fillStyle = index % 4 ? color : '#fff4dd';
      context.shadowColor = color;
      context.shadowBlur = 10;
      context.beginPath();
      context.arc(px, py, index % 5 ? 1 : 2, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = color;
      context.lineWidth = 0.6;
      context.beginPath();
      context.moveTo(px, py + 3);
      context.lineTo(px - Math.sin(seed) * 3, py + 10);
      context.stroke();
    }
    context.globalAlpha = 1;
    context.shadowBlur = 0;
    if (!still) frame = requestAnimationFrame(paint);
  };
  const refresh = () => {
    cancelAnimationFrame(frame);
    resize();
    if (dialog.open) frame = requestAnimationFrame(paint);
  };
  new ResizeObserver(refresh).observe(stage);
  new MutationObserver(refresh).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  new MutationObserver(refresh).observe(stage, {
    attributes: true,
    attributeFilter: ['data-side'],
  });
  new MutationObserver(refresh).observe(document.body, {
    attributes: true,
    attributeFilter: ['class'],
  });
  preference.addEventListener('change', refresh);
  refresh();
};
