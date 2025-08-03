
import { db } from '../db';
import { chessGamesTable, chessPiecesTable, chessMovesTable } from '../db/schema';
import { type MakeMoveInput, type MoveResult, type GameState } from '../schema';
import { eq, and } from 'drizzle-orm';

export async function makeMove(input: MakeMoveInput): Promise<MoveResult> {
  try {
    // 1. Get game and validate it exists and is active
    const games = await db.select()
      .from(chessGamesTable)
      .where(eq(chessGamesTable.id, input.game_id))
      .execute();

    if (games.length === 0) {
      return {
        success: false,
        error: 'Game not found'
      };
    }

    const game = games[0];
    if (game.status !== 'active' && game.status !== 'check') {
      return {
        success: false,
        error: 'Game is not active'
      };
    }

    // 2. Get the piece being moved
    const pieces = await db.select()
      .from(chessPiecesTable)
      .where(
        and(
          eq(chessPiecesTable.game_id, input.game_id),
          eq(chessPiecesTable.file, input.from_file),
          eq(chessPiecesTable.rank, input.from_rank),
          eq(chessPiecesTable.is_captured, false)
        )
      )
      .execute();

    if (pieces.length === 0) {
      return {
        success: false,
        error: 'No piece found at the specified position'
      };
    }

    const piece = pieces[0];

    // 3. Validate it's the correct player's turn
    if (piece.color !== game.current_turn) {
      return {
        success: false,
        error: 'Not your turn'
      };
    }

    // 4. Check if destination is valid (basic validation)
    if (input.to_file < 0 || input.to_file > 7 || input.to_rank < 0 || input.to_rank > 7) {
      return {
        success: false,
        error: 'Invalid destination position'
      };
    }

    // 5. Check if destination has own piece
    const destinationPieces = await db.select()
      .from(chessPiecesTable)
      .where(
        and(
          eq(chessPiecesTable.game_id, input.game_id),
          eq(chessPiecesTable.file, input.to_file),
          eq(chessPiecesTable.rank, input.to_rank),
          eq(chessPiecesTable.is_captured, false)
        )
      )
      .execute();

    const destinationPiece = destinationPieces[0];
    if (destinationPiece && destinationPiece.color === piece.color) {
      return {
        success: false,
        error: 'Cannot capture your own piece'
      };
    }

    // 6. Basic piece movement validation (simplified for this implementation)
    if (!isValidMove(piece, input.from_file, input.from_rank, input.to_file, input.to_rank)) {
      return {
        success: false,
        error: 'Invalid move for this piece type'
      };
    }

    // 7. Handle pawn promotion
    let promotionType = input.promotion_piece_type;
    if (piece.piece_type === 'pawn') {
      const isPromotion = (piece.color === 'white' && input.to_rank === 7) || 
                         (piece.color === 'black' && input.to_rank === 0);
      
      if (isPromotion) {
        if (!promotionType) {
          promotionType = 'queen'; // Default promotion
        }
      }
    }

    // 8. Execute the move
    let capturedPieceId = null;
    if (destinationPiece) {
      // Mark captured piece
      await db.update(chessPiecesTable)
        .set({ 
          is_captured: true,
          updated_at: new Date()
        })
        .where(eq(chessPiecesTable.id, destinationPiece.id))
        .execute();
      
      capturedPieceId = destinationPiece.id;
    }

    // 9. Update piece position
    const updateData: any = {
      file: input.to_file,
      rank: input.to_rank,
      has_moved: true,
      updated_at: new Date()
    };

    // Handle pawn promotion
    if (promotionType && piece.piece_type === 'pawn') {
      updateData.piece_type = promotionType;
    }

    await db.update(chessPiecesTable)
      .set(updateData)
      .where(eq(chessPiecesTable.id, piece.id))
      .execute();

    // 10. Record the move
    const moveNotation = generateMoveNotation(piece, input.from_file, input.from_rank, input.to_file, input.to_rank, !!destinationPiece, promotionType);
    
    await db.insert(chessMovesTable)
      .values({
        game_id: input.game_id,
        piece_id: piece.id,
        from_file: input.from_file,
        from_rank: input.from_rank,
        to_file: input.to_file,
        to_rank: input.to_rank,
        captured_piece_id: capturedPieceId,
        is_castling: false, // Simplified - not implementing castling logic
        is_en_passant: false, // Simplified - not implementing en passant logic
        promotion_piece_type: promotionType,
        move_notation: moveNotation
      })
      .execute();

    // 11. Update game state
    const nextTurn = game.current_turn === 'white' ? 'black' : 'white';
    const newMoveCount = game.move_count + 1;

    await db.update(chessGamesTable)
      .set({
        current_turn: nextTurn,
        move_count: newMoveCount,
        status: 'active', // Simplified - not implementing check/checkmate detection
        updated_at: new Date()
      })
      .where(eq(chessGamesTable.id, input.game_id))
      .execute();

    // 12. Get updated game state
    const gameState = await getGameState(input.game_id);

    return {
      success: true,
      game_state: gameState
    };

  } catch (error) {
    console.error('Move execution failed:', error);
    return {
      success: false,
      error: 'Failed to execute move'
    };
  }
}

