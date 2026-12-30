/** Past this size the map is drawn smaller and stretched: it is smooth, so it does not show. */
const MAX_MAP_PIXELS = 160_000;

interface RefractionMapOptions {
  width: number;
  height: number;
  radius: number;
  /** Width of the curved edge of the glass */
  bezel: number;
}

/**
 * Displacement map of a rounded pane of glass with a curved edge, as the URL of an image: red is
 * the horizontal shift and green the vertical one, with the middle value for none. The flat inside
 * shifts nothing; towards the edge, more and more, what is seen is what is further in.
 */
export function drawRefractionMap({
  width,
  height,
  radius,
  bezel,
}: RefractionMapOptions): string | null {
  const scale = Math.min(1, Math.sqrt(MAX_MAP_PIXELS / (width * height)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d');
  if (!context) return null;

  const image = context.createImageData(canvas.width, canvas.height);
  // Corners at least as round as the bezel: with sharper ones the shift would jump at the diagonal
  const corner = Math.min(Math.max(radius, bezel), width / 2, height / 2);
  const innerX = width / 2 - corner;
  const innerY = height / 2 - corner;

  for (let row = 0; row < canvas.height; row++) {
    const y = (row + 0.5) / scale - height / 2;
    for (let column = 0; column < canvas.width; column++) {
      const x = (column + 0.5) / scale - width / 2;
      const [shiftX, shiftY] = getShift(x, y, innerX, innerY, corner, bezel);
      const index = (row * canvas.width + column) * 4;
      image.data[index] = Math.round(127.5 + shiftX * 127.5);
      image.data[index + 1] = Math.round(127.5 + shiftY * 127.5);
      image.data[index + 2] = 128;
      image.data[index + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

/** Shift (-1 to 1 on each axis) at a point measured from the centre of the pane. */
function getShift(
  x: number,
  y: number,
  innerX: number,
  innerY: number,
  corner: number,
  bezel: number,
): [number, number] {
  const overX = Math.abs(x) - innerX;
  const overY = Math.abs(y) - innerY;
  const inCorner = overX > 0 && overY > 0;
  const reach = inCorner ? Math.hypot(overX, overY) : Math.max(overX, overY);
  const depth = Math.max(corner - reach, 0);
  if (depth >= bezel) return [0, 0];

  // The profile of a circle: almost flat inside, very steep at the very edge
  const toEdge = 1 - depth / bezel;
  const strength = 1 - Math.sqrt(1 - toEdge * toEdge);
  const normalX = inCorner ? overX / reach : overX > overY ? 1 : 0;
  const normalY = inCorner ? overY / reach : overX > overY ? 0 : 1;
  return [-Math.sign(x) * normalX * strength, -Math.sign(y) * normalY * strength];
}
