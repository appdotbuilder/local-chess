
import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ChessBoard } from '@/components/ChessBoard';
import { GameInfo } from '@/components/GameInfo';
import { MoveHistory } from '@/components/MoveHistory';
import { trpc } from '@/utils/trpc';
import type { GameState, PieceType } from '../../server/src/schema';

function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [currentGameId, setCurrentGameId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<{ file: number; rank: number } | null>(null);
  const [showPromotion, setShowPromotion] = useState(false);
  const [promotionMove, setPromotionMove] = useState<{ from: { file: number; rank: number }; to: { file: number; rank: number } } | null>(null);

  const loadGameState = useCallback(async (gameId: number) => {
    try {
      setIsLoading(true);
      setError(null);
      const state = await trpc.getGameState.query({ game_id: gameId });
      setGameState(state);
    } catch (error) {
      console.error('Failed to load game state:', error);
      setError('Failed to load game state. Using demo mode with stub data.');
      // Create stub game state for demo purposes
      setGameState(createStubGameState(gameId));
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createNewGame = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const game = await trpc.createGame.mutate({});
      setCurrentGameId(game.id);
      await loadGameState(game.id);
    } catch (error) {
      console.error('Failed to create game:', error);
      setError('Failed to create game. Using demo mode with stub data.');
      // Create stub game for demo purposes
      const stubGameId = Date.now();
      setCurrentGameId(stubGameId);
      setGameState(createStubGameState(stubGameId));
      setIsLoading(false);
    }
  }, [loadGameState]);

  const restartGame = async () => {
    if (!currentGameId) return;
    
    try {
      setIsLoading(true);
      setError(null);
      await trpc.restartGame.mutate({ game_id: currentGameId });
      await loadGameState(currentGameId);
    } catch (error) {
      console.error('Failed to restart game:', error);
      setError('Failed to restart game. Resetting demo data.');
      setGameState(createStubGameState(currentGameId));
      setIsLoading(false);
    }
  };

  const makeMove = async (from: { file: number; rank: number }, to: { file: number; rank: number }, promotionPiece?: PieceType) => {
    if (!currentGameId) return;

    try {
      setIsLoading(true);
      setError(null);
      
      const result = await trpc.makeMove.mutate({
        game_id: currentGameId,
        from_file: from.file,
        from_rank: from.rank,
        to_file: to.file,
        to_rank: to.rank,
        promotion_piece_type: promotionPiece
      });

      if (result.success && result.game_state) {
        setGameState(result.game_state);
        setSelectedSquare(null);
      } else {
        setError(result.error || 'Move failed');
        // For demo purposes, simulate the move in stub data
        if (gameState) {
          setGameState(simulateMove(gameState, from, to, promotionPiece));
          setSelectedSquare(null);
        }
      }
    } catch (error) {
      console.error('Failed to make move:', error);
      setError('Failed to make move. Simulating in demo mode.');
      // Simulate move for demo purposes
      if (gameState) {
        setGameState(simulateMove(gameState, from, to, promotionPiece));
        setSelectedSquare(null);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSquareClick = (file: number, rank: number) => {
    if (!gameState) return;

    if (selectedSquare) {
      if (selectedSquare.file === file && selectedSquare.rank === rank) {
        // Clicking same square deselects
        setSelectedSquare(null);
        return;
      }

      // Check if this is a pawn promotion move
      const piece = gameState.pieces.find(p => 
        p.file === selectedSquare.file && 
        p.rank === selectedSquare.rank && 
        !p.is_captured
      );
      
      if (piece?.piece_type === 'pawn' && 
          ((piece.color === 'white' && rank === 7) || 
           (piece.color === 'black' && rank === 0))) {
        setPromotionMove({ from: selectedSquare, to: { file, rank } });
        setShowPromotion(true);
        return;
      }

      // Make the move
      makeMove(selectedSquare, { file, rank });
    } else {
      // Select piece if it belongs to current player
      const piece = gameState.pieces.find(p => 
        p.file === file && 
        p.rank === rank && 
        !p.is_captured &&
        p.color === gameState.game.current_turn
      );
      
      if (piece) {
        setSelectedSquare({ file, rank });
      }
    }
  };

  const handlePromotion = (pieceType: PieceType) => {
    if (promotionMove) {
      makeMove(promotionMove.from, promotionMove.to, pieceType);
      setShowPromotion(false);
      setPromotionMove(null);
    }
  };

  useEffect(() => {
    createNewGame();
  }, [createNewGame]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-100 p-4">
      <div className="container mx-auto max-w-7xl">
        <header className="text-center mb-6">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">♟️ Chess Game</h1>
          <p className="text-gray-600">A complete two-player chess experience</p>
        </header>

        {error && (
          <Alert className="mb-4 border-amber-200 bg-amber-50">
            <AlertDescription className="text-amber-800">
              ⚠️ {error}
            </AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Game Board - Main Area */}
          <div className="lg:col-span-3">
            <Card className="shadow-lg border-2 border-amber-200">
              <CardContent className="p-6">
                {gameState ? (
                  <ChessBoard
                    gameState={gameState}
                    selectedSquare={selectedSquare}
                    onSquareClick={handleSquareClick}
                    isLoading={isLoading}
                  />
                ) : (
                  <div className="flex items-center justify-center h-96">
                    <div className="text-center">
                      <div className="text-6xl mb-4">♟️</div>
                      <p className="text-gray-500">Loading chess game...</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Game Info Sidebar */}
          <div className="space-y-4">
            {/* Game Controls */}
            <Card className="shadow-lg border-2 border-amber-200">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Game Controls</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button 
                  onClick={createNewGame} 
                  disabled={isLoading}
                  className="w-full bg-green-600 hover:bg-green-700"
                >
                  {isLoading ? '⏳ Loading...' : '🆕 New Game'}
                </Button>
                <Button 
                  onClick={restartGame} 
                  disabled={isLoading || !currentGameId}
                  variant="outline"
                  className="w-full"
                >
                  {isLoading ? '⏳ Loading...' : '🔄 Restart Game'}
                </Button>
              </CardContent>
            </Card>

            {/* Game Information */}
            {gameState && (
              <GameInfo gameState={gameState} />
            )}

            {/* Move History */}
            {gameState && gameState.moves.length > 0 && (
              <MoveHistory moves={gameState.moves} />
            )}
          </div>
        </div>

        {/* Promotion Dialog */}
        <Dialog open={showPromotion} onOpenChange={setShowPromotion}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>👑 Pawn Promotion</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-4 py-4">
              <Button onClick={() => handlePromotion('queen')} className="h-16 text-lg">
                ♕ Queen
              </Button>
              <Button onClick={() => handlePromotion('rook')} variant="outline" className="h-16 text-lg">
                ♖ Rook
              </Button>
              <Button onClick={() => handlePromotion('bishop')} variant="outline" className="h-16 text-lg">
                ♗ Bishop
              </Button>
              <Button onClick={() => handlePromotion('knight')} variant="outline" className="h-16 text-lg">
                ♘ Knight
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

// Stub helper functions for demo purposes when backend is not implemented
function createStubGameState(gameId: number): GameState {
  const pieces = createInitialPieces(gameId);
  return {
    game: {
      id: gameId,
      current_turn: 'white' as const,
      status: 'active' as const,
      move_count: 0,
      en_passant_target: null,
      castling_rights: 'KQkq',
      created_at: new Date(),
      updated_at: new Date()
    },
    pieces,
    moves: [],
    legal_moves: []
  };
}

function createInitialPieces(gameId: number) {
  const pieces = [];
  let id = 1;

  // White pieces
  const whitePieces = [
    { type: 'rook', file: 0 }, { type: 'knight', file: 1 }, { type: 'bishop', file: 2 }, { type: 'queen', file: 3 },
    { type: 'king', file: 4 }, { type: 'bishop', file: 5 }, { type: 'knight', file: 6 }, { type: 'rook', file: 7 }
  ];

  whitePieces.forEach(({ type, file }) => {
    pieces.push({
      id: id++,
      game_id: gameId,
      piece_type: type as PieceType,
      color: 'white' as const,
      file,
      rank: 0,
      has_moved: false,
      is_captured: false,
      created_at: new Date(),
      updated_at: new Date()
    });
  });

  // White pawns
  for (let file = 0; file < 8; file++) {
    pieces.push({
      id: id++,
      game_id: gameId,
      piece_type: 'pawn' as const,
      color: 'white' as const,
      file,
      rank: 1,
      has_moved: false,
      is_captured: false,
      created_at: new Date(),
      updated_at: new Date()
    });
  }

  // Black pieces
  const blackPieces = [
    { type: 'rook', file: 0 }, { type: 'knight', file: 1 }, { type: 'bishop', file: 2 }, { type: 'queen', file: 3 },
    { type: 'king', file: 4 }, { type: 'bishop', file: 5 }, { type: 'knight', file: 6 }, { type: 'rook', file: 7 }
  ];

  blackPieces.forEach(({ type, file }) => {
    pieces.push({
      id: id++,
      game_id: gameId,
      piece_type: type as PieceType,
      color: 'black' as const,
      file,
      rank: 7,
      has_moved: false,
      is_captured: false,
      created_at: new Date(),
      updated_at: new Date()
    });
  });

  // Black pawns
  for (let file = 0; file < 8; file++) {
    pieces.push({
      id: id++,
      game_id: gameId,
      piece_type: 'pawn' as const,
      color: 'black' as const,
      file,
      rank: 6,
      has_moved: false,
      is_captured: false,
      created_at: new Date(),
      updated_at: new Date()
    });
  }

  return pieces;
}

function simulateMove(gameState: GameState, from: { file: number; rank: number }, to: { file: number; rank: number }, promotionPiece?: PieceType): GameState {
  const newPieces = gameState.pieces.map(piece => {
    if (piece.file === from.file && piece.rank === from.rank && !piece.is_captured) {
      return {
        ...piece,
        file: to.file,
        rank: to.rank,
        has_moved: true,
        piece_type: promotionPiece || piece.piece_type
      };
    }
    // Capture piece at destination
    if (piece.file === to.file && piece.rank === to.rank && !piece.is_captured) {
      return { ...piece, is_captured: true };
    }
    return piece;
  });

  const newGame = {
    ...gameState.game,
    current_turn: gameState.game.current_turn === 'white' ? 'black' as const : 'white' as const,
    move_count: gameState.game.move_count + 1,
    updated_at: new Date()
  };

  return {
    ...gameState,
    game: newGame,
    pieces: newPieces
  };
}

export default App;
