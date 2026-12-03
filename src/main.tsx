import React from 'react';
import { createRoot } from 'react-dom/client';
import { PurrlixSite } from './site';
import './style.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <PurrlixSite />
  </React.StrictMode>,
);
