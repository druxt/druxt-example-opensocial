<?php

/**
 * @file
 * Draws the pictures a guest gets one of, in the style of the demo's own.
 *
 * Run with: php draw.php
 *
 * The drawings are in the repository, so this is only for a change to them.
 */

const SIZE = 400;
const SCALE = 3;

/**
 * A colour, from its six hexadecimal digits.
 */
function colour(\GdImage $image, string $hex): int {
  return (int) imagecolorallocate($image, ...array_map(hexdec(...), str_split($hex, 2)));
}

/**
 * Draws one shape: its kind, its colour and its numbers.
 *
 * An ellipse has its centre and its size, a box its corner and its size, a
 * shape its corners, and a line its two ends and how thick it is. A ring has
 * its centre, its size, how thick it is, and where it starts and ends.
 */
function draw(\GdImage $image, string $kind, string $hex, float ...$at): void {
  $c = colour($image, $hex);
  $turns = array_slice($at, 4);
  $at = array_map(static fn (float $value): int => (int) round($value * SCALE), $at);
  switch ($kind) {
    case 'ellipse':
      imagefilledellipse($image, $at[0], $at[1], $at[2], $at[3], $c);
      break;

    case 'box':
      imagefilledrectangle($image, $at[0], $at[1], $at[0] + $at[2], $at[1] + $at[3], $c);
      break;

    case 'shape':
      imagefilledpolygon($image, $at, $c);
      break;

    case 'line':
      imagesetthickness($image, $at[4]);
      imageline($image, $at[0], $at[1], $at[2], $at[3], $c);
      break;

    case 'ring':
      imagesetthickness($image, 2);
      for ($inset = 0; $inset < $at[3]; $inset++) {
        imagearc($image, $at[0], $at[1], $at[2] - $inset, $at[2] - $inset, (int) ($turns[0] ?? 0), (int) ($turns[1] ?? 360), $c);
      }
  }
}

