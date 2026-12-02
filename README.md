# E220 Web Configurator

A web-based configurator for EBYTE E220 series LoRa modules, built on the **Web Serial API**.
Runs directly in the browser (Chrome, Edge) with no installation or third-party software required.
![Connection tab](et_lora_preview_url.png)
![Monitor tab](et_lora_mon_url.png)
## Features
- Full configuration of all E220 registers (address, channel, frequency, power, air data rate, etc.)
- Module parameters can be configured in the `modules.js` file
- Built-in database of 9 E220-series UART models with automatic range mapping
- Air traffic monitoring with RSSI parsing
- Dark theme and multilingual interface (RU / EN / ZH)
- Saving and loading configurations in JSON format
- Tab-based interface for easy navigation

## Getting Started
1. The simplest way: open the page in Chrome or Edge.
2. Alternatively, serve the project through a local server. **Important:** Web Serial only works on `localhost` or over HTTPS.
   - In VS Code: install the *Live Server* extension, open `index.html`, and click *Go Live*.
   - Or via terminal: `npx serve` (requires Node.js).
3. Connect the module:
   - For configuration: M0=HIGH, M1=HIGH.
   - For transmission/monitoring: M0=LOW, M1=LOW.

## Project History and Attribution

This project is a **rework** of the [e220-configurator](https://github.com/dmahony/e220-configurator) by **dmahony** (originally written in Python + Tkinter).

**Changes:**
- Ported the logic to a web stack (HTML/JS).
- Implemented via the Web Serial API.
- Added a built-in database of 9 E220-series UART models with automatic range mapping.
- Added dark theme, tab system, multilingual interface, and improved UX.

**Development tool:**
This project was reworked with the help of the AI assistant [Alice, Yandex](https://alice.yandex.ru).

## License

This project is distributed under the **GPL-3.0** license.
This is a requirement of the original project's (dmahony) license.
See the [LICENSE](LICENSE) file.

# E220 Web Configurator

Веб-конфигуратор для LoRa-модулей EBYTE E220 серии на **Web Serial API**.
Работает прямо в браузере (Chrome, Edge) без установки и сторонних программ.

## Возможности
- Полная настройка всех регистров E220 (адрес, канал, частота, мощность, air rate и др.)
- настройка параметров модулей в файле modules.js
- База из 9 UART-моделей серии E220 с автоподстановкой диапазонов
- Прослушка эфира с разбором RSSI
- Тёмная тема и мультиязычный интерфейс (RU / EN / ZH)
- Сохранение и загрузка конфигов в формате JSON
- Вкладки для удобной навигации

## Запуск
1. Самый простой способ. Открой страницу в Chrome или Edge. 
2. Открой проект через локальный сервер. **Важно:** Web Serial работает только на `localhost` или по HTTPS.
   - в VS Code: установи расширение *Live Server*, открой `index.html` и нажми кнопку *Go Live*.
   - Или через терминал: `npx serve` (нужен Node.js).
3. Подключи модуль: 
   - Для настройки: M0=HIGH, M1=HIGH.
   - Для передачи/прослушки: M0=LOW, M1=LOW.

## История проекта и авторство

Этот проект является **переработкой** конфигуратора [e220-configurator](https://github.com/dmahony/e220-configurator) от автора **dmahony** (оригинальная версия на Python + Tkinter).

**Изменения:**
- Перенос логики на веб-стек (HTML/JS).
- Реализация через Web Serial API.
- Добавлена база из 9 UART-моделей серии E220 с автоподстановкой диапазонов
- Добавлены: тёмная тема, система вкладок, мультиязычность, улучшенный UX.

**Инструмент разработки:**
Проект был переработан с помощью ИИ-ассистента [Алиса, Яндекс](https://alice.yandex.ru).

## Лицензия

Проект распространяется под лицензией **GPL-3.0**.
Это требование лицензии оригинального проекта dmahony.
См. файл [LICENSE](LICENSE).
