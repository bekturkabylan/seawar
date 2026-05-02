import { WeatherManager, WEATHER_CONDITIONS } from '../weather/WeatherManager.js';
import { SHELL_TYPES } from '../shells/Shell.js';
import { CELL_TYPES } from '../map/Map.js';

export class GameEngine {
  constructor(gameId, player1, player2) {
    this.gameId = gameId;
    this.players = [player1, player2];
    this.currentTurnIndex = 0;
    this.turnCount = 0;
    this.weather = new WeatherManager();
    this.state = 'PLACEMENT'; // PLACEMENT -> BATTLE -> FINISHED
    this.winner = null;
  }

  getActivePlayer() {
    return this.players[this.currentTurnIndex];
  }

  getInactivePlayer() {
    return this.players[1 - this.currentTurnIndex];
  }

  checkStartBattle() {
    if (this.players[0].isReady && this.players[1].isReady) {
      this.state = 'BATTLE';
      // Генерируем рифы
      this.players[0].map.generateReefs();
      this.players[1].map.generateReefs();
      return true;
    }
    return false;
  }

  /**
   * Выстрел по координатам
   */
  fire(attackerId, coords, shellTypeStr) {
    if (this.state !== 'BATTLE') throw new Error("Game is not in BATTLE state");
    
    const attacker = this.getActivePlayer();
    const defender = this.getInactivePlayer();

    if (attacker.id !== attackerId) throw new Error("Not your turn");
    if (!attacker.hasAmmo(shellTypeStr)) throw new Error("No ammo of this type");

    // Списываем снаряд
    attacker.useAmmo(shellTypeStr);

    // Рассчитываем итоговые координаты
    const actualCoords = this._calcActualCoords(attacker, coords);
    
    const isScout = shellTypeStr === SHELL_TYPES.SCOUT;
    const isAP = shellTypeStr === SHELL_TYPES.AP;

    let resultData = {
      hit: false,
      shipId: null,
      sectionType: null,
      sectionDestroyed: false,
      shipSunk: false,
      exploded: false,
      fire: false,
      revealed: []
    };

    let effects = [];

    // Применение снаряда к карте противника
    if (isScout) {
      // Scout не наносит урона, просто открывает зону
      resultData.revealed = defender.map.revealZone(actualCoords.x, actualCoords.y, 1);
    } else {
      // Ищем корабль по координатам
      const hitShip = defender.ships.find(s => s.getSectionAt(actualCoords.x, actualCoords.y) !== null);
      
      let shellObj;
      if (shellTypeStr === SHELL_TYPES.HE) {
        shellObj = { type: SHELL_TYPES.HE, damage: 1, fireChance: 0.2 };
      } else if (isAP) {
        shellObj = { type: SHELL_TYPES.AP, damage: 1, fireChance: 0, penetration: 2 };
      }

      if (hitShip) {
        const damageReport = hitShip.receiveDamage(actualCoords.x, actualCoords.y, shellObj);
        resultData = { ...resultData, ...damageReport };
        if (damageReport.effect) effects.push(damageReport.effect);

        defender.map.grid[actualCoords.y][actualCoords.x] = CELL_TYPES.HIT;
        attacker.enemyMap.grid[actualCoords.y][actualCoords.x] = CELL_TYPES.HIT;

        // Логика AP пробития (2 клетки вглубь - упрощенно просто бьем следующую клетку по оси X или Y,
        // но тут нужен вектор выстрела. Для симуляции ударим просто ту же клетку еще раз, или случайную соседнюю)
        // В реальной игре нужно знать направление выстрела. Здесь пропустим сложную геометрию AP.
      } else {
        if (defender.map.getCell(actualCoords.x, actualCoords.y) !== CELL_TYPES.REEF) {
           defender.map.grid[actualCoords.y][actualCoords.x] = CELL_TYPES.MISS;
           attacker.enemyMap.grid[actualCoords.y][actualCoords.x] = CELL_TYPES.MISS;
        }
      }
    }

    // Проверяем победу
    if (this._checkVictory()) {
      this.state = 'FINISHED';
    }

    // Меняем ход
    this.currentTurnIndex = 1 - this.currentTurnIndex;
    this.turnCount++;

    // Смена погоды
    const weatherChanged = this.weather.nextTurn();

    const fireResult = {
      success: true,
      actualCoords,
      targetCoords: coords,
      spread: { dx: actualCoords.x - coords.x, dy: actualCoords.y - coords.y },
      shellType: shellTypeStr,
      weather: this.weather.current,
      weatherChanged,
      hidden: this.weather.isHiddenResults(),
      result: resultData,
      effects,
      turn: this.turnCount
    };

    return fireResult;
  }

  _calcActualCoords(attacker, targetCoords) {
    let dx = 0;
    let dy = 0;

    // Рассчитываем шанс попадания прямо в цель
    const precision = attacker.getPrecision();
    const weatherAccMod = this.weather.getAccuracyModifier();
    const finalPrecision = Math.max(0, precision + weatherAccMod);

    if (Math.random() > finalPrecision) {
      // Промах - разброс
      const spreadMod = this.weather.getSpreadModifier();
      const maxSpread = 1 + spreadMod; // 1 или 2 клетки
      
      dx = Math.floor(Math.random() * (maxSpread * 2 + 1)) - maxSpread;
      dy = Math.floor(Math.random() * (maxSpread * 2 + 1)) - maxSpread;
      
      // Если случайно попали в 0,0 несмотря на промах, сместим
      if (dx === 0 && dy === 0) {
        dx = 1;
      }
    }

    let ax = targetCoords.x + dx;
    let ay = targetCoords.y + dy;

    // Ограничение по размеру карты
    if (ax < 0) ax = 0;
    if (ax > 14) ax = 14;
    if (ay < 0) ay = 0;
    if (ay > 14) ay = 14;

    return { x: ax, y: ay };
  }

  _checkVictory() {
    if (this.players[0].allShipsSunk()) {
      this.winner = this.players[1].id;
      return true;
    }
    if (this.players[1].allShipsSunk()) {
      this.winner = this.players[0].id;
      return true;
    }
    return false;
  }

  getPublicState(forPlayerId) {
    const player = this.players.find(p => p.id === forPlayerId);
    const opponent = this.players.find(p => p.id !== forPlayerId);
    
    return {
      gameId: this.gameId,
      state: this.state,
      weather: this.weather.current,
      isMyTurn: this.getActivePlayer().id === forPlayerId,
      turnCount: this.turnCount,
      winner: this.winner,
      myState: {
        inventory: player ? player.inventory : {},
        shipsAlive: player && player.ships ? player.ships.filter(s => s.isAlive()).length : 0
      },
      opponentState: {
        shipsAlive: opponent && opponent.ships ? opponent.ships.filter(s => s.isAlive()).length : 0
      }
    };
  }
}
