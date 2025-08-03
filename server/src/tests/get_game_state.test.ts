
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { chessGamesTable, chessPiecesTable, chessMovesTable } from '../db/schema';
import { type GetGameInput } from '../schema';
import { getGameState } from '../handlers/get_game_state';
import { eq } from 'drizzle-orm';

// Test input
const testInput: GetGameInput = {
  game_id: 1
};

describe('getGameState', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should get complete game state', async () => {
    // Create test game
    const gameResult = await db.insert(chessGamesTable)
      .values({
        current_turn: 'white',
        status: 'active',
        move_count: 5,
        en_passant_target: 'e3',
        castling_rights: 'Kq'
      })
      .returning()
      .execute();

    const gameId = gameResult[0].id;

    // Create test pieces
    await db.insert(chessPiecesTable)
      .values([
        {
          game_id: gameId,
          piece_type: 'king',
          color: 'white',
          file: 4,
          rank: 0,
          has_moved: true,
          is_captured: false
        },
        {
          game_id: gameId,
          piece_type: 'pawn',
          color: 'black',
          file: 2,
          rank: 6,
          has_moved: false,
          is_captured: true
        }
      ])
      .execute();

    // Create test move
    const pieceResult = await db.select()
      .from(chessPiecesTable)
      .where(eq(chessPiecesTable.game_id, gameId))
      .execute();

    await db.insert(chessMovesTable)
      .values({
        game_id: gameId,
        piece_id: pieceResult[0].id,
        from_file: 4,
        from_rank: 1,
        to_file: 4,
        to_rank: 2,
        captured_piece_id: null,
        is_castling: false,
        is_en_passant: false,
        promotion_piece_type: null,
        move_notation: 'e4'
      })
      .execute();

    const result = await getGameState({ game_id: gameId });

    // Validate game data
    expect(result.game.id).toEqual(gameId);
    expect(result.game.current_turn).toEqual('white');
    expect(result.game.status).toEqual('active');
    expect(result.game.move_count).toEqual(5);
    expect(result.game.en_passant_target).toEqual('e3');
    expect(result.game.castling_rights).toEqual('Kq');
    expect(result.game.created_at).toBeInstanceOf(Date);
    expect(result.game.updated_at).toBeInstanceOf(Date);

    // Validate pieces data
    expect(result.pieces).toHaveLength(2);
    expect(result.pieces[0].piece_type).toEqual('king');
    expect(result.pieces[0].color).toEqual('white');
    expect(result.pieces[0].file).toEqual(4);
    expect(result.pieces[0].rank).toEqual(0);
    expect(result.pieces[0].has_moved).toEqual(true);
    expect(result.pieces[0].is_captured).toEqual(false);

    expect(result.pieces[1].piece_type).toEqual('pawn');
    expect(result.pieces[1].color).toEqual('black');
    expect(result.pieces[1].is_captured).toEqual(true);

    // Validate moves data
    expect(result.moves).toHaveLength(1);
    expect(result.moves[0].from_file).toEqual(4);
    expect(result.moves[0].from_rank).toEqual(1);
    expect(result.moves[0].to_file).toEqual(4);
    expect(result.moves[0].to_rank).toEqual(2);
    expect(result.moves[0].move_notation).toEqual('e4');
    expect(result.moves[0].created_at).toBeInstanceOf(Date);

    // Validate legal moves (currently empty)
    expect(result.legal_moves).toEqual([]);
  });

  it('should throw error for non-existent game', async () => {
    await expect(getGameState({ game_id: 999 }))
      .rejects.toThrow(/Game with id 999 not found/i);
  });

  it('should handle game with no pieces or moves', async () => {
    // Create minimal game
    const gameResult = await db.insert(chessGamesTable)
      .values({})
      .returning()
      .execute();

    const gameId = gameResult[0].id;

    const result = await getGameState({ game_id: gameId });

    // Should return game with empty pieces and moves arrays
    expect(result.game.id).toEqual(gameId);
    expect(result.game.current_turn).toEqual('white');
    expect(result.game.status).toEqual('active');
    expect(result.game.move_count).toEqual(0);
    expect(result.game.castling_rights).toEqual('KQkq');
    expect(result.pieces).toEqual([]);
    expect(result.moves).toEqual([]);
    expect(result.legal_moves).toEqual([]);
  });

  it('should return all data for game with multiple pieces and moves', async () => {
    // Create game
    const gameResult = await db.insert(chessGamesTable)
      .values({
        current_turn: 'black',
        status: 'check',
        move_count: 10
      })
      .returning()
      .execute();

    const gameId = gameResult[0].id;

    // Create multiple pieces
    const pieceResults = await db.insert(chessPiecesTable)
      .values([
        {
          game_id: gameId,
          piece_type: 'king',
          color: 'white',
          file: 0,
          rank: 0,
          has_moved: false,
          is_captured: false
        },
        {
          game_id: gameId,
          piece_type: 'queen',
          color: 'black',
          file: 7,
          rank: 7,
          has_moved: true,
          is_captured: false
        },
        {
          game_id: gameId,
          piece_type: 'rook',
          color: 'white',
          file: 3,
          rank: 4,
          has_moved: true,
          is_captured: true
        }
      ])
      .returning()
      .execute();

    // Create multiple moves
    await db.insert(chessMovesTable)
      .values([
        {
          game_id: gameId,
          piece_id: pieceResults[0].id,
          from_file: 0,
          from_rank: 1,
          to_file: 0,
          to_rank: 2,
          captured_piece_id: null,
          is_castling: false,
          is_en_passant: false,
          promotion_piece_type: null,
          move_notation: 'a3'
        },
        {
          game_id: gameId,
          piece_id: pieceResults[1].id,
          from_file: 7,
          from_rank: 6,
          to_file: 7,
          to_rank: 5,
          captured_piece_id: pieceResults[2].id,
          is_castling: false,
          is_en_passant: false,
          promotion_piece_type: null,
          move_notation: 'Qxh6'
        }
      ])
      .execute();

    const result = await getGameState({ game_id: gameId });

    // Validate complete state
    expect(result.game.current_turn).toEqual('black');
    expect(result.game.status).toEqual('check');
    expect(result.game.move_count).toEqual(10);
    expect(result.pieces).toHaveLength(3);
    expect(result.moves).toHaveLength(2);

    // Check that captured piece is included in pieces
    const capturedPiece = result.pieces.find(p => p.is_captured);
    expect(capturedPiece).toBeDefined();
    expect(capturedPiece?.piece_type).toEqual('rook');

    // Check that move with capture is recorded correctly
    const captureMove = result.moves.find(m => m.captured_piece_id !== null);
    expect(captureMove).toBeDefined();
    expect(captureMove?.move_notation).toEqual('Qxh6');
  });
});
