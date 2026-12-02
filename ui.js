// ============================================================
// E220 Web Configurator — UI Logic (v0.6: i18n + air monitor)
// ============================================================

const serial = new E220Serial();

const $ = id => document.getElementById(id);
const logEl = $("log");
const log = (msg) => {
  logEl.innerHTML += `[${new Date().toLocaleTimeString()}] ${msg}<br>`;
  logEl.scrollTop = logEl.scrollHeight;
};
const logHex = (arr) =>
  log("HEX: " + Array.from(arr).map(b => b.toString(16).padStart(2, "0")).join(" "));

const escapeHtml = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const PACKET_SIZES = [200, 128, 64, 32];

let currentModule = getModuleById(localStorage.getItem("e220_module")) || MODULES[0];
let lastRegs = null;      // последние прочитанные регистры
let currentParams = null; // последние разобранные параметры (для перерисовки таблицы)
let monitorActive = false;

// ---------- Селекты ----------
function fillSelect(id, items, selected = 0) {
  const sel = $(id);
  sel.innerHTML = "";
  items.forEach((label, idx) => {
    const o = document.createElement("option");
    o.value = idx;
    o.textContent = label;
    sel.appendChild(o);
  });
  sel.value = String(selected);
}

const airLabel = (idx) =>
  AIR_RATE_LABELS[idx] === "резерв" ? t("reserve") : AIR_RATE_LABELS[idx];

function initSelects() {
  fillSelect("baud", UART_BAUD_RATES.map(r => r + " bps"), 3); // 3 = 9600
  fillSelect("uartBaud", UART_BAUD_RATES.map(r => r + " " + t("bps")), 3);
  fillSelect("parity", PARITY_LABELS, 0);
  fillSelect("airRate", AIR_RATE_LABELS.map(airLabel), 2);
  fillSelect("power", currentModule.powerLabels, 0);
  fillSelect("packet", PACKET_SIZES.map(n => n + " " + t("bytes")), 0);
  fillSelect("wakeTime", WAKE_TIME_LABELS, 0);
}

function refillSelects() {
  // Сохраняем текущие выборы, перезаливаем подписи на новом языке
  const keep = {
    uart: $("uartBaud").value, par: $("parity").value, air: $("airRate").value,
    pwr: $("power").value, pkt: $("packet").value, wake: $("wakeTime").value,
  };
  fillSelect("uartBaud", UART_BAUD_RATES.map(r => r + " " + t("bps")), Number(keep.uart) || 0);
  fillSelect("parity", PARITY_LABELS, Number(keep.par) || 0);
  fillSelect("airRate", AIR_RATE_LABELS.map(airLabel), Number(keep.air) || 0);
  fillSelect("power", currentModule.powerLabels, Number(keep.pwr) || 0);
  fillSelect("packet", PACKET_SIZES.map(n => n + " " + t("bytes")), Number(keep.pkt) || 0);
  fillSelect("wakeTime", WAKE_TIME_LABELS, Number(keep.wake) || 0);
}

function initUI() {
  const ms = $("moduleSelect");
  MODULES.forEach(m => {
    const o = document.createElement("option");
    o.value = m.id;
    o.textContent = m.name;
    ms.appendChild(o);
  });
  ms.value = currentModule.id;
  updateModuleInfo();
  initSelects();
}

function updateModuleInfo() {
  currentModule = getModuleById($("moduleSelect").value) || MODULES[0];
  localStorage.setItem("e220_module", currentModule.id);
  $("moduleInfo").textContent =
    currentModule.freqRange + " | " + t("chRange", currentModule.maxChannel);
  $("chMax").textContent = currentModule.maxChannel;
  $("channel").max = currentModule.maxChannel;
  fillSelect("power", currentModule.powerLabels, 0);
  updateFreq();
}

function updateFreq() {
  const ch = parseInt($("channel").value) || 0;
  const f = currentModule.freqBase + ch * currentModule.freqStep;
  $("freqLabel").textContent = f.toFixed(3) + " MHz";
  $("freqLabel").style.color = (ch > currentModule.maxChannel) ? "#b00" : "#0a7a2f";
}

