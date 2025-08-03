
import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';

import { 
  createGameInputSchema, 
  getGameInputSchema, 
  makeMoveInputSchema, 
  restartGameInputSchema 
} from './schema';
import { createGame } from './handlers/create_game';
import { getGameState } from './handlers/get_game_state';
import { makeMove } from './handlers/make_move';
import { restartGame } from './handlers/restart_game';
import { getLegalMoves } from './handlers/get_legal_moves';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),
  
  // Create a new chess game
  createGame: publicProcedure
    .input(createGameInputSchema)
    .mutation(({ input }) => createGame(input)),
  
  // Get complete game state including pieces, moves, and legal moves
  getGameState: publicProcedure
    .input(getGameInputSchema)
    .query(({ input }) => getGameState(input)),
  
  // Make a chess move
  makeMove: publicProcedure
    .input(makeMoveInputSchema)
    .mutation(({ input }) => makeMove(input)),
  
  // Restart an existing game
  restartGame: publicProcedure
    .input(restartGameInputSchema)
    .mutation(({ input }) => restartGame(input)),
  
  // Get legal moves for current player
  getLegalMoves: publicProcedure
    .input(getGameInputSchema)
    .query(({ input }) => getLegalMoves(input))
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`Chess Game TRPC server listening at port: ${port}`);
}

start();
