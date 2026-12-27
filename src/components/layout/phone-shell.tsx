import type { ReactNode } from 'react';

/**
 * The device frame. Desktop shows the game inside a phone; on narrow screens
 * the frame disappears and the app fills the viewport (see styles/components.css).
 */
export function PhoneShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-backdrop">
      <main className="phone-shell">{children}</main>
    </div>
  );
}
