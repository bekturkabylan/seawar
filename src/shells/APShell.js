import { Shell, SHELL_TYPES } from './Shell.js';

export class APShell extends Shell {
  constructor() {
    super(SHELL_TYPES.AP);
    this.damage = 1;
    this.fireChance = 0; // Нет шанса поджога
    this.penetration = 2; // Пробивает 2 клетки вглубь
  }
}
