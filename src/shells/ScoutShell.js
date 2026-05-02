import { Shell, SHELL_TYPES } from './Shell.js';

export class ScoutShell extends Shell {
  constructor() {
    super(SHELL_TYPES.SCOUT);
    this.damage = 0;
    this.fireChance = 0;
    this.revealRadius = 1; // 3x3 (от -1 до +1)
  }
}
