import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getMe } from "@workspace/api-client-react";
import LoginPage from "@/pages/login";
import DashboardPage from "@/pages/dashboard";
import BinsPage from "@/pages/bins";
import ClassificationsPage from "@/pages/classifications";
import SchedulesPage from "@/pages/schedules";
import LocationsPage from "@/pages/locations";
import NotificationsPage from "@/pages/notifications";
import AppLayout from "@/components/app-layout";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});

function AppRoutes() {
  const { data: user, isLoading } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => getMe(),
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-muted-foreground text-sm">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <Switch>
        <Route path="/login" component={LoginPage} />
        <Route><Redirect to="/login" /></Route>
      </Switch>
    );
  }

  return (
    <AppLayout user={user}>
      <Switch>
        <Route path="/dashboard" component={DashboardPage} />
        <Route path="/bins" component={BinsPage} />
        <Route path="/classifications" component={ClassificationsPage} />
        <Route path="/schedules" component={SchedulesPage} />
        <Route path="/locations" component={LocationsPage} />
        <Route path="/notifications" component={NotificationsPage} />
        <Route path="/login"><Redirect to="/dashboard" /></Route>
        <Route path="/"><Redirect to="/dashboard" /></Route>
        <Route><Redirect to="/dashboard" /></Route>
      </Switch>
    </AppLayout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AppRoutes />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
