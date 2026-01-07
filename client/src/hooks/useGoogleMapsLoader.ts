import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * Idempotent Google Maps Loader Hook
 * 
 * SAFETY FEATURES:
 * - No deletion of window.google (avoids race conditions)
 * - Single script insertion policy
 * - Promise-based loading with proper error handling
 * - Language-aware but tolerant
 * - Reusable across components
 * 
 * @param language - Language code ('it' or 'en')
 * @returns Loading state and error information
 */

interface GoogleMapsLoaderState {
  isLoaded: boolean;
  isLoading: boolean;
  error: string | null;
}

// Global promise to ensure single loading attempt
let globalLoadingPromise: Promise<void> | null = null;
let globalCallbackName: string | null = null;

export function useGoogleMapsLoader(language: 'it' | 'en' = 'en') {
  const [state, setState] = useState<GoogleMapsLoaderState>({
    isLoaded: false,
    isLoading: false,
    error: null,
  });

  const loadingStartedRef = useRef(false);

  const initializeGoogleMaps = useCallback(async () => {
    // Early return if already loaded
    if (window.google && window.google.maps) {
      setState({ isLoaded: true, isLoading: false, error: null });
      return;
    }

    // Return existing promise if loading is in progress
    if (globalLoadingPromise) {
      try {
        await globalLoadingPromise;
        setState({ isLoaded: true, isLoading: false, error: null });
      } catch (error) {
        setState({ 
          isLoaded: false, 
          isLoading: false, 
          error: error instanceof Error ? error.message : 'Failed to load Google Maps' 
        });
      }
      return;
    }

    // Check if script is already in DOM
    const existingScript = document.querySelector('script[src*="maps.googleapis.com"]');
    if (existingScript) {
      // Script exists but might not be loaded yet, wait for it
      setState({ isLoaded: false, isLoading: true, error: null });
      
      // Create a promise that resolves when google.maps is available
      const waitPromise = new Promise<void>((resolve, reject) => {
        const checkLoaded = () => {
          if (window.google && window.google.maps) {
            resolve();
          } else {
            setTimeout(checkLoaded, 100);
          }
        };
        
        // Start checking
        checkLoaded();
        
        // Timeout after 10 seconds
        setTimeout(() => reject(new Error('Google Maps loading timeout')), 10000);
      });
      
      try {
        await waitPromise;
        setState({ isLoaded: true, isLoading: false, error: null });
      } catch (error) {
        setState({ 
          isLoaded: false, 
          isLoading: false, 
          error: error instanceof Error ? error.message : 'Google Maps loading timeout' 
        });
      }
      return;
    }

    // Start loading process
    setState({ isLoaded: false, isLoading: true, error: null });

    // Create unique callback name to avoid collisions
    const callbackName = `initGoogleMaps_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    globalCallbackName = callbackName;

    // Create the loading promise
    globalLoadingPromise = new Promise<void>((resolve, reject) => {
      // Set up global callback
      (window as any)[callbackName] = () => {
        try {
          // Cleanup callback
          delete (window as any)[callbackName];
          globalLoadingPromise = null;
          globalCallbackName = null;
          
          console.log('✅ Google Maps loaded via useGoogleMapsLoader');
          resolve();
        } catch (error) {
          reject(error);
        }
      };

      // Create and insert script
      const script = document.createElement('script');
      script.id = 'google-maps-api-script';
      script.src = `https://maps.googleapis.com/maps/api/js?key=${import.meta.env.VITE_GOOGLE_MAPS_API_KEY}&libraries=places&callback=${callbackName}&language=${language}&region=${language.toUpperCase()}`;
      script.async = true;
      script.defer = true;
      
      script.onerror = () => {
        // Cleanup on error
        delete (window as any)[callbackName];
        globalLoadingPromise = null;
        globalCallbackName = null;
        reject(new Error('Failed to load Google Maps script'));
      };

      document.head.appendChild(script);
      
      // Timeout fallback
      setTimeout(() => {
        if (globalLoadingPromise) {
          delete (window as any)[callbackName];
          globalLoadingPromise = null;
          globalCallbackName = null;
          reject(new Error('Google Maps loading timeout'));
        }
      }, 15000); // 15 second timeout
    });

    // Wait for loading to complete
    try {
      await globalLoadingPromise;
      setState({ isLoaded: true, isLoading: false, error: null });
    } catch (error) {
      setState({ 
        isLoaded: false, 
        isLoading: false, 
        error: error instanceof Error ? error.message : 'Failed to load Google Maps' 
      });
    }
  }, [language]);

  useEffect(() => {
    if (!loadingStartedRef.current) {
      loadingStartedRef.current = true;
      initializeGoogleMaps();
    }
  }, [initializeGoogleMaps]);

  // Re-initialize if language changes
  useEffect(() => {
    if (state.isLoaded && globalCallbackName === null) {
      // If already loaded and no loading in progress, re-check
      initializeGoogleMaps();
    }
  }, [language, initializeGoogleMaps, state.isLoaded]);

  return {
    isLoaded: state.isLoaded,
    isLoading: state.isLoading,
    error: state.error,
    reload: initializeGoogleMaps,
  };
}

// Utility function for components that need to ensure Google Maps is loaded
export function ensureGoogleMapsLoaded(language: 'it' | 'en' = 'en'): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google && window.google.maps) {
      resolve();
      return;
    }

    // If there's a global loading promise, wait for it
    if (globalLoadingPromise) {
      globalLoadingPromise.then(resolve).catch(reject);
      return;
    }

    // Otherwise, we need to start loading
    // This should ideally be handled by the hook, but this is a fallback
    reject(new Error('Google Maps not loaded. Use useGoogleMapsLoader hook.'));
  });
}