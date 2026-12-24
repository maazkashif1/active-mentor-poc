'use client';
import MobileNav from './MobileNav';
import Sidebar from './Sidebar';

export default function AppShell({ children }) {
  return (
    <div className="app-shell">
      <div className="app-glow" aria-hidden="true" />
      <MobileNav />
      <div className="shell-row">
        <Sidebar />
        <main className="shell-main">{children}</main>
      </div>
    </div>
  );
}
