
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { ChessMove } from '../../../server/src/schema';

interface MoveHistoryProps {
  moves: ChessMove[];
}

export function MoveHistory({ moves }: MoveHistoryProps) {
  const getFileLabel = (file: number): string => {
    return String.fromCharCode(97 + file); // 'a' + file
  };

  const getRankLabel = (rank: number): string => {
    return (rank + 1).toString();
  };

  const formatMove = (move: ChessMove): string => {
    const from = `${getFileLabel(move.from_file)}${getRankLabel(move.from_rank)}`;
    const to = `${getFileLabel(move.to_file)}${getRankLabel(move.to_rank)}`;
    
    if (move.move_notation) {
      return move.move_notation;
    }
    
    // Fallback to basic notation if standard notation isn't available
    let notation = `${from}-${to}`;
    
    if (move.is_castling) {
      notation = move.to_file > move.from_file ? 'O-O' : 'O-O-O';
    } else if (move.captured_piece_id) {
      notation = `${from}x${to}`;
    }
    
    if (move.promotion_piece_type) {
      notation += `=${move.promotion_piece_type.charAt(0).toUpperCase()}`;
    }
    
    return notation;
  };

  const groupedMoves = [];
  for (let i = 0; i < moves.length; i += 2) {
    const whiteMove = moves[i];
    const blackMove = moves[i + 1];
    const moveNumber = Math.floor(i / 2) + 1;
    
    groupedMoves.push({
      number: moveNumber,
      white: whiteMove,
      black: blackMove
    });
  }

  return (
    <Card className="shadow-lg border-2 border-amber-200">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          📜 Move History
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-64">
          {groupedMoves.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-4">
              No moves yet. Make the first move!
            </p>
          ) : (
            <div className="space-y-1">
              {groupedMoves.map((moveGroup) => (
                <div key={moveGroup.number} className="grid grid-cols-3 gap-2 text-sm py-1 hover:bg-amber-50 rounded px-2">
                  <div className="font-medium text-gray-600">
                    {moveGroup.number}.
                  </div>
                  <div className="font-mono">
                    {formatMove(moveGroup.white)}
                  </div>
                  <div className="font-mono">
                    {moveGroup.black ? formatMove(moveGroup.black) : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
        
        {moves.length > 0 && (
          <div className="border-t mt-3 pt-3 text-xs text-gray-500">
            <p>Total moves: {moves.length}</p>
            <p>Last move: {moves[moves.length - 1]?.created_at.toLocaleTimeString()}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
