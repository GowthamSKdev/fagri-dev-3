import express, { type Request, Response, NextFunction } from "express";
import { createServer } from "http";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import path from "path";
import 'dotenv/config';

const app = express();

// Trust proxy for production deployment (Replit uses proxies/load balancers)
app.set("trust proxy", 1);

// MINIMAL SECURITY HEADERS - Clean console
app.use((req, res, next) => {
  // Basic security without problematic policies
  // X-Frame-Options removed to allow Replit Webview (iframe) to work
  res.setHeader('X-Content-Type-Options', 'nosniff');
  
  next();
});

// CRITICAL: Health checks BEFORE any middleware or parsing - respond instantly
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Root endpoint - deployment health checker expects this to respond with 200
app.head('/', (req, res) => {
  res.status(200).end();
});

app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: false, limit: '100mb' }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      // CLEAN LOGGING: Filter out development tool health checks
      if (req.method === 'HEAD' && path === '/api') {
        return; // Don't log HEAD requests to /api (development polling)
      }
      
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

// CRITICAL FIX: Start HTTP server IMMEDIATELY, before heavy initialization
const server = createServer(app);

const port = parseInt(process.env.PORT || '5000', 10);

// Readiness flag - routes are not ready yet
let appReady = false;

// Temporary middleware: Block only specific routes until app is ready
// CRITICAL: Don't block health checks or static files for deployment
app.use((req, res, next) => {
  // Always allow health checks and root
  if (req.path === '/health' || req.path === '/' || req.method === 'HEAD') {
    return next();
  }
  
  // Allow all static files and assets
  if (req.path.startsWith('/assets') || req.path.startsWith('/attached_assets') || req.path.startsWith('/uploads')) {
    return next();
  }
  
  // Only block sensitive API routes until ready
  if (!appReady && req.path.startsWith('/api') && !req.path.startsWith('/api/auth')) {
    res.set('Retry-After', '1');
    return res.status(503).json({ 
      message: "Application initializing", 
      retryAfter: 1000 
    });
  }
  
  next();
});

// START SERVER IMMEDIATELY - Health checks will work instantly
server.listen(port, "0.0.0.0", () => {
  log(`🚀 SERVER LISTENING on port ${port} - Health checks ready`);
});

// Keep process alive - prevent premature exit
server.on('error', (error) => {
  console.error('❌ SERVER ERROR:', error);
  process.exit(1);
});

// Shutdown handler
const shutdown = () => {
  log('⚠️ Shutdown signal received, closing server...');
  server.close(() => {
    log('✅ Server closed gracefully');
    process.exit(0);
  });
  
  // Force exit after 10 seconds if graceful shutdown fails
  setTimeout(() => {
    log('❌ Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// NOW do heavy initialization in background - doesn't block server
// NO ASYNC WRAPPER - just use .then() chain to avoid premature exit
registerRoutes(app)
  .then(() => {
    log('✅ Routes and auth initialized');
    
    app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      const status = err.status || err.statusCode || 500;
      const message = err.message || "Internal Server Error";

      res.status(status).json({ message });
      console.error('Server error:', err);
    });

    // CRITICAL FIX: Serve public/ folder BEFORE Vite (for images like header_bg.jpg)
    const publicPath = path.resolve(process.cwd(), 'public');
    app.use(express.static(publicPath));
    log('✅ Static files from public/ folder enabled');

    // Setup Vite or static serving
    if (app.get("env") === "development") {
      return setupVite(app, server);
    } else {
      serveStatic(app);
      return Promise.resolve();
    }
  })
  .then(() => {
    // Mark app as ready
    appReady = true;
    log('✅ Application fully initialized and ready');
  })
  .catch((error) => {
    console.error('❌ FATAL: Failed to initialize application:', error);
    process.exit(1);
  });

// HTTP server keeps process alive - no need for extra Promise
