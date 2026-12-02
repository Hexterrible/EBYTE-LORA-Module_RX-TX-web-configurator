// ============================================================
// E220 Web Configurator — Register Parser/Builder (Step 3)
// ============================================================

// Адреса регистров
const REG_ADDH    = 0x00;
const REG_ADDL    = 0x01;
const REG_UART    = 0x02; // REG0: baud [7:5], parity [4:3], air rate [2:0]
const REG_AUX     = 0x03; // REG1: packet [7:6], noise RSSI [5], power [1:0]
const REG_CHANNEL = 0x04; // REG2: channel
const REG_OPTIONS = 0x05; // REG3: rssi byte [7], fixed [6], LBT [4], WOR [2:0]

/**
 * Разбирает блок из 8 регистров в объект параметров.
 * @param {number[]} regs - массив из 8 байтов
 * @param {Object} moduleDef - определение модуля из MODULES (для частоты)
 * @returns {Object} параметры
 */
function parseRegisters(regs, moduleDef) {
  if (!regs || regs.length < REG_BLOCK_SIZE) {
    throw new Error(`Ожидалось ${REG_BLOCK_SIZE} байтов регистров, получено ${regs ? regs.length : 0}`);
  }
  const mod = moduleDef || MODULES[0];

  const p = {};

  // Адрес: 2 байта
  p.address = (regs[REG_ADDH] << 8) | regs[REG_ADDL];

  // REG0: UART-скорость [7:5], чётность [4:3], air rate [2:0]
  const reg0 = regs[REG_UART];
  p.uart_baud     = (reg0 >> 5) & 0x07;
  p.parity        = (reg0 >> 3) & 0x03;
  p.air_data_rate = reg0 & 0x07;

  // REG1: размер пакета [7:6], noise RSSI [5], мощность [1:0]
  const reg1 = regs[REG_AUX];
  p.packet             = (reg1 >> 6) & 0x03;
  p.rssi_noise_en      = (reg1 >> 5) & 0x01;
  p.transmission_power = reg1 & 0x03;

  // REG2: канал + частота (зависит от выбранного модуля!)
  p.chan = regs[REG_CHANNEL];
  p.frequency = mod.freqBase + p.chan * mod.freqStep;

  // REG3: RSSI-байт [7], fixed transmission [6], LBT [4], WOR cycle [2:0]
  const reg3 = regs[REG_OPTIONS];
  p.drssi              = (reg3 >> 7) & 0x01;
  p.fixed_transmission = (reg3 >> 6) & 0x01;
  p.lbt                = (reg3 >> 4) & 0x01;
  p.wake_up_time       = reg3 & 0x07;

  // Crypto-ключи читаются как 0 — не парсим
  p.sw_switch = 0; // программного переключения режимов у E220 нет

  return p;
}

/**
 * Собирает блок регистров из параметров, сохраняя незатронутые значения.
 * @param {Object} params - новые параметры (можно частично)
 * @param {number[]} existingRegs - текущие регистры (8 байтов) или null
 * @returns {number[]} блок из 8 байтов
 */
function buildRegisters(params, existingRegs) {
  const regs = (existingRegs && existingRegs.length >= REG_BLOCK_SIZE)
    ? existingRegs.slice(0, REG_BLOCK_SIZE)
    : new Array(REG_BLOCK_SIZE).fill(0);

  // Адрес
  if ("address" in params) {
    const addr = Number(params.address) & 0xFFFF;
    regs[REG_ADDH] = (addr >> 8) & 0xFF;
    regs[REG_ADDL] = addr & 0xFF;
  }

  // REG0: собираем целиком, если задан хоть один из трёх параметров
  if (["uart_baud", "parity", "air_data_rate"].some(k => k in params)) {
    const baud = Number(params.uart_baud ?? ((regs[REG_UART] >> 5) & 0x07)) & 0x07;
    const par  = Number(params.parity ?? ((regs[REG_UART] >> 3) & 0x03)) & 0x03;
    const air  = Number(params.air_data_rate ?? (regs[REG_UART] & 0x07)) & 0x07;
    regs[REG_UART] = (baud << 5) | (par << 3) | air;
  }

  // REG1: пакет [7:6], noise [5], мощность [1:0]
  if (["packet", "rssi_noise_en", "transmission_power"].some(k => k in params)) {
    const pkt   = Number(params.packet ?? ((regs[REG_AUX] >> 6) & 0x03)) & 0x03;
    const noise = Number(params.rssi_noise_en ?? ((regs[REG_AUX] >> 5) & 0x01)) & 0x01;
    const pwr   = Number(params.transmission_power ?? (regs[REG_AUX] & 0x03)) & 0x03;
    regs[REG_AUX] = (pkt << 6) | (noise << 5) | pwr;
  }

  // Канал — с проверкой по модулю
  if ("chan" in params) {
    const ch = Number(params.chan);
    if (!Number.isInteger(ch) || ch < 0) {
      throw new Error(`Канал должен быть целым числом ≥ 0`);
    }
    regs[REG_CHANNEL] = ch & 0xFF; // верхнюю границу проверяем в UI по moduleDef.maxChannel
  }

  // REG3: побитовая сборка
  if (["drssi", "fixed_transmission", "lbt", "wake_up_time"].some(k => k in params)) {
    let opt = regs[REG_OPTIONS];
    if ("drssi" in params)              opt = (opt & 0x7F) | ((Number(params.drssi) & 1) << 7);
    if ("fixed_transmission" in params) opt = (opt & 0xBF) | ((Number(params.fixed_transmission) & 1) << 6);
    if ("lbt" in params)                opt = (opt & 0xEF) | ((Number(params.lbt) & 1) << 4);
    if ("wake_up_time" in params)       opt = (opt & 0xF8) | (Number(params.wake_up_time) & 0x07);
    regs[REG_OPTIONS] = opt;
  }

  return regs;
}

// Заводские регистры по даташиту: C0 00 00 62 00 17 00 00
const FACTORY_DEFAULT_REGS = [
  0x00, // ADDH
  0x00, // ADDL
  0x62, // REG0: 9600 8N1, air rate 2.4k (индекс 2)
  0x00, // REG1: пакет 200B, noise off, мощность макс (индекс 0)
  0x17, // REG2: канал 23
  0x00, // REG3: всё выключено, WOR 500ms
  0x00, // CRYPT_H
  0x00, // CRYPT_L
];
