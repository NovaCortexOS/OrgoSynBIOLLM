import { Link, useLocation } from "wouter";
import { Dna, Activity, Brain, LayoutDashboard, MessageCircle, Workflow, MessagesSquare, Radio } from "lucide-react";
import { cn } from "@/lib/utils";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/live-training", label: "Live Training", icon: Radio },
    { href: "/chat", label: "Chat", icon: MessagesSquare },
    { href: "/pipeline", label: "Pipeline", icon: Workflow },
    { href: "/training", label: "Experiments", icon: Activity },
    { href: "/dialogue", label: "Dialogue", icon: MessageCircle },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row font-body">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-card/50 backdrop-blur-xl border-b md:border-r border-border flex-shrink-0">
        <div className="p-6 border-b border-border/50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg text-primary">
              <Dna className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display font-bold text-xl tracking-tight">BioLLM</h1>
              <p className="text-xs text-muted-foreground font-mono">NEURAL EVOLUTION</p>
            </div>
          </div>
        </div>

        <nav className="p-4 space-y-1">
          {navItems.map((item) => {
            const isActive = location === item.href;
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href}>
                <div
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 cursor-pointer group",
                    isActive
                      ? "bg-primary/10 text-primary font-medium shadow-sm shadow-primary/5"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon className={cn("w-5 h-5", isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} />
                  <span>{item.label}</span>
                  {isActive && (
                    <div className="ml-auto w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                  )}
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto p-6 hidden md:block">
          <div className="bg-gradient-to-br from-secondary/20 to-primary/10 rounded-2xl p-4 border border-white/5">
            <div className="flex items-center gap-2 mb-2 text-primary font-mono text-xs">
              <Brain className="w-4 h-4" />
              <span>SYSTEM ONLINE</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Evolutionary algorithms operational. Worker nodes ready for processing.
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto bg-grid relative">
        <div className="max-w-7xl mx-auto p-4 md:p-8 lg:p-10 space-y-8 pb-20">
          {children}
        </div>
      </main>
    </div>
  );
}
