
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { chessGamesTable, chessPiecesTable } from '../db/schema';
import { type GetGameInput } from '../schema';
import { getLegalMoves } from '../handlers/get_legal_moves';
import { eq, and } from 'drizzle-orm';

// Helper function to create a game with initial chess setup
async function createInitialChessGame() {
  // Create game
  const gameResult = await db.insert(chessGamesTable)
    .values({
      current_turn: 'white',
      status: 'active',
      move_count: 0,
      castling_rights: 'KQkq'
    })
    .returning()
    .execute();

  const gameId = gameResult[0].id;

  // Create initial piece setup
  const initialPieces = [
    // White pieces
    { game_id: gameId, piece_type: 'rook' as const, color: 'white' as const, file: 0, rank: 0 },
    { game_id: gameId, piece_type: 'knight' as const, color: 'white' as const, file: 1, rank: 0 },
    { game_id: gameId, piece_type: 'bishop' as const, color: 'white' as const, file: 2, rank: 0 },
    { game_id: gameId, piece_type: 'queen' as const, color: 'white' as const, file: 3, rank: 0 },
    { game_id: gameId, piece_type: 'king' as const, color: 'white' as const, file: 4, rank: 0 },
    { game_id: gameId, piece_type: 'bishop' as const, color: 'white' as const, file: 5, rank: 0 },
    { game_id: gameId, piece_type: 'knight' as const, color: 'white' as const, file: 6, rank: 0 },
    { game_id: gameId, piece_type: 'rook' as const, color: 'white' as const, file: 7, rank: 0 },
    // White pawns
    ...Array.from({ length: 8 }, (_, i) => ({
      game_id: gameId, piece_type: 'pawn' as const, color: 'white' as const, file: i, rank: 1
    })),
    // Black pieces
    { game_id: gameId, piece_type: 'rook' as const, color: 'black' as const, file: 0, rank: 7 },
    { game_id: gameId, piece_type: 'knight' as const, color: 'black' as const, file: 1, rank: 7 },
    { game_id: gameId, piece_type: 'bishop' as const, color: 'black' as const, file: 2, rank: 7 },
    { game_id: gameId, piece_type: 'queen' as const, color: 'black' as const, file: 3, rank: 7 },
    { game_id: gameId, piece_type: 'king' as const, color: 'black' as const, file: 4, rank: 7 },
    { game_id: gameId, piece_type: 'bishop' as const, color: 'black' as const, file: 5, rank: 7 },
    { game_id: gameId, piece_type: 'knight' as const, color: 'black' as const, file: 6, rank: 7 },
    { game_id: gameId, piece_type: 'rook' as const, color: 'black' as const, file: 7, rank: 7 },
    // Black pawns
    ...Array.from({ length: 8 }, (_, i) => ({
      game_id: gameId, piece_type: 'pawn' as const, color: 'black' as const, file: i, rank: 6
    }))
  ];

  await db.insert(chessPiecesTable)
    .values(initialPieces)
    .execute();

  return gameId;
}

