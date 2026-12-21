FROM node:20-alpine

WORKDIR /app

COPY package.json ./
COPY bot.js devices.js ./

# Токен не хранится в образе. Передай его при запуске:
#   docker run -e TELEGRAM_BOT_TOKEN=... ff-bot
ENV NODE_ENV=production

# Папка для data.json (список оплативших).
# Подключи том, чтобы оплаты не терялись при перезапуске:
#   docker run -v ffdata:/app/data -e TELEGRAM_BOT_TOKEN=... ff-bot
VOLUME ["/app/data"]

CMD ["node", "bot.js"]
