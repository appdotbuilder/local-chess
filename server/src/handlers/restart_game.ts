
import { db } from '../db';
import { chessGamesTable, chessPiecesTable, chessMovesTable } from '../db/schema';
import { type RestartGameInput, type ChessGame } from '../schema';
import { eq } from 'drizzle-orm';

// Standard chess starting positions
const STARTING_POSITIONS = [
  // White pieces (rank 0 and 1)
  { piece_type: 'rook', color: 'white', file: 0, rank: 0 },
  { piece_type: 'knight', color: 'white', file: 1, rank: 0 },
  { piece_type: 'bishop', color: 'white', file: 2, rank: 0 },
  { piece_type: 'queen', color: 'white', file: 3, rank: 0 },
  { piece_type: 'king', color: 'white', file: 4, rank: 0 },
  { piece_type: 'bishop', color: 'white', file: 5, rank: 0 },
  { piece_type: 'knight', color: 'white', file: 6, rank: 0 },
  { piece_type: 'rook', color: 'white', file: 7, rank: 0 },
  // White pawns
  { piece_type: 'pawn', color: 'white', file: 0, rank: 1 },
  { piece_type: 'pawn', color: 'white', file: 1, rank: 1 },
  { piece_type: 'pawn', color: 'white', file: 2, rank: 1 },
  { piece_type: 'pawn', color: 'white', file: 3, rank: 1 },
  { piece_type: 'pawn', color: 'white', file: 4, rank: 1 },
  { piece_type: 'pawn', color: 'white', file: 5, rank: 1 },
  { piece_type: 'pawn', color: 'white', file: 6, rank: 1 },
  { piece_type: 'pawn', color: 'white', file: 7, rank: 1 },
  // Black pieces (rank 6 and 7)
  { piece_type: 'rook', color: 'black', file: 0, rank: 7 },
  { piece_type: 'knight', color: 'black', file: 1, rank: 7 },
  { piece_type: 'bishop', color: 'black', file: 2, rank: 7 },
  { piece_type: 'queen', color: 'black', file: 3, rank: 7 },
  { piece_type: 'king', color: 'black', file: 4, rank: 7 },
  { piece_type: 'bishop', color: 'black', file: 5, rank: 7 },
  { piece_type: 'knight', color: 'black', file: 6, rank: 7 },
  { piece_type: 'rook', color: 'black', file: 7, rank: 7 },
  // Black pawns
  { piece_type: 'pawn', color: 'black', file: 0, rank: 6 },
  { piece_type: 'pawn', color: 'black', file: 1, rank: 6 },
  { piece_type: 'pawn', color: 'black', file: 2, rank: 6 },
  { piece_type: 'pawn', color: 'black', file: 3, rank: 6 },
  { piece_type: 'pawn', color: 'black', file: 4, rank: 6 },
  { piece_type: 'pawn', color: 'black', file: 5, rank: 6 },
  { piece_type: 'pawn', color: 'black', file: 6, rank: 6 },
  { piece_type: 'pawn', color: 'black', file: 7, rank: 6 }
];

export async function restartGame(input: RestartGameInput): Promise<ChessGame> {
  try {
    // Verify the game exists
    const existingGame = await db.select()
      .from(chessGamesTable)
      .where(eq(chessGamesTable.id, input.game_id))
      .execute();

    if (existingGame.length === 0) {
      throw new Error(`Game with id ${input.game_id} not found`);
    }

    // Delete all moves for this game
    await db.delete(chessMovesTable)
      .where(eq(chessMovesTable.game_id, input.game_id))
      .execute();

    // Delete all existing pieces for this game
    await db.delete(chessPiecesTable)
      .where(eq(chessPiecesTable.game_id, input.game_id))
      .execute();

    // Insert all starting pieces
    const piecesToInsert = STARTING_POSITIONS.map(pos => ({
      game_id: input.game_id,
      piece_type: pos.piece_type as any,
      color: pos.color as any,
      file: pos.file,
      rank: pos.rank,
      has_moved: false,
      is_captured: false
    }));

    await db.insert(chessPiecesTable)
      .values(piecesToInsert)
      .execute();

    // Reset the game state
    const now = new Date();
    const result = await db.update(chessGamesTable)
      .set({
        current_turn: 'white',
        status: 'active',
        move_count: 0,
        en_passant_target: null,
        castling_rights: 'KQkq',
        updated_at: now
      })
      .where(eq(chessGamesTable.id, input.game_id))
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Game restart failed:', error);
    throw error;
  }
}
