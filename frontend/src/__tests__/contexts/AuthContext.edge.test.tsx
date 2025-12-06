import { describe, it, expect } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { AuthProvider, useAuth } from '../../contexts/AuthContext'

describe('AuthContext error paths', () => {
  it('throws when useAuth is used outside provider', () => {
    expect(() => renderHook(() => useAuth())).toThrow()
  })

  it('handles logout without token gracefully', () => {
    const wrapper = ({ children }: any) => <AuthProvider>{children}</AuthProvider>
    const { result } = renderHook(() => useAuth(), { wrapper })
    act(() => {
      result.current.logout()
    })
    expect(result.current.token).toBeUndefined()
  })
})
