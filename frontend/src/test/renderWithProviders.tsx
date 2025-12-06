import React, { PropsWithChildren } from 'react';
import { MemoryRouter } from 'react-router-dom';

// Lazy import: if AuthProvider exists, use it; otherwise fall back to passthrough
let AuthProvider: React.ComponentType<any> | null = null;
try {
  // Adjust path if your auth provider is in a different location
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  AuthProvider = require('../context/AuthProvider').AuthProvider || require('../context/AuthProvider').default;
} catch {
  AuthProvider = null;
}

type AuthInit = {
  initialToken?: string;
  initialUser?: any;
};

export function withProviders(children: React.ReactNode, authInit?: AuthInit) {
  const Wrapper: React.FC<PropsWithChildren<{}>> = ({ children }) => {
    const inner = <MemoryRouter>{children}</MemoryRouter>;
    if (AuthProvider) {
      const { initialToken = 'test-token', initialUser = { email: 'test@example.com' } } = authInit || {};
      return (
        <AuthProvider initialToken={initialToken} initialUser={initialUser}>{inner}</AuthProvider>
      );
    }
    return inner;
  };
  return <Wrapper>{children}</Wrapper>;
}

export function renderWithProviders(ui: React.ReactElement, authInit?: AuthInit) {
  return withProviders(ui, authInit);
}
