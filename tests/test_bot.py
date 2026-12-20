"""Проверка бота без сети: разбор e-mail и ответы. Запуск: python3 tests/test_bot.py"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'bot'))
from bot import Bot, extract_emails  # noqa: E402

assert extract_emails('привет, мой ящик Ivan.Petrov+test@mail.ru, спасибо') == ['Ivan.Petrov+test@mail.ru']
assert extract_emails('a@b.co a@b.co A@B.CO x@y.org') == ['a@b.co', 'x@y.org']
assert extract_emails('нет адреса @username') == []
assert extract_emails('bad@host, bad@.com, @x.ru') == []


class Fake(Bot):
    def __init__(self):
        super().__init__('t', 'u', 's')
        self.sent, self.saved = [], []

    def reply(self, chat_id, text):
        self.sent.append(text)

    def save_email(self, email, who):
        self.saved.append((email, who))
        return (email != 'fail@x.ru'), ('err' if email == 'fail@x.ru' else '')


b = Fake()
msg = lambda t: {'chat': {'id': 1}, 'text': t, 'from': {'id': 5, 'username': 'qa'}}
b.handle(msg('/start')); assert 'Здравствуйте' in b.sent[-1] and not b.saved
b.handle(msg('просто текст')); assert 'Не вижу' in b.sent[-1] and not b.saved
b.handle(msg('ok@example.com')); assert 'Записал в таблицу ✅ ok@example.com' in b.sent[-1] and b.saved == [('ok@example.com', '@qa')]
b.handle(msg('fail@x.ru')); assert 'Не удалось' in b.sent[-1]
print('BOT OK')
