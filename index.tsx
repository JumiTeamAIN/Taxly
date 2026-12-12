import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

/**
 * AGGRESSIVE SERVICE WORKER KILL SWITCH
 * Explicitly unregister any active service workers on window load to prevent network interception,
 * which can cause 'Permission Denied' errors in Firestore by stripping Auth headers.
 */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      for (const registration of registrations) {
        registration.unregister();
        console.log("Force killed zombie service worker:", registration);
      }
    }).catch(err => {
      console.warn('Aggressive service worker cleanup failed:', err);
    });
  });
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);