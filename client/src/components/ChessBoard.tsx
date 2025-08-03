
import { Button } from '@/components/ui/button';
import type { GameState } from '../../../server/src/schema';

interface ChessBoardProps {
  gameState: GameState;
  selectedSquare: { file: number; rank: number } | null;
  onSquareClick: (file: number, rank: number) => void;
  isLoading: boolean;
}

export function ChessBoard({ gameState, selectedSquare, onSquareClick, isLoading }: ChessBoardProps) {
  const getPieceSymbol = (pieceType: string, color: string): string => {
    const pieces: Record<string, Record<string, string>> = {
      white: {
        king: '♔',
        queen: '♕',
        rook: '♖',
        bishop: '♗',
        knight: '♘',
        pawn: '♙'
      },
      black: {
        king: '♚',
        queen: '♛',
        rook: '♜',
        bishop: '♝',
        knight: '♞',
        pawn: '♟'
      }
    };
    return pieces[color]?.[pieceType] || '';
  };

  const getPieceAtSquare = (file: number, rank: number) => {
    return gameState.pieces.find(piece => 
      piece.file === file && 
      piece.rank === rank && 
      !piece.is_captured
    );
  };

  const isSquareSelected = (file: number, rank: number): boolean => {
    return selectedSquare?.file === file && selectedSquare?.rank === rank;
  };

  const isLegalMove = (file: number, rank: number): boolean => {
    if (!selectedSquare) return false;
    return gameState.legal_moves.some(move => 
      move.from.file === selectedSquare.file &&
      move.from.rank === selectedSquare.rank &&
      move.to.file === file &&
      move.to.rank === rank
    );
  };

  const getSquareColor = (file: number, rank: number): string => {
    const isLight = (file + rank) % 2 === 0;
    
    if (isSquareSelected(file, rank)) {
      return isLight ? 'bg-blue-300' : 'bg-blue-400';
    }
    
    if (selectedSquare && isLegalMove(file, rank)) {
      return isLight ? 'bg-green-200' : 'bg-green-300';
    }
    
    return isLight ? 'bg-amber-100' : 'bg-amber-200';
  };

  const getFileLabel = (file: number): string => {
    return String.fromCharCode(97 + file); // 'a' + file
  };

  const getRankLabel = (rank: number): string => {
    return (rank + 1).toString();
  };

  return (
    <div className="flex flex-col items-center space-y-4">
      {/* Current Player Indicator */}
      <div className="text-center">
        <h2 className="text-2xl font-semibold mb-2">
          Current Turn: 
          <span className={`ml-2 px-3 py-1 rounded-full text-white ${
            gameState.game.current_turn === 'white' ? 'bg-gray-700' : 'bg-gray-900'
          }`}>
            {gameState.game.current_turn === 'white' ? '♔ White' : '♚ Black'}
          </span>
        </h2>
        
        {gameState.game.status !== 'active' && (
          <div className="text-lg font-medium text-red-600 mt-2">
            Game Status: {gameState.game.status.toUpperCase()}
          </div>
        )}
      </div>

      {/* Chess Board */}
      <div className="relative">
        {/* Rank labels (left side) */}
        <div className="absolute -left-8 top-0 h-full flex flex-col justify-around text-sm font-medium text-gray-600">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-12 flex items-center">
              {getRankLabel(7 - i)}
            </div>
          ))}
        </div>

        {/* File labels (bottom) */}
        <div className="absolute -bottom-6 left-0 w-full flex justify-around text-sm font-medium text-gray-600">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="w-12 text-center">
              {getFileLabel(i)}
            </div>
          ))}
        </div>

        {/* Board */}
        <div className="grid grid-cols-8 gap-0 border-4 border-amber-800 shadow-2xl">
          {Array.from({ length: 8 }, (_, rankIndex) => {
            const rank = 7 - rankIndex; // Flip rank for display (rank 7 at top)
            return Array.from({ length: 8 }, (_, file) => {
              const piece = getPieceAtSquare(file, rank);
              const squareColor = getSquareColor(file, rank);
              
              return (
                <Button
                  key={`${file}-${rank}`}
                  onClick={() => onSquareClick(file, rank)}
                  disabled={isLoading}
                  className={`
                    w-12 h-12 p-0 border-0 text-2xl font-normal transition-all duration-200
                    hover:scale-105 active:scale-95
                    ${squareColor}
                    ${isLoading ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}
                    ${piece?.color === gameState.game.current_turn ? 'hover:ring-2 hover:ring-blue-400' : ''}
                  `}
                  variant="ghost"
                >
                  {piece && (
                    <span className={`
                      drop-shadow-sm
                      ${piece.color === 'white' ? 'text-gray-100' : 'text-gray-800'}
                      ${piece.color === 'white' ? 'filter brightness-110' : ''}
                    `}>
                      {getPieceSymbol(piece.piece_type, piece.color)}
                    </span>
                  )}
                </Button>
              );
            });
          })}
        </div>
      </div>

      {/* Move Instructions */}
      <div className="text-center text-sm text-gray-600 max-w-md">
        {selectedSquare ? (
          <p>✨ Selected: {getFileLabel(selectedSquare.file)}{getRankLabel(selectedSquare.rank)}. Click a destination square to move, or click the same square to deselect.</p>
        ) : (
          <p>🎯 Click on a {gameState.game.current_turn} piece to select it, then click a destination square to move.</p>
        )}
      </div>
    </div>
  );
}
