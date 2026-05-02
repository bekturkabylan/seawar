import { Player } from './Player.js';
import { Ship } from '../ship/Ship.js';
import { CELL_TYPES } from '../map/Map.js';
import { SHELL_TYPES } from '../shells/Shell.js';

export class Bot extends Player {
  constructor(id) {
    super(id, 'bot-socket-' + id);
    this.isBot = true;
    // Бот знает о том, какие клетки он обстреливает для алгоритма добивания
    this.lastHits = [];
  }

  /**
   * Автоматическая расстановка кораблей
   */
  autoPlaceFleet() {
    // Для симулятора просто создадим два корабля в случайных, но не пересекающихся местах
    const ships = [];
    
    // Стандартный набор: 1x4, 2x3, 3x2 (6 кораблей)
    const fleetConfig = [
      { len: 4, types: ['ENGINE', 'HULL', 'HULL', 'BRIDGE'] },
      { len: 3, types: ['ENGINE', 'HULL', 'BRIDGE'] },
      { len: 3, types: ['AMMO', 'HULL', 'BRIDGE'] },
      { len: 2, types: ['AMMO', 'HULL'] },
      { len: 2, types: ['ENGINE', 'HULL'] },
      { len: 2, types: ['HULL', 'HULL'] }
    ];

    for (const conf of fleetConfig) {
      ships.push(this._generateRandomShip(conf.len, conf.types, ships));
    }

    this.setShips(ships);
  }

  _generateRandomShip(length, sections, existingShips) {
    let placed = false;
    let coords = [];
    
    while (!placed) {
      coords = [];
      const isHorizontal = Math.random() > 0.5;
      const startX = Math.floor(Math.random() * (15 - (isHorizontal ? length : 0)));
      const startY = Math.floor(Math.random() * (15 - (!isHorizontal ? length : 0)));

      let collision = false;
      for (let i = 0; i < length; i++) {
        const x = startX + (isHorizontal ? i : 0);
        const y = startY + (!isHorizontal ? i : 0);
        
        // Проверка на пересечение
        const overlap = existingShips.some(ship => ship.coords.some(c => c.x === x && c.y === y));
        if (overlap) {
          collision = true;
          break;
        }
        coords.push({x, y});
      }

      if (!collision) {
        placed = true;
      }
    }

    return new Ship(`bot-ship-${Math.random()}`, coords, sections);
  }

  /**
   * Алгоритм ИИ для выстрела
   * Возвращает { coords: {x,y}, shellType: string }
   */
  makeMove() {
    let x, y;
    let shellType = SHELL_TYPES.HE;

    // Если есть недобитые клетки
    if (this.lastHits.length > 0) {
      const target = this.lastHits[0];
      // Пытаемся выстрелить вокруг (вверх, вниз, влево, вправо)
      const offsets = [{dx: 1, dy: 0}, {dx: -1, dy: 0}, {dx: 0, dy: 1}, {dx: 0, dy: -1}];
      
      let validFound = false;
      for (const off of offsets) {
        const nx = target.x + off.dx;
        const ny = target.y + off.dy;
        if (nx >= 0 && nx < 15 && ny >= 0 && ny < 15) {
          // Если мы еще не стреляли сюда (не HIT, не MISS)
          const cellState = this.enemyMap.getCell(nx, ny);
          if (cellState === CELL_TYPES.EMPTY) {
            x = nx;
            y = ny;
            validFound = true;
            break;
          }
        }
      }

      if (!validFound) {
        // Если все вокруг простреляно, удаляем эту клетку из целей
        this.lastHits.shift();
        return this.makeMove(); // рекурсивно ищем новую цель
      }

    } else {
      // Иначе бьем случайно
      do {
        x = Math.floor(Math.random() * 15);
        y = Math.floor(Math.random() * 15);
      } while (this.enemyMap.getCell(x, y) !== CELL_TYPES.EMPTY);
    }

    // Иногда используем Scout (10% шанс) или AP (15% шанс)
    if (Math.random() < 0.1 && this.hasAmmo(SHELL_TYPES.SCOUT)) {
      shellType = SHELL_TYPES.SCOUT;
    } else if (Math.random() < 0.15 && this.hasAmmo(SHELL_TYPES.AP)) {
      shellType = SHELL_TYPES.AP;
    } else if (!this.hasAmmo(SHELL_TYPES.HE)) {
      // Если кончились HE, берем что есть
      if (this.hasAmmo(SHELL_TYPES.AP)) shellType = SHELL_TYPES.AP;
      else if (this.hasAmmo(SHELL_TYPES.SCOUT)) shellType = SHELL_TYPES.SCOUT;
    }

    return { coords: {x, y}, shellType };
  }

  /**
   * Бот должен анализировать результаты, чтобы добавлять попадания в lastHits
   */
  registerHitResult(result) {
    if (result.result.hit && !result.result.shipSunk) {
      this.lastHits.push(result.actualCoords);
    } else if (result.result.shipSunk) {
      // Очищаем попадания для этого корабля (в простой реализации очищаем все)
      this.lastHits = [];
    }
  }
}
