import { useState, useEffect, useCallback, useRef } from 'react';
import type { PerceptPacket } from '@/pap/pap-types';

interface UsePAPStreamResult {
  percept: PerceptPacket | null;
  isConnected: boolean;
  error: string | null;
  reconnect: () => void;
}

export function usePAPStream(): UsePAPStreamResult {
  const [percept, setPercept] = useState<PerceptPacket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);

  const connect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    setError(null);
    
    const es = new EventSource('/api/pap/stream');
    eventSourceRef.current = es;

    es.onopen = () => {
      setIsConnected(true);
      setError(null);
    };

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'PERCEPT_FULL' || data.percept) {
          setPercept(data.percept || data);
        } else if (data.tick !== undefined) {
          setPercept(data);
        }
      } catch (e) {
        console.error('Failed to parse percept:', e);
      }
    };

    es.onerror = () => {
      setIsConnected(false);
      setError('Connection lost');
      es.close();
      
      if (reconnectTimeoutRef.current) {
        window.clearTimeout(reconnectTimeoutRef.current);
      }
      reconnectTimeoutRef.current = window.setTimeout(() => {
        connect();
      }, 2000);
    };
  }, []);

  const reconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      window.clearTimeout(reconnectTimeoutRef.current);
    }
    connect();
  }, [connect]);

  useEffect(() => {
    connect();

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      if (reconnectTimeoutRef.current) {
        window.clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [connect]);

  return { percept, isConnected, error, reconnect };
}

export function usePAPPolling(intervalMs: number = 100): UsePAPStreamResult {
  const [percept, setPercept] = useState<PerceptPacket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPercept = useCallback(async () => {
    try {
      const res = await fetch('/api/pap/percept');
      if (!res.ok) throw new Error('Failed to fetch percept');
      const data = await res.json();
      setPercept(data);
      setIsConnected(true);
      setError(null);
    } catch (e) {
      setIsConnected(false);
      setError(e instanceof Error ? e.message : 'Unknown error');
    }
  }, []);

  useEffect(() => {
    fetchPercept();
    const interval = setInterval(fetchPercept, intervalMs);
    return () => clearInterval(interval);
  }, [fetchPercept, intervalMs]);

  return { percept, isConnected, error, reconnect: fetchPercept };
}
