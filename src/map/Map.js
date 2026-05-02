export const CELL_TYPES = {
  EMPTY: 0,
  SHIP: 1,
  REEF: 2,
  HIT: 3,
  MISS: 4,
  REVEALED: 5
};

export class Map {
  constructor(size = 15) {
    this.size = size;
    this.grid = Array(size).fill(null).map(() => Array(size).fill(CELL_TYPES.EMPTY));
    this.reefs = [];
  }

  /**
   * Генерация рифов на карте
   */
  generateReefs(count = 5) {
    let placed = 0;
    while (placed < count) {
      const x = Math.floor(Math.random() * this.size);
      const y = Math.floor(Math.random() * this.size);
      
      if (this.grid[y][x] === CELL_TYPES.EMPTY) {
        this.grid[y][x] = CELL_TYPES.REEF;
        this.reefs.push({x, y});
        placed++;
      }
    }
  }

  /**
   * Разместить корабли. В симуляторе мы передаем уже валидные координаты, но тут можно добавить проверку
   */
  placeShips(ships) {
    for (const ship of ships) {
      for (const coord of ship.coords) {
        if (coord.x >= 0 && coord.x < this.size && coord.y >= 0 && coord.y < this.size) {
          if (this.grid[coord.y][coord.x] === CELL_TYPES.REEF) {
            throw new Error(`Cannot place ship on a reef at ${coord.x}, ${coord.y}`);
          }
          this.grid[coord.y][coord.x] = CELL_TYPES.SHIP;
        }
      }
    }
  }

  /**
   * Получить состояние клетки
   */
  getCell(x, y) {
    if (x < 0 || x >= this.size || y < 0 || y >= this.size) return null;
    return this.grid[y][x];
  }

  /**
   * Открыть зону для ScoutShell
   */
  revealZone(x, y, radius) {
    const revealed = [];
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < this.size && ny >= 0 && ny < this.size) {
          revealed.push({
            x: nx,
            y: ny,
            type: this.grid[ny][nx]
          });
          // Если там ничего нет, можно пометить как разведано, но для простоты просто возвращаем
        }
      }
    }
    return revealed;
  }
}
