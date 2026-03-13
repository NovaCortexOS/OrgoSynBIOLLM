import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

import Dashboard from "@/pages/Dashboard";
import NodesPage from "@/pages/NodesPage";
import NodeDetailsPage from "@/pages/NodeDetailsPage";
import WormPage from "@/pages/WormPage";
import AlertsPage from "@/pages/AlertsPage";
import ManifestPage from "@/pages/ManifestPage";
import NotFoundPage from "@/pages/NotFoundPage";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/nodes" component={NodesPage} />
      <Route path="/nodes/:nodeId" component={NodeDetailsPage} />
      <Route path="/worm" component={WormPage} />
      <Route path="/alerts" component={AlertsPage} />
      <Route path="/manifest" component={ManifestPage} />
      <Route component={NotFoundPage} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Router />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
