
import { z } from 'zod';

// Chess piece types
export const pieceTypeSchema = z.enum(['pawn', 'rook', 'knight', 'bishop', 'queen', 'king']);
export type PieceType = z.infer<typeof pieceTypeSchema>;

// Chess piece colors
export const pieceColorSchema = z.enum(['white', 'black']);
export type PieceColor = z.infer<typeof pieceColorSchema>;

// Game status
export const gameStatusSchema = z.enum(['active', 'check', 'checkmate', 'stalemate', 'draw']);
export type GameStatus = z.infer<typeof gameStatusSchema>;

// Chess position (file and rank)
export const positionSchema = z.object({
  file: z.number().int().min(0).max(7), // 0-7 representing a-h
  rank: z.number().int().min(0).max(7)  // 0-7 representing 1-8
});
export type Position = z.infer<typeof positionSchema>;

// Chess piece schema
export const chessPieceSchema = z.object({
  id: z.number(),
  game_id: z.number(),
  piece_type: pieceTypeSchema,
  color: pieceColorSchema,
  file: z.number().int().min(0).max(7),
  rank: z.number().int().min(0).max(7),
  has_moved: z.boolean(),
  is_captured: z.boolean(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});
export type ChessPiece = z.infer<typeof chessPieceSchema>;

// Chess game schema
export const chessGameSchema = z.object({
  id: z.number(),
  current_turn: pieceColorSchema,
  status: gameStatusSchema,
  move_count: z.number().int().nonnegative(),
  en_passant_target: z.string().nullable(), // e.g., "e3" or null
  castling_rights: z.string(), // e.g., "KQkq" for all rights available
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});
export type ChessGame = z.infer<typeof chessGameSchema>;

// Chess move schema
export const chessMoveSchema = z.object({
  id: z.number(),
  game_id: z.number(),
  piece_id: z.number(),
  from_file: z.number().int().min(0).max(7),
  from_rank: z.number().int().min(0).max(7),
  to_file: z.number().int().min(0).max(7),
  to_rank: z.number().int().min(0).max(7),
  captured_piece_id: z.number().nullable(),
  is_castling: z.boolean(),
  is_en_passant: z.boolean(),
  promotion_piece_type: pieceTypeSchema.nullable(),
  move_notation: z.string(), // Standard algebraic notation
  created_at: z.coerce.date()
});
export type ChessMove = z.infer<typeof chessMoveSchema>;

// Input schemas for creating/updating
export const createGameInputSchema = z.object({
  // No input needed - will create with default starting position
});
export type CreateGameInput = z.infer<typeof createGameInputSchema>;

export const makeMoveInputSchema = z.object({
  game_id: z.number(),
  from_file: z.number().int().min(0).max(7),
  from_rank: z.number().int().min(0).max(7),
  to_file: z.number().int().min(0).max(7),
  to_rank: z.number().int().min(0).max(7),
  promotion_piece_type: pieceTypeSchema.optional() // Only for pawn promotion
});
export type MakeMoveInput = z.infer<typeof makeMoveInputSchema>;

export const getGameInputSchema = z.object({
  game_id: z.number()
});
export type GetGameInput = z.infer<typeof getGameInputSchema>;

export const restartGameInputSchema = z.object({
  game_id: z.number()
});
export type RestartGameInput = z.infer<typeof restartGameInputSchema>;

// Response schemas
export const gameStateSchema = z.object({
  game: chessGameSchema,
  pieces: z.array(chessPieceSchema),
  moves: z.array(chessMoveSchema),
  legal_moves: z.array(z.object({
    from: positionSchema,
    to: positionSchema,
    is_castling: z.boolean(),
    is_en_passant: z.boolean(),
    can_promote: z.boolean()
  }))
});
export type GameState = z.infer<typeof gameStateSchema>;

export const moveResultSchema = z.object({
  success: z.boolean(),
  game_state: gameStateSchema.optional(),
  error: z.string().optional()
});
export type MoveResult = z.infer<typeof moveResultSchema>;