describe('getLegalMoves', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should get legal moves for initial position', async () => {
    const gameId = await createInitialChessGame();
    const input = { game_id: gameId };

    const moves = await getLegalMoves(input);

    // In initial position, white has 20 legal moves:
    // 8 pawn moves (2 squares each) + 4 knight moves (2 squares each)
    expect(moves).toHaveLength(20);

    // Check pawn moves - each pawn can move 1 or 2 squares forward
    const pawnMoves = moves.filter(move => {
      return move.from.rank === 1 && (move.to.rank === 2 || move.to.rank === 3);
    });
    expect(pawnMoves).toHaveLength(16); // 8 pawns × 2 moves each

    // Check knight moves
    const knightMoves = moves.filter(move => {
      return (move.from.file === 1 && move.from.rank === 0) ||
             (move.from.file === 6 && move.from.rank === 0);
    });
    expect(knightMoves).toHaveLength(4); // 2 knights × 2 moves each
  });

  it('should handle non-existent game', async () => {
    const input = { game_id: 999 };

    await expect(getLegalMoves(input)).rejects.toThrow(/game not found/i);
  });

  it('should return empty array for finished game', async () => {
    // Create game with checkmate status
    const gameResult = await db.insert(chessGamesTable)
      .values({
        current_turn: 'white',
        status: 'checkmate',
        move_count: 10,
        castling_rights: ''
      })
      .returning()
      .execute();

    const input = { game_id: gameResult[0].id };

    const moves = await getLegalMoves(input);
    expect(moves).toHaveLength(0);
  });

  it('should calculate knight moves correctly', async () => {
    // Create a game with just a knight in the center
    const gameResult = await db.insert(chessGamesTable)
      .values({
        current_turn: 'white',
        status: 'active',
        move_count: 0,
        castling_rights: 'KQkq'
      })
      .returning()
      .execute();

    const gameId = gameResult[0].id;

    // Add white king (required) and knight
    await db.insert(chessPiecesTable)
      .values([
        { game_id: gameId, piece_type: 'king', color: 'white', file: 4, rank: 0 },
        { game_id: gameId, piece_type: 'knight', color: 'white', file: 4, rank: 4 },
        { game_id: gameId, piece_type: 'king', color: 'black', file: 4, rank: 7 }
      ])
      .execute();

    const input = { game_id: gameId };
    const moves = await getLegalMoves(input);

    // Knight at e5 (file 4, rank 4) should have 8 possible moves
    const knightMoves = moves.filter(move => 
      move.from.file === 4 && move.from.rank === 4
    );

    expect(knightMoves).toHaveLength(8);

    // Verify some specific knight moves
    const moveTargets = knightMoves.map(move => ({ file: move.to.file, rank: move.to.rank }));
    expect(moveTargets).toContainEqual({ file: 2, rank: 3 }); // c4
    expect(moveTargets).toContainEqual({ file: 6, rank: 5 }); // g6
    expect(moveTargets).toContainEqual({ file: 5, rank: 2 }); // f3
  });

  it('should handle pawn promotion correctly', async () => {
    // Create game with white pawn on rank 6 (one move from promotion)
    const gameResult = await db.insert(chessGamesTable)
      .values({
        current_turn: 'white',
        status: 'active',
        move_count: 0,
        castling_rights: ''
      })
      .returning()
      .execute();

    const gameId = gameResult[0].id;

    await db.insert(chessPiecesTable)
      .values([
        { game_id: gameId, piece_type: 'king', color: 'white', file: 0, rank: 0 },
        { game_id: gameId, piece_type: 'pawn', color: 'white', file: 4, rank: 6 },
        { game_id: gameId, piece_type: 'king', color: 'black', file: 7, rank: 7 } // Move black king away from promotion square
      ])
      .execute();

    const input = { game_id: gameId };
    const moves = await getLegalMoves(input);

    // Find pawn move that would promote
    const promotionMove = moves.find(move => 
      move.from.file === 4 && move.from.rank === 6 && move.can_promote
    );

    expect(promotionMove).toBeDefined();
    expect(promotionMove?.can_promote).toBe(true);
    expect(promotionMove?.to.rank).toBe(7);
  });

  it('should handle castling availability', async () => {
    // Create game with king and rook in starting positions
    const gameResult = await db.insert(chessGamesTable)
      .values({
        current_turn: 'white',
        status: 'active',
        move_count: 0,
        castling_rights: 'KQkq'
      })
      .returning()
      .execute();

    const gameId = gameResult[0].id;

    await db.insert(chessPiecesTable)
      .values([
        { game_id: gameId, piece_type: 'king', color: 'white', file: 4, rank: 0, has_moved: false },
        { game_id: gameId, piece_type: 'rook', color: 'white', file: 7, rank: 0, has_moved: false },
        { game_id: gameId, piece_type: 'rook', color: 'white', file: 0, rank: 0, has_moved: false },
        { game_id: gameId, piece_type: 'king', color: 'black', file: 4, rank: 7 }
      ])
      .execute();

    const input = { game_id: gameId };
    const moves = await getLegalMoves(input);

    // Find castling moves
    const castlingMoves = moves.filter(move => move.is_castling);
    expect(castlingMoves).toHaveLength(2); // Kingside and queenside

    // Check kingside castling
    const kingsideCastle = castlingMoves.find(move => move.to.file === 6);
    expect(kingsideCastle).toBeDefined();
    expect(kingsideCastle?.from.file).toBe(4);
    expect(kingsideCastle?.from.rank).toBe(0);

    // Check queenside castling
    const queensideCastle = castlingMoves.find(move => move.to.file === 2);
    expect(queensideCastle).toBeDefined();
    expect(queensideCastle?.from.file).toBe(4);
    expect(queensideCastle?.from.rank).toBe(0);
  });

  it('should handle en passant moves', async () => {
    // Create game with en passant target set
    const gameResult = await db.insert(chessGamesTable)
      .values({
        current_turn: 'white',
        status: 'active',
        move_count: 2,
        castling_rights: '',
        en_passant_target: 'e6' // Black pawn just moved two squares
      })
      .returning()
      .execute();

    const gameId = gameResult[0].id;

    await db.insert(chessPiecesTable)
      .values([
        { game_id: gameId, piece_type: 'king', color: 'white', file: 4, rank: 0 },
        { game_id: gameId, piece_type: 'pawn', color: 'white', file: 3, rank: 4 }, // d5
        { game_id: gameId, piece_type: 'pawn', color: 'black', file: 4, rank: 4 }, // e5 (just moved from e7)
        { game_id: gameId, piece_type: 'king', color: 'black', file: 4, rank: 7 }
      ])
      .execute();

    const input = { game_id: gameId };
    const moves = await getLegalMoves(input);

    // Find en passant move
    const enPassantMove = moves.find(move => move.is_en_passant);
    expect(enPassantMove).toBeDefined();
    expect(enPassantMove?.from.file).toBe(3); // d5
    expect(enPassantMove?.from.rank).toBe(4);
    expect(enPassantMove?.to.file).toBe(4); // e6
    expect(enPassantMove?.to.rank).toBe(5);
  });
});
