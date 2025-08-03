
import { db } from '../db';
import { chessGamesTable, chessPiecesTable } from '../db/schema';
import { type GetGameInput } from '../schema';
import { eq, and } from 'drizzle-orm';

interface LegalMove {
  from: { file: number; rank: number };
  to: { file: number; rank: number };
  is_castling: boolean;
  is_en_passant: boolean;
  can_promote: boolean;
}

interface Piece {
  id: number;
  piece_type: string;
  color: string;
  file: number;
  rank: number;
  has_moved: boolean;
}

export async function getLegalMoves(input: GetGameInput): Promise<LegalMove[]> {
  try {
    // Get game state
    const game = await db.select()
      .from(chessGamesTable)
      .where(eq(chessGamesTable.id, input.game_id))
      .execute();

    if (game.length === 0) {
      throw new Error('Game not found');
    }

    const gameState = game[0];
    
    // If game is not active, no legal moves
    if (gameState.status !== 'active' && gameState.status !== 'check') {
      return [];
    }

    // Get all pieces for the game
    const pieces = await db.select()
      .from(chessPiecesTable)
      .where(and(
        eq(chessPiecesTable.game_id, input.game_id),
        eq(chessPiecesTable.is_captured, false)
      ))
      .execute();

    const currentPlayer = gameState.current_turn;
    const playerPieces = pieces.filter(piece => piece.color === currentPlayer);
    const allPieces = pieces;

    const legalMoves: LegalMove[] = [];

    // Generate moves for each piece belonging to current player
    for (const piece of playerPieces) {
      const pieceMoves = generatePieceMoves(piece, allPieces, gameState);
      
      // Filter out moves that would put/leave king in check
      const validMoves = pieceMoves.filter(move => 
        !wouldBeInCheck(piece, move, allPieces, currentPlayer, gameState)
      );

      legalMoves.push(...validMoves);
    }

    return legalMoves;
  } catch (error) {
    console.error('Get legal moves failed:', error);
    throw error;
  }
}

function generatePieceMoves(piece: Piece, allPieces: Piece[], gameState: any): LegalMove[] {
  const moves: LegalMove[] = [];
  const { file, rank, piece_type, color } = piece;

  switch (piece_type) {
    case 'pawn':
      moves.push(...generatePawnMoves(piece, allPieces, gameState));
      break;
    case 'rook':
      moves.push(...generateRookMoves(piece, allPieces));
      break;
    case 'knight':
      moves.push(...generateKnightMoves(piece, allPieces));
      break;
    case 'bishop':
      moves.push(...generateBishopMoves(piece, allPieces));
      break;
    case 'queen':
      moves.push(...generateQueenMoves(piece, allPieces));
      break;
    case 'king':
      moves.push(...generateKingMoves(piece, allPieces, gameState));
      break;
  }

  return moves;
}

function generatePawnMoves(piece: Piece, allPieces: Piece[], gameState: any): LegalMove[] {
  const moves: LegalMove[] = [];
  const { file, rank, color } = piece;
  const direction = color === 'white' ? 1 : -1;
  const startRank = color === 'white' ? 1 : 6;
  const promotionRank = color === 'white' ? 7 : 0;

  // Forward move
  const oneSquareForward = rank + direction;
  if (oneSquareForward >= 0 && oneSquareForward <= 7) {
    if (!isPieceAt(file, oneSquareForward, allPieces)) {
      const canPromote = oneSquareForward === promotionRank;
      moves.push({
        from: { file, rank },
        to: { file, rank: oneSquareForward },
        is_castling: false,
        is_en_passant: false,
        can_promote: canPromote
      });

      // Two squares forward from starting position
      if (rank === startRank) {
        const twoSquaresForward = rank + (2 * direction);
        if (twoSquaresForward >= 0 && twoSquaresForward <= 7 && !isPieceAt(file, twoSquaresForward, allPieces)) {
          moves.push({
            from: { file, rank },
            to: { file, rank: twoSquaresForward },
            is_castling: false,
            is_en_passant: false,
            can_promote: false
          });
        }
      }
    }
  }

  // Captures
  for (const captureFile of [file - 1, file + 1]) {
    if (captureFile >= 0 && captureFile <= 7 && oneSquareForward >= 0 && oneSquareForward <= 7) {
      const targetPiece = getPieceAt(captureFile, oneSquareForward, allPieces);
      if (targetPiece && targetPiece.color !== color) {
        const canPromote = oneSquareForward === promotionRank;
        moves.push({
          from: { file, rank },
          to: { file: captureFile, rank: oneSquareForward },
          is_castling: false,
          is_en_passant: false,
          can_promote: canPromote
        });
      }
    }
  }

  // En passant
  if (gameState.en_passant_target) {
    const enPassantFile = gameState.en_passant_target.charCodeAt(0) - 97; // 'a' = 0
    const enPassantRank = parseInt(gameState.en_passant_target[1]) - 1; // '1' = 0
    
    if (Math.abs(file - enPassantFile) === 1 && rank + direction === enPassantRank) {
      moves.push({
        from: { file, rank },
        to: { file: enPassantFile, rank: enPassantRank },
        is_castling: false,
        is_en_passant: true,
        can_promote: false
      });
    }
  }

  return moves;
}

