export const SECTION_TYPES = {
  ENGINE: 'ENGINE',
  AMMO: 'AMMO',
  BRIDGE: 'BRIDGE',
  HULL: 'HULL'
};

export class Section {
  constructor(type) {
    if (!Object.values(SECTION_TYPES).includes(type)) {
      throw new Error(`Invalid section type: ${type}`);
    }
    this.type = type;
    this.hp = 1;
    this.destroyed = false;
  }

  /**
   * Применяет урон к отсеку
   * @param {number} damage 
   * @returns {{ destroyed: boolean, effect: string|null }}
   */
  hit(damage = 1) {
    if (this.destroyed) {
      return { destroyed: true, effect: null, alreadyDestroyed: true };
    }

    this.hp -= damage;
    if (this.hp <= 0) {
      this.destroyed = true;
      let effect = null;
      
      switch (this.type) {
        case SECTION_TYPES.ENGINE:
          effect = 'ENGINE_SPEED_LOSS';
          break;
        case SECTION_TYPES.AMMO:
          // 5% шанс на мгновенный взрыв корабля
          if (Math.random() <= 0.05) {
            effect = 'AMMO_EXPLOSION';
          }
          break;
        case SECTION_TYPES.BRIDGE:
          effect = 'BRIDGE_ACCURACY_LOSS';
          break;
      }
      
      return { destroyed: true, effect, alreadyDestroyed: false };
    }
    return { destroyed: false, effect: null, alreadyDestroyed: false };
  }
}