$("moduleSelect").onchange = updateModuleInfo;
$("channel").oninput = updateFreq;
$("address").oninput = () => {
  const a = parseInt($("address").value) || 0;
  $("addressHex").textContent = "0x" + a.toString(16).padStart(4, "0").toUpperCase();
};

// ---------- Вкладки ----------
document.querySelectorAll(".tab").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll(".tab").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tabpanel").forEach(p => p.style.display = "none");
    btn.classList.add("active");
    $("tab-" + btn.dataset.tab).style.display = "block";
  };
});

// ---------- Блокировка UI ----------
const OP_BUTTONS = ["connectBtn", "readBtn", "writeBtn", "factoryBtn", "sendBtn"];

function setBusy(busy) {
  OP_BUTTONS.forEach(id => $(id).disabled = busy);
}

async function withModuleOperation(context, fn) {
  if (!serial.isOpen) { alert(t("msgNeedConnect")); return; }
  setBusy(true);
  try {
    await fn();
  } catch (e) {
    log(t("logError", context, e.message));
    log(t("logCommErr", context));
  } finally {
    setBusy(false);
  }
}

// ---------- Подключение ----------
function setStatus(on) {
  const s = $("status");
  s.textContent = on ? t("stOn") : t("stOff");
  s.className = "status " + (on ? "connected" : "disconnected");
  $("connectBtn").textContent = on ? t("btnDisconnect") : t("btnConnect");
}

serial.onDisconnected = () => { setStatus(false); log(t("logPortOff")); };
serial.onError = (e) => log(t("logError", "read", e.message));

$("connectBtn").onclick = async () => {
  if (serial.isOpen) {
    await serial.disconnect();
    setStatus(false);
    log(t("logDisconnected"));
  } else {
    try {
      const baudIdx = parseInt($("baud").value) || 0;
      const baud = UART_BAUD_RATES[baudIdx] || 9600;
      await serial.connect(baud);
      setStatus(true);
      log(t("logConnected", baud));
      await readFromModule();
    } catch (e) {
      log(t("logError", "connect", e.message));
    }
  }
};

// ---------- Чтение ----------
async function readFromModule() {
  log(t("logReadStart", currentModule.id));
  const regs = await serial.readRegisters(0x00, REG_BLOCK_SIZE);
  if (!regs) {
    log(t("logCommErr", "read"));
    return;
  }
  lastRegs = regs;
  logHex(regs);
  const p = parseRegisters(regs, currentModule);
  currentParams = p;

  $("address").value = p.address;
  $("addressHex").textContent = "0x" + p.address.toString(16).padStart(4, "0").toUpperCase();
  $("channel").value = p.chan;
  $("uartBaud").value = String(p.uart_baud);
  $("parity").value = String(p.parity);
  $("airRate").value = String(p.air_data_rate);
  $("power").value = String(p.transmission_power);
  $("fixedTrans").value = String(p.fixed_transmission);
  $("packet").value = String(p.packet);
  $("lbt").value = String(p.lbt);
  $("erssi").value = String(p.rssi_noise_en);
  $("drssi").value = String(p.drssi);
  $("wakeTime").value = String(p.wake_up_time);
  updateFreq();
  renderParamTable(p);
  log(t("logReadOk"));
}

$("readBtn").onclick = () => withModuleOperation("read", readFromModule);

// ---------- Таблица параметров ----------
function renderParamTable(p) {
  currentParams = p;
  $("paramTable").innerHTML = `
    <table>
      <tr><th>${t("thParam")}</th><th>${t("thValue")}</th></tr>
      <tr><td>${t("rowAddress")}</td><td>${p.address} (0x${p.address.toString(16).padStart(4, "0").toUpperCase()})</td></tr>
      <tr><td>${t("rowChanFreq")}</td><td>${p.chan} / ${p.frequency.toFixed(3)} MHz</td></tr>
      <tr><td>${t("rowUart")}</td><td>${UART_BAUD_RATES[p.uart_baud]} ${t("bps")}, ${PARITY_LABELS[p.parity]}</td></tr>
      <tr><td>${t("rowAirRate")}</td><td>${airLabel(p.air_data_rate)}</td></tr>
      <tr><td>${t("rowPower")}</td><td>${currentModule.powerLabels[p.transmission_power]}</td></tr>
      <tr><td>${t("rowPacket")}</td><td>${PACKET_SIZES[p.packet]} ${t("bytes")}</td></tr>
      <tr><td>${t("rowMode")}</td><td>${p.fixed_transmission ? t("optFixed") : t("optTransparent")}</td></tr>
      <tr><td>${t("rowLbt")}</td><td>${p.lbt ? t("on") : t("off")}</td></tr>
      <tr><td>${t("rowNoise")}</td><td>${p.rssi_noise_en ? t("on") : t("off")}</td></tr>
      <tr><td>${t("rowDataRssi")}</td><td>${p.drssi ? t("on") : t("off")}</td></tr>
      <tr><td>${t("rowWor")}</td><td>${WAKE_TIME_LABELS[p.wake_up_time]}</td></tr>
    </table>`;
}

