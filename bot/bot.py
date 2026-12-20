#!/usr/bin/env python3
"""Telegram-бот @iloyou007_bot: присланный e-mail попадает строкой на лист «Задача 2» Google Таблицы.

Без сторонних библиотек: long polling Telegram + POST в Google Apps Script (apps_script/Code.gs).
Настройки — в bot/.env: BOT_TOKEN, SHEET_URL, SHEET_SECRET (создаёт bot/set_secrets.sh).
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OFFSET_FILE = os.path.join(HERE, '.offset')
EMAIL_RE = re.compile(r'[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(?:\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}')

HELP = ('Пришлите мне e-mail — например, name@example.com — и я запишу его в Google Таблицу '
        '(лист «Задача 2»). В одном сообщении можно несколько адресов.')


def extract_emails(text: str) -> list[str]:
    """Все e-mail из текста, без повторов, в порядке появления."""
    seen, out = set(), []
    for m in EMAIL_RE.findall(text or ''):
        key = m.lower()
        if key not in seen:
            seen.add(key)
            out.append(m)
    return out


def load_env(path: str) -> dict:
    env = {}
    with open(path, encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith('#') and '=' in line:
                k, v = line.split('=', 1)
                env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def http_json(url: str, payload: dict | None = None, timeout: int = 60) -> dict:
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=timeout) as r:  # Apps Script отвечает через 302, urllib идёт по нему сам
        return json.loads(r.read().decode())


class Bot:
    def __init__(self, token: str, sheet_url: str, secret: str):
        self.api = f'https://api.telegram.org/bot{token}/'
        self.sheet_url = sheet_url
        self.secret = secret

    def tg(self, method: str, **params) -> dict:
        return http_json(self.api + method, params, timeout=70)

    def reply(self, chat_id: int, text: str) -> None:
        self.tg('sendMessage', chat_id=chat_id, text=text)

    def save_email(self, email: str, who: str) -> tuple[bool, str]:
        try:
            res = http_json(self.sheet_url, {'secret': self.secret, 'email': email, 'from': who})
            return bool(res.get('ok')), str(res.get('error', ''))
        except (urllib.error.URLError, TimeoutError, ValueError) as e:
            return False, str(e)

    def handle(self, msg: dict) -> None:
        chat_id = msg['chat']['id']
        text = msg.get('text') or ''
        frm = msg.get('from', {})
        who = ('@' + frm['username']) if frm.get('username') else (frm.get('first_name') or str(frm.get('id', '')))
        if text.startswith('/start') or text.startswith('/help'):
            self.reply(chat_id, 'Здравствуйте! ' + HELP)
            return
        emails = extract_emails(text)
        if not emails:
            self.reply(chat_id, 'Не вижу e-mail в сообщении. ' + HELP)
            return
        done, failed = [], []
        for e in emails:
            ok, err = self.save_email(e, who)
            (done if ok else failed).append(e if ok else f'{e} ({err})')
        lines = []
        if done:
            lines.append('Записал в таблицу ✅ ' + ', '.join(done))
        if failed:
            lines.append('Не удалось записать ⚠️ ' + ', '.join(failed))
        self.reply(chat_id, '\n'.join(lines))

    def run(self) -> None:
        offset = int(open(OFFSET_FILE).read()) if os.path.exists(OFFSET_FILE) else 0
        print('бот запущен', flush=True)
        while True:
            try:
                res = self.tg('getUpdates', offset=offset, timeout=50, allowed_updates=['message'])
                for upd in res.get('result', []):
                    offset = upd['update_id'] + 1
                    if 'message' in upd:
                        try:
                            self.handle(upd['message'])
                        except Exception as e:  # одно сообщение не должно ронять бота
                            print('ошибка обработки:', e, file=sys.stderr, flush=True)
                    with open(OFFSET_FILE, 'w') as f:
                        f.write(str(offset))
            except Exception as e:
                print('ошибка опроса:', e, file=sys.stderr, flush=True)
                time.sleep(5)


def main() -> None:
    env = load_env(os.path.join(HERE, '.env'))
    Bot(env['BOT_TOKEN'], env['SHEET_URL'], env['SHEET_SECRET']).run()


if __name__ == '__main__':
    main()
