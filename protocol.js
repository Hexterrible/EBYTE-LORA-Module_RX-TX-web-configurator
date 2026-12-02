// ============================================================
// E220 Web Configurator — Protocol Layer (Step 2)
// ============================================================

// Константы протокола (из даташита E220)
const CMD_WRITE = 0xC0;      // write permanent
const CMD_READ  = 0xC1;      // read registers
const CMD_WRITE_TEMP = 0xC2; // write until reboot
const CMD_READ_TEMP  = 0xC3; // read temporary
const REG_BLOCK_SIZE = 8;

// Ожидание ответа от модуля
const RESP_TIMEOUT_MS = 1500;
// Глобальное состояние занятости (используется UI)
const BUSY = { active: false };

class E220Serial {
  constructor() {
    this.port = null;
    this.reader = null;
    this.writer = null;
    this.baudRate = 9600;
    this.readLoopActive = false;
    this._buffer = [];          // входящий буфер байтов
    this._waiters = [];         // ожидающие ответа: {resolve, neededLen, timer}
  }

  get isOpen() {
    return this.port !== null;
  }

  // ---------- Подключение ----------
  async connect(baudRate = 9600) {
    if (!("serial" in navigator)) {
      throw new Error("Web Serial API не поддерживается. Нужен Chrome/Edge/Opera.");
    }
    this.baudRate = baudRate;

    // Пользователь выбирает порт в системном окне Chrome
    this.port = await navigator.serial.requestPort();

    await this.port.open({
      baudRate: baudRate,
      dataBits: 8,
      stopBits: 1,
      parity: "none",
      flowControl: "none",
    });

    // Наблюдаем за отключением USB
    this.port.addEventListener("disconnect", () => this._handleDisconnect());

    // Запускаем цикл чтения
    this.readLoopActive = true;
    this._runReadLoop();

    // Отдельный writer — держим открытым всё время соединения
    this.writer = this.port.writable.getWriter();

    return true;
  }

  async disconnect() {
    this.readLoopActive = false;
    try {
      if (this.reader) { await this.reader.cancel(); }
    } catch (e) { /* порт уже закрыт */ }
    try {
      if (this.writer) { this.writer.releaseLock(); }
    } catch (e) { }
    try {
      if (this.port) { await this.port.close(); }
    } catch (e) { }
    this.port = null;
    this.reader = null;
    this.writer = null;
    this._buffer = [];
    this._waiters.forEach(w => {
      clearTimeout(w.timer);
      w.reject(new Error("Port closed"));
    });
    this._waiters = [];
  }

  _handleDisconnect() {
    this.readLoopActive = false;
    this.port = null;
    this._waiters.forEach(w => {
      clearTimeout(w.timer);
      w.reject(new Error("Device disconnected"));
    });
    this._waiters = [];
    if (this.onDisconnected) this.onDisconnected();
  }

  // ---------- Цикл чтения ----------
  async _runReadLoop() {
    while (this.port && this.port.readable && this.readLoopActive) {
      this.reader = this.port.readable.getReader();
      try {
        while (this.readLoopActive) {
          const { value, done } = await this.reader.read();
          if (done) break;
          if (value) {
            this._buffer.push(...value);
            this._resolveWaiters();
          }
        }
      } catch (e) {
        // Ошибка чтения (порт выдернут и т.п.)
        if (this.readLoopActive && this.onError) this.onError(e);
        break;
      } finally {
        try { this.reader.releaseLock(); } catch (e) { }
        this.reader = null;
      }
    }
  }

  // Разбудить всех, кто ждёт достаточно байтов
  _resolveWaiters() {
    for (let i = this._waiters.length - 1; i >= 0; i--) {
      const w = this._waiters[i];
      if (this._buffer.length >= w.neededLen) {
        const data = this._buffer.splice(0, w.neededLen);
        this._waiters.splice(i, 1);
        clearTimeout(w.timer);
        w.resolve(data);
      }
    }
  }

  // Дождаться N байтов с таймаутом
  _waitForBytes(n, timeoutMs) {
    // Если уже есть в буфере — сразу отдаём
    if (this._buffer.length >= n) {
      return Promise.resolve(this._buffer.splice(0, n));
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this._waiters.indexOf(w);
        if (idx !== -1) this._waiters.splice(idx, 1);
        reject(new Error(`Timeout: got ${this._buffer.length}/${n} bytes`));
      }, timeoutMs);
      const w = { resolve, reject, neededLen: n, timer };
      const idx = this._waiters.push(w) - 1;
    });
  }

  // ---------- Отправка команды ----------
  async sendCommand(cmdBytes, expectedLen, timeoutMs = RESP_TIMEOUT_MS) {
    if (!this.isOpen) throw new Error("Порт не открыт");
    if (BUSY.active) throw new Error("Другая операция уже выполняется");
    BUSY.active = true;
    try {
      this._buffer = [];
      const payload = new Uint8Array(cmdBytes);
      await this.writer.write(payload);
      if (expectedLen <= 0) return new Uint8Array(0);
      return await this._waitForBytes(expectedLen, timeoutMs);
    } finally {
      BUSY.active = false;
    }
  }


  // ---------- Чтение регистров (C1) ----------
  // Возвращает массив байтов регистров или null при ошибке
  async readRegisters(startReg = 0x00, count = REG_BLOCK_SIZE) {
    const cmd = [CMD_READ, startReg, count];
    const expectedLen = 3 + count; // [0xC1, addr, count, ...regs]
    let resp;
    try {
      resp = await this.sendCommand(cmd, expectedLen);
    } catch (e) {
      console.warn("readRegisters: no response —", e.message);
      return null;
    }

    // Проверяем заголовок ответа
    if (resp[0] !== CMD_READ) {
      console.error(`Bad response header: 0x${resp[0].toString(16)}`);
      return null;
    }
    if (resp[1] !== startReg || resp[2] !== count) {
      console.error("Response addr/count mismatch");
      return null;
    }
    return Array.from(resp.slice(3));
  }

  // ---------- Запись регистров (C0) ----------
  // Возвращает массив байтов (эхо) или null при ошибке
  async writeRegisters(regs, startReg = 0x00) {
    const cmd = [CMD_WRITE, startReg, regs.length, ...regs];
    const expectedLen = 3 + regs.length;
    let resp;
    try {
      resp = await this.sendCommand(cmd, expectedLen);
    } catch (e) {
      console.warn("writeRegisters: no response —", e.message);
      return null;
    }

    // Некоторые прошивки эхом возвращают C1 вместо C0 — это допустимо
    if (resp[0] !== CMD_WRITE && resp[0] !== CMD_READ) {
      console.error(`Bad write echo header: 0x${resp[0].toString(16)}`);
      return null;
    }

    const echo = Array.from(resp.slice(3));

    // Допустимый квирк: модуль сам скорректировал байт мощности (REG1)
    if (echo[0] === regs[0] && echo[1] !== regs[1] &&
        JSON.stringify(echo.slice(2)) === JSON.stringify(regs.slice(2))) {
      console.warn("Power register adjusted by module (known quirk), write OK");
      return echo;
    }

    if (JSON.stringify(echo) !== JSON.stringify(regs)) {
      console.error("Echo mismatch:", { sent: regs, echo });
      return null;
    }
    return echo;
  }
}
