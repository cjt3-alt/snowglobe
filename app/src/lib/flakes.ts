/** White snow with a thin blue edge, so it shows against pale land. Two fills however many flakes there are. */
export function drawFlakes(g: CanvasRenderingContext2D, spots: (readonly [x: number, y: number, r: number])[], edge: number) {
  for (const [color, grow] of [['#8FAFC4', edge], ['#FFFFFF', 0]] as const) {
    g.fillStyle = color;
    g.beginPath();
    for (const [x, y, r] of spots) { g.moveTo(x + r + grow, y); g.arc(x, y, r + grow, 0, 7); }
    g.fill();
  }
}
