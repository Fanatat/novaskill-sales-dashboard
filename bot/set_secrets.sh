#!/usr/bin/env bash
# Спрашивает три значения (ввод скрыт) и сохраняет их в bot/.env с правами 600.
# Токен не попадает ни в историю команд, ни в чат. Запускать самому в своём терминале.
set -euo pipefail
cd "$(dirname "$0")"
umask 077
read -r -s -p "Токен бота (от @BotFather): " TOKEN; echo
read -r -s -p "Адрес Apps Script (оканчивается на /exec): " URL; echo
read -r -s -p "SECRET из журнала Apps Script: " SECRET; echo
[ -n "$TOKEN" ] && [ -n "$URL" ] && [ -n "$SECRET" ] || { echo "Пустое значение, ничего не сохранено"; exit 1; }
printf 'BOT_TOKEN=%s\nSHEET_URL=%s\nSHEET_SECRET=%s\n' "$TOKEN" "$URL" "$SECRET" > .env
chmod 600 .env
echo "Сохранено в bot/.env. Проверка токена…"
curl -s "https://api.telegram.org/bot${TOKEN}/getMe" | python3 -c 'import sys,json; r=json.load(sys.stdin); print("OK: @"+r["result"]["username"] if r.get("ok") else "ОШИБКА токена: "+str(r))'

# Устанавливаем и запускаем службу бота (пользовательская systemd, перезапуск при сбое)
mkdir -p "$HOME/.config/systemd/user"
sed "s|@BOT_DIR@|$PWD|g" iloyou-bot.service > "$HOME/.config/systemd/user/iloyou-bot.service"
systemctl --user daemon-reload
systemctl --user enable iloyou-bot >/dev/null 2>&1
systemctl --user restart iloyou-bot
sleep 2
systemctl --user is-active iloyou-bot && echo "Бот запущен. Напишите ему e-mail в Telegram: https://t.me/iloyou007_bot"
