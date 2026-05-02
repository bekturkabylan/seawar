import { Section } from './Section.js';

export class Ship {
  /**
   * @param {string} id 
   * @param {Array<{x: number, y: number}>} coords 
   * @param {Array<string>} sectionTypes 
   */
  constructor(id, coords, sectionTypes) {
    this.id = id;
    this.coords = coords;
    this.sections = sectionTypes.map(type => new Section(type));
    this.sunk = false;
    
    if (this.coords.length !== this.sections.length) {
      throw new Error("Ship coords and sections length mismatch");
    }
  }

  /**
   * Проверяет, жив ли корабль
   */
  isAlive() {
    if (this.sunk) return false;
    const alive = this.sections.some(s => !s.destroyed);
    if (!alive) this.sunk = true;
    return alive;
  }

  /**
   * Получить координату и секцию
   */
  getSectionAt(x, y) {
    const index = this.coords.findIndex(c => c.x === x && c.y === y);
    if (index === -1) return null;
    return this.sections[index];
  }

  /**
   * Применяет урон по кораблю
   */
  receiveDamage(x, y, shell) {
    const index = this.coords.findIndex(c => c.x === x && c.y === y);
    if (index === -1) return null;

    const section = this.sections[index];
    const hitResult = section.hit(shell.damage);
    
    let fire = false;
    if (shell.fireChance && Math.random() <= shell.fireChance) {
      fire = true;
      // В реальной игре логика пожара наносила бы урон каждый ход
    }

    let exploded = false;
    if (hitResult.effect === 'AMMO_EXPLOSION') {
      this.explode();
      exploded = true;
    }

    const shipSunk = !this.isAlive();

    return {
      hit: true,
      shipId: this.id,
      sectionType: section.type,
      sectionDestroyed: hitResult.destroyed,
      alreadyDestroyed: hitResult.alreadyDestroyed,
      shipSunk,
      exploded,
      fire,
      effect: hitResult.effect
    };
  }

  /**
   * Взрывает весь корабль мгновенно
   */
  explode() {
    this.sections.forEach(s => {
      s.hp = 0;
      s.destroyed = true;
    });
    this.sunk = true;
  }
}