function generateRookMoves(piece: Piece, allPieces: Piece[]): LegalMove[] {
  const moves: LegalMove[] = [];
  const { file, rank, color } = piece;

  // Horizontal and vertical directions
  const directions = [
    [0, 1], [0, -1], [1, 0], [-1, 0]
  ];

  for (const [dFile, dRank] of directions) {
    for (let i = 1; i < 8; i++) {
      const newFile = file + (dFile * i);
      const newRank = rank + (dRank * i);

      if (newFile < 0 || newFile > 7 || newRank < 0 || newRank > 7) break;

      const targetPiece = getPieceAt(newFile, newRank, allPieces);
      if (targetPiece) {
        if (targetPiece.color !== color) {
          moves.push({
            from: { file, rank },
            to: { file: newFile, rank: newRank },
            is_castling: false,
            is_en_passant: false,
            can_promote: false
          });
        }
        break; // Cannot move past any piece
      }

      moves.push({
        from: { file, rank },
        to: { file: newFile, rank: newRank },
        is_castling: false,
        is_en_passant: false,
        can_promote: false
      });
    }
  }

  return moves;
}

function generateKnightMoves(piece: Piece, allPieces: Piece[]): LegalMove[] {
  const moves: LegalMove[] = [];
  const { file, rank, color } = piece;

  const knightMoves = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1]
  ];

  for (const [dFile, dRank] of knightMoves) {
    const newFile = file + dFile;
    const newRank = rank + dRank;

    if (newFile >= 0 && newFile <= 7 && newRank >= 0 && newRank <= 7) {
      const targetPiece = getPieceAt(newFile, newRank, allPieces);
      if (!targetPiece || targetPiece.color !== color) {
        moves.push({
          from: { file, rank },
          to: { file: newFile, rank: newRank },
          is_castling: false,
          is_en_passant: false,
          can_promote: false
        });
      }
    }
  }

  return moves;
}

function generateBishopMoves(piece: Piece, allPieces: Piece[]): LegalMove[] {
  const moves: LegalMove[] = [];
  const { file, rank, color } = piece;

  // Diagonal directions
  const directions = [
    [1, 1], [1, -1], [-1, 1], [-1, -1]
  ];

  for (const [dFile, dRank] of directions) {
    for (let i = 1; i < 8; i++) {
      const newFile = file + (dFile * i);
      const newRank = rank + (dRank * i);

      if (newFile < 0 || newFile > 7 || newRank < 0 || newRank > 7) break;

      const targetPiece = getPieceAt(newFile, newRank, allPieces);
      if (targetPiece) {
        if (targetPiece.color !== color) {
          moves.push({
            from: { file, rank },
            to: { file: newFile, rank: newRank },
            is_castling: false,
            is_en_passant: false,
            can_promote: false
          });
        }
        break;
      }

      moves.push({
        from: { file, rank },
        to: { file: newFile, rank: newRank },
        is_castling: false,
        is_en_passant: false,
        can_promote: false
      });
    }
  }

  return moves;
}

