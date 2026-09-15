import { BrowserRouter, Routes, Route } from "react-router-dom";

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
function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <Routes>

        {/* User pages */}
        <Route path="/" element={<Home />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/skills" element={<Skills />} />
        <Route path="/requests" element={<Requests />} />
        <Route path="/chat" element={<Chat />} />
        <Route path="/notifications" element={<Notifications />} />

        {/* Authentication */}
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />

        {/* Admin */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin/dashboard" element={<AdminDashboard />} />
        <Route path="/admin/users" element={<ManageUsers />} />
        <Route path="/admin/requests" element={<ManageRequests />} />
        <Route path="/admin/statistics" element={<Statistics />} />


        {/* Teacher */}
        <Route path="/teachers" element={<Teachers />} />
        

      </Routes>
    </BrowserRouter>
  );
}

export default App;