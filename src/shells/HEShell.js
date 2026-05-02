import { Shell, SHELL_TYPES } from './Shell.js';

export class HEShell extends Shell {
  constructor() {
    super(SHELL_TYPES.HE);
    this.damage = 1;
    this.fireChance = 0.20; // 20% шанс поджога
  }
}
