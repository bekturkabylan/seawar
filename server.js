import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import { fileURLToPath } from 'url';

import { Player } from './src/player/Player.js';
import { Bot } from './src/player/Bot.js';
import { GameEngine } from './src/engine/GameEngine.js';
import { Ship } from './src/ship/Ship.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(express.static(path.join(__dirname, 'public')));

// In-memory хранилище игр и игроков
const games = new Map();
const players = new Map();

io.on('connection', (socket) => {
  console.log(`Player connected: ${socket.id}`);

  // Создание игрока
  const playerId = uuidv4();
  const player = new Player(playerId, socket.id);
  players.set(socket.id, player);

  socket.emit('registered', { playerId });

  socket.on('createGame', () => {
    const gameId = uuidv4();
    socket.join(gameId);
    
    // Пока создаем игру с одним игроком, ждем второго
    games.set(gameId, {
      id: gameId,
      player1: player,
      player2: null,
      engine: null
    });
    
    socket.emit('gameCreated', { gameId });
    console.log(`Game created: ${gameId}`);
  });

  socket.on('joinGame', ({ gameId }) => {
    const game = games.get(gameId);
    if (!game) {
      return socket.emit('error', 'Game not found');
    }
    if (game.player2) {
      return socket.emit('error', 'Game is full');
    }

    game.player2 = player;
    socket.join(gameId);
    
    // Инициализируем движок
    game.engine = new GameEngine(gameId, game.player1, game.player2);
    
    io.to(gameId).emit('gameJoined', { gameId });
    
    // Рассылаем начальное состояние
    io.to(game.player1.socketId).emit('gameState', game.engine.getPublicState(game.player1.id));
    io.to(game.player2.socketId).emit('gameState', game.engine.getPublicState(game.player2.id));
    
    console.log(`Player ${socket.id} joined game: ${gameId}`);
  });

  socket.on('createBotGame', () => {
    const gameId = uuidv4();
    socket.join(gameId);
    
    // Создаем бота
    const bot = new Bot('BOT');
    
    games.set(gameId, {
      id: gameId,
      player1: player,
      player2: bot,
      engine: new GameEngine(gameId, player, bot)
    });
    
    socket.emit('gameCreated', { gameId, vsBot: true });
    io.to(gameId).emit('gameJoined', { gameId });
    
    // Авто-расстановка бота
    bot.autoPlaceFleet();
    
    // Рассылаем начальное состояние (пока только для player1)
    io.to(player.socketId).emit('gameState', games.get(gameId).engine.getPublicState(player.id));
    
    console.log(`Bot Game created: ${gameId}`);
  });

  socket.on('placeFleet', ({ gameId, fleetData }) => {
    const game = games.get(gameId);
    if (!game || !game.engine) return;

    try {
      // fleetData ожидается как массив: [{ id, coords: [{x,y}, ...], sectionTypes: ['ENGINE', 'HULL', ...] }]
      const ships = fleetData.map(d => new Ship(d.id, d.coords, d.sectionTypes));
      player.setShips(ships);
      
      socket.emit('fleetPlaced', { success: true });

      // Проверяем, готовы ли оба
      if (game.engine.checkStartBattle()) {
        io.to(gameId).emit('battleStarted', { 
          message: 'Both players ready. Battle begins!' 
        });
        
        io.to(game.player1.socketId).emit('gameState', game.engine.getPublicState(game.player1.id));
        if (!game.player2.isBot) {
          io.to(game.player2.socketId).emit('gameState', game.engine.getPublicState(game.player2.id));
        }
        
        // Если бот должен ходить первым (например, если рандомизировать очередность)
        if (game.engine.getActivePlayer().isBot) {
          setTimeout(() => processBotTurn(gameId), 1500);
        }
      }
    } catch (e) {
      socket.emit('error', e.message);
    }
  });

  socket.on('fire', ({ gameId, coords, shellType }) => {
    const game = games.get(gameId);
    if (!game || !game.engine) return;

    try {
      const result = game.engine.fire(player.id, coords, shellType);
      
      const fireEventData = { ...result, attackerId: player.id };

      // Рассылаем результаты выстрела
      io.to(gameId).emit('fireResult', fireEventData);

      if (result.weatherChanged) {
        io.to(gameId).emit('weatherChange', { weather: result.weather });
      }

      if (game.engine.state === 'FINISHED') {
        io.to(gameId).emit('gameOver', { winner: game.engine.winner });
      }

      // Обновляем состояние
      io.to(game.player1.socketId).emit('gameState', game.engine.getPublicState(game.player1.id));
      if (!game.player2.isBot) {
        io.to(game.player2.socketId).emit('gameState', game.engine.getPublicState(game.player2.id));
      }

      // Если следующий ход бота, запускаем таймер
      if (game.engine.state === 'BATTLE' && game.engine.getActivePlayer().isBot) {
        setTimeout(() => processBotTurn(gameId), 1500);
      }

    } catch (e) {
      socket.emit('error', e.message);
    }
  });

  // Функция обработки хода бота
  function processBotTurn(gameId) {
    const game = games.get(gameId);
    if (!game || game.engine.state !== 'BATTLE') return;
    
    const bot = game.engine.getActivePlayer();
    if (!bot.isBot) return;

    try {
      const move = bot.makeMove();
      const result = game.engine.fire(bot.id, move.coords, move.shellType);
      
      bot.registerHitResult(result);
      
      const fireEventData = { ...result, attackerId: bot.id };
      io.to(gameId).emit('fireResult', fireEventData);

      if (result.weatherChanged) {
        io.to(gameId).emit('weatherChange', { weather: result.weather });
      }

      if (game.engine.state === 'FINISHED') {
        io.to(gameId).emit('gameOver', { winner: game.engine.winner });
      }

      io.to(game.player1.socketId).emit('gameState', game.engine.getPublicState(game.player1.id));
      
    } catch (e) {
      console.error("Bot turn error:", e);
    }
  }

  socket.on('disconnect', () => {
    console.log(`Player disconnected: ${socket.id}`);
    players.delete(socket.id);
    // TODO: Очистка игр, где был игрок
  });
});

const PORT = 3005;

// Используем httpServer вместо server
httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
