import { createRoot } from "react-dom/client";
import { Providers } from "@/components/Providers";
import { useRoute } from "./shims/router";
import Home from "@/app/page";
import LoginPage from "@/app/login/page";
import RegisterPage from "@/app/register/page";
import AppLayout from "@/app/(app)/layout";
import DashboardPage from "@/app/(app)/dashboard/page";
import AddPage from "@/app/(app)/add/page";
import HistoryPage from "@/app/(app)/history/page";
import BudgetPage from "@/app/(app)/budget/page";
import ProfilePage from "@/app/(app)/profile/page";
import AdvicePage from "@/app/(app)/advice/page";

const inApp: Record<string, React.ComponentType> = {
  "/dashboard": DashboardPage,
  "/add": AddPage,
  "/history": HistoryPage,
  "/budget": BudgetPage,
  "/profile": ProfilePage,
  "/advice": AdvicePage,
};

function App() {
  const { path } = useRoute();
  if (path === "/login") return <LoginPage />;
  if (path === "/register") return <RegisterPage />;
  const Page = inApp[path];
  if (Page) return <AppLayout><Page key={path} /></AppLayout>;
  return <Home />;
}

createRoot(document.getElementById("root")!).render(
  <Providers>
    <App />
  </Providers>,
);
