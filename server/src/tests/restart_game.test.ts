
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { chessGamesTable, chessPiecesTable, chessMovesTable } from '../db/schema';
import { type RestartGameInput } from '../schema';
import { restartGame } from '../handlers/restart_game';
import { eq } from 'drizzle-orm';

describe('restartGame', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should restart an existing game', async () => {
    // Create a game first
    const gameResult = await db.insert(chessGamesTable)
      .values({
        current_turn: 'black',
        status: 'check',
        move_count: 15,
        en_passant_target: 'e3',
        castling_rights: 'kq'
      })
      .returning()
      .execute();

    const gameId = gameResult[0].id;

    // Add some pieces in non-starting positions
    await db.insert(chessPiecesTable)
      .values([
        {
          game_id: gameId,
          piece_type: 'king',
          color: 'white',
          file: 4,
          rank: 4, // Not starting position
          has_moved: true,
          is_captured: false
        },
        {
          game_id: gameId,
          piece_type: 'pawn',
          color: 'black',
          file: 0,
          rank: 0, // Wrong position
          has_moved: true,
          is_captured: true
        }
      ])
      .execute();

    // Add some moves
    const piecesForMoves = await db.select()
      .from(chessPiecesTable)
      .where(eq(chessPiecesTable.game_id, gameId))
      .execute();

    await db.insert(chessMovesTable)
      .values({
        game_id: gameId,
        piece_id: piecesForMoves[0].id,
        from_file: 4,
        from_rank: 0,
        to_file: 4,
        to_rank: 1,
        is_castling: false,
        is_en_passant: false,
        move_notation: 'e2'
      })
      .execute();

    const input: RestartGameInput = { game_id: gameId };

    // Restart the game
    const result = await restartGame(input);

    // Verify game state is reset
    expect(result.id).toEqual(gameId);
    expect(result.current_turn).toEqual('white');
    expect(result.status).toEqual('active');
    expect(result.move_count).toEqual(0);
    expect(result.en_passant_target).toBeNull();
    expect(result.castling_rights).toEqual('KQkq');
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should reset all pieces to starting positions', async () => {
    // Create a game
    const gameResult = await db.insert(chessGamesTable)
      .values({})
      .returning()
      .execute();

    const gameId = gameResult[0].id;

    // Add pieces in wrong positions
    await db.insert(chessPiecesTable)
      .values([
        {
          game_id: gameId,
          piece_type: 'king',
          color: 'white',
          file: 3,
          rank: 3,
          has_moved: true,
          is_captured: false
        }
      ])
      .execute();

    const input: RestartGameInput = { game_id: gameId };

    // Restart the game
    await restartGame(input);

    // Verify pieces are in starting positions
    const pieces = await db.select()
      .from(chessPiecesTable)
      .where(eq(chessPiecesTable.game_id, gameId))
      .execute();

    // Should have 32 pieces total
    expect(pieces).toHaveLength(32);

    // Check some specific starting positions
    const whiteKing = pieces.find(p => p.piece_type === 'king' && p.color === 'white');
    expect(whiteKing).toBeDefined();
    expect(whiteKing!.file).toEqual(4);
    expect(whiteKing!.rank).toEqual(0);
    expect(whiteKing!.has_moved).toBe(false);
    expect(whiteKing!.is_captured).toBe(false);

    const blackQueen = pieces.find(p => p.piece_type === 'queen' && p.color === 'black');
    expect(blackQueen).toBeDefined();
    expect(blackQueen!.file).toEqual(3);
    expect(blackQueen!.rank).toEqual(7);
    expect(blackQueen!.has_moved).toBe(false);
    expect(blackQueen!.is_captured).toBe(false);

    // Check pawns are in correct positions
    const whitePawns = pieces.filter(p => p.piece_type === 'pawn' && p.color === 'white');
    expect(whitePawns).toHaveLength(8);
    whitePawns.forEach(pawn => {
      expect(pawn.rank).toEqual(1);
      expect(pawn.file).toBeGreaterThanOrEqual(0);
      expect(pawn.file).toBeLessThanOrEqual(7);
      expect(pawn.has_moved).toBe(false);
      expect(pawn.is_captured).toBe(false);
    });

    const blackPawns = pieces.filter(p => p.piece_type === 'pawn' && p.color === 'black');
    expect(blackPawns).toHaveLength(8);
    blackPawns.forEach(pawn => {
      expect(pawn.rank).toEqual(6);
      expect(pawn.file).toBeGreaterThanOrEqual(0);
      expect(pawn.file).toBeLessThanOrEqual(7);
      expect(pawn.has_moved).toBe(false);
      expect(pawn.is_captured).toBe(false);
    });
  });

  it('should clear all moves from the game', async () => {
    // Create a game
    const gameResult = await db.insert(chessGamesTable)
      .values({})
      .returning()
      .execute();

    const gameId = gameResult[0].id;

    // Add pieces
    const pieceResult = await db.insert(chessPiecesTable)
      .values({
        game_id: gameId,
        piece_type: 'pawn',
        color: 'white',
        file: 0,
        rank: 1,
        has_moved: false,
        is_captured: false
      })
      .returning()
      .execute();

    // Add some moves
    await db.insert(chessMovesTable)
      .values([
        {
          game_id: gameId,
          piece_id: pieceResult[0].id,
          from_file: 0,
          from_rank: 1,
          to_file: 0,
          to_rank: 2,
          is_castling: false,
          is_en_passant: false,
          move_notation: 'a3'
        },
        {
          game_id: gameId,
          piece_id: pieceResult[0].id,
          from_file: 0,
          from_rank: 2,
          to_file: 0,
          to_rank: 3,
          is_castling: false,
          is_en_passant: false,
          move_notation: 'a4'
        }
      ])
      .execute();

    const input: RestartGameInput = { game_id: gameId };

    // Restart the game
    await restartGame(input);

    // Verify all moves are cleared
    const moves = await db.select()
      .from(chessMovesTable)
      .where(eq(chessMovesTable.game_id, gameId))
      .execute();

    expect(moves).toHaveLength(0);
  });

  it('should throw error for non-existent game', async () => {
    const input: RestartGameInput = { game_id: 999 };

    await expect(restartGame(input)).rejects.toThrow(/Game with id 999 not found/i);
  });

  it('should preserve game ID and creation timestamp', async () => {
    // Create a game
    const gameResult = await db.insert(chessGamesTable)
      .values({
        current_turn: 'black',
        status: 'checkmate',
        move_count: 50
      })
      .returning()
      .execute();

    const originalGame = gameResult[0];
    const input: RestartGameInput = { game_id: originalGame.id };

    // Restart the game
    const result = await restartGame(input);

    // Verify ID and created_at are preserved
    expect(result.id).toEqual(originalGame.id);
    expect(result.created_at).toEqual(originalGame.created_at);
    
    // Verify updated_at is changed
    expect(result.updated_at.getTime()).toBeGreaterThan(originalGame.updated_at.getTime());
  });
});
