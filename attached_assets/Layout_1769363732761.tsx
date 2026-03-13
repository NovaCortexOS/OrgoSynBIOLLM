import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Shield, Activity, Share2, AlertTriangle, Terminal, Cpu } from "lucide-react";
import { cn } from "@/lib/utils";

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "OVERVIEW", icon: Activity },
    { href: "/nodes", label: "NODES", icon: Share2 },
    { href: "/worm", label: "WORM CHAIN", icon: Shield },
    { href: "/alerts", label: "ALERTS", icon: AlertTriangle },
    { href: "/manifest", label: "MANIFEST", icon: Terminal },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans relative overflow-hidden">
      {/* Decorative Scanline */}
      <div className="scanline" />

      {/* Top Header / Status Bar */}
      <header className="h-16 border-b border-primary/20 bg-black/80 backdrop-blur-sm flex items-center px-6 sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Cpu className="w-8 h-8 text-primary animate-pulse" />
            <div className="absolute inset-0 bg-primary/20 blur-lg rounded-full" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-widest text-primary text-glow">SENTINEL-X</h1>
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground font-mono tracking-wider">
              <span className="w-2 h-2 bg-primary rounded-full animate-pulse" />
              SYSTEM ONLINE // OBSERVER NODE
            </div>
          </div>
        </div>

        <div className="flex-1" />

        <div className="font-mono text-xs text-primary/60 hidden md:block">
          ENCRYPTED CONNECTION :: TGA1_SOVEREIGN_INTERFACE
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar Navigation */}
        <aside className="w-64 border-r border-primary/20 bg-secondary/30 hidden md:flex flex-col">
          <nav className="p-4 space-y-2">
            {navItems.map((item) => {
              const isActive = location === item.href;
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href} className={cn(
                  "flex items-center gap-3 px-4 py-3 text-sm font-bold tracking-wider transition-all duration-200 border-l-2",
                  isActive 
                    ? "bg-primary/10 border-primary text-primary text-glow" 
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-white/5"
                )}>
                  <Icon className={cn("w-4 h-4", isActive && "animate-pulse")} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          
          <div className="mt-auto p-6 border-t border-primary/10">
            <div className="text-[10px] text-muted-foreground font-mono leading-relaxed opacity-50">
              NO AUTHORITY DETECTED.<br/>
              READ-ONLY MODE ACTIVE.<br/>
              ID: SENTINEL-X-001
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8 relative">
          <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
