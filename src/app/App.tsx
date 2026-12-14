import { Navigate, Route, Routes } from "react-router-dom";
import { navigationItems } from "./navigation";
import { AppShell } from "./layout/AppShell";
import { ModulePage } from "./pages/ModulePage";
import { OverviewPage } from "./pages/OverviewPage";

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Navigate to="/overview" replace />} />
        <Route path="/overview" element={<OverviewPage />} />
        {navigationItems
          .filter((item) => item.path !== "/overview")
          .map((item) => (
            <Route
              key={item.path}
              path={item.path}
              element={<ModulePage item={item} />}
            />
          ))}
        <Route path="*" element={<Navigate to="/overview" replace />} />
      </Routes>
    </AppShell>
  );
}