// ---------- Запись ----------
$("writeBtn").onclick = () => withModuleOperation("write", async () => {
  const addr = parseInt($("address").value) || 0;
  const ch = parseInt($("channel").value) || 0;
  if (addr < 0 || addr > 65535) { alert(t("msgAddrRange")); return; }
  if (ch < 0 || ch > currentModule.maxChannel) {
    alert(t("msgChanRange", currentModule.id, currentModule.maxChannel));
    return;
  }

  const params = {
    address: addr,
    chan: ch,
    uart_baud: parseInt($("uartBaud").value),
    parity: parseInt($("parity").value),
    air_data_rate: parseInt($("airRate").value),
    transmission_power: parseInt($("power").value),
    fixed_transmission: parseInt($("fixedTrans").value),
    packet: parseInt($("packet").value),
    lbt: parseInt($("lbt").value),
    rssi_noise_en: parseInt($("erssi").value),
    drssi: parseInt($("drssi").value),
    wake_up_time: parseInt($("wakeTime").value),
  };

  const newBaud = UART_BAUD_RATES[params.uart_baud];
  const portBaud = UART_BAUD_RATES[parseInt($("baud").value)] || 9600;
  if (newBaud !== portBaud) {

    if (!confirm(t("msgBaudChange", newBaud))) return;
  }

  const newRegs = buildRegisters(params, lastRegs || FACTORY_DEFAULT_REGS);
  log(t("logWrite"));
  logHex(newRegs);
  const echo = await serial.writeRegisters(newRegs, 0x00);
  if (echo) {
    log(t("logWriteOk"));
    await readFromModule();
  } else {
    log(t("logCommErr", "write"));
  }
});

// ---------- Сброс к заводским ----------
$("factoryBtn").onclick = () => withModuleOperation("factory reset", async () => {
  if (!confirm(t("msgFactoryConfirm"))) return;
  log(t("logReset"));
  const echo = await serial.writeRegisters(FACTORY_DEFAULT_REGS, 0x00);
  if (echo) {
    log(t("logResetOk"));
    await readFromModule();
  } else {
    log(t("logCommErr", "factory reset"));
  }
});

