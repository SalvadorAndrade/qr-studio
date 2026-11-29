import type { QRLogo } from './design'

export interface QRLogoGeometry {
  plateX: number
  plateY: number
  plateSize: number
  imageX: number
  imageY: number
  imageWidth: number
  imageHeight: number
}

const SVG_PRECISION = 3
const INTERSECTION_EPSILON = 1e-9

function svgCoordinate(value: number): number {
  return Number(value.toFixed(SVG_PRECISION))
}

/** Shared quantized geometry keeps the quality guard aligned with the SVG coordinates. */
export function getQRLogoGeometry(matrixSize: number, logo: QRLogo): QRLogoGeometry {
  const visibleSize = matrixSize * logo.widthPercent / 100
  const aspectRatio = logo.widthPx / logo.heightPx
  const imageWidth = aspectRatio >= 1 ? visibleSize : visibleSize * aspectRatio
  const imageHeight = aspectRatio >= 1 ? visibleSize / aspectRatio : visibleSize
  const platePercent = Math.min(18, logo.widthPercent + 4)
  const plateSize = matrixSize * platePercent / 100

  return {
    plateX: svgCoordinate((matrixSize - plateSize) / 2),
    plateY: svgCoordinate((matrixSize - plateSize) / 2),
    plateSize: svgCoordinate(plateSize),
    imageX: svgCoordinate((matrixSize - imageWidth) / 2),
    imageY: svgCoordinate((matrixSize - imageHeight) / 2),
    imageWidth: svgCoordinate(imageWidth),
    imageHeight: svgCoordinate(imageHeight),
  }
}

/** Exact edge contact is permitted; any overlap with positive area is rejected. */
export function logoPlateOverlapsModule(geometry: QRLogoGeometry, column: number, row: number): boolean {
  const overlapWidth = Math.min(column + 1, geometry.plateX + geometry.plateSize) - Math.max(column, geometry.plateX)
  const overlapHeight = Math.min(row + 1, geometry.plateY + geometry.plateSize) - Math.max(row, geometry.plateY)
  return overlapWidth > INTERSECTION_EPSILON && overlapHeight > INTERSECTION_EPSILON
}