function generateQueenMoves(piece: Piece, allPieces: Piece[]): LegalMove[] {
  // Queen moves like both rook and bishop
  return [
    ...generateRookMoves(piece, allPieces),
    ...generateBishopMoves(piece, allPieces)
  ];
}

function generateKingMoves(piece: Piece, allPieces: Piece[], gameState: any): LegalMove[] {
  const moves: LegalMove[] = [];
  const { file, rank, color } = piece;

  // Regular king moves (one square in any direction)
  const directions = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],           [0, 1],
    [1, -1],  [1, 0],  [1, 1]
  ];

  for (const [dFile, dRank] of directions) {
    const newFile = file + dFile;
    const newRank = rank + dRank;

    if (newFile >= 0 && newFile <= 7 && newRank >= 0 && newRank <= 7) {
      const targetPiece = getPieceAt(newFile, newRank, allPieces);
      if (!targetPiece || targetPiece.color !== color) {
        moves.push({
          from: { file, rank },
          to: { file: newFile, rank: newRank },
          is_castling: false,
          is_en_passant: false,
          can_promote: false
        });
      }
    }
  }

  // Castling moves
  if (!piece.has_moved && gameState.castling_rights) {
    const baseRank = color === 'white' ? 0 : 7;
    
    // Kingside castling
    if (gameState.castling_rights.includes(color === 'white' ? 'K' : 'k')) {
      const rook = getPieceAt(7, baseRank, allPieces);
      if (rook && rook.piece_type === 'rook' && !rook.has_moved) {
        // Check if squares between king and rook are empty
        if (!isPieceAt(5, baseRank, allPieces) && !isPieceAt(6, baseRank, allPieces)) {
          moves.push({
            from: { file, rank },
            to: { file: 6, rank: baseRank },
            is_castling: true,
            is_en_passant: false,
            can_promote: false
          });
        }
      }
    }

    // Queenside castling
    if (gameState.castling_rights.includes(color === 'white' ? 'Q' : 'q')) {
      const rook = getPieceAt(0, baseRank, allPieces);
      if (rook && rook.piece_type === 'rook' && !rook.has_moved) {
        // Check if squares between king and rook are empty
        if (!isPieceAt(1, baseRank, allPieces) && !isPieceAt(2, baseRank, allPieces) && !isPieceAt(3, baseRank, allPieces)) {
          moves.push({
            from: { file, rank },
            to: { file: 2, rank: baseRank },
            is_castling: true,
            is_en_passant: false,
            can_promote: false
          });
        }
      }
    }
  }

  return moves;
}

function isPieceAt(file: number, rank: number, pieces: Piece[]): boolean {
  return pieces.some(piece => piece.file === file && piece.rank === rank);
}

function getPieceAt(file: number, rank: number, pieces: Piece[]): Piece | undefined {
  return pieces.find(piece => piece.file === file && piece.rank === rank);
}

function wouldBeInCheck(piece: Piece, move: any, allPieces: Piece[], color: string, gameState: any): boolean {
  // Create a hypothetical board state after the move
  const hypotheticalPieces = allPieces.map(p => {
    if (p.id === piece.id) {
      return { ...p, file: move.to.file, rank: move.to.rank };
    }
    // Remove captured piece (if any)
    if (p.file === move.to.file && p.rank === move.to.rank && p.color !== color) {
      return null;
    }
    return p;
  }).filter(p => p !== null) as Piece[];

  // Find the king
  const king = hypotheticalPieces.find(p => p.piece_type === 'king' && p.color === color);
  if (!king) return false;

  // Check if any opponent piece can attack the king
  const opponentPieces = hypotheticalPieces.filter(p => p.color !== color);
  
  for (const opponentPiece of opponentPieces) {
    const opponentMoves = generatePieceMoves(opponentPiece, hypotheticalPieces, gameState);
    if (opponentMoves.some(oppMove => oppMove.to.file === king.file && oppMove.to.rank === king.rank)) {
      return true;
    }
  }

  return false;
}
