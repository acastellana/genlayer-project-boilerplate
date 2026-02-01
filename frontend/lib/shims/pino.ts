// Minimal browser-safe pino shim.
// WalletConnect pulls in pino for logging; Turbopack currently chokes on pino's
// native/thread-stream deps. We alias `pino` to this shim in next.config.ts.

export type PinoLogger = {
  info: (...args: any[]) => void;
  warn: (...args: any[]) => void;
  error: (...args: any[]) => void;
  debug: (...args: any[]) => void;
  trace: (...args: any[]) => void;
  child: () => PinoLogger;
};

const logger: PinoLogger = {
  info: () => {},
  warn: () => {},
  error: () => {},
  debug: () => {},
  trace: () => {},
  child: () => logger,
};

export const levels = {
  values: {
    fatal: 60,
    error: 50,
    warn: 40,
    info: 30,
    debug: 20,
    trace: 10,
  },
} as const;

export default function pino(): PinoLogger {
  return logger;
}
