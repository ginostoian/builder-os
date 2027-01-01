import dynamic from "next/dynamic";
import { AppShell } from "./app-shell";
import type { ScreenId } from "./routes";

const CatalogueScreen = dynamic(() => import("./screens/catalogue").then((m) => m.CatalogueScreen));
const ClientQuoteScreen = dynamic(() => import("./screens/client-quote").then((m) => m.ClientQuoteScreen));
const ContractScreen = dynamic(() => import("./screens/contract").then((m) => m.ContractScreen));
const DashboardScreen = dynamic(() => import("./screens/dashboard").then((m) => m.DashboardScreen));
const EmployeeAppScreen = dynamic(() => import("./screens/employee-app").then((m) => m.EmployeeAppScreen));
const FloorPlanScreen = dynamic(() => import("./screens/floor-plan").then((m) => m.FloorPlanScreen));
const KitchenScreen = dynamic(() => import("./screens/kitchen").then((m) => m.KitchenScreen));
const TakeoffDemoScreen = dynamic(() => import("./screens/takeoff").then((m) => m.TakeoffDemoScreen));
const PaymentsScreen = dynamic(() => import("./screens/payments").then((m) => m.PaymentsScreen));
const PipelineScreen = dynamic(() => import("./screens/pipeline").then((m) => m.PipelineScreen));
const ProjectBoardScreen = dynamic(() => import("./screens/project-board").then((m) => m.ProjectBoardScreen));
const QuoteBuilderScreen = dynamic(() => import("./screens/quote-builder").then((m) => m.QuoteBuilderScreen));
const ServiceLibraryScreen = dynamic(() => import("./screens/service-library").then((m) => m.ServiceLibraryScreen));

/** Renders one app screen to fill its parent. Used by marketing screenshots. */
export function EmbeddedScreen({ screen }: { screen: ScreenId }) {
  switch (screen) {
    case "client":
      return <ClientQuoteScreen embedded />;
    case "products":
      return <CatalogueScreen />;
    case "mobile":
      return <EmployeeAppScreen />;
    case "kitchen":
      return (
        <AppShell active="floorplans" embedded>
          <KitchenScreen />
        </AppShell>
      );
    default:
      return (
        <AppShell active={screen} embedded>
          {screen === "dashboard" && <DashboardScreen />}
          {screen === "quote" && <QuoteBuilderScreen />}
          {screen === "templates" && <ServiceLibraryScreen />}
          {screen === "board" && <ProjectBoardScreen />}
          {screen === "takeoffs" && <TakeoffDemoScreen />}
          {screen === "floorplans" && <FloorPlanScreen />}
          {screen === "contracts" && <ContractScreen />}
          {screen === "invoices" && <PaymentsScreen />}
          {screen === "crm" && <PipelineScreen />}
        </AppShell>
      );
  }
}
