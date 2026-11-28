import type { ReactNode } from "react";
import { BrowserRouter as Router, Route, Navigate, Routes } from "react-router-dom";
import "./App.css";

import LoginPage from "./pages/LoginPage";
import PasswordPage from "./pages/PasswordPage";
import ListingPage from "./pages/ListingPage";
import Marketplace from "./components/Marketplace";
import ListingUI from "./components/ListingUI";
import Profile from "./components/Profile";
import ListingsPage from "./pages/ListingsPage";
import ManageListingsPage from "./pages/ManageListingsPage";
import MessagesPage from "./pages/MessagesPage";
import { getSession } from "./utils/session";

function RequireLogin({ children }: { children: ReactNode }) {
  return getSession() ? children : <Navigate to="/" replace />;
}

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="/forgot-password" element={<PasswordPage />} />
        <Route path="/reset-password" element={<PasswordPage reset />} />
        <Route path="/listings" element={<RequireLogin><ListingsPage /></RequireLogin>}>
          <Route index element={<Marketplace />} />
          <Route path=":listingId" element={<ListingPage />} />
          <Route path="manage" element={<ManageListingsPage />} />
          <Route path="new" element={<ListingUI />} />
          <Route path="profile" element={<Profile />} />
          <Route path="messages" element={<MessagesPage />} />
          <Route path="messages/:conversationId" element={<MessagesPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
