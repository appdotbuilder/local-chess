
import { serial, text, pgTable, timestamp, integer, boolean, pgEnum } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const pieceTypeEnum = pgEnum('piece_type', ['pawn', 'rook', 'knight', 'bishop', 'queen', 'king']);
export const pieceColorEnum = pgEnum('piece_color', ['white', 'black']);
export const gameStatusEnum = pgEnum('game_status', ['active', 'check', 'checkmate', 'stalemate', 'draw']);

// Chess games table
export const chessGamesTable = pgTable('chess_games', {
  id: serial('id').primaryKey(),
  current_turn: pieceColorEnum('current_turn').notNull().default('white'),
  status: gameStatusEnum('status').notNull().default('active'),
  move_count: integer('move_count').notNull().default(0),
  en_passant_target: text('en_passant_target'), // Nullable - e.g., "e3" or null
  castling_rights: text('castling_rights').notNull().default('KQkq'), // Castling availability
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Chess pieces table
export const chessPiecesTable = pgTable('chess_pieces', {
  id: serial('id').primaryKey(),
  game_id: integer('game_id').notNull().references(() => chessGamesTable.id),
  piece_type: pieceTypeEnum('piece_type').notNull(),
  color: pieceColorEnum('color').notNull(),
  file: integer('file').notNull(), // 0-7 representing a-h
  rank: integer('rank').notNull(), // 0-7 representing 1-8
  has_moved: boolean('has_moved').notNull().default(false),
  is_captured: boolean('is_captured').notNull().default(false),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Chess moves table
export const chessMovesTable = pgTable('chess_moves', {
  id: serial('id').primaryKey(),
  game_id: integer('game_id').notNull().references(() => chessGamesTable.id),
  piece_id: integer('piece_id').notNull().references(() => chessPiecesTable.id),
  from_file: integer('from_file').notNull(),
  from_rank: integer('from_rank').notNull(),
  to_file: integer('to_file').notNull(),
  to_rank: integer('to_rank').notNull(),
  captured_piece_id: integer('captured_piece_id').references(() => chessPiecesTable.id),
  is_castling: boolean('is_castling').notNull().default(false),
  is_en_passant: boolean('is_en_passant').notNull().default(false),
  promotion_piece_type: pieceTypeEnum('promotion_piece_type'),
  move_notation: text('move_notation').notNull(), // Standard algebraic notation
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Relations
export const chessGamesRelations = relations(chessGamesTable, ({ many }) => ({
  pieces: many(chessPiecesTable),
  moves: many(chessMovesTable)
}));

export const chessPiecesRelations = relations(chessPiecesTable, ({ one, many }) => ({
  game: one(chessGamesTable, {
    fields: [chessPiecesTable.game_id],
    references: [chessGamesTable.id]
  }),
  moves: many(chessMovesTable, { relationName: 'piece_moves' }),
  captured_by_moves: many(chessMovesTable, { relationName: 'captured_piece' })
}));

export const chessMovesRelations = relations(chessMovesTable, ({ one }) => ({
  game: one(chessGamesTable, {
    fields: [chessMovesTable.game_id],
    references: [chessGamesTable.id]
  }),
  piece: one(chessPiecesTable, {
    fields: [chessMovesTable.piece_id],
    references: [chessPiecesTable.id],
    relationName: 'piece_moves'
  }),
  captured_piece: one(chessPiecesTable, {
    fields: [chessMovesTable.captured_piece_id],
    references: [chessPiecesTable.id],
    relationName: 'captured_piece'
  })
}));

// TypeScript types
export type ChessGame = typeof chessGamesTable.$inferSelect;
export type NewChessGame = typeof chessGamesTable.$inferInsert;
export type ChessPiece = typeof chessPiecesTable.$inferSelect;
export type NewChessPiece = typeof chessPiecesTable.$inferInsert;
export type ChessMove = typeof chessMovesTable.$inferSelect;
export type NewChessMove = typeof chessMovesTable.$inferInsert;

// Export all tables for proper query building
export const tables = {
  chessGames: chessGamesTable,
  chessPieces: chessPiecesTable,
  chessMoves: chessMovesTable
};
