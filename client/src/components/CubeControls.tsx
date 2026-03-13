import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { RotateCw, Loader2, Lock, Unlock } from 'lucide-react';

interface CubeState {
  address: string;
  babelAddress: {
    short: string;
    long: string;
    hilbert: number;
  };
  canvasCoords: { u: number; v: number; w: number };
  moveHistory: string[];
  decodedText: string;
  resonance: number;
  resonanceHz: number;
  locked: boolean;
}

interface CubeControlsProps {
  onPositionChange?: (coords: { u: number; v: number; w: number }) => void;
}

const MOVES = [
  ['R', "R'", 'R2'],
  ['L', "L'", 'L2'],
  ['U', "U'", 'U2'],
  ['D', "D'", 'D2'],
  ['F', "F'", 'F2'],
  ['B', "B'", 'B2'],
];

const FACE_COLORS: Record<string, string> = {
  R: 'text-red-500',
  L: 'text-orange-500',
  U: 'text-white',
  D: 'text-yellow-500',
  F: 'text-green-500',
  B: 'text-blue-500',
};

export function CubeControls({ onPositionChange }: CubeControlsProps) {
  const [lastMove, setLastMove] = useState<string | null>(null);
  
  const { data: cubeState, refetch } = useQuery<CubeState>({
    queryKey: ['/api/cube/state'],
    refetchInterval: false,
  });
  
  const moveMutation = useMutation({
    mutationFn: async (move: string) => {
      const res = await apiRequest('POST', '/api/cube/move', { move });
      return res.json() as Promise<CubeState>;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/cube/state'] });
      if (onPositionChange) {
        onPositionChange(data.canvasCoords);
      }
    },
  });
  
  const resetMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/cube/reset', {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/cube/state'] });
      setLastMove(null);
    },
  });
  
  const handleMove = (move: string) => {
    setLastMove(move);
    moveMutation.mutate(move);
  };
  
  const getFaceColor = (move: string): string => {
    const face = move.charAt(0);
    return FACE_COLORS[face] || 'text-foreground';
  };
  
  const getResonanceColor = (hz: number): string => {
    if (hz > 850) return 'text-green-500';
    if (hz > 500) return 'text-yellow-500';
    return 'text-red-500';
  };
  
  useEffect(() => {
    if (cubeState && onPositionChange) {
      onPositionChange(cubeState.canvasCoords);
    }
  }, [cubeState, onPositionChange]);

  const isLocked = cubeState?.locked ?? false;
  const resonanceHz = cubeState?.resonanceHz ?? 0;
  
  return (
    <Card className={`w-full ${isLocked ? 'border-red-500 border-2' : ''}`} data-testid="cube-controls">
      <CardHeader className="py-3 flex flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isLocked ? (
            <Lock className="h-4 w-4 text-red-500" />
          ) : (
            <Unlock className="h-4 w-4 text-green-500" />
          )}
          <CardTitle className="text-sm">Cube Navigation (1D Jumps)</CardTitle>
        </div>
        <Button 
          variant="ghost" 
          size="sm"
          onClick={() => resetMutation.mutate()}
          disabled={resetMutation.isPending}
          data-testid="button-cube-reset"
        >
          {resetMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCw className="h-4 w-4" />}
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-6 gap-1" data-testid="cube-move-buttons">
          {MOVES.map((faceRow, rowIdx) => (
            faceRow.map((move, colIdx) => (
              <Button
                key={move}
                variant="outline"
                size="sm"
                className={`text-xs font-mono ${getFaceColor(move)} ${lastMove === move ? 'ring-2 ring-primary' : ''}`}
                onClick={() => handleMove(move)}
                disabled={moveMutation.isPending}
                data-testid={`button-move-${move.replace("'", 'prime')}`}
              >
                {moveMutation.isPending && lastMove === move ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  move
                )}
              </Button>
            ))
          ))}
        </div>
        
        <div className="space-y-2 text-xs font-mono" data-testid="cube-state-display">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Address:</span>
            <Badge variant="outline" className="text-[10px] truncate max-w-[140px]" data-testid="display-babel-address">
              {cubeState?.babelAddress?.short || '0000'}
            </Badge>
          </div>
          
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Coords:</span>
            <span className="text-foreground" data-testid="display-coords">
              ({cubeState?.canvasCoords?.u.toFixed(2) || '0'}, {cubeState?.canvasCoords?.v.toFixed(2) || '0'}, {cubeState?.canvasCoords?.w.toFixed(2) || '0'})
            </span>
          </div>
          
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Resonance:</span>
            <span className={getResonanceColor(resonanceHz)} data-testid="display-resonance">
              {resonanceHz.toFixed(0)} Hz
            </span>
          </div>
          
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Moves:</span>
            <span className="text-foreground" data-testid="display-move-count">
              {cubeState?.moveHistory?.length || 0}
            </span>
          </div>
        </div>
        
        <div className="pt-2 border-t" data-testid="babel-text-output">
          <div className="text-xs text-muted-foreground mb-1">Babel Text:</div>
          <div className="p-2 bg-muted/50 rounded text-xs font-mono break-all min-h-[40px]" data-testid="display-decoded-text">
            {cubeState?.decodedText || '...'}
          </div>
        </div>
        
        {cubeState?.moveHistory && cubeState.moveHistory.length > 0 && (
          <div className="pt-2 border-t" data-testid="move-history">
            <div className="text-xs text-muted-foreground mb-1">History:</div>
            <div className="flex flex-wrap gap-1">
              {cubeState.moveHistory.slice(-12).map((move, idx) => (
                <Badge key={idx} variant="secondary" className={`text-[10px] ${getFaceColor(move)}`}>
                  {move}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
