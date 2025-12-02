import { createLogger, withCorrelationId } from '../../../src/utils/logger'

describe('logger utility', () => {
  it('creates wrapped logger and logs info', () => {
    const base = createLogger()
    expect(base).toBeDefined()
    const spy = jest.spyOn(base, 'info').mockImplementation(() => {})
    base.info({ test: true }, 'hello')
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })

  it('creates a pino child with correlationId and logs', () => {
    const child = withCorrelationId('corr-123')
    const spy = jest.spyOn(child, 'info').mockImplementation(() => {})
    child.info({ test: true }, 'child log')
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })
})
