// Stacks a picture from parts, back to front: a sky gradient, soft glows (sun, ground shadow) and
// separately rendered layers, each with its own camera and place.
const paintGradient = (context, stops) => {
  const gradient = context.createLinearGradient(0, 0, 0, context.canvas.height);
  for (const [at, colour] of stops) gradient.addColorStop(at, colour);
  context.fillStyle = gradient;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
};

const paintGlow = (context, [x, y, rx, ry], stops) => {
  context.save();
  context.translate(x, y);
  context.scale(1, ry / rx);
  const gradient = context.createRadialGradient(0, 0, 0, 0, 0, rx);
  for (const [at, colour] of stops) gradient.addColorStop(at, colour);
  context.fillStyle = gradient;
  context.fillRect(-rx, -rx, rx * 2, rx * 2);
  context.restore();
};

export const compose = async (job, renderLayer) => {
  const canvas = new OffscreenCanvas(...job.size);
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  for (const layer of job.layers) {
    if (layer.gradient) paintGradient(context, layer.gradient);
    else if (layer.glow) paintGlow(context, layer.glow, layer.stops);
    else {
      context.globalAlpha = layer.alpha ?? 1;
      const part = await renderLayer(layer);
      context.drawImage(layer.flip ? mirror(part) : part, ...layer.at);
      context.globalAlpha = 1;
    }
  }
  return canvas;
};

export const mirror = (drawing) => {
  const canvas = new OffscreenCanvas(drawing.width, drawing.height);
  const context = canvas.getContext('2d');
  context.translate(drawing.width, 0);
  context.scale(-1, 1);
  context.drawImage(drawing, 0, 0);
  return canvas;
};
