import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { DeactivateUserModal } from './DeactivateUserModal';

const TARGET = {
  id: 'u-2',
  email: 'luis@cofi.bo',
  fullName: 'Luis Mamani',
  role: 'USER' as const,
  isActive: true,
  createdAt: '2026-02-20T08:00:00.000Z',
};

function render(
  overrides: Partial<React.ComponentProps<typeof DeactivateUserModal>> = {},
) {
  return ReactDOMServer.renderToString(
    React.createElement(DeactivateUserModal, {
      isOpen: true,
      user: TARGET,
      onClose: vi.fn(),
      onConfirm: vi.fn(async () => undefined),
      ...overrides,
    }),
  );
}

describe('DeactivateUserModal', () => {
  it('renders nothing while closed', () => {
    expect(render({ isOpen: false })).toBe('');
  });

  it('names the target account and says the row is not deleted', () => {
    const html = render();
    expect(html).toContain('Luis Mamani');
    expect(html).toContain('luis@cofi.bo');
    expect(html).toContain('no se borra');
  });

  it('is a labelled modal dialog, not a browser confirm', () => {
    const html = render();
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('Desactivar usuario');
  });

  it('offers a secondary cancel and a destructive confirm action', () => {
    const html = render();
    expect(html).toContain('Cancelar');
    expect(html).toContain('>Desactivar<');
  });

  it('does not open without a target', () => {
    expect(render({ user: null })).toBe('');
  });
});
