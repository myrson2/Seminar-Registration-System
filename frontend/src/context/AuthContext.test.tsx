import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import { AuthProvider, useAuth, type AuthContextValue } from './AuthContext';
import * as firebaseAuth from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';

vi.mock('firebase/auth', async () => {
  const actual = await vi.importActual<typeof import('firebase/auth')>('firebase/auth');
  return {
    ...actual,
    signInWithPopup: vi.fn(),
    signOut: vi.fn(),
    onAuthStateChanged: vi.fn((_auth, callback) => {
      callback(null);
      return () => {};
    }),
  };
});

describe('AuthContext and AuthProvider (T4, S1, S4)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('throws an error when useAuth is called outside AuthProvider', () => {
    function InvalidConsumer() {
      useAuth();
      return null;
    }

    expect(() => renderToString(<InvalidConsumer />)).toThrow(
      'useAuth must be used within an AuthProvider'
    );
  });

  it('renders children within AuthProvider and provides initial context state', () => {
    let captured: AuthContextValue | null = null;
    function Consumer() {
      captured = useAuth();
      return <div>Authenticated content</div>;
    }

    const html = renderToString(
      <AuthProvider>
        <Consumer />
      </AuthProvider>
    );

    expect(html).toContain('Authenticated content');
    expect(captured).not.toBeNull();
    expect(captured!.user).toBeNull();
    expect(captured!.token).toBeNull();
    expect(typeof captured!.loginWithGoogle).toBe('function');
    expect(typeof captured!.logout).toBe('function');
  });

  it('loginWithGoogle triggers signInWithPopup with auth and googleProvider', async () => {
    let captured: AuthContextValue | null = null;
    function Consumer() {
      captured = useAuth();
      return null;
    }

    renderToString(
      <AuthProvider>
        <Consumer />
      </AuthProvider>
    );

    const mockIdToken = 'mock-id-token-12345';
    const mockUser = {
      uid: 'uid_test_1',
      email: 'organizer@example.com',
      getIdToken: vi.fn().mockResolvedValue(mockIdToken),
    };

    vi.mocked(firebaseAuth.signInWithPopup).mockResolvedValueOnce({
      user: mockUser,
    } as unknown as firebaseAuth.UserCredential);

    await captured!.loginWithGoogle();

    expect(firebaseAuth.signInWithPopup).toHaveBeenCalledWith(auth, googleProvider);
    expect(mockUser.getIdToken).toHaveBeenCalled();
  });

  it('logout triggers signOut with auth', async () => {
    let captured: AuthContextValue | null = null;
    function Consumer() {
      captured = useAuth();
      return null;
    }

    renderToString(
      <AuthProvider>
        <Consumer />
      </AuthProvider>
    );

    vi.mocked(firebaseAuth.signOut).mockResolvedValueOnce();

    await captured!.logout();

    expect(firebaseAuth.signOut).toHaveBeenCalledWith(auth);
  });

  it('never writes authentication tokens to localStorage (Constitution S4)', async () => {
    const setItemMock = vi.fn();
    const originalLocalStorage = globalThis.localStorage;

    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        setItem: setItemMock,
        getItem: vi.fn(),
        removeItem: vi.fn(),
        clear: vi.fn(),
      },
      configurable: true,
      writable: true,
    });

    try {
      let captured: AuthContextValue | null = null;
      function Consumer() {
        captured = useAuth();
        return null;
      }

      renderToString(
        <AuthProvider>
          <Consumer />
        </AuthProvider>
      );

      const mockIdToken = 'secret-in-memory-token';
      const mockUser = {
        uid: 'uid_test_s4',
        email: 's4@example.com',
        getIdToken: vi.fn().mockResolvedValue(mockIdToken),
      };

      vi.mocked(firebaseAuth.signInWithPopup).mockResolvedValueOnce({
        user: mockUser,
      } as unknown as firebaseAuth.UserCredential);

      await captured!.loginWithGoogle();

      expect(setItemMock).not.toHaveBeenCalled();
    } finally {
      if (originalLocalStorage !== undefined) {
        Object.defineProperty(globalThis, 'localStorage', {
          value: originalLocalStorage,
          configurable: true,
          writable: true,
        });
      } else {
        delete (globalThis as Record<string, unknown>).localStorage;
      }
    }
  });
});
