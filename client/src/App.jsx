import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import axios from "axios";
import { useEffect, useLayoutEffect, useState } from "react";

import ManageRequests from "./pages/Admin/ManageRequests";
import AdminLogin from "./pages/Admin/AdminLogin";
import AdminDashboard from "./pages/Admin/AdminDashboard";
import ManageUsers from "./pages/Admin/ManageUsers";
import Statistics from "./pages/Admin/Statistics";

import Chat from "./pages/Chat";
import Notifications from "./pages/Notifications";
import Register from "./pages/Register";
import Login from "./pages/Login";
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import Skills from "./pages/skills";
import Requests from "./pages/Requests";
import Teachers from "./pages/Teachers";
import Navbar from "./components/Navbar";
import RateUser from "./pages/RateUser";
import EditProfile from "./pages/EditProfile";
import LearningGoals from "./pages/LearningGoals";
import UserProfile from "./pages/UserProfile";
import Bookings from "./pages/Bookings";
import Certificates from "./pages/Certificates";
import VerifyCertificate from "./pages/VerifyCertificate";
function AdminProtected({ children }) {
  const adminToken = localStorage.getItem("adminToken");
  const [access, setAccess] = useState("checking");

  useEffect(() => {
    if (!adminToken) return undefined;
    let active = true;
    const verifyAdmin = async () => {
      try {
        const response = await axios.get("http://localhost:5000/api/users/me", {
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        if (!active) return;
        const isAdmin = response.data.user.role === "admin";
        if (!isAdmin) {
          localStorage.removeItem("adminToken");
          const user = JSON.parse(localStorage.getItem("user") || "{}");
          localStorage.setItem("user", JSON.stringify({ ...user, role: "user" }));
        }
        setAccess(isAdmin ? "authorized" : "unauthorized");
      } catch (error) {
        if (!active) return;
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem("adminToken");
          const user = JSON.parse(localStorage.getItem("user") || "{}");
          localStorage.setItem("user", JSON.stringify({ ...user, role: "user" }));
          setAccess("unauthorized");
        } else {
          setAccess("error");
        }
      }
    };
    verifyAdmin();
    return () => {
      active = false;
    };
  }, [adminToken]);

  if (!adminToken || access === "unauthorized") {
    return <Navigate to="/admin/login" replace />;
  }
  if (access === "error") {
    return (
      <main className="admin-page">
        <p role="alert">Could not verify administrator access. Check your connection and try again.</p>
        <button type="button" onClick={() => window.location.reload()}>Try again</button>
      </main>
    );
  }
  if (access !== "authorized") {
    return <p className="admin-dashboard-state" role="status">Verifying administrator access…</p>;
  }
  return children;
}

function ScrollToTop() {
  const { pathname, search } = useLocation();

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, search]);

  return null;
}

function App() {
  const [token] = useState(localStorage.getItem("token"));

  return (
    <BrowserRouter>
      <ScrollToTop />
      <Navbar />

      <Routes>
        {/* HOME */}
        <Route
          path="/"
          element={<Home />}
        />

        {/* USER LOGIN */}
        <Route
          path="/login"
          element={
            token ? <Navigate to="/" replace /> : <Login />
          }
        />

        <Route path="/register" element={<Register />} />

        {/* USER PAGES */}

        <Route
          path="/dashboard"
          element={
            token ? <Dashboard /> : <Navigate to="/login" replace />
          }
        />

        <Route
          path="/skills"
          element={
            token ? <Skills /> : <Navigate to="/login" replace />
          }
        />

        <Route
          path="/requests"
          element={
            token ? <Requests /> : <Navigate to="/login" replace />
          }
        />

        <Route
          path="/teachers"
          element={
            token ? <Teachers /> : <Navigate to="/login" replace />
          }
        />

        <Route
          path="/smart-matches"
          element={
            token ? <Teachers smartMatches /> : <Navigate to="/login" replace />
          }
        />

        <Route
          path="/users/:userId"
          element={
            token ? <UserProfile /> : <Navigate to="/login" replace />
          }
        />

        <Route
          path="/chat"
          element={
            token ? <Chat /> : <Navigate to="/login" replace />
          }
        />

        <Route
          path="/notifications"
          element={
            token ? (
              <Notifications />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/learning-goals"
          element={
            token ? <LearningGoals /> : <Navigate to="/login" replace />
          }
        />

        <Route
          path="/bookings"
          element={
            token ? <Bookings /> : <Navigate to="/login" replace />
          }
        />

        <Route
          path="/certificates"
          element={
            token ? <Certificates /> : <Navigate to="/login" replace />
          }
        />

        <Route
          path="/verify/:certificateId"
          element={<VerifyCertificate />}
        />

        {/* ADMIN LOGIN */}

        <Route
          path="/admin/login"
          element={
            localStorage.getItem("adminToken") ? (
              <Navigate to="/admin/dashboard" replace />
            ) : (
              <AdminLogin />
            )
          }
        />

        {/* PROTECTED ADMIN PAGES */}

        <Route
          path="/admin/dashboard"
          element={
            <AdminProtected>
              <AdminDashboard />
            </AdminProtected>
          }
        />

        <Route
          path="/admin/users"
          element={
            <AdminProtected>
              <ManageUsers />
            </AdminProtected>
          }
        />

        <Route
          path="/admin/requests"
          element={
            <AdminProtected>
              <ManageRequests />
            </AdminProtected>
          }
        />

        <Route
          path="/admin/statistics"
          element={
            <AdminProtected>
              <Statistics />
            </AdminProtected>
          }
        />

        {/* UNKNOWN URL */}

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      
      <Route
        path="/rate-user"
        element={
        token ? <RateUser /> : <Navigate to="/login" replace />}
        />
      <Route
        path="/profile"
        element={
        token ? <EditProfile mode="view" /> : <Navigate to="/login" replace />}
        />
      <Route
        path="/edit-profile"
        element={
        token ? <EditProfile mode="edit" /> : <Navigate to="/login" replace />}
        />
        </Routes>

    </BrowserRouter>
  );
}

export default App;