import { Battery, Moon, Sun, Clock, Brain, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';

interface MetabolicStatusProps {
  atp: number;
  maxAtp: number;
  potentialEnergy: number;
  sleepPressure: number;
  circadian: number;
  metabolic: number;
  critic: number;
  state: 'AWAKE' | 'DROWSY' | 'SLEEPING' | 'DEEP_SLEEP';
  ticksSinceWake: number;
  ingestionBufferCount: number;
  onForceSleep?: (type: 'LIGHT' | 'DEEP') => void;
}

export function MetabolicStatus({
  atp,
  maxAtp,
  potentialEnergy,
  sleepPressure,
  circadian,
  metabolic,
  critic,
  state,
  ticksSinceWake,
  ingestionBufferCount,
  onForceSleep
}: MetabolicStatusProps) {
  const atpPercent = (atp / maxAtp) * 100;
  const pressurePercent = sleepPressure * 100;
  
  const stateConfig = {
    'AWAKE': { 
      icon: Sun, 
      color: 'text-green-400', 
      bgColor: 'bg-green-500/20',
      borderColor: 'border-green-500/30'
    },
    'DROWSY': { 
      icon: Clock, 
      color: 'text-yellow-400', 
      bgColor: 'bg-yellow-500/20',
      borderColor: 'border-yellow-500/30'
    },
    'SLEEPING': { 
      icon: Moon, 
      color: 'text-blue-400', 
      bgColor: 'bg-blue-500/20',
      borderColor: 'border-blue-500/30'
    },
    'DEEP_SLEEP': { 
      icon: Moon, 
      color: 'text-purple-400', 
      bgColor: 'bg-purple-500/20',
      borderColor: 'border-purple-500/30'
    }
  };
  
  const { icon: StateIcon, color, bgColor, borderColor } = stateConfig[state];
  
  return (
    <Card className={`bg-black/60 backdrop-blur-md border ${borderColor} p-3 space-y-3`} data-testid="metabolic-status">
      <div className="flex items-center justify-between">
        <div className="text-cyan-400 font-mono text-xs font-bold flex items-center gap-2">
          <Brain className="w-3 h-3" />
          METABOLISM
        </div>
        <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full ${bgColor} ${color} text-xs font-medium`}>
          <StateIcon className="w-3 h-3" />
          {state}
        </div>
      </div>
      
      {/* ATP Bar */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <span className="text-gray-400 flex items-center gap-1">
            <Zap className="w-3 h-3 text-yellow-500" />
            ATP
          </span>
          <span className={atpPercent > 50 ? 'text-green-400' : atpPercent > 20 ? 'text-yellow-400' : 'text-red-400'}>
            {atp.toFixed(0)}/{maxAtp}
          </span>
        </div>
        <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
          <div 
            className={`h-full transition-all duration-300 ${
              atpPercent > 50 ? 'bg-green-500' : 
              atpPercent > 20 ? 'bg-yellow-500' : 'bg-red-500'
            }`}
            style={{ width: `${atpPercent}%` }}
          />
        </div>
      </div>
      
      {/* Potential Energy */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <span className="text-gray-400 flex items-center gap-1">
            <Battery className="w-3 h-3 text-cyan-500" />
            Potential
          </span>
          <span className="text-cyan-400">{potentialEnergy.toFixed(0)}</span>
        </div>
        <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
          <div 
            className="h-full bg-cyan-500/60 transition-all duration-300"
            style={{ width: `${Math.min(100, potentialEnergy)}%` }}
          />
        </div>
      </div>
      
      {/* Sleep Pressure */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <span className="text-gray-400 flex items-center gap-1">
            <Moon className="w-3 h-3 text-purple-500" />
            Sleep Pressure
          </span>
          <span className={pressurePercent < 50 ? 'text-blue-400' : pressurePercent < 75 ? 'text-yellow-400' : 'text-purple-400'}>
            {pressurePercent.toFixed(0)}%
          </span>
        </div>
        <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
          <div 
            className={`h-full transition-all duration-300 ${
              pressurePercent < 50 ? 'bg-blue-500/50' : 
              pressurePercent < 75 ? 'bg-yellow-500/70' : 'bg-purple-500'
            }`}
            style={{ width: `${pressurePercent}%` }}
          />
        </div>
      </div>
      
      {/* Pressure Breakdown - Mini bars */}
      <div className="grid grid-cols-3 gap-1 text-[10px]">
        <div className="space-y-0.5">
          <span className="text-gray-500">Circadian</span>
          <div className="h-1 bg-gray-800 rounded">
            <div 
              className="h-full bg-blue-400 rounded transition-all"
              style={{ width: `${circadian * 100}%` }}
            />
          </div>
        </div>
        <div className="space-y-0.5">
          <span className="text-gray-500">Metabolic</span>
          <div className="h-1 bg-gray-800 rounded">
            <div 
              className="h-full bg-orange-400 rounded transition-all"
              style={{ width: `${metabolic * 100}%` }}
            />
          </div>
        </div>
        <div className="space-y-0.5">
          <span className="text-gray-500">Critic</span>
          <div className="h-1 bg-gray-800 rounded">
            <div 
              className="h-full bg-red-400 rounded transition-all"
              style={{ width: `${critic * 100}%` }}
            />
          </div>
        </div>
      </div>
      
      {/* Stats */}
      <div className="flex justify-between text-[10px] text-gray-500 font-mono">
        <span>Ticks: {ticksSinceWake}</span>
        <span>Buffer: {ingestionBufferCount}</span>
      </div>
      
      {/* Sleep buttons (only when awake/drowsy) */}
      {(state === 'AWAKE' || state === 'DROWSY') && onForceSleep && (
        <div className="flex gap-1 pt-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onForceSleep('LIGHT')}
            className="flex-1 h-7 text-xs bg-blue-900/30 hover:bg-blue-800/40 border border-blue-700/30"
            data-testid="button-light-sleep"
          >
            <Moon className="w-3 h-3 mr-1" />
            Rest
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onForceSleep('DEEP')}
            className="flex-1 h-7 text-xs bg-purple-900/30 hover:bg-purple-800/40 border border-purple-700/30"
            data-testid="button-deep-sleep"
          >
            <Moon className="w-3 h-3 mr-1" />
            Deep
          </Button>
        </div>
      )}
      
      {/* Drowsy Warning */}
      {state === 'DROWSY' && (
        <div className="text-[10px] text-yellow-400 bg-yellow-900/20 rounded px-2 py-1">
          Adam is drowsy. Sleep will onset soon.
        </div>
      )}
      
      {/* Sleeping Status */}
      {(state === 'SLEEPING' || state === 'DEEP_SLEEP') && (
        <div className="text-[10px] text-purple-300 bg-purple-900/20 rounded px-2 py-1">
          {state === 'DEEP_SLEEP' 
            ? 'Deep sleep: Digesting, dreaming, consolidating...'
            : 'Light sleep: Recovering ATP, processing buffer...'
          }
        </div>
      )}
    </Card>
  );
}
