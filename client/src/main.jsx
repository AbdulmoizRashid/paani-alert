import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import 'leaflet/dist/leaflet.css';
import './index.css';
import Landing from './site/Landing.jsx';
import { LoginPage, RegisterPage } from './site/Auth.jsx';
import UserApp from './user/UserApp.jsx';
import Dashboard from './user/Dashboard.jsx';
import Report from './user/Report.jsx';
import Order from './user/Order.jsx';
import Warnings from './user/Warnings.jsx';
import MapPage from './user/MapPage.jsx';
import Profile from './user/Profile.jsx';
import Complaints from './user/Complaints.jsx';
import Receipt from './user/Receipt.jsx';
import DriverApp from './driver/DriverApp.jsx';
import Trips from './driver/Trips.jsx';
import DriverComplaints from './driver/Complaints.jsx';
import Drivers from './service/Drivers.jsx';
import ServiceComplaints from './service/Complaints.jsx';
import ServiceApp from './service/ServiceApp.jsx';
import Overview from './service/Overview.jsx';
import Reports from './service/Reports.jsx';
import Orders from './service/Orders.jsx';
import Availability from './service/Availability.jsx';
import Users from './service/Users.jsx';
import ServiceWarnings from './service/Warnings.jsx';

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/app" element={<UserApp />}>
        <Route index element={<Dashboard />} />
        <Route path="report" element={<Report />} />
        <Route path="order" element={<Order />} />
        <Route path="warnings" element={<Warnings />} />
        <Route path="map" element={<MapPage />} />
        <Route path="profile" element={<Profile />} />
        <Route path="complaints" element={<Complaints />} />
        <Route path="receipt/:id" element={<Receipt />} />
      </Route>
      <Route path="/driver" element={<DriverApp />}>
        <Route index element={<Trips />} />
        <Route path="complaints" element={<DriverComplaints />} />
      </Route>
      <Route path="/service" element={<ServiceApp />}>
        <Route index element={<Overview />} />
        <Route path="reports" element={<Reports />} />
        <Route path="orders" element={<Orders />} />
        <Route path="availability" element={<Availability />} />
        <Route path="users" element={<Users />} />
        <Route path="drivers" element={<Drivers />} />
        <Route path="complaints" element={<ServiceComplaints />} />
        <Route path="warnings" element={<ServiceWarnings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </BrowserRouter>,
);
