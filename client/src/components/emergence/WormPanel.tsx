import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Shield, CheckCircle, XCircle, Link2 } from "lucide-react";

interface WormReceipt {
  receiptId: string;
  receiptType: string;
  contentHash: string;
  prevHash: string;
  chainIndex: number;
  tick: number;
  sealedAt: string;
  canonicalAt: string;
  createdAt: string;
  payload: Record<string, unknown>;
}

interface WormIntrospection {
  dbBacked: boolean;
  genesis: {
    receiptId: string;
    contentHash: string;
    timestamp: string;
    chainIndex: number;
    payload: {
      description: string;
      constitution: string;
    };
  } | null;
  canonical: {
    chainLength: string;
    chainIntegrity: { valid: boolean; brokenAt?: number; reason?: string };
    recent: WormReceipt[];
  };
  wormActive: boolean;
}

export function WormPanel() {
  const { data, isLoading, error } = useQuery<WormIntrospection>({
    queryKey: ["/api/introspection/worm"],
    refetchInterval: 10000,
  });

  if (isLoading) {
    return (
      <Card data-testid="card-worm-panel">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            WORM Audit Trail
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-muted-foreground">Loading...</div>
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card data-testid="card-worm-panel">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            WORM Audit Trail
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-destructive">Failed to load WORM data</div>
        </CardContent>
      </Card>
    );
  }

  const { genesis, canonical, wormActive, dbBacked } = data;

  return (
    <Card data-testid="card-worm-panel">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5" />
          WORM Audit Trail
          {wormActive ? (
            <Badge variant="default" className="ml-2" data-testid="badge-worm-active">
              Active
            </Badge>
          ) : (
            <Badge variant="secondary" className="ml-2">
              Inactive
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Genesis Block */}
        <div className="p-3 rounded-md bg-muted/50">
          <div className="flex items-center gap-2 mb-2">
            <Link2 className="h-4 w-4 text-primary" />
            <span className="font-semibold">Genesis</span>
          </div>
          {genesis ? (
            <div className="space-y-1 text-sm" data-testid="text-genesis-info">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Receipt ID:</span>
                <span className="font-mono text-xs truncate max-w-[180px]">{genesis.receiptId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Content Hash:</span>
                <span className="font-mono text-xs truncate max-w-[180px]">{genesis.contentHash}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Timestamp:</span>
                <span className="text-xs">{new Date(genesis.timestamp).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Constitution:</span>
                <span className="text-xs">{genesis.payload.constitution}</span>
              </div>
            </div>
          ) : (
            <div className="text-muted-foreground text-sm">No genesis block</div>
          )}
        </div>

        {/* Chain Status */}
        <div className="flex items-center justify-between p-3 rounded-md bg-muted/50">
          <div className="flex items-center gap-2">
            <span className="font-semibold">Chain Integrity</span>
          </div>
          <div className="flex items-center gap-2">
            {canonical.chainIntegrity.valid ? (
              <>
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-green-500 text-sm" data-testid="text-chain-valid">Valid</span>
              </>
            ) : (
              <>
                <XCircle className="h-4 w-4 text-destructive" />
                <span className="text-destructive text-sm">Broken at {canonical.chainIntegrity.brokenAt}</span>
              </>
            )}
            <Badge variant="outline" data-testid="badge-chain-length">
              {canonical.chainLength} receipts
            </Badge>
          </div>
        </div>

        {/* Recent Receipts */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="font-semibold">Recent Canonical Receipts</span>
            <Badge variant="outline">{dbBacked ? "DB-backed" : "Memory"}</Badge>
          </div>
          <ScrollArea className="h-[200px]">
            <div className="space-y-2" data-testid="list-worm-receipts">
              {canonical.recent.map((receipt, idx) => (
                <div
                  key={receipt.receiptId}
                  className="p-2 rounded-md bg-muted/30 border border-border/50 text-xs"
                  data-testid={`row-receipt-${idx}`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <Badge variant="secondary" className="text-xs">
                      {receipt.receiptType}
                    </Badge>
                    <span className="text-muted-foreground">#{receipt.chainIndex}</span>
                  </div>
                  <div className="font-mono text-xs truncate text-muted-foreground">
                    {receipt.receiptId}
                  </div>
                  <div className="flex justify-between mt-1">
                    <span className="text-muted-foreground">Hash:</span>
                    <span className="font-mono truncate max-w-[140px]">{receipt.contentHash}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Prev:</span>
                    <span className="font-mono truncate max-w-[140px]">{receipt.prevHash || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Created:</span>
                    <span>{new Date(receipt.createdAt).toLocaleString()}</span>
                  </div>
                </div>
              ))}
              {canonical.recent.length === 0 && (
                <div className="text-muted-foreground text-sm text-center py-4">
                  No receipts yet
                </div>
              )}
            </div>
          </ScrollArea>
        </div>
      </CardContent>
    </Card>
  );
}
