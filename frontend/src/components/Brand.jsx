import React from 'react';

export const Brand = ({ variant = 'wordmark', tone = 'dark', className = '', background = false }) => (
  <span className={`brand brand-${variant} brand-${tone} ${background ? 'brand-backed' : ''} ${className}`}>
    <img src={`${import.meta.env.BASE_URL}brand/${variant}.png`} alt="certichain" />
  </span>
);
