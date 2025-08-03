
import { db } from '../db';
import { chessGamesTable, chessPiecesTable } from '../db/schema';
import { type CreateGameInput, type ChessGame } from '../schema';

export async function createGame(input: CreateGameInput): Promise<ChessGame> {
  try {
    // Create a new game record with default values
    const gameResult = await db.insert(chessGamesTable)
      .values({
        current_turn: 'white',
        status: 'active',
        move_count: 0,
        en_passant_target: null,
        castling_rights: 'KQkq'
      })
      .returning()
      .execute();

    const game = gameResult[0];

    // Define the standard starting positions for all pieces
    const startingPieces = [
      // White pieces (rank 0 and 1)
      // Back rank pieces (rank 0)
      { piece_type: 'rook' as const, color: 'white' as const, file: 0, rank: 0 },
      { piece_type: 'knight' as const, color: 'white' as const, file: 1, rank: 0 },
      { piece_type: 'bishop' as const, color: 'white' as const, file: 2, rank: 0 },
      { piece_type: 'queen' as const, color: 'white' as const, file: 3, rank: 0 },
      { piece_type: 'king' as const, color: 'white' as const, file: 4, rank: 0 },
      { piece_type: 'bishop' as const, color: 'white' as const, file: 5, rank: 0 },
      { piece_type: 'knight' as const, color: 'white' as const, file: 6, rank: 0 },
      { piece_type: 'rook' as const, color: 'white' as const, file: 7, rank: 0 },
      // White pawns (rank 1)
      { piece_type: 'pawn' as const, color: 'white' as const, file: 0, rank: 1 },
      { piece_type: 'pawn' as const, color: 'white' as const, file: 1, rank: 1 },
      { piece_type: 'pawn' as const, color: 'white' as const, file: 2, rank: 1 },
      { piece_type: 'pawn' as const, color: 'white' as const, file: 3, rank: 1 },
      { piece_type: 'pawn' as const, color: 'white' as const, file: 4, rank: 1 },
      { piece_type: 'pawn' as const, color: 'white' as const, file: 5, rank: 1 },
      { piece_type: 'pawn' as const, color: 'white' as const, file: 6, rank: 1 },
      { piece_type: 'pawn' as const, color: 'white' as const, file: 7, rank: 1 },

      // Black pieces (rank 6 and 7)
      // Black pawns (rank 6)
      { piece_type: 'pawn' as const, color: 'black' as const, file: 0, rank: 6 },
      { piece_type: 'pawn' as const, color: 'black' as const, file: 1, rank: 6 },
      { piece_type: 'pawn' as const, color: 'black' as const, file: 2, rank: 6 },
      { piece_type: 'pawn' as const, color: 'black' as const, file: 3, rank: 6 },
      { piece_type: 'pawn' as const, color: 'black' as const, file: 4, rank: 6 },
      { piece_type: 'pawn' as const, color: 'black' as const, file: 5, rank: 6 },
      { piece_type: 'pawn' as const, color: 'black' as const, file: 6, rank: 6 },
      { piece_type: 'pawn' as const, color: 'black' as const, file: 7, rank: 6 },
      // Black back rank pieces (rank 7)
      { piece_type: 'rook' as const, color: 'black' as const, file: 0, rank: 7 },
      { piece_type: 'knight' as const, color: 'black' as const, file: 1, rank: 7 },
      { piece_type: 'bishop' as const, color: 'black' as const, file: 2, rank: 7 },
      { piece_type: 'queen' as const, color: 'black' as const, file: 3, rank: 7 },
      { piece_type: 'king' as const, color: 'black' as const, file: 4, rank: 7 },
      { piece_type: 'bishop' as const, color: 'black' as const, file: 5, rank: 7 },
      { piece_type: 'knight' as const, color: 'black' as const, file: 6, rank: 7 },
      { piece_type: 'rook' as const, color: 'black' as const, file: 7, rank: 7 }
    ];

    // Create all pieces in their starting positions
    await db.insert(chessPiecesTable)
      .values(startingPieces.map(piece => ({
        ...piece,
        game_id: game.id,
        has_moved: false,
        is_captured: false
      })))
      .execute();

    return game;
  } catch (error) {
    console.error('Game creation failed:', error);
    throw error;
  }
}
