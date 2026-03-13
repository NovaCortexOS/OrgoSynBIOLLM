import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import TrainingList from "@/pages/training-list";
import TrainingDetail from "@/pages/training-detail";
import Dialogue from "@/pages/dialogue";
import PipelinePage from "@/pages/pipeline";
import Chat from "@/pages/chat";
import LiveTrainingPage from "@/pages/live-training";
import IntrospectionPage from "@/pages/introspection";
import { ImmersedManifold } from "@/components/ImmersedManifold";
import PoggioPage from "@/pages/poggio";
import EmergencePage from "@/pages/emergence";

function Router() {
  return (
    <Switch>
      <Route path="/" component={ImmersedManifold} />
      <Route path="/manifold" component={ImmersedManifold} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/chat" component={Chat} />
      <Route path="/pipeline" component={PipelinePage} />
      <Route path="/training" component={TrainingList} />
      <Route path="/training/:id" component={TrainingDetail} />
      <Route path="/dialogue" component={Dialogue} />
      <Route path="/live-training" component={LiveTrainingPage} />
      <Route path="/introspection" component={IntrospectionPage} />
      <Route path="/poggio" component={PoggioPage} />
      <Route path="/emergence" component={EmergencePage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
