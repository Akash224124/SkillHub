import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useState } from "react";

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
function AdminProtected({ children }) {
  const adminToken = localStorage.getItem("adminToken");

  if (!adminToken) {
    return <Navigate to="/admin/login" replace />;
  }

  return children;
}

function App() {
  const [token] = useState(localStorage.getItem("token"));

  return (
    <BrowserRouter>
      {token && <Navbar />}

      <Routes>
        {/* HOME */}
        <Route
          path="/"
          element={
            token ? <Home /> : <Navigate to="/login" replace />
          }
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
        path="/edit-profile"
        element={
        token ? <EditProfile /> : <Navigate to="/login" replace />}
        />
        </Routes>
    </BrowserRouter>
  );
}

export default App;