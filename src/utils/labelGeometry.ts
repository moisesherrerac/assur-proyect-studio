import type { FencePoint } from '../types/cad';

interface LabelBox extends FencePoint {
  width: number;
  height: number;
}

export const LABEL_FONT = 'bold 11px "JetBrains Mono", monospace';

export function equipmentLabelWidth(ctx: CanvasRenderingContext2D, text: string) {
  ctx.save();
  ctx.font = LABEL_FONT;
  const width = Math.max(46, ctx.measureText(text).width + 14);
  ctx.restore();
  return width;
}

export function labelContains(point: FencePoint, box: LabelBox, degrees = 0) {
  const angle = degrees * Math.PI / 180;
  const dx = point.x - box.x;
  const dy = point.y - box.y;
  const x = dx * Math.cos(angle) + dy * Math.sin(angle);
  const y = -dx * Math.sin(angle) + dy * Math.cos(angle);
  return Math.abs(x) <= box.width / 2 + 3 && Math.abs(y) <= box.height / 2 + 3;
}
