/*
 * Visual point-source limit. Independent implementation of the equations
 * and empirical parameters in Robert Houdart's Cruxis calculator.
 * Apertures and pupils in mm, angular altitude in degrees, seeing in arcsec.
 */
(function (root) {
  'use strict';
  const tenth = x => Math.round(x * 10) / 10;
  const fluxRatio = magnitude => 10 ** (0.4 * magnitude);
  // Cruxis rounds the two inferred inputs to one decimal before calculation.
  const pupilFromAge = age => tenth(Math.max(4, 7 * Math.exp(-(age ** 2) / 20000)));
  function nelmFromSqm(sqm) {
    const luminance = 34.08 * Math.exp(20.7233 - 0.92104 * sqm);
    return tenth(8.68 - 5 * Math.log10(1 + 0.158 * Math.sqrt(luminance)));
  }
  function throughput({type, coating, loss}) {
    const mirror = coating / 100;
    const surfaces = {
      newton: mirror ** 2 * (1 - 0.20 ** 2),
      refractor: 0.99 ** 4 * 0.97,
      sct: (0.99 * mirror) ** 2 * (1 - 0.35 ** 2) * 0.97
    };
    return surfaces[type] * 0.94 * (1 - loss / 100);
  }
  function estimate(input) {
    const {aperture, power, pupil, nelm, seeing, altitude, extinction, color, experience} = input;
    const transmission = throughput(input);
    const zenith = (90 - altitude) * Math.PI / 180;
    const k = 1.2 * extinction;
    const corrected = nelm + k;
    const sky = corrected >= 7 ? 54 : 39.7 * (10 ** (0.2 * (8.68 - corrected)) - 1) ** 2;
    const acuity = corrected >= 7 ? fluxRatio(7 - corrected) : 1;
    const exitPupil = aperture / power;
    const pupilLoss = Math.max(1, (exitPupil / pupil) ** 2);
    const eyeArea = (pupil / aperture) ** 2;
    const lightFactor = Math.SQRT2 * pupilLoss * eyeArea * fluxRatio(color / 2 - 1) / transmission;
    const background = sky * (1 + 0.5 * zenith ** 2) / (lightFactor * power ** 2);
    const threshold = 1.58e-10 * (1 + Math.sqrt(0.0126 * background)) ** 2;
    const blur = Math.max(1, Math.sqrt(seeing * power / 900));
    const intensity = threshold * lightFactor * acuity * blur * fluxRatio(k / Math.cos(zenith));
    const limit = -16.57 - 2.5 * Math.log10(intensity) + (experience - 6) * 0.16;
    return {limit, exitPupil, transmission, workingAperture: Math.min(aperture, pupil * power)};
  }
  root.VisualLimit = {pupilFromAge, nelmFromSqm, estimate};
})(globalThis);