// ---------- Конфиг ----------
$("saveCfgBtn").onclick = () => {
  const cfg = {
    module: currentModule.id,
    address: parseInt($("address").value) || 0,
    chan: parseInt($("channel").value) || 0,
    uart_baud: parseInt($("uartBaud").value),
    parity: parseInt($("parity").value),
    air_data_rate: parseInt($("airRate").value),
    transmission_power: parseInt($("power").value),
    fixed_transmission: parseInt($("fixedTrans").value),
    packet: parseInt($("packet").value),
    lbt: parseInt($("lbt").value),
    rssi_noise_en: parseInt($("erssi").value),
    drssi: parseInt($("drssi").value),
    wake_up_time: parseInt($("wakeTime").value),
  };
  localStorage.setItem("e220_config", JSON.stringify(cfg, null, 2));
  const blob = new Blob([JSON.stringify(cfg, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "e220_config.json";
  a.click();
  log(t("logCfgSaved"));
};

$("loadCfgBtn").onclick = () => {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json";
  input.onchange = () => {
    const f = input.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const cfg = JSON.parse(r.result);
        if (cfg.module && getModuleById(cfg.module)) {
          $("moduleSelect").value = cfg.module;
          updateModuleInfo();
        }
        if ("address" in cfg) {
          $("address").value = cfg.address;
          $("address").dispatchEvent(new Event("input"));
        }
        if ("chan" in cfg) $("channel").value = cfg.chan;
        if ("uart_baud" in cfg) $("uartBaud").value = String(cfg.uart_baud);
        if ("parity" in cfg) $("parity").value = String(cfg.parity);
        if ("air_data_rate" in cfg) $("airRate").value = String(cfg.air_data_rate);
        if ("transmission_power" in cfg) $("power").value = String(cfg.transmission_power);
        if ("fixed_transmission" in cfg) $("fixedTrans").value = String(cfg.fixed_transmission);
        if ("packet" in cfg) $("packet").value = String(cfg.packet);
        if ("lbt" in cfg) $("lbt").value = String(cfg.lbt);
        if ("rssi_noise_en" in cfg) $("erssi").value = String(cfg.rssi_noise_en);
        if ("drssi" in cfg) $("drssi").value = String(cfg.drssi);
        if ("wake_up_time" in cfg) $("wakeTime").value = String(cfg.wake_up_time);
        updateFreq();
        log(t("logCfgLoaded", f.name));
      } catch (e) {
        alert(t("msgBadJson", e.message));
      }
    };
    r.readAsText(f);
  };
  input.click();
};

// ---------- Прослушка эфира ----------
function updateListenBtn() {
  $("listenBtn").textContent = monitorActive ? t("btnListenStop") : t("btnListenStart");
}

$("listenBtn").onclick = () => {
  if (!serial.isOpen) { alert(t("msgNeedConnect")); return; }
  monitorActive = !monitorActive;
  updateListenBtn();
  log(monitorActive ? t("logListenOn") : t("logListenOff"));
};

const appendRx = (line) => {
  const el = $("rxLog");
  el.innerHTML += line + "<br>";
  el.scrollTop = el.scrollHeight;
};

// Разбор одного принятого пакета
function renderRxPacket(bytes) {
  let start = 0;
  let prefix = "";
  // Если на модуле включён Data RSSI — первый байт пакета это уровень сигнала
  const drssiOn = $("drssi").value === "1";
  if (drssiOn && bytes.length > 1) {
    const dbm = -(256 - bytes[0]) / 2;
    prefix = "RSSI: " + dbm.toFixed(1) + " dBm | ";
    start = 1;
  }
  const payload = bytes.slice(start);
  const hex = Array.from(payload).map(b => b.toString(16).padStart(2, "0")).join(" ");
  const ascii = escapeHtml(new TextDecoder().decode(payload));
  appendRx("[" + new Date().toLocaleTimeString() + "] " + prefix +
           "HEX: " + hex + " | ASCII: " + ascii);
}

// ---------- Тест передачи ----------
$("sendBtn").onclick = async () => {
  if (!serial.isOpen) { alert(t("msgNeedConnect")); return; }
  const data = $("txData").value;
  if (!data) { alert(t("msgNoData")); return; }
  try {
    await serial.writer.write(new TextEncoder().encode(data));
    log(t("logSent", data));
  } catch (e) {
    log(t("logError", "send", e.message));
  }
};

// Приём данных: перехватываем разбор буфера.
// Если прослушка активна — пакеты идут в rxLog с разбором RSSI,
// иначе — обычный вывод в rxLog как текст.
const origResolve = serial._resolveWaiters.bind(serial);
serial._resolveWaiters = function () {
  origResolve();
  if (this._buffer.length && this._waiters.length === 0) {
    const bytes = new Uint8Array(this._buffer.splice(0));
    if (monitorActive) {
      renderRxPacket(bytes);
    } else {
      appendRx("[" + new Date().toLocaleTimeString() + "] " +
               escapeHtml(new TextDecoder().decode(bytes)));
    }
  }
};

// ---------- Смена языка ----------
window.onLanguageChanged = () => {
  refillSelects();
  updateModuleInfo();
  if (currentParams) renderParamTable(currentParams);
  updateListenBtn();
  setStatus(serial.isOpen);
};

$("langSelect").value = currentLang();
$("langSelect").onchange = () => applyLanguage($("langSelect").value);

// ---------- Старт ----------
initUI();
applyLanguage(currentLang());
log(t("logReady"));
