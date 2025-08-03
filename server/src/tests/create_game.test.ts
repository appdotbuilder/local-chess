
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { chessGamesTable, chessPiecesTable } from '../db/schema';
import { type CreateGameInput } from '../schema';
import { createGame } from '../handlers/create_game';
import { eq } from 'drizzle-orm';

const testInput: CreateGameInput = {};

describe('createGame', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a game with default values', async () => {
    const result = await createGame(testInput);

    // Verify game properties
    expect(result.id).toBeDefined();
    expect(result.current_turn).toEqual('white');
    expect(result.status).toEqual('active');
    expect(result.move_count).toEqual(0);
    expect(result.en_passant_target).toBeNull();
    expect(result.castling_rights).toEqual('KQkq');
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save game to database', async () => {
    const result = await createGame(testInput);

    const games = await db.select()
      .from(chessGamesTable)
      .where(eq(chessGamesTable.id, result.id))
      .execute();

    expect(games).toHaveLength(1);
    expect(games[0].current_turn).toEqual('white');
    expect(games[0].status).toEqual('active');
    expect(games[0].move_count).toEqual(0);
    expect(games[0].castling_rights).toEqual('KQkq');
  });

  it('should create all 32 pieces in starting positions', async () => {
    const result = await createGame(testInput);

    const pieces = await db.select()
      .from(chessPiecesTable)
      .where(eq(chessPiecesTable.game_id, result.id))
      .execute();

    // Should have exactly 32 pieces
    expect(pieces).toHaveLength(32);

    // Count pieces by color
    const whitePieces = pieces.filter(p => p.color === 'white');
    const blackPieces = pieces.filter(p => p.color === 'black');
    expect(whitePieces).toHaveLength(16);
    expect(blackPieces).toHaveLength(16);

    // Verify all pieces are not moved and not captured
    pieces.forEach(piece => {
      expect(piece.has_moved).toBe(false);
      expect(piece.is_captured).toBe(false);
    });
  });

  it('should place white pieces on correct ranks', async () => {
    const result = await createGame(testInput);

    const whitePieces = await db.select()
      .from(chessPiecesTable)
      .where(eq(chessPiecesTable.game_id, result.id))
      .execute()
      .then(pieces => pieces.filter(p => p.color === 'white'));

    // White back rank pieces (rank 0)
    const whiteBackRank = whitePieces.filter(p => p.rank === 0);
    expect(whiteBackRank).toHaveLength(8);
    
    // Check specific piece positions on back rank
    const whiteKing = whiteBackRank.find(p => p.piece_type === 'king');
    expect(whiteKing).toBeDefined();
    expect(whiteKing!.file).toEqual(4); // King on e-file (file 4)
    
    const whiteQueen = whiteBackRank.find(p => p.piece_type === 'queen');
    expect(whiteQueen).toBeDefined();
    expect(whiteQueen!.file).toEqual(3); // Queen on d-file (file 3)

    // White pawns (rank 1)
    const whitePawns = whitePieces.filter(p => p.piece_type === 'pawn');
    expect(whitePawns).toHaveLength(8);
    whitePawns.forEach(pawn => {
      expect(pawn.rank).toEqual(1);
    });
  });

  it('should place black pieces on correct ranks', async () => {
    const result = await createGame(testInput);

    const blackPieces = await db.select()
      .from(chessPiecesTable)
      .where(eq(chessPiecesTable.game_id, result.id))
      .execute()
      .then(pieces => pieces.filter(p => p.color === 'black'));

    // Black pawns (rank 6)
    const blackPawns = blackPieces.filter(p => p.piece_type === 'pawn');
    expect(blackPawns).toHaveLength(8);
    blackPawns.forEach(pawn => {
      expect(pawn.rank).toEqual(6);
    });

    // Black back rank pieces (rank 7)
    const blackBackRank = blackPieces.filter(p => p.rank === 7);
    expect(blackBackRank).toHaveLength(8);
    
    // Check specific piece positions on back rank
    const blackKing = blackBackRank.find(p => p.piece_type === 'king');
    expect(blackKing).toBeDefined();
    expect(blackKing!.file).toEqual(4); // King on e-file (file 4)
    
    const blackQueen = blackBackRank.find(p => p.piece_type === 'queen');
    expect(blackQueen).toBeDefined();
    expect(blackQueen!.file).toEqual(3); // Queen on d-file (file 3)
  });

  it('should create correct piece types for each color', async () => {
    const result = await createGame(testInput);

    const pieces = await db.select()
      .from(chessPiecesTable)
      .where(eq(chessPiecesTable.game_id, result.id))
      .execute();

    // Test piece counts by type for each color
    const whitePieces = pieces.filter(p => p.color === 'white');
    const blackPieces = pieces.filter(p => p.color === 'black');

    // Each color should have the same piece distribution
    for (const colorPieces of [whitePieces, blackPieces]) {
      expect(colorPieces.filter(p => p.piece_type === 'pawn')).toHaveLength(8);
      expect(colorPieces.filter(p => p.piece_type === 'rook')).toHaveLength(2);
      expect(colorPieces.filter(p => p.piece_type === 'knight')).toHaveLength(2);
      expect(colorPieces.filter(p => p.piece_type === 'bishop')).toHaveLength(2);
      expect(colorPieces.filter(p => p.piece_type === 'queen')).toHaveLength(1);
      expect(colorPieces.filter(p => p.piece_type === 'king')).toHaveLength(1);
    }
  });
});
