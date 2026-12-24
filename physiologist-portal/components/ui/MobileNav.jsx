'use client';
import { useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import logoImg from '../../logo.png';
import { CloseIcon, MenuIcon } from './Icons';
import { SidebarContent } from './Sidebar';

// Top bar + off-canvas drawer, shown below `lg`. A modal <dialog> provides the
// focus trap, Escape to close, and focus return to the menu button.
export default function MobileNav() {
  const path = usePathname();
  const drawer = useRef(null);

  useEffect(() => {
    drawer.current?.close();
  }, [path]);

  // The drawer is hidden at `lg`, so it must not stay open (and modal) there.
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const onChange = () => { if (desktop.matches) drawer.current?.close(); };
    desktop.addEventListener('change', onChange);
    return () => desktop.removeEventListener('change', onChange);
  }, []);

  // Closes on the backdrop (the dialog itself) and on any link, including the current page.
  function onDrawerClick(e) {
    if (e.target === e.currentTarget || e.target.closest('a')) drawer.current?.close();
  }

  return (
    <div className="mobile-nav">
      <div className="topbar">
        <button
          type="button"
          className="topbar-btn"
          aria-label="Open menu"
          aria-haspopup="dialog"
          onClick={() => drawer.current?.showModal()}
        >
          <MenuIcon size={22} />
        </button>
        <Link href="/dashboard" aria-label="Active Mentor home" className="topbar-logo">
          <Image src={logoImg} alt="Active Mentor" className="logo-img" priority />
        </Link>
      </div>

      <dialog ref={drawer} className="nav-drawer" aria-label="Menu" onClick={onDrawerClick}>
        <div className="sidebar">
          <button
            type="button"
            className="topbar-btn drawer-close"
            aria-label="Close menu"
            onClick={() => drawer.current?.close()}
          >
            <CloseIcon size={22} />
          </button>
          <SidebarContent />
        </div>
      </dialog>
    </div>
  );
}
