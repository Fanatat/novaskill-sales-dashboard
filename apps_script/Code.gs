/** @OnlyCurrentDoc — доступ только к этой таблице, а не ко всем таблицам аккаунта. */
/**
 * Приёмник для Telegram-бота: каждый присланный e-mail попадает строкой на лист «Задача 2».
 * Таблица работает как база данных. Скрипт привязан к Google Таблице (Расширения → Apps Script).
 *
 * Порядок:
 *  1. Вставить этот файл, выбрать функцию setup, нажать «Выполнить» (разрешить доступ).
 *  2. В «Журнале выполнения» появится SECRET — его вводят в bot/set_secrets.sh.
 *  3. Развернуть → Новое развертывание → Веб-приложение:
 *     «Выполнять от имени: меня», «У кого есть доступ: все». Адрес /exec — тоже в set_secrets.sh.
 */
var SHEET_TASK1 = 'Задание №1';
var SHEET_TASK2 = 'Задача 2';
var EMAIL_RE = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}$/;

/** Содержимое листа «Задание №1». Время и ссылки правятся прямо в таблице. */
var TASK1_ROWS = [
  ['Опубликованная страница', 'https://fanatat.github.io/novaskill-sales-dashboard/'],
  ['Исходный код', 'https://github.com/Fanatat/novaskill-sales-dashboard'],
  ['Telegram-бот (Задача 2)', 'https://t.me/iloyou007_bot'],
  ['Вывод',
    'Переходить на собственный отдел стоит, но поэтапно. У подрядчика людей хватает (9,2 в смене при потребности 7), ' +
    'зато первый ответ приходит через 8 ч 40 мин, а 64 % потока приходит вечером. Нужно 10 человек при графике 5/2 ' +
    '(12 с запасом), смены сдвинуть на вечер, ответ на горячую заявку — за 15 минут; подрядчика оставить на 2 дня запусков.'],
  ['AI-инструменты', 'Claude Code (Claude Opus 5.5 / Sonnet 5.5): план, код, тесты. Vite + TypeScript, Vitest, Playwright, GitHub Pages.'],
];

function setup() {
  var ss = SpreadsheetApp.getActive();
  var s1 = ss.getSheetByName(SHEET_TASK1) || ss.insertSheet(SHEET_TASK1);
  s1.clear();
  s1.getRange(1, 1, TASK1_ROWS.length, 2).setValues(TASK1_ROWS);
  s1.getRange(1, 1, TASK1_ROWS.length, 1).setFontWeight('bold');
  s1.setColumnWidth(1, 220);
  s1.setColumnWidth(2, 720);
  s1.getRange(1, 2, TASK1_ROWS.length, 1).setWrap(true).setVerticalAlignment('top');

  var s2 = ss.getSheetByName(SHEET_TASK2) || ss.insertSheet(SHEET_TASK2);
  if (s2.getLastRow() === 0) {
    s2.appendRow(['Дата и время (МСК)', 'Email', 'Telegram']);
    s2.getRange(1, 1, 1, 3).setFontWeight('bold');
    s2.setFrozenRows(1);
    s2.setColumnWidth(1, 170);
    s2.setColumnWidth(2, 320);
    s2.setColumnWidth(3, 200);
  }

  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('SECRET');
  if (!secret) {
    secret = Utilities.getUuid().replace(/-/g, '');
    props.setProperty('SECRET', secret);
  }
  Logger.log('SECRET = ' + secret);
}

function doPost(e) {
  var out = function (obj) {
    return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
  };
  try {
    var data = JSON.parse(e.postData.contents);
    var secret = PropertiesService.getScriptProperties().getProperty('SECRET');
    if (!secret || data.secret !== secret) return out({ ok: false, error: 'forbidden' });
    var email = String(data.email || '').trim();
    if (!EMAIL_RE.test(email)) return out({ ok: false, error: 'bad_email' });

    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      var sheet = SpreadsheetApp.getActive().getSheetByName(SHEET_TASK2);
      var when = Utilities.formatDate(new Date(), 'Europe/Moscow', 'yyyy-MM-dd HH:mm:ss');
      sheet.appendRow([when, asText(email), asText(data.from)]);
    } finally {
      lock.releaseLock();
    }
    return out({ ok: true });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  }
}

/** Имя вида «=IMPORTXML(…)» таблица приняла бы за формулу: апостроф оставляет его текстом. */
function asText(value) {
  var text = String(value || '');
  return /^[=+\-@\t\r]/.test(text) ? "'" + text : text;
}

/** Проверка из браузера: открыть адрес /exec — должно ответить «работает». */
function doGet() {
  return ContentService.createTextOutput('работает');
}
