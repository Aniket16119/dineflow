import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import './design.css';
import { LiveCameraProvider } from './context/LiveCameraContext';
import Login from './pages/Login';
import Main from './pages/Main';
import Waitlist from './pages/Waitlist';
import TableSetup from './pages/TableSetup';
import StaffTasks from './pages/StaffTasks';
import MobileManager from './pages/MobileManager';

export default function App() {
  return (
    <LiveCameraProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/main" element={<Main />} />
          <Route path="/waitlist" element={<Waitlist />} />
          <Route path="/table-setup" element={<TableSetup />} />
          <Route path="/staff" element={<StaffTasks />} />
          <Route path="/mobile" element={<MobileManager />} />
        </Routes>
      </HashRouter>
    </LiveCameraProvider>
  );
}