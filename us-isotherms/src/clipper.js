// src/clipper.js
// Utility to clip SVG paths to a rectangle using martinez-polygon-clipping and svg-path-contours
import * as martinez from 'martinez-polygon-clipping';
import contours from 'svg-path-contours';

/**
 * Clip a single SVG path (as a string) to a rectangle.
 * @param {string} d - SVG path string
 * @param {object} rect - {x, y, width, height}
 * @returns {string} - New SVG path string, clipped to the rectangle
 */
export function clipPathToRect(d, rect) {
    // Use svg-path-contours to convert any SVG path (including curves) to polygons
    if (typeof d !== 'string' || d.length === 0) return '';
    let polygons = [];
    try {
        polygons = contours(d, { tolerance: 0.5 });
    } catch (e) {
        // If the path is malformed, skip it
        return '';
    }
    if (!Array.isArray(polygons) || !polygons.length) return '';

    // Rectangle as a polygon
    const framePoly = [
