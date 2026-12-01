// A little helper for writing kits: cells in local coordinates (x across, y up, z away from
// the player who places the kit; y = 0 is the first layer above the ground, y < 0 is dug in).
export class Grid {
  constructor() {
    this.cells = new Map();
  }

  put(x, y, z, block, facing) {
    if (block === null) this.cells.delete(`${x},${y},${z}`);
    else this.cells.set(`${x},${y},${z}`, facing ? [x, y, z, block, facing] : [x, y, z, block]);
    return this;
  }

  /** Fills an inclusive box (corners in any order). `block` may be a function (x, y, z) -> id. */
  box(x0, y0, z0, x1, y1, z1, block) {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
      for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++)
        for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
          const b = typeof block === 'function' ? block(x, y, z) : block;
          if (b !== undefined) this.put(x, y, z, b);
        }
    return this;
  }

  /** Clears a box (removes cells, so they stay as they are in the world... after the clearance check made them air). */
  clear(x0, y0, z0, x1, y1, z1) {
    return this.box(x0, y0, z0, x1, y1, z1, null);
  }

  get(x, y, z) {
    return this.cells.get(`${x},${y},${z}`);
  }

  /** [x, y, z, block, facing?] in build order: bottom up, then away from the player, then across. */
  list() {
    return [...this.cells.values()].sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
  }
}