$pictures = [
  'bicycle' => ['cfe3ee', 'b3d2e3', [
    ['ring', '2b2b33', 125, 255, 120, 10],
    ['ring', '2b2b33', 275, 255, 120, 10],
    ['line', 'd9534f', 125, 255, 165, 175, 10],
    ['line', 'd9534f', 165, 175, 250, 175, 10],
    ['line', 'd9534f', 165, 175, 195, 255, 10],
    ['line', 'd9534f', 195, 255, 250, 175, 10],
    ['line', 'd9534f', 125, 255, 195, 255, 10],
    ['line', 'd9534f', 243, 145, 275, 255, 10],
    ['line', '2b2b33', 243, 145, 275, 135, 10],
    ['line', '2b2b33', 160, 160, 165, 175, 8],
    ['ellipse', '2b2b33', 158, 155, 50, 16],
  ]],
  'birdhouse' => ['d2e6d4', 'b4d4b8', [
    ['box', '7d5434', 190, 270, 20, 90],
    ['box', 'e0a030', 130, 170, 140, 110],
    ['shape', 'b5483a', 105, 180, 200, 90, 295, 180],
    ['ellipse', '3a2a22', 200, 215, 50, 50],
    ['line', '3a2a22', 200, 255, 200, 275, 7],
    ['ellipse', '3caea3', 262, 78, 44, 30],
    ['ellipse', '3caea3', 283, 66, 24, 24],
    ['shape', 'e0a030', 293, 62, 308, 68, 293, 72],
    ['shape', '2f6f73', 242, 76, 215, 64, 245, 88],
  ]],
  'kite' => ['f6d7b0', 'f0c48c', [
    ['line', 'f4e9d8', 215, 250, 160, 345, 5],
    ['shape', 'ed553b', 215, 70, 290, 150, 215, 150],
    ['shape', '20639b', 215, 70, 140, 150, 215, 150],
    ['shape', 'f6d55c', 215, 150, 290, 150, 215, 260],
    ['shape', '3caea3', 215, 150, 140, 150, 215, 260],
    ['shape', 'ed553b', 200, 278, 180, 268, 178, 292],
    ['shape', 'ed553b', 200, 278, 222, 288, 210, 304],
    ['shape', '20639b', 178, 316, 158, 306, 156, 330],
    ['shape', '20639b', 178, 316, 200, 326, 188, 342],
  ]],
  'lantern' => ['c4c8ee', 'a4aae0', [
    ['ring', '2b2b33', 200, 115, 80, 9, 180, 360],
    ['shape', '2b2b33', 145, 145, 255, 145, 235, 115, 165, 115],
    ['box', 'fff1c4', 150, 145, 100, 130],
    ['ellipse', 'ff9d3c', 200, 225, 44, 70],
    ['ellipse', 'ffd873', 200, 237, 24, 42],
    ['box', '2b2b33', 145, 145, 10, 130],
    ['box', '2b2b33', 245, 145, 10, 130],
    ['box', '2b2b33', 132, 272, 136, 26],
  ]],
  'letterbox' => ['f3d2d8', 'e8b2bc', [
    ['box', '7d5434', 188, 240, 24, 120],
    ['ellipse', '20639b', 155, 170, 90, 90],
    ['box', '20639b', 155, 125, 100, 90],
    ['box', '20639b', 110, 170, 190, 75],
    ['ellipse', '2f4858', 255, 170, 90, 90],
    ['box', '2f4858', 210, 170, 90, 75],
    ['box', 'f7f7f7', 225, 172, 60, 40],
    ['line', 'b8c4d0', 225, 172, 255, 195, 4],
    ['line', 'b8c4d0', 285, 172, 255, 195, 4],
    ['box', 'ed553b', 150, 80, 9, 80],
    ['box', 'ed553b', 150, 80, 45, 26],
  ]],
  'picnic basket' => ['dcdce6', 'c2c2d2', [
    ['ring', '8a5a3a', 200, 190, 190, 16, 180, 360],
    ['shape', 'ed553b', 110, 185, 290, 185, 310, 215, 90, 215],
    ['shape', 'f7f7f7', 145, 185, 175, 185, 168, 215, 130, 215],
    ['shape', 'f7f7f7', 210, 185, 240, 185, 250, 215, 212, 215],
    ['shape', 'c98f58', 100, 213, 300, 213, 282, 310, 118, 310],
    ['line', '9c6b43', 107, 240, 293, 240, 6],
    ['line', '9c6b43', 112, 265, 288, 265, 6],
    ['line', '9c6b43', 116, 290, 284, 290, 6],
    ['line', '9c6b43', 160, 215, 168, 310, 6],
    ['line', '9c6b43', 240, 215, 232, 310, 6],
  ]],
  'teapot' => ['e6e0c8', 'd6cda6', [
    ['ring', '2f6f73', 292, 215, 90, 15, 270, 450],
    ['shape', '2f6f73', 135, 250, 85, 165, 108, 160, 160, 210],
    ['ellipse', '3f8f8a', 200, 225, 190, 150],
    ['box', '2f6f73', 150, 292, 100, 14],
    ['ellipse', '2f6f73', 200, 156, 90, 24],
    ['ellipse', 'd9a441', 200, 138, 26, 26],
    ['ellipse', 'f4e9d8', 180, 220, 28, 28],
    ['ellipse', 'f4e9d8', 220, 220, 28, 28],
    ['ellipse', 'f4e9d8', 200, 242, 28, 28],
    ['ellipse', 'd9a441', 200, 226, 22, 22],
  ]],
  'windmill' => ['bcd8ea', '9cc4de', [
    ['shape', 'f4e9d8', 165, 190, 235, 190, 260, 340, 140, 340],
    ['shape', 'b5483a', 155, 192, 200, 145, 245, 192],
    ['box', '7d5434', 183, 290, 34, 50],
    ['line', '44546a', 200, 185, 120, 105, 8],
    ['line', '44546a', 200, 185, 280, 105, 8],
    ['line', '44546a', 200, 185, 120, 265, 8],
    ['line', '44546a', 200, 185, 280, 265, 8],
    ['shape', 'd9a441', 180, 165, 120, 105, 145, 88, 196, 150],
    ['shape', 'd9a441', 220, 165, 280, 105, 297, 130, 234, 181],
    ['shape', 'd9a441', 220, 205, 280, 265, 255, 282, 204, 220],
    ['shape', 'd9a441', 180, 205, 120, 265, 103, 240, 166, 189],
    ['ellipse', '44546a', 200, 185, 26, 26],
  ]],
];

foreach ($pictures as $name => [$ground, $disc, $shapes]) {
  $image = imagecreatetruecolor(SIZE * SCALE, SIZE * SCALE);
  imagefill($image, 0, 0, colour($image, $ground));
  draw($image, 'ellipse', $disc, 200, 200, 350, 350);
  foreach ($shapes as $shape) {
    draw($image, ...$shape);
  }
  $small = imagecreatetruecolor(SIZE, SIZE);
  imagecopyresampled($small, $image, 0, 0, 0, 0, SIZE, SIZE, SIZE * SCALE, SIZE * SCALE);
  imagetruecolortopalette($small, FALSE, 64);
  imagepng($small, __DIR__ . '/' . str_replace(' ', '-', $name) . '.png', 9);
}
