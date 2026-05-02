export const SHELL_TYPES = {
  HE: 'HE',
  AP: 'AP',
  SCOUT: 'SCOUT'
};

export class Shell {
  constructor(type) {
    if (!Object.values(SHELL_TYPES).includes(type)) {
      throw new Error(`Invalid shell type: ${type}`);
    }
    this.type = type;
    this.damage = 1;
    this.fireChance = 0;
  }
}
