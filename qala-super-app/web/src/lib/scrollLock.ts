let lockCount = 0;
let savedScrollY = 0;
let appliedFixedLock = false;

/**
 * Reference-counted body/html scroll lock that prevents iOS Safari background rubber-banding
 * across overlapping overlays (Splash -> Onboarding -> AuthModal, stacked sheets, etc.).
 */
export function lockBodyScroll(): () => void {
  if (typeof window === 'undefined') return () => {};

  if (lockCount === 0) {
    savedScrollY = window.scrollY || 0;
    document.documentElement.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';

    if (window.innerWidth < 768) {
      appliedFixedLock = true;
      document.documentElement.style.scrollbarGutter = 'auto';
      document.body.style.position = 'fixed';
      document.body.style.top = `-${savedScrollY}px`;
      document.body.style.left = '0';
      document.body.style.right = '0';
      document.body.style.width = '100%';
      document.body.style.minHeight = '100lvh';
    } else {
      appliedFixedLock = false;
    }
  }

  lockCount += 1;
  let released = false;

  return () => {
    if (released) return;
    released = true;
    lockCount = Math.max(0, lockCount - 1);
    if (lockCount === 0) {
      document.documentElement.style.overflow = '';
      document.documentElement.style.overscrollBehavior = '';
      document.documentElement.style.scrollbarGutter = '';
      document.body.style.overflow = '';
      document.body.style.overscrollBehavior = '';
      if (appliedFixedLock) {
        appliedFixedLock = false;
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.left = '';
        document.body.style.right = '';
        document.body.style.width = '';
        document.body.style.minHeight = '';
        window.scrollTo(0, savedScrollY);
      }
    }
  };
}
