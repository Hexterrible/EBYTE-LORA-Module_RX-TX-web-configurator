// ============================================================
// E220 Web Configurator — Module Database (Step 3)
// Все UART-модели E220 (T = UART interface)
// ============================================================

const MODULES = [
  // --- 433 МГц серия (410.125 - 493.125 МГц) ---
  {
    id: "E220-400T22S",
    name: "E220-400T22S (SMD, 22 dBm)",
    freqBase: 410.125,
    freqStep: 1.0,
    maxChannel: 83,
    powerLabels: ["22 dBm (max)", "17 dBm", "13 dBm", "10 dBm"],
    defaultChannel: 23, // 433.125 МГц — заводское значение
    freqRange: "410.125 – 493.125 MHz",
  },
  {
    id: "E220-400T22D",
    name: "E220-400T22D (DIP + SMA, 22 dBm)",
    freqBase: 410.125,
    freqStep: 1.0,
    maxChannel: 83,
    powerLabels: ["22 dBm (max)", "17 dBm", "13 dBm", "10 dBm"],
    defaultChannel: 23,
    freqRange: "410.125 – 493.125 MHz",
  },
  {
    id: "E220-400T30S",
    name: "E220-400T30S (SMD, 30 dBm)",
    freqBase: 410.125,
    freqStep: 1.0,
    maxChannel: 83,
    powerLabels: ["30 dBm (max)", "27 dBm", "24 dBm", "21 dBm"],
    defaultChannel: 23,
    freqRange: "410.125 – 493.125 MHz",
  },
  {
    id: "E220-400T30D",
    name: "E220-400T30D (DIP + SMA, 30 dBm)",
    freqBase: 410.125,
    freqStep: 1.0,
    maxChannel: 83,
    powerLabels: ["30 dBm (max)", "27 dBm", "24 dBm", "21 dBm"],
    defaultChannel: 23,
    freqRange: "410.125 – 493.125 MHz",
  },
  {
    id: "E220P-400T22S",
    name: "E220P-400T22S (SMD pads, 22 dBm)",
    freqBase: 410.125,
    freqStep: 1.0,
    maxChannel: 83,
    powerLabels: ["22 dBm (max)", "17 dBm", "13 dBm", "10 dBm"],
    defaultChannel: 23,
    freqRange: "410.125 – 493.125 MHz",
  },

  // --- 900 МГц серия (850.125 - 930.125 МГц) ---
  {
    id: "E220-900T22S",
    name: "E220-900T22S (SMD, 22 dBm)",
    freqBase: 850.125,
    freqStep: 1.0,
    maxChannel: 80,
    powerLabels: ["22 dBm (max)", "17 dBm", "13 dBm", "10 dBm"],
    defaultChannel: 23, // 873.125 МГц — заводское значение
    freqRange: "850.125 – 930.125 MHz",
  },
  {
    id: "E220-900T22D",
    name: "E220-900T22D (DIP + SMA, 22 dBm)",
    freqBase: 850.125,
    freqStep: 1.0,
    maxChannel: 80,
    powerLabels: ["22 dBm (max)", "17 dBm", "13 dBm", "10 dBm"],
    defaultChannel: 23,
    freqRange: "850.125 – 930.125 MHz",
  },
  {
    id: "E220-900T30S",
    name: "E220-900T30S (SMD, 30 dBm)",
    freqBase: 850.125,
    freqStep: 1.0,
    maxChannel: 80,
    powerLabels: ["30 dBm (max)", "27 dBm", "24 dBm", "21 dBm"],
    defaultChannel: 23,
    freqRange: "850.125 – 930.125 MHz",
  },
  {
    id: "E220-900T30D",
    name: "E220-900T30D (DIP + SMA, 30 dBm)",
    freqBase: 850.125,
    freqStep: 1.0,
    maxChannel: 80,
    powerLabels: ["30 dBm (max)", "27 dBm", "24 dBm", "21 dBm"],
    defaultChannel: 23,
    freqRange: "850.125 – 930.125 MHz",
  },
];

// Таблицы соответствия индексов и значений (из даташита)
const UART_BAUD_RATES = [1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200];
const PARITY_LABELS   = ["8N1", "8O1", "8E1"];

// Air rate: индексы 0 и 1 — резерв, реальные значения начинаются с 2
const AIR_DATA_RATES  = [null, null, 2400, 4800, 9600, 19200, 38400, 62500];
const AIR_RATE_LABELS = ["резерв", "резерв", "2.4 kbps", "4.8 kbps", "9.6 kbps", "19.2 kbps", "38.4 kbps", "62.5 kbps"];

// Размер пакета: 2 бита [7:6]
const PACKET_LABELS = ["200 bytes", "128 bytes", "64 bytes", "32 bytes"];

// WOR cycle (время пробуждения): 3 бита [2:0] REG3
const WAKE_TIME_LABELS = ["500 ms", "1000 ms", "1500 ms", "2000 ms", "2500 ms", "3000 ms", "3500 ms", "4000 ms"];

function getModuleById(id) {
  return MODULES.find(m => m.id === id) || null;
}
