import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import "./App.css";
import Home from "./pages/Home";
import Login from "./pages/Login";
import PrivateRoutes from "./components/PrivateWrappers";
import AppLayout from "./layouts/AppLayout";
import "ldrs/react/DotSpinner.css";
import "leaflet/dist/leaflet.css";
import Users from "./pages/Users";
import AddUser from "./pages/Users/AddUser";
import EditUser from "./pages/Users/EditUser";
import Plans from "./pages/Plans";
import Cars from "./pages/Cars";
import EditPlan from "./pages/Plans/EditPlan";
import CreatePlan from "./pages/Plans/CreatePlan";
import CreateCar from "./pages/Cars/CreateCar";
import EditCar from "./pages/Cars/EditCar";
import Companies from "./pages/Companies";
import CreateCompany from "./pages/Companies/AddCompany";
import EditCompany from "./pages/Companies/EditCompany";
import RangeRulesPage from "./pages/Companies/Pricing/RangeRules";
import CarGroupsPage from "./pages/Companies/Pricing/CarGroups";
import Offers from "./pages/Offers";
import Documents from "./pages/Documents";
import DocumentDetails from "./pages/Documents/DocumentDetails";
import DocumentsRenews from "./pages/Renews/Index";
import DocumentsReFunds from "./pages/Refunds";
import Cards from "./pages/Cards/indexs";
import EditCardFeatures from "./pages/Cards/EditCardFeatures";
import EditDocument from "./pages/Documents/EditDocument";
import Payments from "./pages/Payments";

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route Component={PrivateRoutes}>
          <Route
            path="/payments"
            element={
              <AppLayout>
                <Payments />
              </AppLayout>
            }
          />
          <Route
            path="/home"
            element={
              <AppLayout>
                <Home />
              </AppLayout>
            }
          />
          <Route
            path="/users"
            element={
              <AppLayout>
                <Users />
              </AppLayout>
            }
          />
          <Route
            path="/plans"
            element={
              <AppLayout>
                <Plans />
              </AppLayout>
            }
          />
          <Route
            path="/plans/add"
            element={
              <AppLayout>
                <CreatePlan />
              </AppLayout>
            }
          />
          <Route
            path="/plans/edit/:id"
            element={
              <AppLayout>
                <EditPlan />
              </AppLayout>
            }
          />
          <Route
            path="/users/add"
            element={
              <AppLayout>
                <AddUser />
              </AppLayout>
            }
          />
          <Route
            path="/users/edit/:id"
            element={
              <AppLayout>
                <EditUser />
              </AppLayout>
            }
          />
          <Route
            path="/cars"
            element={
              <AppLayout>
                <Cars />
              </AppLayout>
            }
          />
          <Route
            path="/cars/add"
            element={
              <AppLayout>
                <CreateCar />
              </AppLayout>
            }
          />
          <Route
            path="/cars/edit/:id"
            element={
              <AppLayout>
                <EditCar />
              </AppLayout>
            }
          />
          <Route
            path="/companies"
            element={
              <AppLayout>
                <Companies />
              </AppLayout>
            }
          />
          <Route
            path="/companies/add"
            element={
              <AppLayout>
                <CreateCompany />
              </AppLayout>
            }
          />
          <Route
            path="/documents/edit/:id"
            element={
              <AppLayout>
                <EditDocument />
              </AppLayout>
            }
          />
          <Route
            path="/companies/HEALTH/filters/:id"
            element={
              <AppLayout>
                <RangeRulesPage kind="HEALTH" />
              </AppLayout>
            }
          />
          <Route
            path="/companies/LIFE/filters/:id"
            element={
              <AppLayout>
                <RangeRulesPage kind="LIFE" />
              </AppLayout>
            }
          />
          <Route
            path="/companies/CAR/filters/GROUP/:id"
            element={
              <AppLayout>
                <CarGroupsPage />
              </AppLayout>
            }
          />
          <Route
            path="/companies/CAR/filters/RANGE/:id"
            element={
              <AppLayout>
                <RangeRulesPage kind="CAR" />
              </AppLayout>
            }
          />
          <Route
            path="/companies/edit/:id"
            element={
              <AppLayout>
                <EditCompany />
              </AppLayout>
            }
          />

          <Route
            path="/offers"
            element={
              <AppLayout>
                <Offers />
              </AppLayout>
            }
          />
          <Route
            path="/documents"
            element={
              <AppLayout>
                <Documents />
              </AppLayout>
            }
          />
          <Route
            path="/renews"
            element={
              <AppLayout>
                <DocumentsRenews />
              </AppLayout>
            }
          />
          <Route
            path="/cards"
            element={
              <AppLayout>
                <Cards />
              </AppLayout>
            }
          />
          <Route
            path="/cards/features"
            element={
              <AppLayout>
                <EditCardFeatures />
              </AppLayout>
            }
          />
          <Route
            path="/refunds"
            element={
              <AppLayout>
                <DocumentsReFunds />
              </AppLayout>
            }
          />
          <Route
            path="/documents/:id"
            element={
              <AppLayout>
                <DocumentDetails />
              </AppLayout>
            }
          />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
