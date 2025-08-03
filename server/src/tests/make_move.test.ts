
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { chessGamesTable, chessPiecesTable, chessMovesTable } from '../db/schema';
import { type MakeMoveInput } from '../schema';
import { makeMove } from '../handlers/make_move';
import { eq, and } from 'drizzle-orm';

// Helper function to create a test game with initial pieces
async function createTestGame() {
  // Create game
  const gameResult = await db.insert(chessGamesTable)
    .values({
      current_turn: 'white',
      status: 'active',
      move_count: 0
    })
    .returning()
    .execute();

  const gameId = gameResult[0].id;

  // Create some test pieces
  await db.insert(chessPiecesTable)
    .values([
      // White pieces
      { game_id: gameId, piece_type: 'pawn', color: 'white', file: 4, rank: 1, has_moved: false, is_captured: false },
      { game_id: gameId, piece_type: 'rook', color: 'white', file: 0, rank: 0, has_moved: false, is_captured: false },
      { game_id: gameId, piece_type: 'king', color: 'white', file: 4, rank: 0, has_moved: false, is_captured: false },
      // Black pieces
      { game_id: gameId, piece_type: 'pawn', color: 'black', file: 4, rank: 6, has_moved: false, is_captured: false },
      { game_id: gameId, piece_type: 'rook', color: 'black', file: 0, rank: 7, has_moved: false, is_captured: false },
      { game_id: gameId, piece_type: 'king', color: 'black', file: 4, rank: 7, has_moved: false, is_captured: false }
    ])
    .execute();

  return gameId;
}

