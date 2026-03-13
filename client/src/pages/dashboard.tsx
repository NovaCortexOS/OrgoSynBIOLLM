import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { StatCard } from "@/components/stat-card";
import { useTrainingSessions } from "@/hooks/use-training";
import { Activity, Brain, CheckCircle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { data: sessions } = useTrainingSessions();

  const activeSessions = sessions?.filter(s => s.status === 'running') || [];
  const completedSessions = sessions?.filter(s => s.status === 'completed') || [];
  const totalSessions = sessions?.length || 0;

  // Mock aggregated stats for visual flair if no data
  const chartData = sessions?.slice(0, 5).map(s => ({
    name: s.taskName,
    id: s.id,
    duration: s.endedAt && s.createdAt 
      ? (new Date(s.endedAt).getTime() - new Date(s.createdAt).getTime()) / 1000 
      : 0
  })) || [];

  return (
    <Layout>
      <div className="space-y-8">
        <div>
          <h1 className="text-4xl font-bold font-display text-foreground">Overview</h1>
          <p className="text-muted-foreground mt-2 text-lg">System metrics and experiment summaries.</p>
        </div>

        {/* Top Level Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatCard 
            title="Active Experiments" 
            value={activeSessions.length} 
            icon={Activity} 
            color="primary"
          />
          <StatCard 
            title="Models Evolved" 
            value={totalSessions} 
            icon={Brain} 
            color="secondary"
          />
          <StatCard 
            title="Success Rate" 
            value={`${totalSessions > 0 ? Math.round((completedSessions.length / totalSessions) * 100) : 0}%`} 
            icon={CheckCircle} 
            color="accent"
          />
          <StatCard 
            title="Avg Duration" 
            value="12m" 
            icon={Clock} 
            color="primary"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Recent Activity */}
          <Card className="border-border bg-card/50">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="font-display">Recent Activity</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setLocation('/training')}>View All</Button>
            </CardHeader>
            <CardContent>
              {sessions && sessions.length > 0 ? (
                <div className="space-y-4">
                  {sessions.slice(0, 5).map(session => (
                    <div 
                      key={session.id} 
                      className="flex items-center justify-between p-3 rounded-xl bg-background/50 border border-border hover:border-primary/30 transition-colors cursor-pointer"
                      onClick={() => setLocation(`/training/${session.id}`)}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full bg-primary" />
                        <div>
                          <p className="font-medium text-sm">{session.taskName}</p>
                          <p className="text-xs text-muted-foreground font-mono">ID: #{session.id}</p>
                        </div>
                      </div>
                      <StatusBadge status={session.status} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-10 text-muted-foreground">No recent activity</div>
              )}
            </CardContent>
          </Card>

          {/* Quick Stats Chart */}
          <Card className="border-border bg-card/50">
            <CardHeader>
              <CardTitle className="font-display">Experiment Durations</CardTitle>
            </CardHeader>
            <CardContent className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="name" stroke="#888888" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#888888" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip 
                    cursor={{fill: 'rgba(255,255,255,0.05)'}}
                    contentStyle={{ backgroundColor: 'rgba(17, 24, 39, 0.9)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
                  />
                  <Bar dataKey="duration" fill="hsl(142, 71%, 45%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
