
import { db } from '../db';
import { chessGamesTable, chessPiecesTable, chessMovesTable } from '../db/schema';
import { type GetGameInput, type GameState } from '../schema';
import { eq } from 'drizzle-orm';

export async function getGameState(input: GetGameInput): Promise<GameState> {
  try {
    // Get game information
    const games = await db.select()
      .from(chessGamesTable)
      .where(eq(chessGamesTable.id, input.game_id))
      .execute();

    if (games.length === 0) {
      throw new Error(`Game with id ${input.game_id} not found`);
    }

    const game = games[0];

    // Get all pieces for this game
    const pieces = await db.select()
      .from(chessPiecesTable)
      .where(eq(chessPiecesTable.game_id, input.game_id))
      .execute();

    // Get all moves for this game
    const moves = await db.select()
      .from(chessMovesTable)
      .where(eq(chessMovesTable.game_id, input.game_id))
      .execute();

    // Calculate legal moves for the current player
    const legalMoves = calculateLegalMoves(game, pieces);

    return {
      game,
      pieces,
      moves,
      legal_moves: legalMoves
    };
  } catch (error) {
    console.error('Failed to get game state:', error);
    throw error;
  }
}

// Helper function to calculate legal moves
function calculateLegalMoves(game: any, pieces: any[]) {
  // For now, return empty array - legal move calculation would be complex
  // and would require implementing chess rules logic
  // This is a placeholder that can be expanded later
  return [];
}
