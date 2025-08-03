
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { GameState } from '../../../server/src/schema';

interface GameInfoProps {
  gameState: GameState;
}

export function GameInfo({ gameState }: GameInfoProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800';
      case 'check': return 'bg-yellow-100 text-yellow-800';
      case 'checkmate': return 'bg-red-100 text-red-800';
      case 'stalemate': return 'bg-gray-100 text-gray-800';
      case 'draw': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatCastlingRights = (rights: string) => {
    if (!rights) return 'None';
    
    const descriptions = [];
    if (rights.includes('K')) descriptions.push('White King-side');
    if (rights.includes('Q')) descriptions.push('White Queen-side');
    if (rights.includes('k')) descriptions.push('Black King-side');
    if (rights.includes('q')) descriptions.push('Black Queen-side');
    
    return descriptions.join(', ') || 'None';
  };

  const activePieces = gameState.pieces.filter(p => !p.is_captured);
  const whitePieces = activePieces.filter(p => p.color === 'white').length;
  const blackPieces = activePieces.filter(p => p.color === 'black').length;
  const capturedPieces = gameState.pieces.filter(p => p.is_captured);

  return (
    <Card className="shadow-lg border-2 border-amber-200">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          📊 Game Information
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium">Status:</span>
            <Badge className={getStatusColor(gameState.game.status)}>
              {gameState.game.status.toUpperCase()}
            </Badge>
          </div>
          
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium">Move:</span>
            <span className="text-sm">{gameState.game.move_count}</span>
          </div>
          
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium">Turn:</span>
            <Badge variant="outline" className={
              gameState.game.current_turn === 'white' ? 'border-gray-600' : 'border-gray-800'
            }>
              {gameState.game.current_turn === 'white' ? '♔ White' : '♚ Black'}
            </Badge>
          </div>

          {gameState.game.en_passant_target && (
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium">En Passant:</span>
              <span className="text-sm font-mono">{gameState.game.en_passant_target}</span>
            </div>
          )}
          
          <div className="space-y-1">
            <span className="text-sm font-medium">Castling Rights:</span>
            <p className="text-xs text-gray-600">
              {formatCastlingRights(gameState.game.castling_rights)}
            </p>
          </div>
        </div>

        <div className="border-t pt-3 space-y-2">
          <h4 className="text-sm font-medium">Pieces on Board</h4>
          <div className="flex justify-between text-sm">
            <span>♔ White: {whitePieces}</span>
            <span>♚ Black: {blackPieces}</span>
          </div>
          
          {capturedPieces.length > 0 && (
            <div className="space-y-1">
              <h4 className="text-sm font-medium">Captured</h4>
              <div className="text-xs">
                {capturedPieces.map((piece, index) => (
                  <span key={piece.id} className="mr-1">
                    {piece.color === 'white' ? '♔' : '♚'}
                    {piece.piece_type.charAt(0).toUpperCase()}
                    {index < capturedPieces.length - 1 ? ', ' : ''}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="border-t pt-3 text-xs text-gray-500">
          <p>Game ID: {gameState.game.id}</p>
          <p>Started: {gameState.game.created_at.toLocaleDateString()}</p>
        </div>
      </CardContent>
    </Card>
  );
}