// Helper function for basic move validation (simplified chess rules)
function isValidMove(piece: any, fromFile: number, fromRank: number, toFile: number, toRank: number): boolean {
  const fileDiff = Math.abs(toFile - fromFile);
  const rankDiff = Math.abs(toRank - fromRank);

  switch (piece.piece_type) {
    case 'pawn':
      // Simplified pawn movement
      if (piece.color === 'white') {
        // White pawns move up (increasing rank)
        if (fromFile === toFile && toRank === fromRank + 1) {
          return true; // Normal forward move
        }
        // Allow 2-square initial move from rank 1
        if (fromFile === toFile && fromRank === 1 && toRank === 3) {
          return true;
        }
      } else {
        // Black pawns move down (decreasing rank)
        if (fromFile === toFile && toRank === fromRank - 1) {
          return true; // Normal forward move
        }
        // Allow 2-square initial move from rank 6
        if (fromFile === toFile && fromRank === 6 && toRank === 4) {
          return true;
        }
      }
      return false;

    case 'rook':
      return (fileDiff === 0 && rankDiff > 0) || (fileDiff > 0 && rankDiff === 0);

    case 'knight':
      return (fileDiff === 2 && rankDiff === 1) || (fileDiff === 1 && rankDiff === 2);

    case 'bishop':
      return fileDiff === rankDiff && fileDiff > 0;

    case 'queen':
      return (fileDiff === rankDiff && fileDiff > 0) || 
             (fileDiff === 0 && rankDiff > 0) || 
             (fileDiff > 0 && rankDiff === 0);

    case 'king':
      return fileDiff <= 1 && rankDiff <= 1 && (fileDiff > 0 || rankDiff > 0);

    default:
      return false;
  }
}

// Helper function to generate basic move notation
function generateMoveNotation(piece: any, fromFile: number, fromRank: number, toFile: number, toRank: number, isCapture: boolean, promotion?: string | null): string {
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const ranks = ['1', '2', '3', '4', '5', '6', '7', '8'];
  
  const pieceSymbol = piece.piece_type === 'pawn' ? '' : piece.piece_type.charAt(0).toUpperCase();
  const captureSymbol = isCapture ? 'x' : '';
  const destination = `${files[toFile]}${ranks[toRank]}`;
  const promotionSymbol = promotion ? `=${promotion.charAt(0).toUpperCase()}` : '';
  
  return `${pieceSymbol}${captureSymbol}${destination}${promotionSymbol}`;
}

// Helper function to get complete game state
async function getGameState(gameId: number): Promise<GameState> {
  // Get game
  const games = await db.select()
    .from(chessGamesTable)
    .where(eq(chessGamesTable.id, gameId))
    .execute();

  // Get pieces
  const pieces = await db.select()
    .from(chessPiecesTable)
    .where(eq(chessPiecesTable.game_id, gameId))
    .execute();

  // Get moves
  const moves = await db.select()
    .from(chessMovesTable)
    .where(eq(chessMovesTable.game_id, gameId))
    .execute();

  return {
    game: games[0],
    pieces: pieces,
    moves: moves,
    legal_moves: [] // Simplified - not implementing legal move calculation
  };
}