describe('makeMove', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should successfully move a pawn forward', async () => {
    const gameId = await createTestGame();

    const input: MakeMoveInput = {
      game_id: gameId,
      from_file: 4,
      from_rank: 1,
      to_file: 4,
      to_rank: 2
    };

    const result = await makeMove(input);

    expect(result.success).toBe(true);
    expect(result.error).toBeUndefined();
    expect(result.game_state).toBeDefined();

    // Verify piece was moved
    const pieces = await db.select()
      .from(chessPiecesTable)
      .where(
        and(
          eq(chessPiecesTable.game_id, gameId),
          eq(chessPiecesTable.piece_type, 'pawn'),
          eq(chessPiecesTable.color, 'white'),
          eq(chessPiecesTable.is_captured, false)
        )
      )
      .execute();

    const movedPawn = pieces.find(p => p.file === 4);
    expect(movedPawn).toBeDefined();
    expect(movedPawn!.rank).toBe(2);
    expect(movedPawn!.has_moved).toBe(true);

    // Verify move was recorded
    const moves = await db.select()
      .from(chessMovesTable)
      .where(eq(chessMovesTable.game_id, gameId))
      .execute();

    expect(moves).toHaveLength(1);
    expect(moves[0].from_file).toBe(4);
    expect(moves[0].from_rank).toBe(1);
    expect(moves[0].to_file).toBe(4);
    expect(moves[0].to_rank).toBe(2);

    // Verify game state was updated
    const games = await db.select()
      .from(chessGamesTable)
      .where(eq(chessGamesTable.id, gameId))
      .execute();

    expect(games[0].current_turn).toBe('black');
    expect(games[0].move_count).toBe(1);
  });

  it('should handle piece capture', async () => {
    const gameId = await createTestGame();

    // First, move white pawn forward to set up capture scenario
    await db.update(chessPiecesTable)
      .set({ file: 3, rank: 4 })
      .where(
        and(
          eq(chessPiecesTable.game_id, gameId),
          eq(chessPiecesTable.piece_type, 'pawn'),
          eq(chessPiecesTable.color, 'white')
        )
      )
      .execute();

    // Move black pawn to capturable position
    await db.update(chessPiecesTable)
      .set({ file: 4, rank: 5 })
      .where(
        and(
          eq(chessPiecesTable.game_id, gameId),
          eq(chessPiecesTable.piece_type, 'pawn'),
          eq(chessPiecesTable.color, 'black')
        )
      )
      .execute();

    // Use rook to capture (more predictable than pawn diagonal capture)
    const input: MakeMoveInput = {
      game_id: gameId,
      from_file: 0,
      from_rank: 0,
      to_file: 0,
      to_rank: 7 // Capture black rook
    };

    const result = await makeMove(input);

    expect(result.success).toBe(true);

    // Verify captured piece is marked as captured
    const capturedPieces = await db.select()
      .from(chessPiecesTable)
      .where(
        and(
          eq(chessPiecesTable.game_id, gameId),
          eq(chessPiecesTable.file, 0),
          eq(chessPiecesTable.rank, 7),
          eq(chessPiecesTable.color, 'black'),
          eq(chessPiecesTable.is_captured, true)
        )
      )
      .execute();

    expect(capturedPieces).toHaveLength(1);

    // Verify move recorded capture
    const moves = await db.select()
      .from(chessMovesTable)
      .where(eq(chessMovesTable.game_id, gameId))
      .execute();

    expect(moves[0].captured_piece_id).toBe(capturedPieces[0].id);
  });

  it('should handle pawn promotion', async () => {
    const gameId = await createTestGame();

    // Create a white pawn on the 7th rank (6 in 0-indexed) ready for promotion
    // Remove the existing white pawn first
    await db.update(chessPiecesTable)
      .set({ is_captured: true })
      .where(
        and(
          eq(chessPiecesTable.game_id, gameId),
          eq(chessPiecesTable.piece_type, 'pawn'),
          eq(chessPiecesTable.color, 'white')
        )
      )
      .execute();

    // Add a new pawn on the 7th rank in a different file
    const pawnResult = await db.insert(chessPiecesTable)
      .values({
        game_id: gameId,
        piece_type: 'pawn',
        color: 'white',
        file: 3, // Different file to avoid the black king
        rank: 6, // 7th rank (0-indexed)
        has_moved: true,
        is_captured: false
      })
      .returning()
      .execute();

    const input: MakeMoveInput = {
      game_id: gameId,
      from_file: 3,
      from_rank: 6,
      to_file: 3,
      to_rank: 7,
      promotion_piece_type: 'queen'
    };

    const result = await makeMove(input);

    // Debug: log the result if it fails
    if (!result.success) {
      console.log('Promotion failed with error:', result.error);
    }

    expect(result.success).toBe(true);

    // Verify piece was promoted
    const promotedPieces = await db.select()
      .from(chessPiecesTable)
      .where(
        and(
          eq(chessPiecesTable.game_id, gameId),
          eq(chessPiecesTable.file, 3),
          eq(chessPiecesTable.rank, 7),
          eq(chessPiecesTable.color, 'white'),
          eq(chessPiecesTable.is_captured, false)
        )
      )
      .execute();

    expect(promotedPieces).toHaveLength(1);
    expect(promotedPieces[0].piece_type).toBe('queen');

    // Verify move recorded promotion
    const moves = await db.select()
      .from(chessMovesTable)
      .where(eq(chessMovesTable.game_id, gameId))
      .execute();

    expect(moves[0].promotion_piece_type).toBe('queen');
  });

  it('should reject invalid moves', async () => {
    const gameId = await createTestGame();

    const input: MakeMoveInput = {
      game_id: gameId,
      from_file: 4,
      from_rank: 1,
      to_file: 4,
      to_rank: 4 // Pawn can't move 3 squares
    };

    const result = await makeMove(input);

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/invalid move/i);

    // Verify no move was recorded
    const moves = await db.select()
      .from(chessMovesTable)
      .where(eq(chessMovesTable.game_id, gameId))
      .execute();

    expect(moves).toHaveLength(0);
  });

  it('should reject moves when not player turn', async () => {
    const gameId = await createTestGame();

    const input: MakeMoveInput = {
      game_id: gameId,
      from_file: 4,  // Black pawn
      from_rank: 6,
      to_file: 4,
      to_rank: 5
    };

    const result = await makeMove(input);

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/not your turn/i);
  });

  it('should reject moves from empty squares', async () => {
    const gameId = await createTestGame();

    const input: MakeMoveInput = {
      game_id: gameId,
      from_file: 3,  // Empty square
      from_rank: 3,
      to_file: 3,
      to_rank: 4
    };

    const result = await makeMove(input);

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/no piece found/i);
  });

  it('should reject moves to capture own pieces', async () => {
    const gameId = await createTestGame();

    const input: MakeMoveInput = {
      game_id: gameId,
      from_file: 0,  // White rook
      from_rank: 0,
      to_file: 4,    // White king position
      to_rank: 0
    };

    const result = await makeMove(input);

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/cannot capture your own piece/i);
  });

  it('should reject moves for non-existent games', async () => {
    const input: MakeMoveInput = {
      game_id: 999,
      from_file: 4,
      from_rank: 1,
      to_file: 4,
      to_rank: 2
    };

    const result = await makeMove(input);

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/game not found/i);
  });
});
