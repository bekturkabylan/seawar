export const WEATHER_CONDITIONS = {
  CALM: 'CALM',
  STORM: 'STORM',
  FOG: 'FOG',
  RAIN: 'RAIN'
};

export class WeatherManager {
  constructor() {
    this.current = WEATHER_CONDITIONS.CALM;
    this.turnsSinceChange = 0;
  }

  /**
   * Смена погоды каждые 5 ходов
   */
  nextTurn() {
    this.turnsSinceChange++;
    if (this.turnsSinceChange >= 5) {
      this.turnsSinceChange = 0;
      this.changeWeather();
      return true; // weather changed
    }
    return false;
  }

  changeWeather() {
    const conditions = Object.values(WEATHER_CONDITIONS);
    const randomIndex = Math.floor(Math.random() * conditions.length);
    this.current = conditions[randomIndex];
  }

  /**
   * Возвращает дополнительный разброс (в клетках) в зависимости от погоды
   */
  getSpreadModifier() {
    if (this.current === WEATHER_CONDITIONS.STORM) {
      return 1; // +1 к разбросу в шторм
    }
    return 0;
  }

  /**
   * Возвращает модификатор точности (процент)
   */
  getAccuracyModifier() {
    if (this.current === WEATHER_CONDITIONS.RAIN) {
      return -0.20; // -20% к точности в дождь
    }
    return 0;
  }

  /**
   * Скрывает ли погода результаты от противника
   */
  isHiddenResults() {
    return this.current === WEATHER_CONDITIONS.FOG;
  }
}
