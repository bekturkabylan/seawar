import { Map } from '../map/Map.js';
import { SECTION_TYPES } from '../ship/Section.js';

export class Player {
  constructor(id, socketId) {
    this.id = id;
    this.socketId = socketId;
    this.ships = [];
    
    // Начальный инвентарь снарядов
    this.inventory = {
      HE: 30,
      AP: 15,
      SCOUT: 5
    };
    
    this.map = new Map(15);
    this.enemyMap = new Map(15); // Видимая карта противника
    
    this.isReady = false;
  }

  setShips(ships) {
    this.ships = ships;
    this.map.placeShips(this.ships);
    this.isReady = true;
  }

  hasAmmo(shellType) {
    return this.inventory[shellType] > 0;
  }

  useAmmo(shellType) {
    if (this.hasAmmo(shellType)) {
      this.inventory[shellType]--;
      return true;
    }
    return false;
  }

  /**
   * Базовая точность (например, 80%), минус повреждения Bridge
   */
  getPrecision() {
    let basePrecision = 0.8;
    
    // Если хотя бы один Bridge на любых кораблях разрушен, 
    // применяем дебафф (упрощенно: первый разрушенный Bridge дает дебафф).
    // Либо можно считать Bridge на живых кораблях.
    const hasDestroyedBridge = this.ships.some(ship => 
      ship.isAlive() && ship.sections.some(s => s.type === SECTION_TYPES.BRIDGE && s.destroyed)
    );

    if (hasDestroyedBridge) {
      basePrecision -= 0.3; // Падает на 30%
    }
    
    return Math.max(0, basePrecision);
  }

  allShipsSunk() {
    if (this.ships.length === 0) return false;
    return this.ships.every(ship => !ship.isAlive());
  }
}
